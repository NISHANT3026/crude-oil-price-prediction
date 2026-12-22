import { useState, useEffect } from 'react'
import axios from 'axios'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler } from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler)

const chartOpts = (yPrefix='$') => ({
  responsive: true, maintainAspectRatio: false,
  animation: { duration: 800, easing: 'easeInOutQuart' },
  plugins: {
    legend: { labels: { color: 'rgba(180,210,230,0.6)', font: { family: 'Share Tech Mono', size: 10 }, boxWidth: 20, padding: 16 } },
    tooltip: {
      backgroundColor: 'rgba(5,13,26,0.95)',
      borderColor: 'rgba(0,212,255,0.3)',
      borderWidth: 1,
      titleColor: '#e8f4f8',
      bodyColor: 'rgba(180,210,230,0.7)',
      titleFont: { family: 'Share Tech Mono', size: 11 },
      bodyFont: { family: 'Share Tech Mono', size: 11 },
      padding: 12,
      callbacks: { label: ctx => ` ${yPrefix}${ctx.raw?.toFixed(2)}` }
    }
  },
  scales: {
    x: {
      grid: { color: 'rgba(0,212,255,0.04)', drawTicks: false },
      ticks: { color: 'rgba(100,150,180,0.4)', font: { family: 'Share Tech Mono', size: 9 }, maxTicksLimit: 8 }
    },
    y: {
      grid: { color: 'rgba(0,212,255,0.06)' },
      ticks: { color: 'rgba(180,210,230,0.5)', font: { family: 'Share Tech Mono', size: 10 }, callback: v => `${yPrefix}${v}` }
    }
  }
})

