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
  write(path.join(dataDir, 'players.json'), { players: [619393] });
  write(path.join(dataDir, 'teams.json'), [
    { name: 'FUNDAL ALCOBENDAS "A"', slug: 'alcobendas' },
    { name: 'OPONENTE', slug: 'oponente' },
  ]);
  const fbm = { id: 1, lastRound: -1 };
  write(path.join(dataDir, 'competitions.json'), {
    competitions: [
      {
        id: 'c1',
        phases: [
          {
            id: 'f1',
            groups: [
              { id: 'g1', fbm },
              { id: 'g2', fbm },
            ],
          },
          { id: 'f2', groups: [{ id: 'g1', fbm }] },
        ],
      },
      { id: 'c2', phases: [{ id: 'f1', groups: [{ id: 'g1', fbm }] }] },
    ],
  });
  write(path.join(dataDir, 'c1.json'), {
    phases: [
      {
        id: 'f1',
        groups: [
          { id: 'g1', fbm, rounds: [] },
          { id: 'g2', fbm, rounds: [] },
        ],
      },
      { id: 'f2', groups: [{ id: 'g1', fbm, rounds: [] }] },
    ],
    'pending-games': [],
  });
  write(path.join(dataDir, 'c2.json'), {
    phases: [{ id: 'f1', groups: [{ id: 'g1', fbm, rounds: [] }] }],
    'pending-games': [],
  });
  return { dataDir, scores, stats, config: { paths: { gamesScores: scores, gamesStats: stats } } };
}

function write(file, value) {
  fs.writeFileSync(file, JSON.stringify(value));
}

function place(
  f,
  id,
  { competition = 'c1', phase = 'f1', group = 'g1', round = 'j01', date = '2026-01-01T00:00:00Z' } = {},
  side = 'local',
) {
  const file = path.join(f.dataDir, `${competition}.json`);
  const tree = JSON.parse(fs.readFileSync(file, 'utf8'));
  const phaseData = tree.phases.find((item) => item.id === phase);
  const parent = phaseData.groups.find((item) => item.id === group);
  let roundData = parent.rounds.find((item) => item.id === round);
  if (!roundData) {
    roundData = { id: round, games: [] };
    parent.rounds.push(roundData);
  }
  if (!roundData.games.some((item) => item.id === id)) {
    roundData.games.push({
      id,
      date,
      home: { slug: side === 'local' ? 'alcobendas' : 'oponente' },
      away: { slug: side === 'local' ? 'oponente' : 'alcobendas' },
    });
  }
  write(file, tree);
}

function game(
  f,
  id,
  { side = 'local', playerId = 619393, photo = 'foto', points = 25, position, name = 'NOMBRE' } = {},
) {
  place(f, id, position, side);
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
    Nombre: name,
  });
  stats.estadisticas[`estadisticasequipo${side}`].push({
    componente_id: photo,
    dorsal: '47',
    milisegundos_jugados: 256335,
    quintetotitular: false,
    canasta1p: 0,
    tiro1p: 0,
    canasta2p: points,
    tiro2p: points + 1,
    canasta3p: 2,
    tiro3p: 3,
    rebotedefensivo: 4,
    reboteofensivo: 5,
    asistencias: 6,
    perdidas: 7,
    recuperaciones: 8,
    taponescometidos: 9,
    taponesrecibidos: 10,
    faltascometidas: 11,
    faltasrecibidas: 12,
    masMenos: -1,
    valoracion: -2,
  });
  write(path.join(f.scores, `${id}.json`), score);
  write(path.join(f.stats, `${id}.json`), stats);
  return { score, stats };
}

function result(f, id) {
  return JSON.parse(fs.readFileSync(path.join(f.dataDir, 'players', `${id}.json`), 'utf8'));
}

function expectedGame(slug, made) {
  return {
    slug,
    jersey: '47',
    msPlayed: 256335,
    starter: false,
    freeThrows: { made: 0, attempted: 0 },
    twoPointers: { made, attempted: made + 1 },
    threePointers: { made: 2, attempted: 3 },
    rebounds: { defensive: 4, offensive: 5 },
    assists: 6,
    turnovers: 7,
    steals: 8,
    blocks: { made: 9, received: 10 },
    fouls: { committed: 11, received: 12 },
    plusMinus: -1,
    efficiency: -2,
  };
}

