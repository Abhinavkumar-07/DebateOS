import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { CardSkeleton } from '../components/Skeletons'

const TIERS = [
  { min: 0,    label: 'Beginner',    color: '#888780' },
  { min: 400,  label: 'Thinker',     color: '#0077B6' },
  { min: 600,  label: 'Analyst',     color: '#7B2D8B' },
  { min: 800,  label: 'Debater',     color: '#D4730A' },
  { min: 1000, label: 'Logician',    color: '#C1121F' },
  { min: 1200, label: 'Grandmaster', color: '#FFB703' },
]

function getTier(score) {
  return [...TIERS].reverse().find(t => score >= t.min) || TIERS[0]
}

const MEDAL = ['🥇', '🥈', '🥉']

export default function ScoreLeaderboardPage() {
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('score') // score | debates | wins

  useEffect(() => {
    api.scoreLeaderboard()
      .then(setUsers)
      .catch(() => setUsers([]))
      .finally(() => setLoading(false))
  }, [])

  const sorted = [...users].sort((a, b) => {
    if (tab === 'score')   return b.critical_score - a.critical_score
    if (tab === 'debates') return b.total_debates - a.total_debates
    if (tab === 'wins')    return b.wins_vs_ai - a.wins_vs_ai
    return 0
  })

  return (
    <div style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px', fontFamily: "'Trebuchet MS', sans-serif" }}>

      <h1 style={{ fontSize: 32, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 6px' }}>
        Score leaderboard
      </h1>
      <p style={{ fontSize: 13, color: '#8B9BB4', marginBottom: 28 }}>
        Top critical thinkers on DebateOS — ranked by reasoning quality across all debates.
      </p>

      {/* Podium — top 3 */}
      {!loading && sorted.length >= 3 && (
        <div style={{ display: 'flex', gap: 10, marginBottom: 28, alignItems: 'flex-end' }}>
          {[sorted[1], sorted[0], sorted[2]].map((u, i) => {
            const realRank = i === 0 ? 2 : i === 1 ? 1 : 3
            const tier = getTier(u.critical_score)
            const heights = [110, 140, 90]
            return (
              <div key={u.user_id} style={{
                flex: 1, height: heights[i],
                background: `${tier.color}12`,
                border: `1px solid ${tier.color}40`,
                borderRadius: 14, padding: '14px 12px',
                display: 'flex', flexDirection: 'column', justifyContent: 'flex-end',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 20 }}>{MEDAL[realRank - 1]}</div>
                <div style={{ fontSize: 18, fontWeight: 800, color: tier.color, fontFamily: 'Georgia, serif' }}>{u.critical_score}</div>
                <div style={{ fontSize: 10, color: tier.color, fontWeight: 600 }}>{tier.label}</div>
                <div style={{ fontSize: 9, color: '#8B9BB4', marginTop: 2 }}>{u.total_debates} debates</div>
              </div>
            )
          })}
        </div>
      )}

      {/* Tab selector */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, borderBottom: '1px solid #1a1a2e', paddingBottom: 12 }}>
        {[['score', 'By score'], ['debates', 'Most debates'], ['wins', 'Most wins vs AI']].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)}
            style={{ padding: '6px 14px', fontSize: 12, cursor: 'pointer', background: 'none', border: 'none', color: tab === id ? '#e8eaf0' : '#8B9BB4', fontWeight: tab === id ? 600 : 400, borderBottom: tab === id ? '2px solid #C1121F' : '2px solid transparent' }}>
            {label}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? <CardSkeleton count={8} /> : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {sorted.length === 0 && (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#8B9BB4', fontSize: 13 }}>
              No scores yet — <Link to="/human-vs-ai" style={{ color: '#C1121F' }}>start a Human vs AI debate</Link> to get on the board!
            </div>
          )}
          {sorted.map((u, i) => {
            const tier = getTier(u.critical_score)
            const winRate = u.total_debates > 0 ? Math.round((u.wins_vs_ai / u.total_debates) * 100) : 0
            return (
              <div key={u.user_id} style={{
                display: 'flex', alignItems: 'center', gap: 14,
                background: i < 3 ? `${tier.color}08` : 'rgba(255,255,255,0.02)',
                border: `1px solid ${i < 3 ? `${tier.color}30` : '#1a1a2e'}`,
                borderRadius: 12, padding: '12px 16px',
              }}>
                {/* Rank */}
                <div style={{ width: 28, textAlign: 'center', fontSize: i < 3 ? 18 : 13, color: '#8B9BB4', fontWeight: 700, flexShrink: 0 }}>
                  {i < 3 ? MEDAL[i] : `#${i + 1}`}
                </div>

                {/* Avatar */}
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: tier.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                  {String(i + 1)}
                </div>

                {/* Info */}
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 22, fontWeight: 800, color: tier.color, fontFamily: 'Georgia, serif' }}>{u.critical_score}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 7px', background: `${tier.color}20`, color: tier.color, borderRadius: 99, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{tier.label}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#8B9BB4', marginTop: 2 }}>
                    {u.total_debates} debates · {winRate}% win rate · avg logic {Number(u.avg_logic || 0).toFixed(1)}
                  </div>
                </div>

                {/* Streak */}
                {u.streak > 1 && (
                  <div style={{ fontSize: 11, color: '#FFB703', flexShrink: 0 }}>
                    🔥 {u.streak}d
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div style={{ marginTop: 24, padding: '14px 18px', background: 'rgba(193,18,31,0.06)', border: '1px solid rgba(193,18,31,0.2)', borderRadius: 10, fontSize: 12, color: '#8B9BB4', textAlign: 'center' }}>
        Score is calculated from logic, evidence quality, rhetoric, fallacies made, and wins vs AI. <Link to="/human-vs-ai" style={{ color: '#C1121F' }}>Start debating to earn your score →</Link>
      </div>
    </div>
  )
}
