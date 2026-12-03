import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'vitest';
import { buildPlayers } from './build-players.js';

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gen11-players-'));
  t.onTestFinished(() => fs.rmSync(root, { recursive: true }));
  const dataDir = path.join(root, 'data');
  const scores = path.join(root, 'scores');
  const stats = path.join(root, 'stats');
  for (const dir of [dataDir, scores, stats]) fs.mkdirSync(dir);
  write(path.join(dataDir, 'players.json'), { players: ['619393', '501546', '999'] });
  write(path.join(dataDir, 'teams.json'), [
    { name: 'FUNDAL ALCOBENDAS "A"', slug: 'alcobendas' },
    { name: 'OPONENTE', slug: 'oponente' },
  ]);
  return { dataDir, scores, stats, config: { paths: { gamesScores: scores, gamesStats: stats } } };
}

function write(file, value) {
  fs.writeFileSync(file, JSON.stringify(value));
}

function game(f, id, { side = 'local', playerId = 619393, photo = 'foto', points = 25 } = {}) {
  const otherSide = side === 'local' ? 'visitante' : 'local';
  const score = {
    resultado: 'correcto',
    partido: { [side]: "FUNDAL ALCOBENDAS 'A'", [otherSide]: 'OPONENTE' },
    EnVivoJugadoresOTT: {
      JugadoresEnVivoLocal: [],
      JugadoresEnVivoVisitante: [],
    },
  };
  const stats = {
    resultado: 'correcto',
    estadisticas: { estadisticasequipolocal: [], estadisticasequipovisitante: [] },
  };
  score.EnVivoJugadoresOTT[side === 'local' ? 'JugadoresEnVivoLocal' : 'JugadoresEnVivoVisitante'].push({
    IdJugador: playerId,
    IdJugadorFoto: photo,
    Nombre: 'NOMBRE',
  });
  stats.estadisticas[`estadisticasequipo${side}`].push({
    componente_id: photo,
    dorsal: '47',
    tiempo_jugado: '33:52',
    puntos: points,
  });
  write(path.join(f.scores, `${id}.json`), score);
  write(path.join(f.stats, `${id}.json`), stats);
  return { score, stats };
}

function result(f, id) {
  return JSON.parse(fs.readFileSync(path.join(f.dataDir, 'players', `${id}.json`), 'utf8'));
}

test('builds player histories from both sides, including changed matching IDs and empty histories', async (t) => {
  const f = fixture(t);
  game(f, 'BBB', { side: 'visitante', photo: 'other-photo', points: 6 });
  game(f, 'AAA', { photo: 'photo', points: 25 });
  game(f, 'CCC', { playerId: 501546 });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.deepEqual(result(f, '619393'), {
    id: '619393',
    games: [
      { id: 'AAA', name: 'alcobendas-oponente', jersey: '47', minutes: '33:52', points: 25 },
      { id: 'BBB', name: 'oponente-alcobendas', jersey: '47', minutes: '33:52', points: 6 },
    ],
  });
  assert.equal(result(f, '501546').games[0].id, 'CCC');
  assert.deepEqual(result(f, '999'), { id: '999', games: [] });
});

test('rebuilds histories instead of appending or retaining removed games', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  game(f, 'BBB');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  fs.unlinkSync(path.join(f.scores, 'BBB.json'));
  fs.unlinkSync(path.join(f.stats, 'BBB.json'));
  game(f, 'AAA', { points: 10 });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.deepEqual(result(f, '619393').games, [
    { id: 'AAA', name: 'alcobendas-oponente', jersey: '47', minutes: '33:52', points: 10 },
  ]);
});

test('rejects missing or ambiguous matches without replacing existing player files', async (t) => {
  const f = fixture(t);
  const { stats } = game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  fs.unlinkSync(path.join(f.stats, 'AAA.json'));
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Missing score or stats/);
  assert.deepEqual(result(f, '619393'), previous);
  stats.estadisticas.estadisticasequipolocal.push(stats.estadisticas.estadisticasequipolocal[0]);
  write(path.join(f.stats, 'AAA.json'), stats);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Cannot uniquely match/);
  assert.deepEqual(result(f, '619393'), previous);
});

test('rejects invalid player IDs, unknown teams and invalid statistics', async (t) => {
  const f = fixture(t);
  write(path.join(f.dataDir, 'players.json'), { players: ['619393', '619393'] });
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Invalid player IDs/);
  write(path.join(f.dataDir, 'players.json'), { players: ['619393'] });
  const { score, stats } = game(f, 'AAA');
  score.partido.visitante = 'UNKNOWN';
  write(path.join(f.scores, 'AAA.json'), score);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Cannot uniquely resolve visitante team/);
  score.partido.visitante = 'OPONENTE';
  write(path.join(f.scores, 'AAA.json'), score);
  stats.estadisticas.estadisticasequipolocal[0].tiempo_jugado = 'invalid';
  write(path.join(f.stats, 'AAA.json'), stats);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Invalid player statistics/);
});
