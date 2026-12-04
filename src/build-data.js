'use strict';

/**
 * Builds the web calendar, per-game files and computed standings.
 * It makes no API requests.
 *
 * - Games come from the competition trees (src/data/<competitionId>.json),
 *   whose structure is described in src/data/competitions.json. Only games
 *   placed in a round are used; `pending-games` are ignored.
 * - Slugs are computed from the position of each game in the tree:
 *   <competitionId>-<phaseId>-<groupId>-<roundId>-<homeTeam>-<awayTeam>.
 * - The category is the one of the competition.
 * - Scores and played status come from score files (<id>.json), matched by game id.
 *   Standings use the scores stored in the competition trees instead.
 * - Team slugs come from src/data/teams.json (maintained by hand).
 *   The web resolves team names and logos from that file.
 *
 * The calendar only includes whitelisted fields (no ids). Per-game files keep
 * game fields, including ids but excluding source team names and internal
 * download flags, and add scores, period scores and the play-by-play
 * (see docs/play-by-play.md). The web derives the score evolution from it.
 *
 * Usage: node src/build-data.js
 */

const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('./core/config');
const { writeJson } = require('./core/files');
const { isValidGame } = require('./core/games');
const { calculateStandings } = require('./core/standings');
const { getPlayByPlay } = require('./core/play-by-play');
const { toPlayer } = require('./core/player-stats');
const {
  DATA_DIR,
  computeSlug,
  loadTeams,
  placedGames,
  readCompetitionTrees,
  sideSlug,
} = require('./core/competitions');

const TEAMS_FILE = 'src/data/teams.json';

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function listJsonFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return listJsonFiles(full);
      return entry.name.endsWith('.json') ? [full] : [];
    })
    .sort();
}

/**
 * Indexes files (<id>.json) in a directory by game id.
 * @returns {Map<string, string>} id -> file path
 */
function indexFilesById(dir) {
  const index = new Map();
  for (const file of listJsonFiles(dir)) {
    const match = path.basename(file, '.json').match(/(?:^|-)([0-9A-F]+)$/);
    if (match) index.set(match[1], file);
  }
  return index;
}

/**
 * Reads the placed games of every competition as flat games with their
 * computed slug and the competition category.
 * @param {string} dataDir
 * @returns {Promise<{games: object[], skipped: string[], teams: Map<string, object>}>}
 */
async function loadGames(dataDir) {
  const trees = await readCompetitionTrees(dataDir);
  const teams = await loadTeams(dataDir);
  const games = [];
  const skipped = [];
  for (const { competition, tree } of trees) {
    for (const { game, position } of placedGames(tree)) {
      const slug = computeSlug(competition.id, position, game, teams);
      if (!isValidGame(game)) {
        skipped.push(slug);
        continue;
      }
      games.push({ slug, venue: game.venue, ...game, category: competition.category });
    }
  }
  return { games, skipped, teams };
}

function toScore(value) {
  const number = Number.parseInt(value, 10);
  return Number.isFinite(number) ? number : null;
}

function buildSide(teams, side, score) {
  const slug = sideSlug(teams, side);
  if (!slug) {
    throw new Error(
      `Team not found in ${TEAMS_FILE}: "${side?.slug || side?.name || '(missing name)'}". Add the team with its source team name.`,
    );
  }
  return {
    club: slug,
    score,
  };
}

function fromDatedGame(game, teams, scoreFile) {
  const match = scoreFile ? readJson(scoreFile).partido || {} : {};
  const home = toScore(match.tanteo_local);
  const away = toScore(match.tanteo_visitante);
  return {
    slug: game.slug,
    date: game.date,
    venue: game.venue || '',
    category: (game.category || '').trim(),
    played: match.estado_partido === 'FINALIZADO' || (home !== null && away !== null),
    home: buildSide(teams, game.home, home),
    away: buildSide(teams, game.away, away),
  };
}

