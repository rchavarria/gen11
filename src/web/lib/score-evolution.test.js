import assert from 'node:assert/strict';
import { test } from 'vitest';
import { buildScoreEvolution, getElapsedMs, getTimelyScores } from './score-evolution.js';

const origin = { time: 0, score: 0, jersey: null };
const basket = (team, quarter, clock, homeScore, awayScore, jersey, type = 'two-point-made') => ({
  id: quarter * 1000 + homeScore + awayScore,
  quarter,
  clock,
  type,
  team,
  jersey,
  homeScore,
  awayScore,
});
// Most recent first, like the source.
const playByPlay = [
  basket('home', 1, '00:09:00.0', 4, 3, '05', 'free-throw-made'),
  basket('away', 1, '00:08:30.0', 4, 3, '7', 'three-point-made'),
  { id: 2, quarter: 1, clock: '00:09:10.0', type: 'assist', team: 'home', jersey: '8' },
  basket('home', 1, '00:09:00.0', 3, 0, '05', 'free-throw-made'),
  basket('home', 1, '00:09:27.0', 2, 0, '05'),
  { id: 1, quarter: 1, clock: '00:10:00.0', type: 'period-start', team: null, jersey: '' },
];
const build = (actions = playByPlay, periodCount = 4) =>
  buildScoreEvolution(actions, periodCount, 'Local', 'Visitante');

test('elapsed time is the period end minus the remaining clock, with 5 minute overtimes', () => {
  assert.equal(getElapsedMs({ quarter: 1, clock: '00:09:27.0' }), 33000);
  assert.equal(getElapsedMs({ quarter: 4, clock: '00:00:00.0' }), 40 * 60000);
  assert.equal(getElapsedMs({ quarter: 5, clock: '00:04:00.0' }), 41 * 60000);
  assert.equal(getElapsedMs({ quarter: 6, clock: '00:04:30.5' }), 2729500);
  for (const invalid of [{ quarter: 0, clock: '00:01:00.0' }, { quarter: 1, clock: 'invalid' }, { quarter: 1 }]) {
    assert.equal(getElapsedMs(invalid), null);
  }
});

test('timely scores keep made baskets per team, ordered by time and tied free throws by score', () => {
  const original = JSON.stringify(playByPlay);
  assert.deepEqual(getTimelyScores(playByPlay), {
    home: [
      origin,
      { time: 33000, score: 2, jersey: '05' },
      { time: 60000, score: 3, jersey: '05' },
      { time: 60000, score: 4, jersey: '05' },
    ],
    away: [origin, { time: 90000, score: 3, jersey: '7' }],
  });
  assert.equal(JSON.stringify(playByPlay), original);
});

test('baskets with an invalid time, team or score are skipped', () => {
  const actions = [
    basket('home', 1, 'invalid', 6, 0, '9'),
    basket('home', 0, '00:05:00.0', 6, 0, '9'),
    basket(null, 1, '00:05:00.0', 6, 0, '9'),
    { ...basket('home', 1, '00:05:00.0', 6, 0, '9'), homeScore: undefined },
    basket('home', 1, '00:09:27.0', 2, 0, '05'),
  ];
  assert.deepEqual(getTimelyScores(actions).home, [origin, { time: 33000, score: 2, jersey: '05' }]);
});

test('maps both teams to datasets', () => {
  const config = build();
  assert.equal(config.type, 'line');
  assert.deepEqual(config.data.datasets, [
    {
      label: 'Local',
      data: [
        { x: 0, y: 0, jersey: null },
        { x: 33000, y: 2, jersey: '05' },
        { x: 60000, y: 3, jersey: '05' },
        { x: 60000, y: 4, jersey: '05' },
      ],
      borderColor: 'rgb(255, 99, 132)',
      backgroundColor: 'rgba(255, 99, 132, 0.5)',
      fill: false,
      tension: 0.4,
    },
    {
      label: 'Visitante',
      data: [
        { x: 0, y: 0, jersey: null },
        { x: 90000, y: 3, jersey: '7' },
      ],
      borderColor: 'rgb(54, 162, 235)',
      backgroundColor: 'rgba(54, 162, 235, 0.5)',
      fill: false,
      tension: 0.4,
    },
  ]);
});

test('axes display minutes and integer points with a 40 minute minimum', () => {
  const { options } = buildScoreEvolution(playByPlay, undefined, 'Local', 'Visitante');
  assert.equal(options.responsive, true);
  assert.equal(options.maintainAspectRatio, false);
  assert.equal(options.scales.x.min, 0);
  assert.equal(options.scales.x.max, 40 * 60000);
  assert.equal(options.scales.x.ticks.callback(0), 0);
  assert.equal(options.scales.x.ticks.callback(600000), 10);
  assert.equal(options.scales.y.beginAtZero, true);
  assert.equal(options.scales.y.ticks.precision, 0);
});

test('extends the time axis to overtime ends using the period count or the latest basket', () => {
  for (const [actions, periodCount, expectedMinutes] of [
    [playByPlay, 5, 45],
    [playByPlay, 6, 50],
    [[basket('home', 6, '00:04:00.0', 2, 0, '05'), ...playByPlay], 4, 50],
    [[basket('away', 5, '00:00:00.0', 0, 2, '7'), ...playByPlay], 4, 45],
  ]) {
    assert.equal(build(actions, periodCount).options.scales.x.max, expectedMinutes * 60000);
  }
});

test('tooltips display elapsed mm:ss, club, accumulated score and jersey except at the origin', () => {
  const config = build();
  const { title, label } = config.options.plugins.tooltip.callbacks;
  assert.equal(title([{ parsed: { x: 33900 } }]), '00:33');
  assert.equal(title([{ parsed: { x: 2729500 } }]), '45:29');
  assert.equal(title([]), '');
  const dataset = config.data.datasets[0];
  assert.equal(label({ dataset, raw: dataset.data[1] }), 'Local: 2 puntos · Dorsal 05');
  assert.equal(label({ dataset, raw: dataset.data[0] }), 'Local: 0 puntos');
});

test('returns no chart without valid made baskets', () => {
  for (const actions of [undefined, [], [playByPlay[2], playByPlay[5]], [basket('home', 1, 'invalid', 2, 0, '5')]]) {
    assert.equal(buildScoreEvolution(actions, 4, 'Local', 'Visitante'), null);
  }
});

test('keeps the available team when only one side has baskets', () => {
  const homeOnly = playByPlay.filter((action) => action.team !== 'away');
  assert.deepEqual(build(homeOnly).data.datasets[1].data, [{ x: 0, y: 0, jersey: null }]);
  assert.equal(build(homeOnly).data.datasets[0].data.length, 4);
});
