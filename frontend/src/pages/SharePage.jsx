import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api } from '../lib/api'

const VERDICT_COLOR = { prosecutor: '#C1121F', defender: '#0077B6', tie: '#8B9BB4' }

export default function SharePage() {
  const { id } = useParams()
  const [debate, setDebate] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    api.getDebate(id)
      .then(setDebate)
      .catch(() => setError('Debate not found.'))
      .finally(() => setLoading(false))
  }, [id])

  const handleCopy = () => {
    navigator.clipboard.writeText(window.location.href)
    alert('Link copied!')
  }

  if (loading) return <div style={{ textAlign: 'center', padding: 80, color: '#8B9BB4' }}>Loading debate…</div>
  if (error) return <div style={{ textAlign: 'center', padding: 80, color: '#C1121F' }}>{error} <Link to="/" style={{ color: '#0077B6' }}>Start a new debate →</Link></div>

  const proArgs = JSON.parse(debate.pro_arguments || '[]')
  const defArgs = JSON.parse(debate.def_arguments || '[]')
  const fallacies = JSON.parse(debate.fallacy_alerts || '[]')
  const winColor = VERDICT_COLOR[debate.verdict] || '#8B9BB4'

  // Merge and sort by round
  const allArgs = [
    ...proArgs.map(a => ({ ...a, side: 'pro' })),
    ...defArgs.map(a => ({ ...a, side: 'def' })),
  ].sort((a, b) => a.round - b.round || (a.side === 'pro' ? -1 : 1))
  const rounds = [...new Set(allArgs.map(a => a.round))]

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px', fontFamily: "'Trebuchet MS', sans-serif" }}>

      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>DebateOS · Shared debate</div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#e8eaf0', margin: '0 0 16px', lineHeight: 1.4 }}>"{debate.claim}"</h1>

        {/* Verdict banner */}
        {debate.verdict && (
          <div style={{ background: `${winColor}15`, border: `1px solid ${winColor}40`, borderRadius: 12, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <div>
              <div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Verdict · {debate.confidence}% confidence</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: winColor, fontFamily: 'Georgia, serif' }}>
                {debate.verdict === 'prosecutor' ? 'Prosecutor wins' : debate.verdict === 'defender' ? 'Defender wins' : 'Draw'}
              </div>
              {debate.verdict_reasoning && <p style={{ margin: '6px 0 0', fontSize: 12, color: '#8B9BB4', lineHeight: 1.6 }}>{debate.verdict_reasoning}</p>}
            </div>
            <div style={{ marginLeft: 'auto', display: 'flex', gap: 16, flexShrink: 0 }}>
              {[{l:'PRO',v:debate.pro_total,c:'#C1121F'},{l:'DEF',v:debate.def_total,c:'#0077B6'},{l:'Fallacies',v:fallacies.length,c:'#D4730A'}].map(s => (
                <div key={s.l} style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 800, color: s.c, fontFamily: 'Georgia, serif' }}>{s.v}</div>
                  <div style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase' }}>{s.l}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={handleCopy} style={{ fontSize: 12, padding: '6px 14px', borderRadius: 6, border: '1px solid #1a1a2e', background: 'transparent', color: '#8B9BB4', cursor: 'pointer' }}>
            Copy link
          </button>
          <Link to="/" style={{ fontSize: 12, padding: '6px 14px', borderRadius: 6, border: '1px solid rgba(193,18,31,0.4)', background: 'rgba(193,18,31,0.1)', color: '#C1121F', textDecoration: 'none' }}>
            Run your own debate →
          </Link>
        </div>
      </div>

      {/* Transcript */}
      {rounds.map(r => (
        <div key={r}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '20px 0 12px' }}>
            <div style={{ flex: 1, height: '0.5px', background: '#1a1a2e' }} />
            <span style={{ fontSize: 10, color: '#8B9BB4', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Round {r}</span>
            <div style={{ flex: 1, height: '0.5px', background: '#1a1a2e' }} />
          </div>
          {allArgs.filter(a => a.round === r).map((arg, i) => {
            const isLeft = arg.side === 'pro'
            const argFallacies = fallacies.filter(f => f.agent === arg.agent && f.round === arg.round)
            return (
              <div key={i} style={{ display: 'flex', flexDirection: isLeft ? 'row' : 'row-reverse', gap: 10, marginBottom: 14 }}>
                <div style={{ width: 30, height: 30, borderRadius: '50%', background: isLeft ? '#C1121F' : '#0077B6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff', flexShrink: 0, marginTop: 2 }}>
                  {isLeft ? 'PRO' : 'DEF'}
                </div>
                <div style={{ maxWidth: '80%' }}>
                  <div style={{ background: isLeft ? 'rgba(193,18,31,0.07)' : 'rgba(0,119,182,0.07)', border: `1px solid ${isLeft ? 'rgba(193,18,31,0.2)' : 'rgba(0,119,182,0.2)'}`, borderRadius: isLeft ? '0 12px 12px 12px' : '12px 0 12px 12px', padding: '12px 14px' }}>
                    <p style={{ margin: 0, fontSize: 13, color: '#e8eaf0', lineHeight: 1.65 }}>{arg.content}</p>
                    <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <p style={{ margin: '0 0 3px', fontSize: 11, color: '#8B9BB4' }}>
                        <span style={{ color: isLeft ? '#C1121F' : '#0077B6', fontWeight: 600 }}>Evidence: </span>{arg.evidence}
                      </p>
                      {arg.sources?.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 5 }}>
                          {arg.sources.map((s, j) => (
                            <a key={j} href={s.url} target="_blank" rel="noreferrer"
                              style={{ fontSize: 10, color: '#0077B6', textDecoration: 'none', background: 'rgba(0,119,182,0.1)', padding: '2px 7px', borderRadius: 4 }}>
                              {s.title?.slice(0, 30) || 'Source'} ↗
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  {argFallacies.map((f, j) => (
                    <div key={j} style={{ marginTop: 5, padding: '4px 8px', background: 'rgba(212,115,10,0.1)', border: '1px solid rgba(212,115,10,0.3)', borderRadius: 6, display: 'flex', gap: 7, alignItems: 'center' }}>
                      <span style={{ background: '#D4730A', color: '#fff', fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, textTransform: 'uppercase' }}>{f.fallacy_type}</span>
                      <span style={{ fontSize: 10, color: '#8B9BB4', fontStyle: 'italic' }}>"{f.quote}"</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
