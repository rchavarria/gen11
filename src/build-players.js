'use strict';

/**
 * Rebuilds selected player histories from local score and stats downloads.
 * Usage: npm run build-players
 */

const fs = require('node:fs');
const path = require('node:path');
const { DATA_DIR, computeSlug, loadTeams, placedGames, readCompetitionTrees } = require('./core/competitions');
const { loadConfig } = require('./core/config');
const { isValidGame } = require('./core/games');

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

function indexDownloads(dir, gameIds) {
  const files = new Map();
  function visit(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        visit(file);
      } else if (entry.isFile() && entry.name.endsWith('.json')) {
        const id = path.basename(entry.name, '.json');
        if (!gameIds.has(id)) continue;
        if (files.has(id)) throw new Error(`Duplicate game ID in ${directory}: ${id}`);
        files.set(id, file);
      }
    }
  }
  visit(dir);
  return files;
}

function playerGame(gameId, slug, player, rows) {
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
  return {
    slug,
    jersey: stats.dorsal,
    minutes: stats.tiempo_jugado,
    points: stats.puntos,
  };
}

function compareGames(a, b) {
  for (const field of ['competition', 'phase', 'group', 'round', 'id']) {
    const left = a[field];
    const right = b[field];
    if (left === right) continue;
    if (left === null) return -1;
    if (right === null) return 1;
    return left < right ? -1 : 1;
  }
  return 0;
}

async function buildPlayers(config, { dataDir = DATA_DIR } = {}) {
  const ids = readPlayerIds(path.join(dataDir, 'players.json'));
  const histories = new Map(ids.map((id) => [id, []]));
  const trees = await readCompetitionTrees(dataDir);
  const games = [];
  const gameIds = new Set();
  for (const { competition, tree } of trees) {
    const file = path.join(dataDir, `${competition.id}.json`);
    if (!fs.existsSync(file)) throw new Error(`Missing competition tree: ${file}`);
    for (const { game, position } of placedGames(tree)) {
      if (!isValidGame(game)) {
        console.warn(`Skipping game with invalid ID in ${competition.id} ${position.phase} ${position.round}.`);
        continue;
      }
      if (gameIds.has(game.id)) throw new Error(`Duplicate game ID in competition trees: ${game.id}`);
      gameIds.add(game.id);
      games.push({ game, competition: competition.id, position });
    }
  }
  const teams = await loadTeams(dataDir);
  const scores = indexDownloads(config.paths.gamesScores, gameIds);
  const stats = indexDownloads(config.paths.gamesStats, gameIds);

  for (const { game, competition, position } of games) {
    const gameId = game.id;
    if (!scores.has(gameId) && !stats.has(gameId)) continue;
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
        const slug = computeSlug(competition, position, game, teams);
        histories.get(id).push({
          id: gameId,
          competition,
          phase: position.phase,
          group: position.group ?? null,
          round: position.round,
          data: playerGame(gameId, slug, player, rows),
        });
      }
    }
  }

  const output = path.join(dataDir, 'players');
  fs.mkdirSync(output, { recursive: true });
  for (const [id, entries] of histories) {
    const games = entries.sort(compareGames).map((entry) => entry.data);
    histories.set(id, games);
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

module.exports = { buildPlayers, compareGames };
