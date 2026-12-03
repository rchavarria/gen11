'use strict';

/**
 * Rebuilds selected player histories from local score and stats downloads.
 * Usage: npm run build-players
 */

const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR, loadTeams, normalizeName } = require('./core/competitions');
const { loadConfig } = require('./core/config');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`Cannot read JSON ${file}: ${err.message}`);
  }
}

function readPlayerIds(file) {
  const players = readJson(file)?.players;
  if (
    !Array.isArray(players) ||
    players.some((id) => typeof id !== 'string' || !/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) ||
    new Set(players).size !== players.length
  ) {
    throw new Error(`Invalid player IDs in ${file}: expected unique positive integer strings.`);
  }
  return players;
}

function indexDownloads(dir) {
  const files = new Map();
  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(file);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        const id = path.basename(entry.name, '.json');
        if (!id || files.has(id)) throw new Error(`Duplicate or empty game ID in ${directory}: ${id}`);
        files.set(id, file);
      }
    }
  }
  visit(dir);
  return files;
}

function normalizeTeamName(name) {
  return normalizeName(name).replace(/['‘’]/g, '"');
}

function teamIndex(teams) {
  const index = new Map();
  for (const team of new Set(teams.values())) {
    const name = normalizeTeamName(team.name);
    const matches = index.get(name) || [];
    matches.push(team.slug);
    index.set(name, matches);
  }
  return index;
}

function gameName(match, teams, gameId) {
  const slugs = ['local', 'visitante'].map((side) => {
    const matches = teams.get(normalizeTeamName(match?.[side])) || [];
    if (matches.length !== 1) throw new Error(`Cannot uniquely resolve ${side} team in game ${gameId}.`);
    return matches[0];
  });
  return slugs.join('-');
}

function playerGame(gameId, name, player, rows) {
  if (typeof player.IdJugadorFoto !== 'string' || !player.IdJugadorFoto) {
    throw new Error(`Missing player matching ID in game ${gameId}.`);
  }
  const matches = rows.filter((row) => row.componente_id === player.IdJugadorFoto);
  if (matches.length !== 1) throw new Error(`Cannot uniquely match player ${player.IdJugador} in game ${gameId}.`);
  const stats = matches[0];
  if (
    typeof stats.dorsal !== 'string' ||
    typeof stats.tiempo_jugado !== 'string' ||
    !/^\d+:[0-5]\d$/.test(stats.tiempo_jugado) ||
    !Number.isInteger(stats.puntos) ||
    stats.puntos < 0
  ) {
    throw new Error(`Invalid player statistics for ${player.IdJugador} in game ${gameId}.`);
  }
  return { id: gameId, name, jersey: stats.dorsal, minutes: stats.tiempo_jugado, points: stats.puntos };
}

async function buildPlayers(config, { dataDir = DATA_DIR } = {}) {
  const ids = readPlayerIds(path.join(dataDir, 'players.json'));
  const histories = new Map(ids.map((id) => [id, []]));
  const teams = teamIndex(await loadTeams(dataDir));
  const scores = indexDownloads(config.paths.gamesScores);
  const stats = indexDownloads(config.paths.gamesStats);
  const gameIds = [...new Set([...scores.keys(), ...stats.keys()])].sort();

  for (const gameId of gameIds) {
    if (!scores.has(gameId) || !stats.has(gameId)) {
      throw new Error(`Missing score or stats download for game ${gameId}.`);
    }
    const score = readJson(scores.get(gameId));
    const statsData = readJson(stats.get(gameId));
    if (score?.resultado !== 'correcto' || statsData?.resultado !== 'correcto') {
      throw new Error(`Invalid score or stats response for game ${gameId}.`);
    }
    const found = new Set();
    for (const side of ['local', 'visitante']) {
      const label = side === 'local' ? 'Local' : 'Visitante';
      const players = score.EnVivoJugadoresOTT?.[`JugadoresEnVivo${label}`];
      const rows = statsData.estadisticas?.[`estadisticasequipo${side}`];
      if (!Array.isArray(players) || !Array.isArray(rows)) {
        throw new Error(`Missing ${side} player data in game ${gameId}.`);
      }
      for (const player of players) {
        const id = String(player.IdJugador);
        if (!histories.has(id)) continue;
        if (found.has(id)) throw new Error(`Duplicate player ${id} in game ${gameId}.`);
        found.add(id);
        const name = gameName(score.partido, teams, gameId);
        histories.get(id).push(playerGame(gameId, name, player, rows));
      }
    }
  }

  const output = path.join(dataDir, 'players');
  fs.mkdirSync(output, { recursive: true });
  for (const [id, games] of histories) {
    fs.writeFileSync(path.join(output, `${id}.json`), `${JSON.stringify({ id, games }, null, 2)}\n`, 'utf8');
  }
  console.log(`${histories.size} player files written to ${output}`);
  return histories;
}

async function main() {
  await buildPlayers(loadConfig());
}

if (require.main === module) {
  main().catch((err) => {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { buildPlayers };
