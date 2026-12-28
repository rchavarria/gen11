import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

const syncPath = fileURLToPath(new URL('./sync.js', import.meta.url));
const script = `
  const Module = require('node:module');
  const originalLoad = Module._load;
  const config = {};
  const events = [];
  const modules = {
    './core/api-client': { ApiClient: class {} },
    './core/config': { loadConfig: () => config },
    './core/competitions': {
      listGames: () => [],
      loadTeams: async () => [],
      readCompetitionTrees: async () => [],
    },
    './core/next-games': {
      DAYS: 7,
      fetchNextGamesRenewingKey: async () => ({
        data: { mispartidos: [] }, added: [], updated: [], discarded: [],
        unmatchedVenues: [], invalidDates: [], total: 0,
      }),
    },
    './core/download': {
      processGames: async () => ({ downloadedGames: [], notPlayedGames: [] }),
      printSummary: () => {},
    },
    './build-data': {
      buildCalendar: async () => ({ count: 0 }),
      buildGameFiles: async () => ({ count: 0 }),
      buildStandings: async () => { events.push('standings'); },
    },
    './build-players': {
      buildPlayers: async (received) => {
        if (received !== config) throw new Error('wrong config');
        events.push('players');
        await new Promise((resolve) => setTimeout(resolve, 10));
        if (process.argv[2] === 'fail') throw new Error('player generation failed');
        events.push('players complete');
      },
    },
    './core/report': {
      buildReport: (result) => {
        events.push('report');
        return JSON.stringify({ events, error: result.error });
      },
      writeReport: async () => 'report.md',
    },
  };
  Module._load = function(request, parent, ...args) {
    if (parent?.filename === process.argv[1] && Object.hasOwn(modules, request)) return modules[request];
    return originalLoad.call(this, request, parent, ...args);
  };
  require(process.argv[1]);
`;

test('sync awaits player histories after standings before writing the report', () => {
  const result = spawnSync(process.execPath, ['-e', script, syncPath], { encoding: 'utf8' });
  expect(result.status).toBe(0);
  expect(result.stdout).toContain('"events":["standings","players","players complete","report"]');
});

test('sync reports player generation errors and exits unsuccessfully', () => {
  const result = spawnSync(process.execPath, ['-e', script, syncPath, 'fail'], { encoding: 'utf8' });
  expect(result.status).toBe(1);
  expect(result.stdout).toContain('"events":["standings","players","report"],"error":"player generation failed"');
  expect(result.stderr).toContain('Error: player generation failed');
});