test('builds player histories from both sides, including changed matching IDs', async (t) => {
  const f = fixture(t);
  write(path.join(f.dataDir, 'players.json'), { players: [619393, 501546] });
  game(f, 'BBB', { side: 'visitante', photo: 'other-photo', points: 6 });
  game(f, 'AAA', { photo: 'photo', points: 25 });
  game(f, 'CCC', { playerId: 501546 });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.deepEqual(result(f, '619393'), {
    id: 619393,
    name: 'No',
    games: [expectedGame('c1-f1-g1-j01-alcobendas-oponente', 25), expectedGame('c1-f1-g1-j01-oponente-alcobendas', 6)],
  });
  assert.equal(result(f, '501546').games[0].slug, 'c1-f1-g1-j01-alcobendas-oponente');
  assert.equal(result(f, '501546').id, 501546);
});

test('does not match string IDs from scores or overwrite existing histories', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  game(f, 'AAA', { playerId: '619393' });
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /No games found for player 619393/);
  assert.deepEqual(result(f, '619393'), previous);
});

test('rebuilds histories instead of appending or retaining removed games', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  game(f, 'BBB');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const unrelated = path.join(f.dataDir, 'players', '123.json');
  write(unrelated, { id: '123', games: [{ id: 'preserved' }] });
  fs.unlinkSync(path.join(f.scores, 'BBB.json'));
  fs.unlinkSync(path.join(f.stats, 'BBB.json'));
  game(f, 'AAA', { points: 10 });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.deepEqual(result(f, '619393').games, [expectedGame('c1-f1-g1-j01-alcobendas-oponente', 10)]);
  assert.deepEqual(JSON.parse(fs.readFileSync(unrelated, 'utf8')), { id: '123', games: [{ id: 'preserved' }] });
});

test('rejects missing or ambiguous matches without replacing existing player files', async (t) => {
  const f = fixture(t);
  const { score, stats } = game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  fs.unlinkSync(path.join(f.stats, 'AAA.json'));
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Missing score or stats/);
  assert.deepEqual(result(f, '619393'), previous);
  write(path.join(f.stats, 'AAA.json'), stats);
  fs.unlinkSync(path.join(f.scores, 'AAA.json'));
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Missing score or stats/);
  assert.deepEqual(result(f, '619393'), previous);
  write(path.join(f.scores, 'AAA.json'), score);
  stats.estadisticas.estadisticasequipolocal.push(stats.estadisticas.estadisticasequipolocal[0]);
  write(path.join(f.stats, 'AAA.json'), stats);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Cannot uniquely match/);
  assert.deepEqual(result(f, '619393'), previous);
});

test('rejects invalid player IDs, unknown teams and invalid statistics', async (t) => {
  const f = fixture(t);
  for (const players of [[619393, 619393], ['619393'], [0], [-1], [1.5], [Number.MAX_SAFE_INTEGER + 1], [null]]) {
    write(path.join(f.dataDir, 'players.json'), { players });
    await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Invalid player IDs/);
  }
  write(path.join(f.dataDir, 'players.json'), { players: [619393] });
  const { stats } = game(f, 'AAA');
  const treeFile = path.join(f.dataDir, 'c1.json');
  const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
  const away = tree.phases[0].groups[0].rounds[0].games[0].away;
  away.slug = 'unknown';
  write(treeFile, tree);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Team not found/);
  away.slug = 'oponente';
  write(treeFile, tree);
  stats.estadisticas.estadisticasequipolocal[0].milisegundos_jugados = 'invalid';
  write(path.join(f.stats, 'AAA.json'), stats);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Invalid player statistics/);
});

test('rejects missing statistics before overwriting histories', async (t) => {
  const f = fixture(t);
  const { stats } = game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  delete stats.estadisticas.estadisticasequipolocal[0].taponesrecibidos;
  write(path.join(f.stats, 'AAA.json'), stats);
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Invalid player statistics/);
  assert.deepEqual(result(f, '619393'), previous);
});

