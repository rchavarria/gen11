'use strict';

/**
 * Competitions: structure (src/data/competitions.json, maintained by hand) and
 * game trees (src/data/<competitionId>.json, maintained by sync).
 *
 * Game tree file:
 *   { "phases": [ { "id", "groups": [ { "id", "rounds": [ { "id", "games": [...] } ] } ] } ],
 *     "pending-games": [...] }
 * Every phase has at least one group. Games are identified by `id` (IdPartido).
 * Their slug is computed from their position in the tree.
 */

const fs = require('node:fs/promises');
const path = require('node:path');
const { writeJson } = require('./files');
const { isUtcIsoDateTime } = require('./dates');

const CURRENT_SEASON = 's67';
const DATA_DIR = path.join(__dirname, '..', 'data');
const COMPETITIONS_FILE = 'competitions.json';
const TEAMS_FILE = 'teams.json';
const PENDING = 'pending-games';

/** `fbm.lastRound` is -1 while unknown. */
function isValidFbm(fbm) {
  return Number.isInteger(fbm?.id) && fbm.id > 0 && Number.isInteger(fbm.lastRound) && fbm.lastRound >= -1;
}

const FBM_ERROR = 'needs an "fbm" object with a positive integer "id" and an integer "lastRound" (-1 or greater).';

function normalizeName(name) {
  return String(name || '')
    .trim()
    .toUpperCase();
}

