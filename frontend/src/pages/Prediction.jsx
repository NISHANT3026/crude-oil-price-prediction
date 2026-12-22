import { useState, useEffect } from 'react'
import axios from 'axios'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler } from 'chart.js'
import { Line } from 'react-chartjs-2'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler)

const IMPACTS = ['neutral','supply_uncertainty','macro_impact','price_movement','demand_increase']
const EVENTS = ['no_event','opec_decision','currency_macro','market_data','demand_shock','geopolitical']
const REGIONS = ['global','middle_east','north_america','europe','asia_pacific','russia']

const SCENARIOS = [
  { label:'⬆ OPEC SUPPLY CUT', event_type:'opec_decision', impact_type:'supply_uncertainty', affected_region:'middle_east', news_text:'OPEC+ announces major production cuts to stabilize declining oil prices amid weak demand', color:'var(--green)' },
  { label:'⬆ DEMAND SHOCK', event_type:'demand_shock', impact_type:'demand_increase', affected_region:'asia_pacific', news_text:'China economic surge drives oil demand to record highs boosting crude prices', color:'var(--cyan)' },
  { label:'⬆ GEOPOLITICAL', event_type:'geopolitical', impact_type:'supply_uncertainty', affected_region:'middle_east', news_text:'Middle East tensions escalate threatening critical oil supply routes and exports', color:'var(--gold)' },
  { label:'── NEUTRAL', event_type:'no_event', impact_type:'neutral', affected_region:'global', news_text:'', color:'var(--text-dim)' },
]

