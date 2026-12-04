import assert from 'node:assert/strict';
import { test } from 'vitest';
import { buildGameDetail, toPlayers } from './build-data.js';

const clubs = new Map([
  ['HOME CLUB', { slug: 'home' }],
  ['AWAY CLUB', { slug: 'away' }],
]);

const game = {
  slug: 'game',
  id: 'ABC',
  home: { slug: 'home', score: 0 },
  away: { slug: 'away', score: 0 },
};
const scoreData = { partido: { tanteo_local: '80', tanteo_visitante: '70' } };

const rawPlayer = {
  nombre: 'DOE, JOHN',
  dorsal: '5',
  quintetotitular: true,
  milisegundos_jugados: 1000,
  canasta1p: 1,
  tiro1p: 2,
  canasta2p: 3,
  tiro2p: 4,
  canasta3p: 5,
  tiro3p: 6,
  rebotedefensivo: 7,
  reboteofensivo: 8,
  asistencias: 9,
  perdidas: 10,
  recuperaciones: 11,
  taponescometidos: 12,
  taponesrecibidos: 13,
  faltascometidas: 14,
  faltasrecibidas: 15,
  masMenos: -3,
  valoracion: 16,
};

test('players are mapped to the renamed fields and the totals row is excluded', () => {
  const players = toPlayers([rawPlayer, { nombre: 'TOTALES', dorsal: '' }]);
  assert.deepEqual(players, [
    {
      id: null,
      jersey: '5',
      msPlayed: 1000,
      starter: true,
      freeThrows: { made: 1, attempted: 2 },
      twoPointers: { made: 3, attempted: 4 },
      threePointers: { made: 5, attempted: 6 },
      rebounds: { defensive: 7, offensive: 8 },
      assists: 9,
      turnovers: 10,
      steals: 11,
      blocks: { made: 12, received: 13 },
      fouls: { committed: 14, received: 15 },
      plusMinus: -3,
      efficiency: 16,
    },
  ]);
});

test('joins player IDs using the matching team roster and preserves statistics', () => {
  const score = {
    ...scoreData,
    EnVivoJugadoresOTT: {
      JugadoresEnVivoLocal: [{ IdJugador: 619393, IdJugadorFoto: 'home-photo' }],
      JugadoresEnVivoVisitante: [{ IdJugador: 501546, IdJugadorFoto: 'away-photo' }],
    },
  };
  const stats = {
    estadisticas: {
      estadisticasequipolocal: [{ ...rawPlayer, componente_id: 'home-photo' }, { nombre: 'TOTALES' }],
      estadisticasequipovisitante: [{ ...rawPlayer, componente_id: 'away-photo' }],
    },
  };
  const detail = buildGameDetail(game, clubs, score, stats);
  assert.equal(detail.home.players[0].id, 619393);
  assert.equal(detail.away.players[0].id, 501546);
  assert.deepEqual({ ...detail.home.players[0], id: null }, toPlayers([rawPlayer])[0]);
  assert.equal(detail.home.players.length, 1);
});

test('leaves invalid, ambiguous and cross-team identifiers unresolved', () => {
  const score = {
    ...scoreData,
    EnVivoJugadoresOTT: {
      JugadoresEnVivoLocal: [
        { IdJugador: -1, IdJugadorFoto: 'negative' },
        { IdJugador: 0, IdJugadorFoto: 'zero' },
        { IdJugador: 12, IdJugadorFoto: 'duplicate-photo' },
        { IdJugador: 13, IdJugadorFoto: 'duplicate-photo' },
        { IdJugador: 14, IdJugadorFoto: 'duplicate-id' },
        { IdJugador: 15, IdJugadorFoto: 'duplicate-stats' },
        { IdJugador: '16', IdJugadorFoto: 'string' },
        { IdJugadorFoto: 'missing-id' },
      ],
      JugadoresEnVivoVisitante: [
        { IdJugador: 14, IdJugadorFoto: 'other-side-duplicate-id' },
        { IdJugador: 17, IdJugadorFoto: 'other-side' },
      ],
    },
  };
  const keys = [
    'negative',
    'zero',
    'duplicate-photo',
    'duplicate-id',
    'duplicate-stats',
    'duplicate-stats',
    'string',
    'missing-id',
    'other-side',
    'missing',
  ];
  const stats = {
    estadisticas: {
      estadisticasequipolocal: keys.map((componente_id) => ({ ...rawPlayer, componente_id })),
      estadisticasequipovisitante: [],
    },
  };
  const detail = buildGameDetail(game, clubs, score, stats);
  assert.deepEqual(
    detail.home.players.map((player) => player.id),
    keys.map(() => null),
  );
  assert.deepEqual(detail.away.players, []);
});

test('game details add players per side only when stats are available', () => {
  const stats = {
    estadisticas: {
      estadisticasequipolocal: [rawPlayer],
      estadisticasequipovisitante: [{ ...rawPlayer, dorsal: '7' }, { nombre: 'TOTALES' }],
    },
  };
  const detail = buildGameDetail(game, clubs, scoreData, stats);
  assert.equal(detail.home.players.length, 1);
  assert.equal(detail.home.players[0].jersey, '5');
  assert.equal(detail.away.players.length, 1);
  assert.equal(detail.away.players[0].jersey, '7');

  const without = buildGameDetail(game, clubs, scoreData, null);
  assert.equal('players' in without.home, false);
  assert.equal('players' in without.away, false);
});
