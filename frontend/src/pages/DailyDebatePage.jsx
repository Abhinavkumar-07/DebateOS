import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useDebateStream } from '../hooks/useDebateStream'
import { useAuth } from '../hooks/useAuth'

const SEVERITY_COLOR = { high: '#C1121F', medium: '#D4730A', low: '#7B2D8B' }

function ArgumentBubble({ arg }) {
  const isLeft = arg.agent === 'prosecutor'
  return (
    <div style={{ display: 'flex', flexDirection: isLeft ? 'row' : 'row-reverse', gap: 10, marginBottom: 14, animation: 'fadeSlide 0.4s ease' }}>
      <div style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0, background: isLeft ? '#C1121F' : '#0077B6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff', marginTop: 2 }}>
        {isLeft ? 'PRO' : 'DEF'}
      </div>
      <div style={{ maxWidth: '82%' }}>
        <div style={{ background: isLeft ? 'rgba(193,18,31,0.08)' : 'rgba(0,119,182,0.08)', border: `1px solid ${isLeft ? 'rgba(193,18,31,0.2)' : 'rgba(0,119,182,0.2)'}`, borderRadius: isLeft ? '0 12px 12px 12px' : '12px 0 12px 12px', padding: '11px 13px' }}>
          <p style={{ margin: '0 0 6px', fontSize: 13, color: '#e8eaf0', lineHeight: 1.65 }}>{arg.content}</p>
          <p style={{ margin: 0, fontSize: 10, color: '#8B9BB4' }}>
            <span style={{ color: isLeft ? '#C1121F' : '#0077B6', fontWeight: 600 }}>Evidence: </span>{arg.evidence}
          </p>
          {arg.sources?.length > 0 && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 5 }}>
              {arg.sources.slice(0, 2).map((s, i) => (
                <a key={i} href={s.url} target="_blank" rel="noreferrer"
                  style={{ fontSize: 10, color: '#0077B6', textDecoration: 'none', background: 'rgba(0,119,182,0.1)', padding: '2px 7px', borderRadius: 4 }}>
                  {(s.title || 'Source').slice(0, 28)} ↗
                </a>
              ))}
            </div>
          )}
        </div>
        {/* Inline fallacies */}
        {arg.fallacies?.map((f, i) => (
          <div key={i} style={{ marginTop: 4, padding: '3px 8px', background: 'rgba(212,115,10,0.1)', border: '1px solid rgba(212,115,10,0.3)', borderRadius: 6, display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ background: SEVERITY_COLOR[f.severity] || '#D4730A', color: '#fff', fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, textTransform: 'uppercase' }}>{f.fallacy_type}</span>
            <span style={{ fontSize: 10, color: '#D4730A', fontStyle: 'italic' }}>"{f.quote}"</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function DailyDebatePage() {
  const navigate = useNavigate()
  const { user, getToken } = useAuth()
  const [dotd, setDotd] = useState(null)
  const [loading, setLoading] = useState(true)
  const [userVote, setUserVote] = useState(null)
  const feedRef = useRef(null)

  const { status, claim, proArgs, defArgs, fallacies, scores, verdict, proTotal, defTotal, activeAgent, debateId, startDebate } = useDebateStream(getToken)

  // Fetch today's claim
  useEffect(() => {
    api.debateOfDay()
      .then(data => { setDotd(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  // Auto-scroll feed
  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [proArgs.length, defArgs.length, fallacies.length, verdict])

  // Merge args with their fallacies for inline display
  const enrichedProArgs = proArgs.map(a => ({ ...a, fallacies: fallacies.filter(f => f.agent === 'prosecutor' && f.round === a.round) }))
  const enrichedDefArgs = defArgs.map(a => ({ ...a, fallacies: fallacies.filter(f => f.agent === 'defender' && f.round === a.round) }))

  const allArgs = [
    ...enrichedProArgs.map(a => ({ ...a, side: 'pro' })),
    ...enrichedDefArgs.map(a => ({ ...a, side: 'def' })),
  ].sort((a, b) => a.round - b.round || (a.side === 'pro' ? -1 : 1))

  const roundNums = [...new Set(allArgs.map(a => a.round))]
  const isActive = status === 'debating' || status === 'done'

  const handleVote = async (side) => {
    if (userVote || !dotd) return
    setUserVote(side)
    try {
      await fetch(`/debate-of-day/vote?verdict=${side}`, { method: 'POST' })
      setDotd(prev => ({
        ...prev,
        pro_wins: side === 'prosecutor' ? (prev.pro_wins || 0) + 1 : prev.pro_wins,
        def_wins: side === 'defender' ? (prev.def_wins || 0) + 1 : prev.def_wins,
        total_debates: (prev.total_debates || 0) + 1,
      }))
    } catch {}
  }

  if (loading) return (
    <div style={{ textAlign: 'center', padding: 80, color: '#8B9BB4', fontFamily: "'Trebuchet MS', sans-serif" }}>
      Loading today's debate…
    </div>
  )

  if (!dotd) return (
    <div style={{ textAlign: 'center', padding: 80, fontFamily: "'Trebuchet MS', sans-serif" }}>
      <p style={{ color: '#8B9BB4', marginBottom: 16 }}>No debate claim available today yet.</p>
      <button onClick={() => navigate('/debate')} style={{ padding: '10px 22px', background: '#C1121F', border: 'none', borderRadius: 8, color: '#fff', cursor: 'pointer', fontSize: 13 }}>
        Start your own debate →
      </button>
    </div>
  )

  const total = (dotd.total_debates || 0)
  const proWinPct = total > 0 ? Math.round(((dotd.pro_wins || 0) / total) * 100) : 50
  const defWinPct = total > 0 ? Math.round(((dotd.def_wins || 0) / total) * 100) : 50

  return (
    <div style={{ maxWidth: 820, margin: '0 auto', padding: '32px 24px', fontFamily: "'Trebuchet MS', sans-serif" }}>

      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#C1121F', display: 'inline-block', animation: 'blink 1.5s infinite' }} />
          <span style={{ fontSize: 11, fontWeight: 700, color: '#C1121F', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Debate of the Day</span>
          <span style={{ fontSize: 11, color: '#8B9BB4' }}>· {total.toLocaleString()} debates today</span>
          {dotd.category && <span style={{ fontSize: 10, padding: '2px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: 99, color: '#8B9BB4', textTransform: 'capitalize' }}>{dotd.category}</span>}
          {dotd.difficulty && <span style={{ fontSize: 10, padding: '2px 8px', background: 'rgba(255,255,255,0.06)', borderRadius: 99, color: '#8B9BB4', textTransform: 'capitalize' }}>{dotd.difficulty}</span>}
        </div>

        <h1 style={{ fontSize: 26, fontWeight: 700, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 8px', lineHeight: 1.35 }}>
          "{dotd.claim}"
        </h1>

        {dotd.why_interesting && (
          <p style={{ fontSize: 12, color: '#8B9BB4', margin: 0, lineHeight: 1.6 }}>{dotd.why_interesting}</p>
        )}
      </div>

      {/* Community win rate */}
      <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 12, padding: '14px 18px', marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: '#C1121F', fontWeight: 700 }}>PRO wins {proWinPct}%</span>
          <span style={{ fontSize: 11, color: '#8B9BB4' }}>Community verdict so far</span>
          <span style={{ fontSize: 12, color: '#0077B6', fontWeight: 700 }}>{defWinPct}% DEF wins</span>
        </div>
        <div style={{ height: 8, borderRadius: 99, background: '#0077B6', overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${proWinPct}%`, background: '#C1121F', borderRadius: 99, transition: 'width 0.8s ease' }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 10, color: '#8B9BB4' }}>
          <span>{dotd.pro_wins || 0} PRO wins</span>
          <span>{dotd.draws || 0} draws</span>
          <span>{dotd.def_wins || 0} DEF wins</span>
        </div>
      </div>

      {/* Start debate button */}
      {!isActive && (
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <button
            onClick={() => startDebate(dotd.claim, 3)}
            style={{ padding: '14px 36px', background: '#C1121F', border: 'none', borderRadius: 10, color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}
          >
            Run today's debate →
          </button>
          <p style={{ fontSize: 11, color: '#8B9BB4', marginTop: 8 }}>Takes ~2 minutes · Fully AI-powered · Sources cited live</p>
        </div>
      )}

      {/* Live debate arena */}
      {isActive && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 260px', gap: 0, border: '1px solid #1a1a2e', borderRadius: 16, overflow: 'hidden' }}>

          {/* Feed */}
          <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid #1a1a2e' }}>
            <div style={{ padding: '10px 18px', borderBottom: '1px solid #1a1a2e', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, color: '#8B9BB4' }}>PRO {proTotal} · DEF {defTotal}</span>
              <span style={{ fontSize: 10, color: status === 'debating' ? '#D4730A' : '#2d9e5d' }}>{status === 'debating' ? '● Live' : '● Done'}</span>
            </div>

            <div ref={feedRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 18px', maxHeight: 480 }}>
              {roundNums.map(r => (
                <div key={r}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0 10px' }}>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,0.07)' }} />
                    <span style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Round {r}</span>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,0.07)' }} />
                  </div>
                  {allArgs.filter(a => a.round === r).map((arg, i) => (
                    <ArgumentBubble key={i} arg={arg} />
                  ))}
                </div>
              ))}

              {status === 'debating' && activeAgent && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 0' }}>
                  {[0,1,2].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: activeAgent === 'prosecutor' ? '#C1121F' : '#0077B6', animation: `bounce 1.2s ${i*0.2}s infinite ease-in-out` }} />)}
                  <span style={{ fontSize: 11, color: '#8B9BB4', marginLeft: 4 }}>{activeAgent === 'prosecutor' ? 'PRO' : activeAgent === 'defender' ? 'DEF' : 'Judge'} thinking…</span>
                </div>
              )}

              {/* Verdict */}
              {verdict && (
                <div style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: 20, textAlign: 'center', marginTop: 12, animation: 'fadeSlide 0.6s ease' }}>
                  <div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Verdict · {verdict.confidence}% confidence</div>
                  <div style={{ fontSize: 26, fontWeight: 800, fontFamily: 'Georgia, serif', color: verdict.winner === 'prosecutor' ? '#C1121F' : verdict.winner === 'defender' ? '#0077B6' : '#8B9BB4', marginBottom: 8 }}>
                    {verdict.winner === 'prosecutor' ? 'Prosecutor wins' : verdict.winner === 'defender' ? 'Defender wins' : 'Draw'}
                  </div>
                  <p style={{ fontSize: 12, color: '#8B9BB4', margin: '0 0 14px', lineHeight: 1.6 }}>{verdict.reasoning}</p>

                  {/* Vote on whether you agree */}
                  {!userVote && (
                    <div>
                      <p style={{ fontSize: 11, color: '#8B9BB4', marginBottom: 8 }}>Do you agree with this verdict?</p>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
                        <button onClick={() => handleVote(verdict.winner)} style={{ padding: '7px 16px', background: 'rgba(45,158,93,0.15)', border: '1px solid rgba(45,158,93,0.4)', borderRadius: 7, color: '#2d9e5d', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Yes, I agree</button>
                        <button onClick={() => handleVote(verdict.winner === 'prosecutor' ? 'defender' : 'prosecutor')} style={{ padding: '7px 16px', background: 'rgba(193,18,31,0.1)', border: '1px solid rgba(193,18,31,0.3)', borderRadius: 7, color: '#C1121F', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>No, other side won</button>
                      </div>
                    </div>
                  )}
                  {userVote && <p style={{ fontSize: 12, color: '#2d9e5d' }}>Your vote recorded. Thanks!</p>}

                  <button onClick={() => navigator.clipboard.writeText(`DebateOS Debate of the Day\n"${dotd.claim}"\n\n${verdict.winner === 'prosecutor' ? 'Prosecutor' : 'Defender'} wins (${verdict.confidence}% confidence)\n\ndebateos.app/daily-debate`).then(() => alert('Copied!'))}
                    style={{ marginTop: 10, fontSize: 11, color: '#8B9BB4', background: 'none', border: 'none', cursor: 'pointer', textDecoration: 'underline' }}>
                    Share this debate
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Fallacy sidebar */}
          <div style={{ overflowY: 'auto', padding: 14, maxHeight: 560 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid #1a1a2e' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#D4730A', display: 'inline-block' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: '#D4730A', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Fallacies</span>
              {fallacies.length > 0 && <span style={{ marginLeft: 'auto', background: 'rgba(212,115,10,0.2)', color: '#D4730A', fontSize: 10, padding: '1px 7px', borderRadius: 99 }}>{fallacies.length}</span>}
            </div>
            {fallacies.length === 0
              ? <p style={{ fontSize: 11, color: '#8B9BB4', textAlign: 'center', marginTop: 24, lineHeight: 1.7 }}>None yet.<br />Monitoring…</p>
              : fallacies.map((f, i) => (
                <div key={i} style={{ background: 'rgba(212,115,10,0.08)', border: '1px solid rgba(212,115,10,0.25)', borderRadius: 8, padding: '9px 10px', marginBottom: 7, animation: 'pulseFallacy 0.6s ease' }}>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ background: SEVERITY_COLOR[f.severity] || '#D4730A', color: '#fff', fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, textTransform: 'uppercase' }}>{f.fallacy_type}</span>
                    <span style={{ fontSize: 9, color: '#8B9BB4' }}>{f.agent === 'prosecutor' ? 'PRO' : 'DEF'} R{f.round}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 10, color: '#D4730A', fontStyle: 'italic', lineHeight: 1.4 }}>"{f.quote}"</p>
                </div>
              ))
            }
          </div>
        </div>
      )}
    </div>
  )
}