export default function Prediction() {
  const [form, setForm] = useState({ news_text:'', brent_price:'', event_count:1, impact_type:'neutral', event_type:'no_event', affected_region:'global' })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [histData, setHistData] = useState([])

  useEffect(() => {
    axios.get('/api/predictions-history').then(r => setHistData(r.data.predictions.slice(-60)))
  }, [])

  const predict = async () => {
    setLoading(true); setError('')
    try {
      const r = await axios.post('/api/predict', { ...form, brent_price: form.brent_price ? parseFloat(form.brent_price) : null, event_count: parseInt(form.event_count)||1 })
      setResult(r.data)
    } catch(e) { setError(e.response?.data?.detail || 'Prediction failed. Check backend is running.') }
    setLoading(false)
  }

  const trendClass = result?.trend_raw === 'UP' ? 'up' : result?.trend_raw === 'DOWN' ? 'down' : 'stable'

  const chartData = {
    labels: histData.map(d => d.date?.slice(5)||''),
    datasets: [
      { label: 'Actual WTI', data: histData.map(d=>d.wti_price), borderColor: '#00d4ff', borderWidth: 2, pointRadius: 0, fill: false, tension: 0.3 },
      { label: 'Predicted', data: histData.map(d=>d.predicted_price), borderColor: '#ffb700', borderWidth: 2, pointRadius: 0, fill: false, tension: 0.3, borderDash:[6,3] },
    ]
  }

  const chartOpts = {
    responsive: true, maintainAspectRatio: false,
    animation: { duration: 600 },
    plugins: {
      legend: { labels: { color: 'rgba(180,210,230,0.6)', font: { family: 'Share Tech Mono', size: 10 } } },
      tooltip: { backgroundColor: 'rgba(5,13,26,0.95)', borderColor: 'rgba(0,212,255,0.3)', borderWidth:1, titleColor:'#e8f4f8', bodyColor:'rgba(180,210,230,0.7)', titleFont:{family:'Share Tech Mono'}, bodyFont:{family:'Share Tech Mono',size:11}, callbacks:{label:ctx=>` $${ctx.raw?.toFixed(2)}`} }
    },
    scales: {
      x: { grid:{color:'rgba(0,212,255,0.04)'}, ticks:{color:'rgba(100,150,180,0.4)',font:{family:'Share Tech Mono',size:9},maxTicksLimit:8} },
      y: { grid:{color:'rgba(0,212,255,0.06)'}, ticks:{color:'rgba(180,210,230,0.5)',font:{family:'Share Tech Mono',size:10},callback:v=>`$${v}`} }
    }
  }

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-eyebrow">// 03 · FORECAST ENGINE</div>
        <div className="page-title">PRICE <span className="accent">PREDICTION</span></div>
        <div className="page-subtitle">NEXT-DAY WTI CRUDE OIL FORECAST · ML + NLP FUSION ENGINE</div>
      </div>

      <div className="page-body">
        <div className="grid-2" style={{gap:'24px',alignItems:'start'}}>
          {/* Left — Input */}
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            <div className="card">
              <div className="card-title">Input Parameters</div>
              <div className="form-group">
                <label className="form-label">News Headlines (NLP Sentiment Input)</label>
                <textarea className="form-textarea" placeholder="Paste today's oil market news headlines for NLP sentiment analysis..." value={form.news_text} onChange={e=>setForm({...form,news_text:e.target.value})} />
              </div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
                <div className="form-group">
                  <label className="form-label">Brent Price (USD)</label>
                  <input type="number" className="form-input" placeholder="Auto-detect" value={form.brent_price} onChange={e=>setForm({...form,brent_price:e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Event Count</label>
                  <input type="number" className="form-input" min="0" max="20" value={form.event_count} onChange={e=>setForm({...form,event_count:e.target.value})} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Impact Type</label>
                <select className="form-select" value={form.impact_type} onChange={e=>setForm({...form,impact_type:e.target.value})}>
                  {IMPACTS.map(t => <option key={t} value={t}>{t.replace(/_/g,' ').toUpperCase()}</option>)}
                </select>
              </div>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
                <div className="form-group">
                  <label className="form-label">Event Type</label>
                  <select className="form-select" value={form.event_type} onChange={e=>setForm({...form,event_type:e.target.value})}>
                    {EVENTS.map(t => <option key={t} value={t}>{t.replace(/_/g,' ').toUpperCase()}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Region</label>
                  <select className="form-select" value={form.affected_region} onChange={e=>setForm({...form,affected_region:e.target.value})}>
                    {REGIONS.map(r => <option key={r} value={r}>{r.replace(/_/g,' ').toUpperCase()}</option>)}
                  </select>
                </div>
              </div>
              {error && <div className="error-banner">⚠ {error}</div>}
              <button className="btn btn-primary" style={{width:'100%'}} onClick={predict} disabled={loading}>
                {loading ? 'ANALYZING...' : '⬡ RUN PREDICTION'}
              </button>
            </div>

            {/* Scenarios */}
            <div className="card">
              <div className="card-title">Quick Scenarios</div>
              <div style={{display:'flex',flexDirection:'column',gap:'8px',marginTop:'4px'}}>
                {SCENARIOS.map(s => (
                  <button key={s.label} className="scenario-btn"
                    style={{'--hover-color':s.color}}
                    onClick={() => setForm({...form,event_type:s.event_type,impact_type:s.impact_type,affected_region:s.affected_region,news_text:s.news_text})}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right — Result */}
          <div style={{display:'flex',flexDirection:'column',gap:'16px'}}>
            {result ? (
              <div className="fade-in">
                <div className="prediction-result" style={{marginBottom:'16px'}}>
                  <div className="pred-eyebrow">PREDICTED WTI PRICE · {result.prediction_date}</div>
                  <div className="predicted-price">
                    <span className="currency">$</span>{result.predicted_price}
                  </div>
                  <div className={`trend-badge ${trendClass}`}>
                    {result.trend}
                  </div>
                  <div className="ci-display">
                    <span>95% CI</span>
                    <span className="ci-value">${result.confidence_lower}</span>
                    <span>—</span>
                    <span className="ci-value">${result.confidence_upper}</span>
                  </div>
                </div>

                <div className="card">
                  <div className="card-title">Prediction Breakdown</div>
                  <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
                    {[
                      ['Current Price','$'+result.current_price,'gold'],
                      ['Predicted','$'+result.predicted_price,'cyan'],
                      ['Change', (result.change>=0?'+':'')+'$'+result.change, result.change>=0?'up':'down'],
                      ['Change %', (result.change_pct>=0?'+':'')+result.change_pct+'%', result.change_pct>=0?'up':'down'],
                      ['Sentiment', result.sentiment_used?.toFixed(3), result.sentiment_used>0?'up':result.sentiment_used<0?'down':''],
                      ['Accuracy', result.model_accuracy+'%', 'cyan'],
                    ].map(([l,v,c]) => (
                      <div key={l} className="metric-box">
                        <div className="metric-label">{l}</div>
                        <div className={`metric-value ${c}`}>{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="card" style={{display:'flex',alignItems:'center',justifyContent:'center',minHeight:'280px',flexDirection:'column',gap:'16px'}}>
                <div style={{fontFamily:'var(--font-display)',fontSize:'72px',color:'rgba(0,212,255,0.08)'}}>◎</div>
                <div style={{fontFamily:'var(--font-mono)',fontSize:'10px',letterSpacing:'3px',color:'var(--text-faint)',textAlign:'center',lineHeight:'2'}}>
                  CONFIGURE PARAMETERS<br/>AND RUN PREDICTION
                </div>
              </div>
            )}

            <div className="card">
              <div className="card-title">Model Accuracy — Test Set (60 Days)</div>
              <div className="chart-container">
                <Line data={chartData} options={chartOpts} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