/**
 * Matches each stats row's componente_id to IdJugadorFoto in the same team's
 * scores roster, then uses its IdJugador as the player's ID across games.
 * The match must be unique in both lists, and the ID must be positive and unique
 * across both rosters; otherwise it is null.
 *
 * 1. Stats rows include a row for each user, this function takes its `componente_id`
 * 2. Matches it to the `IdJugadorFoto` in the same team's roster, on Scores file
 * 3. If the match is unique, it takes the `IdJugador` from the roster and uses it as the player's ID
 */
function toPlayers(list, roster = [], idCounts = new Map()) {
  // The source appends a "TOTALES" row (empty jersey, no player id) to each team, remove this line
  const players = (list || []).filter((raw) => raw.nombre !== 'TOTALES');

  // count occurrences of each componente_id to detect duplicates (e.g. same player in both teams)
  const componentCounts = new Map();
  for (const raw of players) {
    if (typeof raw.componente_id === 'string' && raw.componente_id) {
      componentCounts.set(raw.componente_id, (componentCounts.get(raw.componente_id) || 0) + 1);
    }
  }

  // extend each player with its resolved IdJugador (or null if not found or duplicated)
  return players.map((raw) => {
    const matches =
      typeof raw.componente_id === 'string' && raw.componente_id && componentCounts.get(raw.componente_id) === 1
        ? roster.filter((player) => player?.IdJugadorFoto === raw.componente_id)
        : [];
    const playerId = matches.length === 1 ? matches[0].IdJugador : null;
    const valid = Number.isSafeInteger(playerId) && playerId > 0 && idCounts.get(playerId) === 1;
    return { id: valid ? playerId : null, ...toPlayer(raw) };
  });
}

function buildGameDetail(game, teams, scoreData, statsData) {
  const match = scoreData?.partido || {};
  const homeScore = toScore(match.tanteo_local);
  const awayScore = toScore(match.tanteo_visitante);
  if (homeScore === null || awayScore === null) return null;

  const { home: homeSource, away: awaySource, downloaded, scored, ...metadata } = game;
  const home = buildSide(teams, homeSource, homeScore);
  const away = buildSide(teams, awaySource, awayScore);
  const periods = [...(match.periodos || [])].sort((a, b) => a.periodo - b.periodo);

  const stats = statsData?.estadisticas;
  const roster = scoreData?.EnVivoJugadoresOTT;
  const localPlayers = Array.isArray(roster?.JugadoresEnVivoLocal) ? roster.JugadoresEnVivoLocal : [];
  const visitorPlayers = Array.isArray(roster?.JugadoresEnVivoVisitante) ? roster.JugadoresEnVivoVisitante : [];
  // count occurrences of each IdJugador to detect duplicates (e.g. same player in both teams), unknown players with weird IDs
  const idCounts = new Map();
  for (const player of [...localPlayers, ...visitorPlayers]) {
    const id = player?.IdJugador;
    if (Number.isSafeInteger(id) && id > 0) idCounts.set(id, (idCounts.get(id) || 0) + 1);
  }

  const homePlayers = stats && toPlayers(stats.estadisticasequipolocal, localPlayers, idCounts);
  const awayPlayers = stats && toPlayers(stats.estadisticasequipovisitante, visitorPlayers, idCounts);

  // Warn if any player could not be resolved to a unique player ID
  if (stats) {
    const unresolved = [...homePlayers, ...awayPlayers].filter((player) => player.id === null).length;
    if (unresolved) console.warn(`Cannot resolve ${unresolved} player ID(s) for ${game.slug}.`);
  }

  let playByPlay;
  try {
    playByPlay = getPlayByPlay(scoreData);
  } catch (err) {
    playByPlay = [];
    console.warn(`Cannot build play-by-play for ${game.slug}: ${err.message}`);
  }
  return {
    ...metadata,
    home: {
      slug: home.club,
      score: home.score,
      quarterScores: periods.map((period) => toScore(period.tanteo_periodo_local)),
      ...(stats && { players: homePlayers }),
    },
    away: {
      slug: away.club,
      score: away.score,
      quarterScores: periods.map((period) => toScore(period.tanteo_periodo_visitante)),
      ...(stats && { players: awayPlayers }),
    },
    playByPlay,
  };
}