export default function Dashboard() {
  const [data, setData] = useState([])
  const [predictions, setPredictions] = useState([])
  const [sentiment, setSentiment] = useState([])
  const [loading, setLoading] = useState(true)
  const [range, setRange] = useState(90)

  useEffect(() => {
    Promise.all([
      axios.get(`/api/data?limit=${range+50}`),
      axios.get('/api/predictions-history'),
      axios.get('/api/sentiment-trends'),
    ]).then(([d,p,s]) => {
      setData(d.data.data.slice(-range))
      setPredictions(p.data.predictions.slice(-range))
      setSentiment(s.data.data.slice(-range))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [range])

  const prices = data.map(d => d.wti_price)
  const curr = prices[prices.length-1] || 0
  const prev = prices[prices.length-2] || curr
  const chg = curr - prev
  const minP = Math.min(...prices)
  const maxP = Math.max(...prices)
  const avgP = prices.length ? (prices.reduce((a,b)=>a+b,0)/prices.length).toFixed(2) : 0

  const labels = data.map(d => d.date.slice(5))

  const priceChart = {
    labels,
    datasets: [
      { label: 'WTI Price', data: data.map(d=>d.wti_price), borderColor: '#ffb700', backgroundColor: 'rgba(255,183,0,0.06)', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, fill: true, tension: 0.3 },
      { label: 'Brent Price', data: data.map(d=>d.brent_price), borderColor: '#00d4ff', backgroundColor: 'rgba(0,212,255,0.04)', borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 4, fill: false, tension: 0.3, borderDash: [4,4] },
      { label: 'Rolling 7D', data: data.map(d=>d.rolling_7), borderColor: 'rgba(255,255,255,0.2)', borderWidth: 1, pointRadius: 0, fill: false, tension: 0.4, borderDash: [2,6] },
    ]
  }

  const predChart = {
    labels: predictions.map(d => d.date?.slice(5)||''),
    datasets: [
      { label: 'Actual WTI', data: predictions.map(d=>d.wti_price), borderColor: '#00d4ff', borderWidth: 2, pointRadius: 0, fill: false, tension: 0.3 },
      { label: 'Predicted', data: predictions.map(d=>d.predicted_price), borderColor: '#ffb700', borderWidth: 2, pointRadius: 0, fill: false, tension: 0.3, borderDash: [6,3] },
    ]
  }

  const sentChart = {
    labels: sentiment.map(d=>d.date.slice(5)),
    datasets: [{
      label: 'Sentiment',
      data: sentiment.map(d=>d.sentiment),
      backgroundColor: sentiment.map(d => d.sentiment>0.05 ? 'rgba(0,255,136,0.5)' : d.sentiment<-0.05 ? 'rgba(255,56,96,0.5)' : 'rgba(255,255,255,0.15)'),
      borderColor: 'transparent',
      borderRadius: 2,
    }]
  }

  const overlayChart = {
    labels,
    datasets: [
      { label: 'WTI Price', data: data.map(d=>d.wti_price), borderColor: '#ffb700', borderWidth: 1.5, pointRadius: 0, fill: false, tension: 0.3 },
      { label: 'Sentiment ×30+70', data: data.map(d => ((d.avg_sentiment||0)*30)+70), borderColor: 'rgba(0,255,136,0.4)', borderWidth: 1, pointRadius: 0, fill: true, backgroundColor: 'rgba(0,255,136,0.03)', tension: 0.5, borderDash: [4,4] },
    ]
  }

  if (loading) return <div className="loading"><div className="spinner-ring"></div>LOADING CHARTS...</div>

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-eyebrow">// 02 · ANALYTICS</div>
        <div className="page-title">MARKET <span className="accent">DASHBOARD</span></div>
        <div className="page-subtitle">REAL-TIME OIL MARKET ANALYTICS · {range}-DAY VIEW</div>
      </div>

      <div className="ticker">
        <div className="ticker-item"><span className="ticker-label">WTI NOW</span><span className="ticker-value gold">${curr.toFixed(2)}</span></div>
        <div className="ticker-item"><span className="ticker-label">CHG</span><span className={`ticker-value ${chg>=0?'up':'down'}`}>{chg>=0?'+':''}{chg.toFixed(2)}</span></div>
        <div className="ticker-item"><span className="ticker-label">{range}D HIGH</span><span className="ticker-value">${maxP.toFixed(2)}</span></div>
        <div className="ticker-item"><span className="ticker-label">{range}D LOW</span><span className="ticker-value">${minP.toFixed(2)}</span></div>
        <div className="ticker-item"><span className="ticker-label">{range}D AVG</span><span className="ticker-value">${avgP}</span></div>
        <div className="ticker-spacer"></div>
        <div style={{display:'flex',gap:'6px',paddingRight:'0'}}>
          {[30,60,90,180].map(r => <button key={r} className={`range-btn${range===r?' active':''}`} onClick={()=>setRange(r)}>{r}D</button>)}
        </div>
      </div>

      <div className="page-body stagger">
        <div className="stat-grid">
          {[
            ['Current WTI', '$'+curr.toFixed(2), 'gold'],
            [range+'D High', '$'+maxP.toFixed(2), 'green'],
            [range+'D Low', '$'+minP.toFixed(2), 'red'],
            [range+'D Average', '$'+avgP, 'cyan'],
          ].map(([l,v,c]) => (
            <div key={l} className="stat-card">
              <div className="stat-label">{l}</div>
              <div className={`stat-value ${c}`}>{v}</div>
            </div>
          ))}
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:'20px'}}>
          <div className="card">
            <div className="card-title">WTI vs Brent Crude — {range}D Price History</div>
            <div className="chart-container-tall">
              <Line data={priceChart} options={chartOpts()} />
            </div>
          </div>

          <div className="grid-2">
            <div className="card">
              <div className="card-title">Actual vs Predicted (Test Set)</div>
              <div className="chart-container">
                <Line data={predChart} options={chartOpts()} />
              </div>
            </div>
            <div className="card">
              <div className="card-title">News Sentiment Distribution</div>
              <div className="chart-container">
                <Bar data={sentChart} options={{...chartOpts(''), scales: {...chartOpts('').scales, y: {...chartOpts('').scales.y, min:-1, max:1, ticks:{...chartOpts('').scales.y.ticks, callback:v=>v.toFixed(1)}}}}} />
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-title">Price vs Sentiment Overlay</div>
            <div className="chart-container">
              <Line data={overlayChart} options={chartOpts()} />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
