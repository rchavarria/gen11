import { expect, test } from 'vitest';
import { findRounds, phaseGroupOptions, roundLabel, sortRounds, toCardGame } from './competitions.js';

const competition = {
  id: 's67-kdt-oro',
  category: 'Cadete Masculino',
  phases: [
    {
      id: 'f1',
      name: 'Primera fase',
      shortName: 'F1',
      groups: [
        { id: 'g1', name: 'Grupo 1', shortName: 'G1' },
        { id: 'g2', name: 'Grupo 2' },
      ],
    },
    { id: 'playoffs', name: 'Playoffs', groups: [{ id: 'g1', name: 'Grupo 1', shortName: 'G1' }] },
  ],
};

test('creates a selectable option for each phase and group', () => {
  expect(phaseGroupOptions(competition)).toEqual([
    { id: 'f1:g1', phaseId: 'f1', groupId: 'g1', label: 'Primera fase · Grupo 1', shortLabel: 'F1·G1' },
    { id: 'f1:g2', phaseId: 'f1', groupId: 'g2', label: 'Primera fase · Grupo 2', shortLabel: 'F1·Grupo 2' },
    { id: 'playoffs:g1', phaseId: 'playoffs', groupId: 'g1', label: 'Playoffs · Grupo 1', shortLabel: 'Playoffs·G1' },
  ]);
});

test('finds rounds in the selected phase and group', () => {
  const tree = {
    phases: [
      { id: 'f1', groups: [{ id: 'g1', rounds: [{ id: 'j01' }] }] },
      { id: 'playoffs', groups: [{ id: 'g1', rounds: [{ id: 'j1' }] }] },
    ],
  };
  expect(findRounds(tree, 'f1', 'g1')).toEqual([{ id: 'j01' }]);
  expect(findRounds(tree, 'f1', null)).toEqual([]);
  expect(findRounds(tree, 'playoffs', 'g1')).toEqual([{ id: 'j1' }]);
  expect(findRounds(tree, 'missing', null)).toEqual([]);
});

test('orders rounds alphabetically by id and games chronologically without mutating the tree', () => {
  const rounds = [
    { id: 'j01', games: [{ id: 'later-round', date: '2026-10-10T09:00:00Z' }] },
    { id: 'j03', games: [] },
    {
      id: 'j02',
      games: [
        { id: 'afternoon', date: '2026-10-03T15:00:00Z' },
        { id: 'morning', date: '2026-10-03T09:00:00Z' },
      ],
    },
    { id: 'j10', games: [{ id: 'earlier-match', date: '2026-09-01T09:00:00Z' }] },
  ];

  const sorted = sortRounds(rounds);
  expect(sorted.map((round) => round.id)).toEqual(['j01', 'j02', 'j03', 'j10']);
  expect(sorted[1].games.map((game) => game.id)).toEqual(['morning', 'afternoon']);
  expect(rounds.map((round) => round.id)).toEqual(['j01', 'j03', 'j02', 'j10']);
  expect(rounds[2].games.map((game) => game.id)).toEqual(['afternoon', 'morning']);
});

test.each([
  ['j1', 'J01'],
  ['j05', 'J05'],
  ['j10', 'J10'],
])('abbreviates round %s as %s', (id, label) => {
  expect(roundLabel(id, true)).toBe(label);
});

test.each([
  ['j01', 'Jornada 1'],
  ['jornada-12', 'Jornada 12'],
  ['playoff-final', 'playoff-final'],
])('labels round %s as %s', (id, label) => {
  expect(roundLabel(id)).toBe(label);
});

test('adapts a tree game to a GameCard game with the canonical slug', () => {
  const game = toCardGame(
    {
      date: '2026-09-19T16:00:00Z',
      venue: 'valdebebas',
      home: { slug: 'real-madrid', score: 107 },
      away: { slug: 'sba', score: 51 },
    },
    { competition, phaseId: 'f1', groupId: 'g1', roundId: 'j01' },
  );
  expect(game).toMatchObject({
    slug: 's67-kdt-oro-f1-g1-j01-real-madrid-sba',
    date: new Date('2026-09-19T16:00:00Z'),
    category: 'Cadete Masculino',
    played: true,
    home: { club: 'real-madrid', score: 107 },
    away: { club: 'sba', score: 51 },
  });
});
