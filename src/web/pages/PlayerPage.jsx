import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import competitionsData from '../../data/competitions.json';
import teams from '../../data/teams.json';
import { formatPlayed, playerPoints } from '../lib/boxscore.js';
import { formatDay, gameDay } from '../lib/dates.js';

const playerFiles = import.meta.glob('../../data/players/*.json', { import: 'default' });
const gameFiles = import.meta.glob('../../data/games/*.json', { import: 'default' });
const teamsBySlug = new Map(teams.map((team) => [team.slug, team]));
const number = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });

function gameCompetition(slug) {
  return competitionsData.competitions.find((competition) => slug.startsWith(`${competition.id}-`));
}

// Season codes keep the last digit of both years: "s67" is 2026/27.
function seasonLabel(season) {
  const match = /^s(\d)(\d)$/.exec(season);
  return match ? `2${match[1]}/2${match[2]}` : season;
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function FilterChips({ label, options, selected, onSelect }) {
  return (
    <section className="player-detail__filter">
      <h3>{label}</h3>
      <fieldset className="competitions__chips">
        <legend className="visually-hidden">{label}</legend>
        {[{ id: null, label: 'Todas' }, ...options].map((option) => (
          <button
            type="button"
            key={option.id ?? 'all'}
            className={`competitions__chip${option.id === selected ? ' competitions__chip--active' : ''}`}
            aria-pressed={option.id === selected}
            onClick={() => onSelect(option.id)}
          >
            {option.label}
          </button>
        ))}
      </fieldset>
    </section>
  );
}

function opponent(game, playerId) {
  if (!Array.isArray(game.home.players) || !Array.isArray(game.away.players)) return 'Desconocido';
  const home = game.home.players.some((player) => player.id === playerId);
  const away = game.away.players.some((player) => player.id === playerId);
  if (home === away) return 'Desconocido';
  return teamsBySlug.get(home ? game.away.slug : game.home.slug)?.name ?? 'Desconocido';
}

function PlayerDetail({ player, details }) {
  const [params, setParams] = useSearchParams();
  const games = player.games.map((game) => {
    const competition = gameCompetition(game.slug);
    return {
      ...game,
      detail: details.get(game.slug),
      season: competition?.season,
      category: details.get(game.slug)?.category ?? competition?.category,
    };
  });
  const seasons = unique(games.map((game) => game.season))
    .sort((a, b) => b.localeCompare(a))
    .map((season) => ({ id: season, label: seasonLabel(season) }));
  const season = seasons.some((option) => option.id === params.get('t')) ? params.get('t') : null;
  const bySeason = games.filter((game) => !season || game.season === season);
  const categories = unique(bySeason.map((game) => game.category))
    .sort((a, b) => a.localeCompare(b, 'es'))
    .map((category) => ({ id: category, label: category }));
  const category = categories.some((option) => option.id === params.get('c')) ? params.get('c') : null;
  const filtered = bySeason.filter((game) => !category || game.category === category);

  function choose(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  const total = player.games.length;
  const count = filtered.length;
  const sum = (get) => filtered.reduce((acc, game) => acc + get(game), 0);
  const average = (get) => (count ? number.format(sum(get) / count) : '–');
  const percentage = (field) => {
    const attempts = sum((game) => game[field].attempted);
    return attempts ? `${number.format((100 * sum((game) => game[field].made)) / attempts)} %` : '–';
  };
  const rows = [...filtered].sort(
    (a, b) => (b.detail?.date ?? '').localeCompare(a.detail?.date ?? '') || a.slug.localeCompare(b.slug),
  );

  return (
    <article className="game-detail player-detail">
      <header className="game-detail__header">
        <h1>{player.name}</h1>
      </header>
      {(seasons.length > 1 || categories.length > 1) && (
        <section className="player-detail__filters" aria-label="Filtros">
          {seasons.length > 1 && (
            <FilterChips label="Temporada" options={seasons} selected={season} onSelect={(id) => choose('t', id)} />
          )}
          {categories.length > 1 && (
            <FilterChips
              label="Competición"
              options={categories}
              selected={category}
              onSelect={(id) => choose('c', id)}
            />
          )}
        </section>
      )}
      <section aria-labelledby="player-summary">
        <h2 id="player-summary">Resumen</h2>
        <p>
          {count === total
            ? total === 1
              ? '1 partido registrado'
              : `${total} partidos registrados`
            : `${count} de ${total} partidos`}
        </p>
        <p>Promedios por partido; porcentajes sobre el total de intentos.</p>
        <dl className="player-detail__summary">
          <div>
            <dt>Puntos</dt>
            <dd>{average(playerPoints)}</dd>
          </div>
          <div>
            <dt>Minutos</dt>
            <dd>{count ? formatPlayed(sum((game) => game.msPlayed) / count) : '–'}</dd>
          </div>
          <div>
            <dt>Más/menos</dt>
            <dd>{average((game) => game.plusMinus)}</dd>
          </div>
          <div>
            <dt>Valoración</dt>
            <dd>{average((game) => game.efficiency)}</dd>
          </div>
          <div>
            <dt>Tiros libres</dt>
            <dd>{percentage('freeThrows')}</dd>
          </div>
          <div>
            <dt>Tiros de 2</dt>
            <dd>{percentage('twoPointers')}</dd>
          </div>
          <div>
            <dt>Triples</dt>
            <dd>{percentage('threePointers')}</dd>
          </div>
          <div>
            <dt>Faltas (com. / rec.)</dt>
            <dd>
              {average((game) => game.fouls.committed)} / {average((game) => game.fouls.received)}
            </dd>
          </div>
        </dl>
      </section>
      <section aria-labelledby="player-games">
        <h2 id="player-games">Partidos</h2>
        {count === 0 ? (
          <p>No hay partidos registrados.</p>
        ) : (
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard users need to scroll the table horizontally.
          <section className="game-detail__table-scroll" tabIndex={0} aria-label="Partidos del jugador">
            <table className="quarter-scores player-detail__games">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Rival</th>
                  <th scope="col">Min</th>
                  <th scope="col">Pts</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((game) => (
                  <tr key={game.slug}>
                    <th scope="row">
                      {game.detail ? (
                        <>
                          {formatDay(gameDay(new Date(game.detail.date)), { weekday: false })}{' '}
                          {gameDay(new Date(game.detail.date)).slice(0, 4)}
                        </>
                      ) : (
                        '–'
                      )}
                    </th>
                    <td>
                      {game.detail ? (
                        <Link to={`/game/${game.slug}`}>{opponent(game.detail, player.id)}</Link>
                      ) : (
                        'Desconocido'
                      )}
                    </td>
                    <td>{formatPlayed(game.msPlayed)}</td>
                    <td>{playerPoints(game)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </section>
    </article>
  );
}

export default function PlayerPage() {
  const { id } = useParams();
  const [state, setState] = useState({ id: null, status: 'loading' });
  const status = state.id === id ? state.status : 'loading';

  useEffect(() => {
    let active = true;
    const loadPlayer = playerFiles[`../../data/players/${id}.json`];
    if (!loadPlayer) {
      setState({ id, status: 'not-found' });
      return;
    }

    setState({ id, status: 'loading' });
    async function load() {
      const player = await loadPlayer();
      const details = new Map();
      for (const game of player.games) {
        const loadGame = gameFiles[`../../data/games/${game.slug}.json`];
        if (loadGame) details.set(game.slug, await loadGame());
      }
      if (active) setState({ id, status: 'ready', player, details });
    }
    load().catch(() => {
      if (active) setState({ id, status: 'error' });
    });
    return () => {
      active = false;
    };
  }, [id]);

  return (
    <main className="page">
      {status === 'loading' && <p role="status">Cargando…</p>}
      {status === 'not-found' && <p>Jugador no encontrado.</p>}
      {status === 'error' && <p role="alert">No se pudo cargar el jugador.</p>}
      {status === 'ready' && <PlayerDetail player={state.player} details={state.details} />}
    </main>
  );
}
