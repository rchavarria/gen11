// @vitest-environment jsdom

import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import PlayerPage from './PlayerPage.jsx';

const { player, detail } = vi.hoisted(() => {
  const stats = {
    jersey: '47',
    msPlayed: 600000,
    freeThrows: { made: 1, attempted: 2 },
    twoPointers: { made: 2, attempted: 4 },
    threePointers: { made: 1, attempted: 2 },
    rebounds: { defensive: 2, offensive: 1 },
    assists: 2,
    plusMinus: -2,
    fouls: { committed: 1, received: 4 },
    efficiency: 8,
  };
  return {
    player: {
      id: 619393,
      name: 'He Ma, Al',
      games: [
        { ...stats, slug: 's67-jnr-oro-f1-g1-j01-sbajnr-alcobendas' },
        { ...stats, slug: 'missing-game', plusMinus: 4, fouls: { committed: 4, received: 2 } },
      ],
    },
    detail: {
      date: '2026-09-20T10:30:00Z',
      category: 'Júnior',
      home: { slug: 'opponent', players: [] },
      away: { slug: 'team', players: [{ id: 619393 }] },
    },
  };
});

vi.mock('../../data/players/619393.json', () => ({ default: player }));
vi.mock('../../data/games/s67-jnr-oro-f1-g1-j01-sbajnr-alcobendas.json', () => ({ default: detail }));
vi.mock('../../data/competitions.json', () => ({
  default: {
    competitions: [
      { id: 's67-jnr-oro', season: 's67', category: 'Júnior' },
      { id: 's56-kdt-oro', season: 's56', category: 'Cadete' },
    ],
  },
}));
vi.mock('../../data/teams.json', () => ({
  default: [
    { slug: 'opponent', name: 'Rival de prueba' },
    { slug: 'team', name: 'Equipo' },
  ],
}));

beforeEach(() => {
  detail.home.players = [];
  detail.away.players = [{ id: 619393 }];
});

function renderPage(id = '619393', search = '') {
  return render(
    <MemoryRouter initialEntries={[`/player/${id}${search}`]}>
      <Routes>
        <Route path="/player/:id" element={<PlayerPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

test('shows summary and linked games, including games without details', async () => {
  renderPage();
  expect(await screen.findByRole('heading', { name: 'He Ma, Al' })).toBeInTheDocument();
  const summary = screen.getByRole('region', { name: 'Resumen' });
  expect(within(summary).getByText('2 partidos registrados')).toBeInTheDocument();
  expect([...summary.querySelectorAll('dt')].map((label) => label.textContent)).toEqual([
    'Puntos',
    'Minutos',
    'Más/menos',
    'Valoración',
    'Tiros libres',
    'Tiros de 2',
    'Triples',
    'Faltas (com. / rec.)',
  ]);
  expect(screen.getByRole('heading', { name: 'He Ma, Al' }).parentElement).not.toHaveTextContent('partidos');
  expect(within(summary).getByText('Puntos').nextElementSibling).toHaveTextContent('8');
  expect(within(summary).getByText('Más/menos').nextElementSibling).toHaveTextContent('1');
  expect(within(summary).getByText('Faltas (com. / rec.)').nextElementSibling).toHaveTextContent('2,5 / 3');
  expect(within(summary).getByText('10:00')).toBeInTheDocument();
  expect(within(summary).getAllByText('50 %')).toHaveLength(3);
  const rows = within(screen.getByRole('table')).getAllByRole('row');
  expect(rows).toHaveLength(3);
  expect(
    within(rows[0])
      .getAllByRole('columnheader')
      .map((header) => header.textContent),
  ).toEqual(['Fecha', 'Rival', 'Min', 'Pts']);
  expect(within(rows[1]).getByRole('rowheader')).toHaveTextContent(/^20 sep 2026$/);
  expect(within(rows[1]).getByRole('link', { name: 'Rival de prueba' })).toHaveAttribute(
    'href',
    '/game/s67-jnr-oro-f1-g1-j01-sbajnr-alcobendas',
  );
  expect(within(rows[1]).getAllByRole('cell')).toHaveLength(3);
  expect(within(rows[1]).getByText('Rival de prueba')).toBeInTheDocument();
  expect(within(rows[1]).getByText('8')).toBeInTheDocument();
  expect(within(rows[2]).getByText('Desconocido')).toBeInTheDocument();
  expect(within(rows[2]).queryByRole('link')).not.toBeInTheDocument();
});

test('does not guess the opponent when both teams contain the player', async () => {
  detail.home.players = [{ id: 619393 }];
  renderPage();
  await screen.findByRole('heading', { name: 'He Ma, Al' });
  expect(screen.getAllByText('Desconocido')).toHaveLength(2);
});

test('calculates shooting percentages from total attempts and handles no attempts', async () => {
  const first = player.games[0];
  const second = player.games[1];
  const firstThrees = first.threePointers;
  const secondThrees = second.threePointers;
  const secondFreeThrows = second.freeThrows;
  first.threePointers = { made: 0, attempted: 0 };
  second.threePointers = { made: 0, attempted: 0 };
  second.freeThrows = { made: 1, attempted: 8 };
  try {
    renderPage();
    await screen.findByRole('heading', { name: 'He Ma, Al' });
    expect(screen.getByText('Tiros libres').nextElementSibling).toHaveTextContent('20 %');
    expect(screen.getByText('Triples').nextElementSibling).toHaveTextContent('–');
  } finally {
    first.threePointers = firstThrees;
    second.threePointers = secondThrees;
    second.freeThrows = secondFreeThrows;
  }
});

test('filters summary and games by season and competition', async () => {
  player.games.push({
    ...player.games[0],
    slug: 's56-kdt-oro-f1-g1-j01-a-b',
    efficiency: 2,
    plusMinus: -8,
    fouls: { committed: 0, received: 2 },
  });
  try {
    renderPage('619393', '?t=s56');
    await screen.findByRole('heading', { name: 'He Ma, Al' });
    expect(within(screen.getByRole('region', { name: 'Resumen' })).getByText('1 de 3 partidos')).toBeInTheDocument();
    const season = screen.getByRole('group', { name: 'Temporada' });
    expect(within(season).getByRole('button', { name: '25/26' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('group', { name: 'Competición' })).not.toBeInTheDocument();
    expect(screen.getByText('Valoración').nextElementSibling).toHaveTextContent('2');
    expect(screen.getByText('Más/menos').nextElementSibling).toHaveTextContent('-8');
    expect(screen.getByText('Faltas (com. / rec.)').nextElementSibling).toHaveTextContent('0 / 2');
    let rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText('Desconocido')).toBeInTheDocument();

    fireEvent.click(within(season).getByRole('button', { name: 'Todas' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Competición' })).getByRole('button', { name: 'Júnior' }));
    expect(screen.getByText(/1 de 3 partidos/)).toBeInTheDocument();
    expect(screen.getByText('Valoración').nextElementSibling).toHaveTextContent('8');
    expect(screen.getByText('Más/menos').nextElementSibling).toHaveTextContent('-2');
    expect(screen.getByText('Faltas (com. / rec.)').nextElementSibling).toHaveTextContent('1 / 4');
    rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText('Rival de prueba')).toBeInTheDocument();
  } finally {
    player.games.pop();
  }
});

test('shows a missing player message', async () => {
  renderPage('999999999');
  expect(await screen.findByText('Jugador no encontrado.')).toBeInTheDocument();
});
