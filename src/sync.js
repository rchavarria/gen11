#!/usr/bin/env node
/**
 * =============================================================================
 * README
 * =============================================================================
 *
 * PURPOSE
 * -------
 * Runs the whole data pipeline in one go, reusing the code of the individual
 * scripts (src/core/):
 *
 *   1. Requests the upcoming games (`DAYS` days), renewing the API key and
 *      retrying once if the API returns an error. Saves the raw response to
 *      <outputDir>/next-games/<YYYY-MM-DD>.json and consolidates upcoming
 *      games into the competition trees (src/data/<competitionId>.json),
 *      matching games by IdPartido. New games go to `pending-games` of the
 *      current season competition of their category; games of a category
 *      without competition are discarded and listed in the report.
 *   2. Manual step (outside this script): move the pending games to their
 *      round in the tree. Pending games are listed in the report.
 *   3. Downloads stats and score of every game (placed or pending) not
 *      downloaded yet (same rules as download-games.js).
 *   4. Rebuilds the calendar, game details and computed standings (build-data.js).
 *   5. Rebuilds src/data/games/<slug>.json for games with scores, including
 *      the play-by-play (score evolution is computed by the web from it).
 *   6. Rebuilds the selected player histories (build-players.js).
 *   7. Writes the report to <outputDir>/sync-reports/<YYYY-MM-DD>.md (an
 *      existing report of the same day is overwritten) and prints it.
 *
 * Requests are sent strictly sequentially, with a random pause between them
 * (shortWait() in src/core/wait.js). On any error the pipeline aborts
 * (exit code 1), but the report is still written with what was done so far.
 *
 * EXECUTION EXAMPLE
 * -----------------
 *   node src/sync.js        (or: npm run sync)
 * =============================================================================
 */

'use strict';

const { ApiClient } = require('./core/api-client');
const { loadConfig } = require('./core/config');
const { listGames, loadTeams, readCompetitionTrees, writeCompetitionTree } = require('./core/competitions');
const { fetchNextGamesRenewingKey, DAYS } = require('./core/next-games');
const download = require('./core/download');
const { buildCalendar, buildGameFiles, buildStandings } = require('./build-data');
const { buildPlayers } = require('./build-players');
const { buildReport, writeReport } = require('./core/report');

const SEPARATOR = '='.repeat(50);

function step(text) {
  console.log('');
  console.log(SEPARATOR);
  console.log(text);
  console.log(SEPARATOR);
}

function describe(competition, game) {
  return {
    competition: competition.id,
    id: game.id,
    date: game.date,
    home: game.home?.slug || game.home?.name || '',
    away: game.away?.slug || game.away?.name || '',
  };
}

async function run(config, result) {
  const client = new ApiClient(config);

  step(`1. Upcoming games (${DAYS} days)`);
  const {
    data: next,
    fileName,
    added,
    updated,
    discarded,
    unmatchedVenues,
    invalidDates,
    total,
    keyRenewed,
  } = await fetchNextGamesRenewingKey(
    client,
    { days: DAYS, date: result.startedAt },
    {
      onKeyRenewed: () => {
        result.keyRenewed = true;
      },
    },
  );
  result.keyRenewed = keyRenewed;
  result.invalidDates = invalidDates;
  result.discarded = discarded;
  console.log(`Games received: ${next.mispartidos.length} (saved to ${fileName})`);
  console.log(`Games added: ${added.length}`);
  console.log(`Games updated: ${updated.length}`);
  console.log(`Total games: ${total}`);
  for (const name of unmatchedVenues) {
    console.warn(`Venue not found in src/data/venues.json: "${name}"`);
  }
  for (const game of invalidDates) {
    console.warn(`New game skipped due to invalid date: ${game.id} (${game.fecha} ${game.hora})`);
  }
  for (const game of discarded) {
    console.warn(
      `New game discarded, no competition for "${game.category}": ${game.id} (${game.home} vs ${game.away})`,
    );
  }

  const trees = await readCompetitionTrees();
  const entries = listGames(trees, await loadTeams());
  const byCompetition = new Map(trees.map(({ competition }) => [competition.id, competition]));
  result.newGames = added.map(({ competition, game }) => describe(byCompetition.get(competition), game));
  result.pendingGames = entries
    .filter((entry) => entry.position === null)
    .map(({ competition, game }) => describe(competition, game));
  console.log(`Games pending placement: ${result.pendingGames.length}`);

  step('2. Download stats and scores');
  const labels = new Map(entries.map((entry) => [entry.game, entry.label]));
  try {
    // A request was just sent, so the first download waits first.
    const summary = await download.processGames(
      client,
      entries.map((entry) => entry.game),
      { requestsSent: 1 },
      { label: (game) => labels.get(game) },
    );
    result.downloaded = summary.downloadedGames;
    result.notPlayed = summary.notPlayedGames;
    for (const { competition, tree } of trees) await writeCompetitionTree(competition, tree);
    download.printSummary(summary, Date.now() - result.startedAt);
  } catch (err) {
    if (err.summary) {
      result.downloaded = err.summary.downloadedGames;
      result.notPlayed = err.summary.notPlayedGames;
    }
    throw err;
  }

  step('3. Calendar (build-data)');
  result.calendarCount = (await buildCalendar(config)).count;

  step('4. Game files');
  result.gameFilesCount = (await buildGameFiles(config)).count;

  step('5. Computed standings');
  await buildStandings();

  step('6. Player histories');
  await buildPlayers(config);
}

async function main() {
  const result = {
    startedAt: new Date(),
    finishedAt: null,
    error: null,
    keyRenewed: false,
    newGames: [],
    invalidDates: [],
    discarded: [],
    pendingGames: [],
    downloaded: [],
    notPlayed: [],
    calendarCount: null,
    gameFilesCount: null,
  };

  let config;
  try {
    config = loadConfig();
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  try {
    await run(config, result);
  } catch (err) {
    result.error = err.message;
    process.exitCode = 1;
    console.error(`Error: ${err.message}`);
  }

  result.finishedAt = new Date();
  const text = buildReport(result);
  console.log('');
  console.log(text);
  try {
    console.log(`Report saved: ${await writeReport(config, result.startedAt, text)}`);
  } catch (err) {
    console.error(`Cannot write the report: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
