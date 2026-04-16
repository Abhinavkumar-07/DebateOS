import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { TrendingSkeleton } from '../components/Skeletons'

const S = {
  page: { maxWidth: 720, margin: '0 auto', padding: '48px 24px' },
  heading: { fontSize: 32, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 6px' },
  sub: { fontSize: 13, color: '#8B9BB4', marginBottom: 32 },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a2e', borderRadius: 12, padding: '14px 18px', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer', transition: 'background 0.15s' },
  rank: (i) => ({ width: 28, height: 28, borderRadius: '50%', background: i === 0 ? '#C1121F' : i === 1 ? '#0077B6' : i === 2 ? '#7B2D8B' : '#1a1a2e', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0 }),
  claim: { fontSize: 14, color: '#e8eaf0', flex: 1, lineHeight: 1.5 },
  count: { fontSize: 11, color: '#8B9BB4', flexShrink: 0 },
  debateBtn: { fontSize: 11, padding: '5px 12px', borderRadius: 6, border: '1px solid rgba(193,18,31,0.4)', background: 'rgba(193,18,31,0.1)', color: '#C1121F', cursor: 'pointer', flexShrink: 0 },
  empty: { textAlign: 'center', color: '#8B9BB4', fontSize: 14, marginTop: 60 },
}

export default function TrendingPage() {
  const [claims, setClaims] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    api.trending()
      .then(setClaims)
      .catch(() => setClaims([]))
      .finally(() => setLoading(false))
  }, [])

  const handleDebate = (claim) => {
    navigate('/', { state: { prefill: claim } })
  }

  return (
    <div style={S.page}>
      <h1 style={S.heading}>Trending debates</h1>
      <p style={S.sub}>Most debated claims this week. Click to run your own verdict.</p>

      {loading && <TrendingSkeleton />}

      {!loading && claims.length === 0 && (
        <p style={S.empty}>No debates yet — be the first to start one!</p>
      )}

      {claims.map((item, i) => (
        <div
          key={i}
          style={S.card}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}
        >
          <div style={S.rank(i)}>{i + 1}</div>
          <span style={S.claim}>{item.claim}</span>
          <span style={S.count}>{item.count} debate{item.count !== 1 ? 's' : ''}</span>
          <button style={S.debateBtn} onClick={() => handleDebate(item.claim)}>
            Debate this →
          </button>
        </div>
      ))}
    </div>
  )
}