test('orders games by slug even when game IDs have a different order', async (t) => {
  const f = fixture(t);
  game(f, 'AAA', { position: { competition: 'c2', phase: 'f1', group: 'g1', round: 'j01' } });
  game(f, 'BBB', { position: { competition: 'c1', phase: 'f2', group: 'g1', round: 'j01' } });
  game(f, 'CCC', { position: { competition: 'c1', phase: 'f1', group: 'g2', round: 'j01' } });
  game(f, 'DDD', { position: { competition: 'c1', phase: 'f1', group: 'g1', round: 'j02' } });
  game(f, 'FFF');
  game(f, 'EEE', { side: 'visitante' });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const games = result(f, '619393').games;
  assert.deepEqual(
    games.map((item) => item.slug),
    [
      'c1-f1-g1-j01-alcobendas-oponente',
      'c1-f1-g1-j01-oponente-alcobendas',
      'c1-f1-g1-j02-alcobendas-oponente',
      'c1-f1-g2-j01-alcobendas-oponente',
      'c1-f2-g1-j01-alcobendas-oponente',
      'c2-f1-g1-j01-alcobendas-oponente',
    ],
  );
});

test('ignores pending games and unrelated downloads and skips games without downloads', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  place(f, 'BBB');
  place(f, 'not-a-hex-id');
  const treeFile = path.join(f.dataDir, 'c1.json');
  const tree = JSON.parse(fs.readFileSync(treeFile, 'utf8'));
  tree['pending-games'].push({ id: 'CCC', date: '2026-01-01T00:00:00Z' });
  write(treeFile, tree);
  write(path.join(f.scores, 'CCC.json'), { unrelated: true });
  write(path.join(f.stats, 'DDD.json'), { unrelated: true });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.deepEqual(
    result(f, '619393').games.map((item) => item.slug),
    ['c1-f1-g1-j01-alcobendas-oponente'],
  );
});

test('rejects duplicate game positions and missing trees without replacing histories', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  place(f, 'AAA', { competition: 'c2', phase: 'f1', group: 'g1', round: 'j01' });
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Duplicate game ID/);
  assert.deepEqual(result(f, '619393'), previous);
  fs.unlinkSync(path.join(f.dataDir, 'c2.json'));
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /Missing competition tree/);
  assert.deepEqual(result(f, '619393'), previous);
});

test('simplifies the most recent name and retains the first on a date tie', async (t) => {
  const f = fixture(t);
  game(f, 'AAA', {
    name: 'Otro Apellido, Primer Nombre',
    position: { date: '2026-01-01T10:00:00Z' },
  });
  game(f, 'BBB', {
    name: '  ÑATO   ÁLVAREZ, íÑIGO  JOSÉ ',
    position: { date: '2026-01-02T10:00:00Z' },
  });
  game(f, 'CCC', {
    name: 'DISTINTO, EMPATE',
    position: { date: '2026-01-02T10:00:00Z' },
  });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.equal(result(f, '619393').name, 'Na Al, In Jo');
  game(f, 'DDD', {
    name: 'NOMBRE',
    position: { date: '2026-01-03T10:00:00Z' },
  });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.equal(result(f, '619393').name, 'No');
});

test('simplifies name words and handles missing names as NOMBRE', async (t) => {
  const f = fixture(t);
  game(f, 'AAA', { name: 'Valderrama Pérez, Juanito' });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.equal(result(f, '619393').name, 'Va Pe, Ju');
  game(f, 'AAA', { name: null });
  await buildPlayers(f.config, { dataDir: f.dataDir });
  assert.equal(result(f, '619393').name, 'No');
});

test('fails before overwriting histories when any selected player has no games', async (t) => {
  const f = fixture(t);
  game(f, 'AAA');
  await buildPlayers(f.config, { dataDir: f.dataDir });
  const previous = result(f, '619393');
  write(path.join(f.dataDir, 'players.json'), { players: [619393, 999] });
  await assert.rejects(buildPlayers(f.config, { dataDir: f.dataDir }), /No games found for player 999/);
  assert.deepEqual(result(f, '619393'), previous);
  assert.equal(fs.existsSync(path.join(f.dataDir, 'players', '999.json')), false);
});
