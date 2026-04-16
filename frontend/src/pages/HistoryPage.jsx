import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { api } from '../lib/api'

const VERDICT_COLOR = { prosecutor: '#C1121F', defender: '#0077B6', tie: '#8B9BB4' }
const VERDICT_LABEL = { prosecutor: 'PRO won', defender: 'DEF won', tie: 'Draw' }

const S = {
  page: { maxWidth: 760, margin: '0 auto', padding: '48px 24px' },
  heading: { fontSize: 32, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 6px' },
  sub: { fontSize: 13, color: '#8B9BB4', marginBottom: 32 },
  stats: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 32 },
  statCard: { background: 'rgba(255,255,255,0.03)', borderRadius: 10, padding: 16, textAlign: 'center' },
  statNum: (color) => ({ fontSize: 28, fontWeight: 800, color, fontFamily: 'Georgia, serif' }),
  statLabel: { fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 3 },
  card: { background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a2e', borderRadius: 12, padding: '14px 18px', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none' },
  claim: { fontSize: 13, color: '#e8eaf0', flex: 1, lineHeight: 1.5 },
  badge: (v) => ({ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 99, background: `${VERDICT_COLOR[v] || '#8B9BB4'}20`, color: VERDICT_COLOR[v] || '#8B9BB4', border: `1px solid ${VERDICT_COLOR[v] || '#8B9BB4'}40`, flexShrink: 0 }),
  score: { fontSize: 11, color: '#8B9BB4', flexShrink: 0, textAlign: 'right' },
  date: { fontSize: 10, color: '#444', flexShrink: 0 },
  empty: { textAlign: 'center', color: '#8B9BB4', marginTop: 60, lineHeight: 1.8 },
  loginBox: { textAlign: 'center', padding: '60px 24px', background: 'rgba(255,255,255,0.02)', borderRadius: 16, border: '1px solid #1a1a2e' },
}

export default function HistoryPage() {
  const { user, signInWithGoogle, getToken } = useAuth()
  const [debates, setDebates] = useState([])
  const [me, setMe] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) { setLoading(false); return }

    Promise.all([api.userDebates(getToken), api.me(getToken)])
      .then(([d, m]) => { setDebates(d); setMe(m) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [user])

  if (!user) {
    return (
      <div style={S.page}>
        <div style={S.loginBox}>
          <h2 style={{ fontSize: 22, fontWeight: 600, color: '#e8eaf0', margin: '0 0 10px' }}>Sign in to see your history</h2>
          <p style={{ color: '#8B9BB4', fontSize: 13, marginBottom: 20 }}>Your debate history, win rates, and stats are saved when you're logged in.</p>
          <button onClick={signInWithGoogle} style={{ padding: '10px 24px', background: '#C1121F', border: 'none', borderRadius: 8, color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
            Sign in with Google
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={S.page}>
      <h1 style={S.heading}>My debates</h1>
      <p style={S.sub}>{user.email}</p>

      {me && (
        <div style={S.stats}>
          <div style={S.statCard}>
            <div style={S.statNum('#e8eaf0')}>{me.total_debates}</div>
            <div style={S.statLabel}>Total debates</div>
          </div>
          <div style={S.statCard}>
            <div style={S.statNum('#C1121F')}>{me.pro_wins}</div>
            <div style={S.statLabel}>PRO victories</div>
          </div>
          <div style={S.statCard}>
            <div style={S.statNum('#0077B6')}>{me.def_wins}</div>
            <div style={S.statLabel}>DEF victories</div>
          </div>
        </div>
      )}

      {loading && <p style={{ color: '#8B9BB4', fontSize: 13 }}>Loading debates…</p>}

      {!loading && debates.length === 0 && (
        <div style={S.empty}>
          <p>No debates yet.</p>
          <p><Link to="/" style={{ color: '#C1121F' }}>Start your first debate →</Link></p>
        </div>
      )}

      {debates.map((d) => (
        <Link to={`/debate/${d.id}`} key={d.id} style={S.card}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
          onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.03)'}>
          <span style={S.claim}>{d.claim}</span>
          {d.verdict && <span style={S.badge(d.verdict)}>{VERDICT_LABEL[d.verdict]}</span>}
          <span style={S.score}>{d.pro_total ?? '–'} – {d.def_total ?? '–'}</span>
          <span style={S.date}>{d.created_at ? new Date(d.created_at).toLocaleDateString() : ''}</span>
        </Link>
      ))}
    </div>
  )
}
