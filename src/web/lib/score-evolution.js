import { getMadeBaskets } from './play-by-play.js';

const MINUTE_MS = 60 * 1000;
const REGULAR_PERIODS = 4;
const PERIOD_MS = 10 * MINUTE_MS;
const REGULAR_MS = REGULAR_PERIODS * PERIOD_MS;
const OVERTIME_MS = 5 * MINUTE_MS;

/** ms elapsed at the end of `quarter`: 10 minutes per quarter, 5 per overtime. */
function getPeriodEndMs(quarter) {
  if (quarter <= REGULAR_PERIODS) return quarter * PERIOD_MS;
  return REGULAR_MS + (quarter - REGULAR_PERIODS) * OVERTIME_MS;
}

/** Game time in ms of an action: end of its period minus the remaining `clock` ("HH:MM:SS.d"). */
export function getElapsedMs({ quarter, clock }) {
  if (!Number.isInteger(quarter) || quarter < 1) return null;
  const match = typeof clock === 'string' && /^(\d+):(\d{2}):(\d{2})(?:\.(\d))?$/.exec(clock);
  if (!match) return null;
  const [, hours, minutes, seconds, tenths = '0'] = match;
  const remaining = (Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)) * 1000 + Number(tenths) * 100;
  return getPeriodEndMs(quarter) - remaining;
}

/**
 * Score evolution of each team from the made baskets of the play-by-play.
 * Baskets without a valid time, team or score are skipped.
 * @returns {{home: object[], away: object[]}} points `{ time, score, jersey }`, starting at 0
 */
export function getTimelyScores(playByPlay) {
  const baskets = getMadeBaskets(playByPlay)
    .map((action) => ({ ...action, time: getElapsedMs(action) }))
    .filter(
      ({ time, team, homeScore, awayScore }) =>
        time !== null &&
        (team === 'home' || team === 'away') &&
        Number.isFinite(homeScore) &&
        Number.isFinite(awayScore),
    )
    // Ascending by time; ties (e.g. free throws) ordered by total score.
    .sort((a, b) => a.time - b.time || a.homeScore + a.awayScore - (b.homeScore + b.awayScore));

  const home = [{ time: 0, score: 0, jersey: null }];
  const away = [{ time: 0, score: 0, jersey: null }];
  for (const { time, team, homeScore, awayScore, jersey } of baskets) {
    const isHome = team === 'home';
    (isHome ? home : away).push({ time, score: isHome ? homeScore : awayScore, jersey });
  }
  return { home, away };
}

function formatElapsed(time) {
  const seconds = Math.floor(time / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function buildDataset(points, name, color) {
  return {
    label: name,
    data: points.map(({ time, score, jersey }) => ({ x: time, y: score, jersey })),
    borderColor: `rgb(${color})`,
    backgroundColor: `rgba(${color}, 0.5)`,
    fill: false,
    tension: 0.4,
  };
}

/**
 * Chart.js config of the score evolution, or null when there are no baskets.
 * @param {object[]} playByPlay
 * @param {number} periodCount periods played (overtimes extend the time axis)
 */
export function buildScoreEvolution(playByPlay, periodCount, homeName, awayName) {
  const { home, away } = getTimelyScores(playByPlay);
  if (home.length === 1 && away.length === 1) return null;

  const datasets = [buildDataset(home, homeName, '255, 99, 132'), buildDataset(away, awayName, '54, 162, 235')];
  const periodEnd = getPeriodEndMs(Math.max(REGULAR_PERIODS, periodCount || 0));
  const lastTime = datasets.reduce(
    (max, dataset) => dataset.data.reduce((time, point) => Math.max(time, point.x), max),
    REGULAR_MS,
  );
  const maxTime = Math.max(periodEnd, REGULAR_MS + Math.ceil((lastTime - REGULAR_MS) / OVERTIME_MS) * OVERTIME_MS);

  return {
    type: 'line',
    data: { datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: true },
        tooltip: {
          callbacks: {
            title: (items) => (items.length ? formatElapsed(items[0].parsed.x) : ''),
            label: ({ dataset, raw }) =>
              `${dataset.label}: ${raw.y} puntos${raw.jersey == null ? '' : ` · Dorsal ${raw.jersey}`}`,
          },
        },
      },
      scales: {
        x: {
          type: 'linear',
          min: 0,
          max: maxTime,
          title: { display: true, text: 'Tiempo (min)' },
          ticks: {
            stepSize: 5 * MINUTE_MS,
            callback: (value) => value / MINUTE_MS,
          },
        },
        y: {
          beginAtZero: true,
          title: { display: true, text: 'Puntos' },
          ticks: { precision: 0 },
        },
      },
    },
  };
}