async function buildGameFiles(config, { dataDir = DATA_DIR } = {}) {
  const { games, teams } = await loadGames(dataDir);
  const scoreIndex = indexFilesById(config.paths.gamesScores);
  const statsIndex = indexFilesById(config.paths.gamesStats);
  const gamesDir = path.join(dataDir, 'games');
  const slugs = [];

  fs.mkdirSync(gamesDir, { recursive: true });
  for (const game of games) {
    const scoreFile = scoreIndex.get(game.id);
    if (!scoreFile) continue;
    const statsFile = statsIndex.get(game.id);
    const detail = buildGameDetail(game, teams, readJson(scoreFile), statsFile ? readJson(statsFile) : null);
    if (!detail) continue;
    fs.writeFileSync(path.join(gamesDir, `${game.slug}.json`), `${JSON.stringify(detail, null, 2)}\n`, 'utf8');
    slugs.push(game.slug);
  }

  console.log(`${slugs.length} game files written to ${path.relative(process.cwd(), gamesDir)}`);
  return { count: slugs.length, slugs };
}

async function buildCalendar(config, { dataDir = DATA_DIR } = {}) {
  const { games, skipped, teams } = await loadGames(dataDir);
  const scoreIndex = indexFilesById(config.paths.gamesScores);
  const calendarFile = path.join(dataDir, 'calendar.json');

  const calendar = games.map((game) => fromDatedGame(game, teams, scoreIndex.get(game.id)));

  calendar.sort((a, b) => a.date.localeCompare(b.date));

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(calendarFile, `${JSON.stringify(calendar, null, 2)}\n`, 'utf8');

  console.log(`${calendar.length} games written to ${path.relative(process.cwd(), calendarFile)}`);
  if (skipped.length > 0) {
    console.warn(`\n${skipped.length} game(s) skipped (invalid id):`);
    for (const slug of skipped) console.warn(`  - ${slug}`);
  }
  return { count: calendar.length, skipped };
}

function readStandings(file) {
  let data;
  try {
    data = readJson(file);
  } catch (err) {
    if (err.code === 'ENOENT') return { competitions: [] };
    throw err;
  }
  if (!Array.isArray(data?.competitions)) {
    throw new Error(`Invalid structure in ${file}: "competitions" array is missing.`);
  }
  return data;
}

function findOrAddById(items, id) {
  const existing = items.find((item) => item.id === id);
  if (existing) return existing;
  const entry = { id };
  items.push(entry);
  return entry;
}

async function buildStandings({ dataDir = DATA_DIR } = {}) {
  const fileName = 'standings.json';
  const file = path.join(dataDir, fileName);
  let data;

  for (const { competition, tree } of await readCompetitionTrees(dataDir)) {
    for (const phase of tree.phases) {
      const competitionPhase = competition.phases.find(({ id }) => id === phase.id);
      const rules = competitionPhase?.standings;
      if (rules?.type !== 'computed') continue;

      for (const { id, rounds } of phase.groups) {
        const groupConfig = competitionPhase.groups.find((group) => group.id === id);
        if (groupConfig?.standings?.type === 'manual') continue;

        data ??= readStandings(file);
        const outputCompetition = findOrAddById(data.competitions, competition.id);
        outputCompetition.phases ??= [];
        const outputPhase = findOrAddById(outputCompetition.phases, phase.id);
        outputPhase.groups ??= [];
        const outputGroup = findOrAddById(outputPhase.groups, id);
        outputGroup.standings = calculateStandings(rules, rounds);
      }
    }
  }

  if (data) {
    await writeJson(dataDir, fileName, data);
    console.log(`Computed standings updated in ${path.relative(process.cwd(), file)}`);
  }
}

module.exports = {
  toPlayers,
  buildSide,
  fromDatedGame,
  buildGameDetail,
  buildGameFiles,
  buildCalendar,
  buildStandings,
};

if (require.main === module) {
  Promise.resolve()
    .then(async () => {
      const config = loadConfig();
      await buildCalendar(config);
      await buildGameFiles(config);
      await buildStandings();
    })
    .catch((err) => {
      console.error(err.message);
      process.exitCode = 1;
    });
}
