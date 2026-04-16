import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { api } from '../lib/api'
import { ProfileSkeleton } from '../components/Skeletons'

// Score tiers — ELO-style
const TIERS = [
  { min: 0,    max: 399,  label: 'Beginner',    color: '#888780',  desc: 'Just getting started' },
  { min: 400,  max: 599,  label: 'Thinker',     color: '#0077B6',  desc: 'Building solid reasoning' },
  { min: 600,  max: 799,  label: 'Analyst',     color: '#7B2D8B',  desc: 'Sharp critical mind' },
  { min: 800,  max: 999,  label: 'Debater',     color: '#D4730A',  desc: 'Consistently strong arguments' },
  { min: 1000, max: 1199, label: 'Logician',    color: '#C1121F',  desc: 'Near-flawless reasoning' },
  { min: 1200, max: 9999, label: 'Grandmaster', color: '#FFB703',  desc: 'Elite critical thinker' },
]

function getTier(score) {
  return TIERS.find(t => score >= t.min && score <= t.max) || TIERS[0]
}

function ScoreMeter({ score }) {
  const tier = getTier(score)
  const nextTier = TIERS[TIERS.indexOf(tier) + 1]
  const pct = nextTier
    ? Math.round(((score - tier.min) / (nextTier.min - tier.min)) * 100)
    : 100

  return (
    <div style={{ textAlign: 'center', padding: '32px 24px' }}>
      {/* Big score */}
      <div style={{ fontSize: 72, fontWeight: 800, fontFamily: 'Georgia, serif', color: tier.color, lineHeight: 1 }}>
        {score}
      </div>
      <div style={{ fontSize: 11, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '8px 0 4px' }}>
        Critical Thinking Score
      </div>

      {/* Tier badge */}
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: `${tier.color}18`, border: `1px solid ${tier.color}50`, borderRadius: 99, padding: '6px 18px', margin: '12px 0' }}>
        <span style={{ fontSize: 14, fontWeight: 800, color: tier.color }}>{tier.label}</span>
        <span style={{ fontSize: 11, color: '#8B9BB4' }}>{tier.desc}</span>
      </div>

      {/* Progress to next tier */}
      {nextTier && (
        <div style={{ maxWidth: 320, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#8B9BB4', marginBottom: 5 }}>
            <span>{tier.label}</span>
            <span>{pct}% to {nextTier.label}</span>
          </div>
          <div style={{ height: 6, borderRadius: 99, background: '#1a1a2e', overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${pct}%`, background: tier.color, borderRadius: 99, transition: 'width 1.2s cubic-bezier(.4,0,.2,1)' }} />
          </div>
          <div style={{ fontSize: 10, color: '#8B9BB4', marginTop: 4, textAlign: 'right' }}>
            {nextTier.min - score} points to {nextTier.label}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, sub, color }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a2e', borderRadius: 12, padding: '16px', textAlign: 'center' }}>
      <div style={{ fontSize: 28, fontWeight: 800, color: color || '#e8eaf0', fontFamily: 'Georgia, serif' }}>{value}</div>
      <div style={{ fontSize: 11, color: '#e8eaf0', marginTop: 3 }}>{label}</div>
      {sub && <div style={{ fontSize: 10, color: '#8B9BB4', marginTop: 2 }}>{sub}</div>}
    </div>
  )
}

function SkillBar({ label, value, color }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#8B9BB4', marginBottom: 5 }}>
        <span>{label}</span>
        <span style={{ color: '#e8eaf0', fontWeight: 600 }}>{Number(value).toFixed(1)}/10</span>
      </div>
      <div style={{ height: 6, borderRadius: 99, background: '#1a1a2e', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(value / 10) * 100}%`, background: color, borderRadius: 99, transition: 'width 1s ease' }} />
      </div>
    </div>
  )
}

export default function ProfilePage() {
  const { user, signInWithGoogle, getToken } = useAuth()
  const [scoreData, setScoreData] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  useEffect(() => {
    if (!user) { setLoading(false); return }
    api.getUserScore(getToken)
      .then(setScoreData)
      .catch(() => setScoreData({ critical_score: 500, total_debates: 0, streak: 0 }))
      .finally(() => setLoading(false))
  }, [user])

  if (!user) return (
    <div style={{ maxWidth: 560, margin: '80px auto', padding: '0 24px', textAlign: 'center', fontFamily: "'Trebuchet MS', sans-serif" }}>
      <div style={{ fontSize: 48, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', marginBottom: 12 }}>?</div>
      <h2 style={{ fontSize: 22, color: '#e8eaf0', margin: '0 0 10px' }}>Your critical thinking score</h2>
      <p style={{ color: '#8B9BB4', fontSize: 13, lineHeight: 1.7, marginBottom: 24 }}>
        Sign in to track your reasoning quality over time. Every debate you run updates your score based on logic, evidence, and fallacies caught.
      </p>
      <button onClick={signInWithGoogle}
        style={{ padding: '12px 28px', background: '#C1121F', border: 'none', borderRadius: 8, color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
        Sign in with Google →
      </button>
    </div>
  )

  if (loading) return <ProfileSkeleton />

  const s = scoreData || {}
  const score = s.critical_score || 500
  const tier = getTier(score)
  const winRate = s.total_debates > 0 ? Math.round((s.wins_vs_ai / s.total_debates) * 100) : 0

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '32px 24px', fontFamily: "'Trebuchet MS', sans-serif" }}>

      {/* Score hero */}
      <div style={{ background: `${tier.color}08`, border: `1px solid ${tier.color}30`, borderRadius: 20, marginBottom: 20, overflow: 'hidden' }}>
        <ScoreMeter score={score} />

        {/* Streak */}
        {s.streak > 0 && (
          <div style={{ textAlign: 'center', paddingBottom: 20 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,183,3,0.12)', border: '1px solid rgba(255,183,3,0.3)', borderRadius: 99, padding: '5px 14px' }}>
              <span style={{ fontSize: 14 }}>🔥</span>
              <span style={{ fontSize: 12, color: '#FFB703', fontWeight: 600 }}>{s.streak} day streak</span>
              {s.longest_streak > s.streak && (
                <span style={{ fontSize: 10, color: '#8B9BB4' }}>· best: {s.longest_streak}</span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stats grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10, marginBottom: 20 }}>
        <StatCard label="Debates run" value={s.total_debates || 0} color="#e8eaf0" />
        <StatCard label="Win rate vs AI" value={`${winRate}%`} color="#2d9e5d" sub={`${s.wins_vs_ai || 0}W / ${s.losses_vs_ai || 0}L`} />
        <StatCard label="Fallacies made" value={s.fallacies_made || 0} color="#D4730A" sub="lower is better" />
        <StatCard label="Longest streak" value={`${s.longest_streak || 0}d`} color="#FFB703" />
      </div>

      {/* Skill breakdown */}
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 14, padding: '20px 20px' }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#e8eaf0', marginBottom: 16 }}>Skill breakdown</div>
        <SkillBar label="Logic" value={s.avg_logic || 0} color="#C1121F" />
        <SkillBar label="Evidence quality" value={s.avg_evidence || 0} color="#0077B6" />
        <SkillBar label="Rhetoric" value={s.avg_rhetoric || 0} color="#7B2D8B" />
        <p style={{ fontSize: 11, color: '#8B9BB4', margin: '14px 0 0', lineHeight: 1.6 }}>
          Scores are averaged across all your Human vs AI debates. Run more debates to improve accuracy.
        </p>
      </div>

      {/* CTA */}
      <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
        <button onClick={() => navigate('/human-vs-ai')}
          style={{ flex: 1, padding: '12px', background: '#C1121F', border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          Practice to improve score →
        </button>
        <Link to="/history"
          style={{ flex: 1, padding: '12px', background: 'transparent', border: '1px solid #1a1a2e', borderRadius: 8, color: '#8B9BB4', fontSize: 13, textAlign: 'center', textDecoration: 'none' }}>
          View debate history
        </Link>
      </div>

      {/* Share score */}
      <div style={{ marginTop: 12, textAlign: 'center' }}>
        <button onClick={() => navigator.clipboard.writeText(`My DebateOS Critical Thinking Score: ${score} (${tier.label})\nWin rate: ${winRate}% · ${s.total_debates} debates\ndebateos.app/profile`).then(() => alert('Copied!'))}
          style={{ fontSize: 11, color: '#8B9BB4', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
          Copy score to share on LinkedIn
        </button>
      </div>
    </div>
  )
}
