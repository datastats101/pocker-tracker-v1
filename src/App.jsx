import { BrowserRouter, Routes, Route } from 'react-router-dom'
import HomePage from './pages/HomePage'
import TournamentPage from './pages/TournamentPage'
import HandLoggerPage from './pages/HandLoggerPage'
import HandHistoryPage from './pages/HandHistoryPage'
import StatsPage from './pages/StatsPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/tournament/:id" element={<TournamentPage />} />
        <Route path="/tournament/:tournamentId/hand" element={<HandLoggerPage />} />
        <Route path="/tournament/:id/history" element={<HandHistoryPage />} />
        <Route path="/tournament/:id/stats" element={<StatsPage />} />
      </Routes>
    </BrowserRouter>
  )
}
