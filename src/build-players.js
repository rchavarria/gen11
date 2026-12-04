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
const { toPlayer } = require('./core/player-stats');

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

function simplifyName(name) {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(',')
    .map((part) =>
      part
        .trim()
        .split(/\s+/)
        .map((word) => {
          const letters = Array.from(word.toLowerCase()).slice(0, 2);
          return letters.length ? letters[0].toUpperCase() + letters.slice(1).join('') : '';
        })
        .join(' '),
    )
    .join(', ');
}

function playerGame(gameId, slug, player, rows) {
  if (typeof player.IdJugadorFoto !== 'string' || !player.IdJugadorFoto) {
    throw new Error(`Missing player matching ID in game ${gameId}.`);
  }
  const matches = rows.filter((row) => row.componente_id === player.IdJugadorFoto);
  if (matches.length !== 1) throw new Error(`Cannot uniquely match player ${player.IdJugador} in game ${gameId}.`);
  const stats = matches[0];
  const numericFields = [
    'milisegundos_jugados',
    'canasta1p',
    'tiro1p',
    'canasta2p',
    'tiro2p',
    'canasta3p',
    'tiro3p',
    'rebotedefensivo',
    'reboteofensivo',
    'asistencias',
    'perdidas',
    'recuperaciones',
    'taponescometidos',
    'taponesrecibidos',
    'faltascometidas',
    'faltasrecibidas',
    'masMenos',
    'valoracion',
  ];
  if (
    typeof stats.dorsal !== 'string' ||
    typeof stats.quintetotitular !== 'boolean' ||
    numericFields.some((field) => !Number.isInteger(stats[field]))
  ) {
    throw new Error(`Invalid player statistics for ${player.IdJugador} in game ${gameId}.`);
  }
  return { slug, ...toPlayer(stats) };
}

async function buildPlayers(config, { dataDir = DATA_DIR } = {}) {
  const ids = readPlayerIds(path.join(dataDir, 'players.json'));
  const histories = new Map(ids.map((id) => [id, []]));
  const names = new Map();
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
        histories.get(id).push(playerGame(gameId, slug, player, rows));
        if (!names.has(id) || game.date > names.get(id).date) {
          let name = player.Nombre;
          if (typeof name !== 'string' || !name.trim()) {
            console.warn(`Missing player name for ${id} in game ${gameId}; using NOMBRE.`);
            name = 'NOMBRE';
          }
          names.set(id, { date: game.date, name: simplifyName(name) });
        }
      }
    }
  }

  for (const id of ids) {
    if (!names.has(id)) throw new Error(`No games found for player ${id}.`);
  }
  const output = path.join(dataDir, 'players');
  fs.mkdirSync(output, { recursive: true });
  for (const [id, games] of histories) {
    games.sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
    fs.writeFileSync(
      path.join(output, `${id}.json`),
      `${JSON.stringify({ id, name: names.get(id).name, games }, null, 2)}\n`,
      'utf8',
    );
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
