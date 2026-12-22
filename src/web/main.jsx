import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import CalendarPage from './pages/CalendarPage.jsx';
import CompetitionsPage from './pages/CompetitionsPage.jsx';
import GamePage from './pages/GamePage.jsx';
import PlayerPage from './pages/PlayerPage.jsx';
import './styles.css';

// Featured round the home page redirects to; updated every week
const HOME = '/competitions?c=s67-kdt-oro&ph=f2&g=gd&r=j01';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HashRouter>
      <Routes>
        <Route path="/" element={<Navigate replace to={HOME} />} />
        <Route path="/competitions" element={<CompetitionsPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/game/:slug" element={<GamePage />} />
        <Route path="/player/:id" element={<PlayerPage />} />
        <Route path="*" element={<Navigate replace to={HOME} />} />
      </Routes>
    </HashRouter>
  </StrictMode>,
);
