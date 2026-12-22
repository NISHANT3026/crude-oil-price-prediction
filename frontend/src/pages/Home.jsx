import { useState, useEffect } from 'react'
import axios from 'axios'

export default function Home() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [time, setTime] = useState(new Date())

  useEffect(() => {
    axios.get('/api/model-stats').then(r => { setStats(r.data); setLoading(false) }).catch(() => setLoading(false))
    const t = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="fade-in">
      <div className="home-hero">
        <div className="hero-badge"><span>◉</span> AI-POWERED · REAL-TIME MARKET INTELLIGENCE</div>
        <h1 className="hero-title">
          <span className="line1">CRUDE OIL</span>
          <span className="line2">INTELLIGENCE</span>
        </h1>
        <p className="hero-desc">
        Next-generation WTI and Brent crude oil price forecasting powered by Gradient Boosting ML and NLP-driven news sentiment analysis. Model performance: MAE $2.71, RMSE $3.68, R² 0.9234, and 96% prediction accuracy across 1,085 observations.
        </p>
        {stats && (
          <div className="hero-stats">
            {[
              [stats.accuracy + '%', 'Model Accuracy'],
              ['$' + stats.current_wti, 'Current WTI'],
              [stats.dataset_rows?.toLocaleString(), 'Data Points'],
              [stats.features, 'ML Features'],
            ].map(([val, label]) => (
              <div key={label} className="hero-stat">
                <div className="hero-stat-val">{val}</div>
                <div className="hero-stat-label">{label}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {stats && (
        <div className="ticker">
          <div className="ticker-item"><span className="ticker-label">WTI</span><span className="ticker-value cyan">${stats.current_wti}</span></div>
          <div className="ticker-item"><span className="ticker-label">BRENT</span><span className="ticker-value gold">${stats.current_brent}</span></div>
          <div className="ticker-item"><span className="ticker-label">SPREAD</span><span className="ticker-value">${(stats.current_brent - stats.current_wti).toFixed(2)}</span></div>
          <div className="ticker-item"><span className="ticker-label">VOL 30D</span><span className="ticker-value">${stats.volatility_30d}</span></div>
          <div className="ticker-spacer"></div>
          <div className="ticker-time">{time.toUTCString().slice(0,-4)} UTC</div>
        </div>
      )}

      {loading && <div className="loading"><div className="spinner-ring"></div>LOADING MARKET DATA...</div>}

      {stats && (
        <div className="page-body stagger">
          <div className="stat-grid">
            {[
              ['WTI Crude Oil', '$'+stats.current_wti, 'gold', 'NYMEX · USD/BBL · '+stats.last_date],
              ['Brent Crude', '$'+stats.current_brent, 'cyan', 'ICE FUTURES · USD/BBL'],
              ['30D Volatility', '$'+stats.volatility_30d, '', 'STD DEVIATION'],
              ['Model R²', stats.r2, 'cyan', 'GRADIENT BOOST · GBR'],
            ].map(([label, value, cls, sub]) => (
              <div key={label} className="stat-card">
                <div className="stat-label">{label}</div>
                <div className={`stat-value ${cls}`}>{value}</div>
                <div style={{color:'var(--text-dim)',fontFamily:'var(--font-mono)',fontSize:'10px',marginTop:'8px',letterSpacing:'1px'}}>{sub}</div>
              </div>
            ))}
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-title">Model Performance Matrix</div>
              <div style={{marginBottom:'20px'}}>
                <div style={{fontFamily:'var(--font-mono)',fontSize:'9px',letterSpacing:'3px',color:'var(--text-faint)',marginBottom:'8px'}}>PREDICTION ACCURACY</div>
                <div className="accuracy-display">
                  <div className="accuracy-bar"><div className="accuracy-fill" style={{width:stats.accuracy+'%'}}></div></div>
                  <div className="accuracy-pct">{stats.accuracy}%</div>
                </div>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
                {[['MAE','$'+stats.mae,'cyan'],['RMSE','$'+stats.rmse,'cyan'],['MAPE',stats.mape+'%','gold'],['R²',stats.r2,'gold']].map(([k,v,c]) => (
                  <div key={k} className="metric-box">
                    <div className="metric-label">{k}</div>
                    <div className={`metric-value ${c}`}>{v}</div>
                  </div>
                ))}
              </div>
              <div style={{marginTop:'16px',padding:'12px 14px',background:'rgba(0,212,255,0.04)',border:'1px solid var(--border)',borderRadius:'4px'}}>
                <div style={{fontFamily:'var(--font-mono)',fontSize:'9px',color:'var(--text-faint)',letterSpacing:'2px',marginBottom:'6px'}}>TRAINING DATASET</div>
                <div style={{fontFamily:'var(--font-body)',fontSize:'13px',color:'var(--text-dim)',letterSpacing:'0.3px'}}>{stats.train_size} training · {stats.test_size} test · {stats.dataset_rows} total days</div>
              </div>
            </div>

            <div className="card">
              <div className="card-title">System Architecture</div>
              {[
                ['◈ DATA LAYER','Pandas + MinMaxScaler · 1,085 rows · 2022–2026 · 16 raw columns'],
                ['◎ NLP ENGINE','VADER Sentiment · TF-IDF (50 terms) · PCA-10 reduction pipeline'],
                ['◇ FEATURE SET','39 engineered features: price + lag + rolling + NLP + time + events'],
                ['⬡ ML MODEL','GradientBoostingRegressor · 300 estimators · LR 0.05 · depth 5'],
                ['◈ BACKEND','FastAPI + Uvicorn · 6 REST endpoints · CORS · joblib serialization'],
                ['◎ FRONTEND','React 18 + Vite · Chart.js · React Router · Orbitron futuristic UI'],
              ].map(([icon,desc]) => (
                <div key={icon} className="arch-item">
                  <div className="arch-item-icon">{icon}</div>
                  <div className="arch-item-desc">{desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
