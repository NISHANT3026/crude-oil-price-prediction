import { useState, useEffect } from 'react'
import axios from 'axios'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend } from 'chart.js'
import { Bar, Line } from 'react-chartjs-2'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend)

export default function News() {
  const [news, setNews] = useState([])
  const [trends, setTrends] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    Promise.all([
      axios.get('/api/news?limit=200'),
      axios.get('/api/sentiment-trends'),
    ]).then(([n,t]) => {
      setNews(n.data.news)
      setTrends(t.data.data.slice(-90))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const filtered = news.filter(n => {
    const mf = filter === 'all' || n.sentiment_label.toLowerCase() === filter
    const ms = !search || n.title.toLowerCase().includes(search.toLowerCase())
    return mf && ms
  })

  const pos = news.filter(n=>n.sentiment_label==='Positive').length
  const neg = news.filter(n=>n.sentiment_label==='Negative').length
  const neu = news.filter(n=>n.sentiment_label==='Neutral').length
  const avg = news.length ? (news.reduce((a,b)=>a+b.sentiment_score,0)/news.length).toFixed(3) : 0

  const baseOpts = {
    responsive:true, maintainAspectRatio:false, animation:{duration:700},
    plugins:{
      legend:{labels:{color:'rgba(180,210,230,0.6)',font:{family:'Share Tech Mono',size:10}}},
      tooltip:{backgroundColor:'rgba(5,13,26,0.95)',borderColor:'rgba(0,212,255,0.3)',borderWidth:1,titleColor:'#e8f4f8',bodyColor:'rgba(180,210,230,0.7)',titleFont:{family:'Share Tech Mono'},bodyFont:{family:'Share Tech Mono',size:11}}
    },
    scales:{
      x:{grid:{color:'rgba(0,212,255,0.04)'},ticks:{color:'rgba(100,150,180,0.4)',font:{family:'Share Tech Mono',size:9},maxTicksLimit:8}},
      y:{grid:{color:'rgba(0,212,255,0.06)'},ticks:{color:'rgba(180,210,230,0.5)',font:{family:'Share Tech Mono',size:10}}}
    }
  }

  const trendChart = {
    labels: trends.map(d=>d.date.slice(5)),
    datasets:[{
      label:'Sentiment Score', data:trends.map(d=>d.sentiment),
      borderColor:'#00ff88', backgroundColor:'rgba(0,255,136,0.06)',
      borderWidth:1.5, pointRadius:0, fill:true, tension:0.4
    }]
  }

  const priceChart = {
    labels: trends.map(d=>d.date.slice(5)),
    datasets:[
      { label:'WTI Price', data:trends.map(d=>d.wti_price), borderColor:'#ffb700', borderWidth:2, pointRadius:0, fill:false, tension:0.3, yAxisID:'y' },
      { label:'Sentiment ×30', data:trends.map(d=>d.sentiment*30), borderColor:'rgba(0,255,136,0.5)', borderWidth:1, pointRadius:0, fill:false, tension:0.4, yAxisID:'y2', borderDash:[4,4] },
    ]
  }

  const dualOpts = {
    ...baseOpts,
    scales:{
      ...baseOpts.scales,
      y:{ ...baseOpts.scales.y, position:'left', ticks:{...baseOpts.scales.y.ticks, callback:v=>`$${v}`} },
      y2:{ position:'right', grid:{drawOnChartArea:false}, ticks:{color:'rgba(0,255,136,0.5)',font:{family:'Share Tech Mono',size:9}} }
    }
  }

  if (loading) return <div className="loading"><div className="spinner-ring"></div>LOADING SENTIMENT DATA...</div>

  return (
    <div className="fade-in">
      <div className="page-header">
        <div className="page-eyebrow">// 04 · NLP INTELLIGENCE</div>
        <div className="page-title">NEWS <span className="accent">SENTIMENT</span></div>
        <div className="page-subtitle">NLP-POWERED MARKET INTELLIGENCE · VADER ANALYSIS ENGINE</div>
      </div>

      <div className="page-body stagger">
        <div className="stat-grid">
          {[
            ['Total Articles', news.length, 'gold'],
            ['Positive', pos + ` (${news.length?Math.round(pos/news.length*100):0}%)`, 'green'],
            ['Negative', neg + ` (${news.length?Math.round(neg/news.length*100):0}%)`, 'red'],
            ['Avg Sentiment', avg, parseFloat(avg)>0?'green':parseFloat(avg)<0?'red':''],
          ].map(([l,v,c]) => (
            <div key={l} className="stat-card">
              <div className="stat-label">{l}</div>
              <div className={`stat-value ${c}`}>{v}</div>
            </div>
          ))}
        </div>

        <div className="grid-2" style={{marginBottom:'24px'}}>
          <div className="card">
            <div className="card-title">90-Day Sentiment Trend</div>
            <div className="chart-container"><Line data={trendChart} options={{...baseOpts,scales:{...baseOpts.scales,y:{...baseOpts.scales.y,min:-1,max:1}}}}/></div>
          </div>
          <div className="card">
            <div className="card-title">Price vs Sentiment Correlation</div>
            <div className="chart-container"><Line data={priceChart} options={dualOpts}/></div>
          </div>
        </div>

        {/* Filters */}
        <div style={{display:'flex',gap:'8px',marginBottom:'20px',alignItems:'center',flexWrap:'wrap'}}>
          <div style={{display:'flex',gap:'6px'}}>
            {[['all','All',''],['positive','Positive','active-pos'],['negative','Negative','active-neg'],['neutral','Neutral','']].map(([val,label,cls]) => (
              <button key={val} className={`filter-btn${filter===val?' '+(cls||'active'):''}`} onClick={()=>setFilter(val)}>{label}</button>
            ))}
          </div>
          <div className="search-wrap" style={{marginLeft:'auto',width:'280px'}}>
            <input className="form-input" placeholder="Search headlines..." value={search} onChange={e=>setSearch(e.target.value)} />
          </div>
          <div style={{fontFamily:'var(--font-mono)',fontSize:'9px',color:'var(--text-faint)',letterSpacing:'2px'}}>
            {filtered.length} RESULTS
          </div>
        </div>

        {/* News List */}
        <div style={{maxHeight:'65vh',overflowY:'auto',paddingRight:'4px'}}>
          {filtered.map((item,i) => (
            <div key={i} className={`news-card ${item.sentiment_label.toLowerCase()}`}>
              <div className="news-title">
                {item.url && item.url !== '#'
                  ? <a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                  : item.title}
              </div>
              {/* Sentiment bar */}
              <div className="sentiment-bar-wrap">
                <div className="sentiment-bar">
                  <div className="sentiment-fill" style={{
                    width: Math.abs(item.sentiment_score)*100+'%',
                    background: item.sentiment_score>0.05 ? 'var(--green)' : item.sentiment_score<-0.05 ? 'var(--red)' : 'rgba(255,255,255,0.2)',
                    marginLeft: item.sentiment_score < 0 ? (100-Math.abs(item.sentiment_score)*100)+'%' : '0',
                  }}></div>
                </div>
                <span style={{fontFamily:'var(--font-mono)',fontSize:'10px',minWidth:'52px',textAlign:'right',
                  color:item.sentiment_score>0.05?'var(--green)':item.sentiment_score<-0.05?'var(--red)':'var(--text-faint)'}}>
                  {item.sentiment_score>0?'+':''}{item.sentiment_score.toFixed(3)}
                </span>
              </div>
              <div className="news-meta">
                <span className="news-date">{item.date}</span>
                <span className={`tag ${item.sentiment_label==='Positive'?'tag-positive':item.sentiment_label==='Negative'?'tag-negative':'tag-neutral'}`}>
                  {item.sentiment_label}
                </span>
                <span className="tag tag-cyan">{item.event_type?.replace(/_/g,' ')}</span>
                <span className="tag tag-neutral">{item.affected_region?.replace(/_/g,' ')}</span>
                <span style={{marginLeft:'auto',fontFamily:'var(--font-mono)',fontSize:'10px',color:'var(--gold)'}}>
                  WTI ${item.wti_price}
                </span>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div style={{textAlign:'center',padding:'60px',color:'var(--text-faint)',fontFamily:'var(--font-mono)',fontSize:'11px',letterSpacing:'3px'}}>
              NO RESULTS FOUND
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
