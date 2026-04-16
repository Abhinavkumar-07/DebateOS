import { useState, useEffect } from 'react'
import { api } from '../lib/api'

const FALLACY_COLORS = {
  'Strawman argument': '#C1121F',
  'Weak evidence': '#D4730A',
  'Appeal to authority': '#7B2D8B',
  'Hasty generalisation': '#0077B6',
  'False dichotomy': '#0F6E56',
  'Ad hominem': '#993C1D',
  'Slippery slope': '#534AB7',
  'Circular reasoning': '#185FA5',
  'Red herring': '#3B6D11',
  'Appeal to emotion': '#D4537E',
  'Post hoc reasoning': '#BA7517',
  'Loaded question': '#444441',
}

const S = {
  page: { maxWidth: 760, margin: '0 auto', padding: '48px 24px' },
  heading: { fontSize: 32, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 6px' },
  sub: { fontSize: 13, color: '#8B9BB4', marginBottom: 36 },
  grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12 },
  card: (color) => ({ background: 'rgba(255,255,255,0.03)', border: `1px solid ${color}40`, borderRadius: 12, padding: '16px', borderLeft: `3px solid ${color}` }),
  fallacyName: (color) => ({ fontSize: 12, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }),
  count: { fontSize: 28, fontWeight: 800, color: '#e8eaf0', fontFamily: 'Georgia, serif' },
  label: { fontSize: 10, color: '#8B9BB4', marginTop: 2 },
  bar: (pct, color) => ({ height: 4, borderRadius: 99, background: '#1a1a2e', marginTop: 10, overflow: 'hidden', position: 'relative' }),
  barFill: (pct, color) => ({ height: '100%', width: `${pct}%`, background: color, borderRadius: 99, transition: 'width 1s ease' }),
  section: { marginBottom: 48 },
  secTitle: { fontSize: 14, fontWeight: 600, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 16 },
}

export default function LeaderboardPage() {
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.fallacyStats()
      .then(setStats)
      .catch(() => setStats({}))
      .finally(() => setLoading(false))
  }, [])

  const entries = Object.entries(stats)
  const maxCount = entries[0]?.[1] || 1
  const total = entries.reduce((s, [, n]) => s + n, 0)

  return (
    <div style={S.page}>
      <h1 style={S.heading}>Fallacy leaderboard</h1>
      <p style={S.sub}>
        Every fallacy caught by DebateOS across all {total.toLocaleString()} detections — ranked by frequency.
      </p>

      {loading && <p style={{ color: '#8B9BB4', fontSize: 14 }}>Loading stats…</p>}

      {!loading && entries.length === 0 && (
        <p style={{ color: '#8B9BB4', fontSize: 14, textAlign: 'center', marginTop: 60 }}>
          No fallacies detected yet — start a debate to populate the leaderboard!
        </p>
      )}

      {!loading && entries.length > 0 && (
        <>
          {/* Top 3 podium */}
          <div style={{ display: 'flex', gap: 12, marginBottom: 32, alignItems: 'flex-end' }}>
            {entries.slice(0, 3).map(([name, count], i) => {
              const color = FALLACY_COLORS[name] || '#8B9BB4'
              const heights = [120, 90, 70]
              return (
                <div key={name} style={{ flex: 1, background: `${color}15`, border: `1px solid ${color}40`, borderRadius: 12, padding: '16px 12px', textAlign: 'center', height: heights[i], display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>#{i + 1}</div>
                  <div style={{ fontSize: 22, fontWeight: 800, color: '#e8eaf0', fontFamily: 'Georgia, serif' }}>{count}</div>
                  <div style={{ fontSize: 10, color, marginTop: 4, lineHeight: 1.3 }}>{name}</div>
                </div>
              )
            })}
          </div>

          {/* Full list */}
          <div style={S.section}>
            <div style={S.secTitle}>All fallacy types</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {entries.map(([name, count]) => {
                const color = FALLACY_COLORS[name] || '#8B9BB4'
                const pct = Math.round((count / maxCount) * 100)
                return (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'rgba(255,255,255,0.02)', borderRadius: 8, padding: '10px 14px' }}>
                    <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: '#e8eaf0', flex: 1 }}>{name}</span>
                    <div style={{ width: 120, height: 4, background: '#1a1a2e', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 99 }} />
                    </div>
                    <span style={{ fontSize: 12, fontWeight: 700, color, minWidth: 28, textAlign: 'right' }}>{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
