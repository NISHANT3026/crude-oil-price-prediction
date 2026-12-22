import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { useState, useEffect } from 'react'
import axios from 'axios'
import './index.css'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import Prediction from './pages/Prediction'
import News from './pages/News'

function Sidebar({ stats }) {
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div className="logo-icon">OILSENSE.AI</div>
        <div className="logo-text">OILSENSE.AI</div>
        <div className="logo-sub">OIL PRICE FORECASTING</div>
        <div className="live-dot">SYSTEM ONLINE</div>
      </div>

      <nav className="sidebar-nav">
        {[
          { to: '/', icon: '⬡', label: 'Overview', num: '01', end: true },
          { to: '/dashboard', icon: '◈', label: 'Dashboard', num: '02' },
          { to: '/prediction', icon: '◎', label: 'Prediction', num: '03' },
          { to: '/news', icon: '◇', label: 'Sentiment', num: '04' },
        ].map(({ to, icon, label, num, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            <span className="nav-icon">{icon}</span>
            <span>{label}</span>
            <span className="nav-num">{num}</span>
          </NavLink>
        ))}
      </nav>

      {stats && (
        <div className="sidebar-stats">
          <div className="sidebar-stat">
            <span className="sidebar-stat-label">WTI</span>
            <span className="sidebar-stat-value">${stats.current_wti}</span>
          </div>
          <div className="sidebar-stat">
            <span className="sidebar-stat-label">BRENT</span>
            <span className="sidebar-stat-value">${stats.current_brent}</span>
          </div>
          <div className="sidebar-stat">
            <span className="sidebar-stat-label">ACCURACY</span>
            <span className="sidebar-stat-value">{stats.accuracy}%</span>
          </div>
        </div>
      )}

      <div className="sidebar-footer">
        OILSENSE AI v1.0 · AIML © 2026
      </div>
    </div>
  )
}

export default function App() {
  const [stats, setStats] = useState(null)

  useEffect(() => {
    axios.get('/api/model-stats').then(r => setStats(r.data)).catch(() => {})
  }, [])

  return (
    <BrowserRouter>
      <div className="layout">
        <Sidebar stats={stats} />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/prediction" element={<Prediction />} />
            <Route path="/news" element={<News />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