async function readJsonFile(file) {
  const raw = await fs.readFile(file, 'utf8');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Invalid JSON in ${file}: ${err.message}`);
  }
}

/**
 * Reads src/data/competitions.json.
 * @param {string} [dataDir]
 * @returns {Promise<object[]>}
 */
async function readCompetitions(dataDir = DATA_DIR) {
  const file = path.join(dataDir, COMPETITIONS_FILE);
  const data = await readJsonFile(file);
  if (!Array.isArray(data?.competitions)) {
    throw new Error(`Invalid structure in ${file}: "competitions" array is missing.`);
  }
  for (const competition of data.competitions) {
    if (typeof competition?.id !== 'string' || !Array.isArray(competition.phases)) {
      throw new Error(`Invalid competition in ${file}: "id" and "phases" are required.`);
    }
    for (const phase of competition.phases) {
      if (!Array.isArray(phase?.groups) || phase.groups.length === 0) {
        throw new Error(`Invalid competition in ${file}: phase "${phase?.id}" needs at least one group.`);
      }
      for (const group of phase.groups) {
        const groupStandingsType = group?.standings?.type;
        if (groupStandingsType !== undefined && groupStandingsType !== 'manual') {
          throw new Error(
            `Invalid group in ${file}: "${phase.id}-${group?.id}" standings.type must be "manual" when specified.`,
          );
        }
        if (!isValidFbm(group?.fbm)) {
          throw new Error(`Invalid group in ${file}: "${competition.id}-${phase.id}-${group?.id}" ${FBM_ERROR}`);
        }
      }
    }
  }
  return data.competitions;
}

/**
 * Team lookup by team name (from src/data/teams.json).
 * @param {string} [dataDir]
 * @returns {Promise<Map<string, {slug: string}>>} normalized team name and slug index -> team
 */
async function loadTeams(dataDir = DATA_DIR) {
  const file = path.join(dataDir, TEAMS_FILE);
  const teams = await readJsonFile(file);
  if (!Array.isArray(teams)) throw new Error(`Invalid structure in ${file}: expected a teams array.`);
  const byName = new Map();
  for (const team of teams) {
    if (
      typeof team?.name !== 'string' ||
      !normalizeName(team.name) ||
      typeof team.slug !== 'string' ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(team.slug)
    ) {
      throw new Error(`Invalid team in ${file}: a non-empty name and a valid slug are required.`);
    }
    if (byName.has(`\0${team.slug}`)) throw new Error(`Duplicate team slug in ${file}: "${team.slug}".`);
    const name = normalizeName(team.name);
    if (byName.has(name)) throw new Error(`Duplicate team name in ${file}: "${team.name}".`);
    byName.set(`\0${team.slug}`, team);
    byName.set(name, team);
  }
  return byName;
}

/**
 * Returns an empty game tree with the phases and groups of the competition.
 * @param {object} competition
 */
function emptyTree(competition) {
  return {
    phases: competition.phases.map((phase) => ({
      id: phase.id,
      groups: phase.groups.map((group) => ({ id: group.id, fbm: { ...group.fbm }, rounds: [] })),
    })),
    [PENDING]: [],
  };
}

function competitionFile(dataDir, competitionId) {
  return path.join(dataDir, `${competitionId}.json`);
}

function* roundsOf(tree) {
  for (const phase of tree.phases) {
    for (const group of phase.groups) {
      for (const round of group.rounds) yield { round, position: { phase: phase.id, group: group.id } };
    }
  }
}

function validateTree(tree, competition, file) {
  const fail = (message) => {
    throw new Error(`Invalid structure in ${file}: ${message}`);
  };
  if (tree === null || typeof tree !== 'object' || !Array.isArray(tree.phases) || !Array.isArray(tree[PENDING])) {
    fail(`"phases" and "${PENDING}" arrays are required.`);
  }
  for (const phase of tree.phases) {
    const known = competition.phases.find((item) => item.id === phase?.id);
    if (!known) fail(`unknown phase "${phase?.id}".`);
    if (!Array.isArray(phase.groups) || phase.groups.length === 0) {
      fail(`phase "${phase.id}" needs at least one group.`);
    }
    for (const group of phase.groups) {
      if (!known.groups.some((item) => item.id === group?.id)) fail(`unknown group "${phase.id}-${group?.id}".`);
      if (!isValidFbm(group.fbm)) fail(`group "${phase.id}-${group.id}" ${FBM_ERROR}`);
      if (!Array.isArray(group.rounds)) fail(`group "${phase.id}-${group.id}" needs a "rounds" array.`);
    }
  }
  const games = [...tree[PENDING]];
  for (const { round, position } of roundsOf(tree)) {
    const where = [position.phase, position.group, round?.id].filter(Boolean).join('-');
    if (typeof round?.id !== 'string' || round.id === '' || !Array.isArray(round.games)) {
      fail(`round "${where}" needs an "id" and a "games" array.`);
    }
    games.push(...round.games);
  }
  if (games.some((game) => !game || !isUtcIsoDateTime(game.date))) {
    fail('invalid UTC date; use YYYY-MM-DDTHH:mm:ssZ.');
  }
}

/**
 * Reads the game tree of a competition. A missing file returns an empty tree.
 * @param {object} competition
 * @param {string} [dataDir]
 */
async function readCompetitionTree(competition, dataDir = DATA_DIR) {
  const file = competitionFile(dataDir, competition.id);
  let tree;
  try {
    tree = await readJsonFile(file);
  } catch (err) {
    if (err.code === 'ENOENT') return emptyTree(competition);
    throw err;
  }
  validateTree(tree, competition, file);
  return tree;
}

/**
 * Reads every competition with its game tree.
 * @param {string} [dataDir]
 * @returns {Promise<{competition: object, tree: object}[]>}
 */
async function readCompetitionTrees(dataDir = DATA_DIR) {
  const competitions = await readCompetitions(dataDir);
  return Promise.all(
    competitions.map(async (competition) => ({ competition, tree: await readCompetitionTree(competition, dataDir) })),
  );
}

/**
 * Writes the game tree of a competition to src/data/<competitionId>.json.
 * The `fbm` of every group is taken from the competition.
 */
async function writeCompetitionTree(competition, tree, dataDir = DATA_DIR) {
  const phases = tree.phases.map((phase) => {
    const known = competition.phases.find((item) => item.id === phase.id);
    const groups = phase.groups.map(({ id, fbm, rounds, ...rest }) => ({
      id,
      fbm: { ...(known?.groups.find((item) => item.id === id)?.fbm ?? fbm) },
      rounds,
      ...rest,
    }));
    return { ...phase, groups };
  });
  await writeJson(dataDir, path.basename(competitionFile(dataDir, competition.id)), { ...tree, phases });
}

/**
 * Games placed in rounds, with their position.
 * @returns {{game: object, position: {phase: string, group: string, round: string}}[]}
 */
function placedGames(tree) {
  const result = [];
  for (const { round, position } of roundsOf(tree)) {
    for (const game of round.games) result.push({ game, position: { ...position, round: round.id } });
  }
  return result;
}

/**
 * Every game of the tree: placed games and pending games.
 * @returns {object[]}
 */
function allGames(tree) {
  return [...placedGames(tree).map(({ game }) => game), ...tree[PENDING]];
}

/**
 * Team slug for a source team name.
 * @param {Map<string, {slug: string}>} teams
 * @param {string} sourceName
 * @returns {string|null}
 */
function teamSlug(teams, sourceName) {
  return teams.get(normalizeName(sourceName))?.slug ?? null;
}

function sideSlug(teams, side) {
  if (side?.slug) {
    return teams.get(`\0${side.slug}`)?.slug === side.slug ||
      [...teams.values()].some((team) => team.slug === side.slug)
      ? side.slug
      : null;
  }
  return teamSlug(teams, side?.name);
}

/**
 * Builds the slug of a placed game:
 * <competitionId>-<phaseId>-<groupId>-<roundId>-<homeTeamSlug>-<awayTeamSlug>.
 * Throws when a team is not in teams.json.
 */
function computeSlug(competitionId, position, game, teams) {
  const sides = [game.home, game.away].map((side) => {
    const slug = sideSlug(teams, side);
    if (!slug) {
      throw new Error(
        `Team not found in ${TEAMS_FILE}: "${side?.slug || side?.name || '(missing name)'}". Add the team with its source team name.`,
      );
    }
    return slug;
  });
  return [competitionId, position.phase, position.group, position.round, ...sides].filter(Boolean).join('-');
}

/**
 * Every game of every tree. Placed games carry their position; pending ones a
 * null position. `label` is the computed slug when the teams are known, or a
 * readable description otherwise.
 * @param {{competition: object, tree: object}[]} trees
 * @param {Map<string, {slug: string}>} teams
 * @returns {{competition: object, game: object, position: object|null, label: string}[]}
 */
function listGames(trees, teams) {
  const describe = (competition, game, suffix) =>
    `${competition.id} ${suffix}: ${game.home?.slug || game.home?.name || '?'} vs ${game.away?.slug || game.away?.name || '?'} (${game.id})`;
  const result = [];
  for (const { competition, tree } of trees) {
    for (const { game, position } of placedGames(tree)) {
      let label;
      try {
        label = computeSlug(competition.id, position, game, teams);
      } catch {
        label = describe(competition, game, [position.phase, position.group, position.round].filter(Boolean).join('-'));
      }
      result.push({ competition, game, position, label });
    }
    for (const game of tree[PENDING]) {
      result.push({ competition, game, position: null, label: describe(competition, game, 'pending') });
    }
  }
  return result;
}

/**
 * Compares games by UTC date; invalid or missing dates go last.
 */
function compareByDate(a, b) {
  const aDate = isUtcIsoDateTime(a.date);
  const bDate = isUtcIsoDateTime(b.date);
  if (aDate !== bDate) return aDate ? -1 : 1;
  return (a.date || '').localeCompare(b.date || '');
}

/**
 * Sorts the games of every round and the pending games by date.
 */
function sortTreeGames(tree) {
  for (const { round } of roundsOf(tree)) round.games.sort(compareByDate);
  tree[PENDING].sort(compareByDate);
}

module.exports = {
  CURRENT_SEASON,
  DATA_DIR,
  PENDING,
  normalizeName,
  readCompetitions,
  loadTeams,
  emptyTree,
  readCompetitionTree,
  readCompetitionTrees,
  writeCompetitionTree,
  placedGames,
  allGames,
  teamSlug,
  sideSlug,
  computeSlug,
  listGames,
  compareByDate,
  sortTreeGames,
};
