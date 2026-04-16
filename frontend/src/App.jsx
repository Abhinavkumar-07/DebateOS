import { Routes, Route, useLocation, useNavigate } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import Navbar from './components/Navbar'
import PdfUpload from './components/PdfUpload'
import TrendingPage from './pages/TrendingPage'
import LandingPage from './pages/LandingPage'
import HumanVsAIPage from './pages/HumanVsAIPage'
import ProfilePage from './pages/ProfilePage'
import ScoreLeaderboardPage from './pages/ScoreLeaderboardPage'
import DailyDebatePage from './pages/DailyDebatePage'
import LeaderboardPage from './pages/LeaderboardPage'
import HistoryPage from './pages/HistoryPage'
import SharePage from './pages/SharePage'
import AuthCallback from './pages/AuthCallback'
import { useDebateStream } from './hooks/useDebateStream'
import { useAuth } from './hooks/useAuth'

// ─── Debate page (homepage) ──────────────────────────────────────────────────

const PRESETS = [
  'AI will replace programmers within 5 years',
  'Remote work is more productive than office work',
  'Social media does more harm than good',
]

const SEVERITY_COLOR = { high: '#C1121F', medium: '#D4730A', low: '#7B2D8B' }
const SEVERITY_BG = { high: 'rgba(193,18,31,0.12)', medium: 'rgba(212,115,10,0.12)', low: 'rgba(123,45,139,0.12)' }

function ThinkingDot({ agent }) {
  const color = agent === 'prosecutor' ? '#C1121F' : agent === 'defender' ? '#0077B6' : '#7B2D8B'
  const label = agent === 'prosecutor' ? 'PRO' : agent === 'defender' ? 'DEF' : 'JDG'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0', animation: 'fadeSlide 0.3s ease' }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff' }}>{label}</div>
      <div style={{ display: 'flex', gap: 4 }}>
        {[0, 1, 2].map(i => <div key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: color, animation: `bounce 1.2s ${i * 0.2}s infinite ease-in-out` }} />)}
      </div>
    </div>
  )
}

function ScoreBar({ label, pro, def }) {
  const total = pro + def || 1
  const proPct = Math.round((pro / total) * 100)
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: '#8B9BB4', marginBottom: 3 }}>
        <span style={{ color: '#C1121F', fontWeight: 700 }}>{pro}</span>
        <span>{label}</span>
        <span style={{ color: '#0077B6', fontWeight: 700 }}>{def}</span>
      </div>
      <div style={{ height: 5, borderRadius: 99, background: '#1a1a2e', overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${proPct}%`, background: '#C1121F', borderRadius: 99, transition: 'width 0.7s ease' }} />
      </div>
    </div>
  )
}

function ArgumentBubble({ arg, side, argFallacies }) {
  const isLeft = side === 'pro'
  return (
    <div style={{ display: 'flex', flexDirection: isLeft ? 'row' : 'row-reverse', gap: 10, marginBottom: 14, animation: 'fadeSlide 0.4s ease' }}>
      <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, background: isLeft ? '#C1121F' : '#0077B6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', marginTop: 2 }}>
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
        </div>
        {argFallacies.map((f, i) => (
          <div key={i} style={{ marginTop: 5, padding: '4px 8px', background: SEVERITY_BG[f.severity], border: `1px solid ${SEVERITY_COLOR[f.severity]}40`, borderRadius: 6, display: 'flex', gap: 7, alignItems: 'center' }}>
            <span style={{ background: SEVERITY_COLOR[f.severity], color: '#fff', fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, textTransform: 'uppercase', flexShrink: 0 }}>{f.fallacy_type}</span>
            <span style={{ fontSize: 10, color: '#8B9BB4', fontStyle: 'italic' }}>"{f.quote}"</span>
          </div>
        ))}
      </div>
    </div>
  )
}

function FallacyPill({ f }) {
  const [open, setOpen] = useState(false)
  return (
    <div onClick={() => setOpen(!open)} style={{ background: SEVERITY_BG[f.severity], border: `1px solid ${SEVERITY_COLOR[f.severity]}60`, borderRadius: 8, padding: '9px 11px', cursor: 'pointer', marginBottom: 7, animation: 'pulseFallacy 0.6s ease' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
        <span style={{ background: SEVERITY_COLOR[f.severity], color: '#fff', fontSize: 8, fontWeight: 700, padding: '2px 6px', borderRadius: 4, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{f.fallacy_type}</span>
        <span style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase' }}>{f.agent === 'prosecutor' ? 'PRO' : 'DEF'} · R{f.round}</span>
        <span style={{ marginLeft: 'auto', fontSize: 10, color: '#8B9BB4' }}>{open ? '▲' : '▼'}</span>
      </div>
      <p style={{ margin: '5px 0 0', fontSize: 11, color: SEVERITY_COLOR[f.severity], fontStyle: 'italic', lineHeight: 1.4 }}>"{f.quote}"</p>
      {open && <p style={{ margin: '5px 0 0', fontSize: 11, color: '#8B9BB4', lineHeight: 1.55 }}>{f.explanation}</p>}
    </div>
  )
}

function VerdictCard({ verdict, proTotal, defTotal, claim, debateId }) {
  const isProWin = verdict.winner === 'prosecutor'
  const winColor = isProWin ? '#C1121F' : verdict.winner === 'defender' ? '#0077B6' : '#8B9BB4'
  const shareUrl = `${window.location.origin}/debate/${debateId}`

  return (
    <div style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 24, textAlign: 'center', animation: 'fadeSlide 0.7s ease', marginTop: 8 }}>
      <div style={{ fontSize: 10, color: '#8B9BB4', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 }}>Debate concluded · {verdict.confidence}% confidence</div>
      <div style={{ fontSize: 36, fontWeight: 800, fontFamily: 'Georgia, serif', color: winColor, marginBottom: 6 }}>
        {isProWin ? 'Prosecutor wins' : verdict.winner === 'defender' ? 'Defender wins' : 'Draw'}
      </div>
      <p style={{ fontSize: 13, color: '#8B9BB4', lineHeight: 1.75, maxWidth: 460, margin: '0 auto 20px' }}>{verdict.reasoning}</p>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 20 }}>
        {[{l:'PRO score',v:proTotal,c:'#C1121F'},{l:'DEF score',v:defTotal,c:'#0077B6'},{l:'PRO fallacies',v:verdict.total_fallacies_pro,c:'#D4730A'},{l:'DEF fallacies',v:verdict.total_fallacies_def,c:'#7B2D8B'}].map(s => (
          <div key={s.l} style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 26, fontWeight: 800, color: s.c, fontFamily: 'Georgia, serif' }}>{s.v}</div>
            <div style={{ fontSize: 9, color: '#8B9BB4', marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{s.l}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <button onClick={() => navigator.clipboard.writeText(shareUrl).then(() => alert('Link copied!'))}
          style={{ fontSize: 12, padding: '7px 16px', cursor: 'pointer' }}>Copy share link</button>
        <button onClick={() => navigator.clipboard.writeText(`DebateOS verdict on "${claim}"\n${isProWin?'Prosecutor':'Defender'} wins (${verdict.confidence}% confidence)\nPRO ${proTotal} – DEF ${defTotal}\n\n${verdict.reasoning}`).then(() => alert('Copied!'))}
          style={{ fontSize: 12, padding: '7px 16px', cursor: 'pointer' }}>Copy verdict text</button>
      </div>
    </div>
  )
}

function DebatePage() {
  const [inputClaim, setInputClaim] = useState('')
  const [maxRounds, setMaxRounds] = useState(3)
  const [pdfDebateId, setPdfDebateId] = useState(null)
  const feedRef = useRef(null)
  const location = useLocation()
  const { getToken } = useAuth()

  const { status, claim, proArgs, defArgs, fallacies, scores, verdict, proTotal, defTotal, activeAgent, debateId, startDebate, reset } = useDebateStream(getToken)

  // Prefill from trending page
  useEffect(() => {
    if (location.state?.prefill) {
      setInputClaim(location.state.prefill)
      if (location.state?.autoStart) {
        setTimeout(() => startDebate(location.state.prefill, maxRounds), 100)
      }
    }
  }, [])

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [proArgs.length, defArgs.length, fallacies.length, verdict, activeAgent])

  const handleStart = () => { if (inputClaim.trim()) startDebate(inputClaim.trim(), maxRounds, pdfDebateId) }
  const isActive = status === 'debating' || status === 'done'
  const latestScores = scores[scores.length - 1]

  const allArgs = [
    ...proArgs.map(a => ({ ...a, side: 'pro' })),
    ...defArgs.map(a => ({ ...a, side: 'def' })),
  ].sort((a, b) => a.round - b.round || (a.side === 'pro' ? -1 : 1))
  const roundNums = [...new Set(allArgs.map(a => a.round))]

  return (
    <div style={{ height: 'calc(100vh - 53px)', display: 'flex', flexDirection: 'column' }}>

      {!isActive && (
        <div style={{ maxWidth: 620, margin: '64px auto 0', padding: '0 24px', textAlign: 'center', flex: 1 }}>
          <div style={{ fontSize: 11, color: '#D4730A', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 14 }}>● RAG-powered · Fallacy Detection Panel active</div>
          <h1 style={{ fontSize: 52, fontWeight: 800, fontFamily: 'Georgia, serif', margin: '0 0 10px', lineHeight: 1.05, color: '#e8eaf0' }}>
            <span style={{ color: '#C1121F' }}>Argue</span> any claim.
          </h1>
          <p style={{ color: '#8B9BB4', fontSize: 14, marginBottom: 32, lineHeight: 1.7 }}>
            Two AI agents argue opposite sides. Real web sources ground every argument. Fallacies are caught live. A judge scores and delivers a verdict.
          </p>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <input value={inputClaim} onChange={e => setInputClaim(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleStart()}
              placeholder="Enter a claim to debate…" style={{ flex: 1, fontSize: 14, padding: '12px 16px' }} />
            <button onClick={handleStart} style={{ padding: '12px 22px', fontSize: 14, cursor: 'pointer', fontWeight: 700, background: '#C1121F', border: 'none', color: '#fff', borderRadius: 8 }}>
              Start →
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center', marginBottom: 20 }}>
            <span style={{ fontSize: 12, color: '#8B9BB4' }}>Rounds:</span>
            {[2, 3, 4].map(r => (
              <button key={r} onClick={() => setMaxRounds(r)}
                style={{ padding: '4px 14px', fontSize: 12, cursor: 'pointer', fontWeight: r === maxRounds ? 700 : 400, border: r === maxRounds ? '1px solid #C1121F' : '1px solid rgba(255,255,255,0.1)', color: r === maxRounds ? '#C1121F' : '#8B9BB4', background: 'transparent', borderRadius: 6 }}>
                {r}
              </button>
            ))}
          </div>
          <PdfUpload onReady={setPdfDebateId} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {PRESETS.map(p => <button key={p} onClick={() => setInputClaim(p)} style={{ fontSize: 11, padding: '6px 13px', cursor: 'pointer', color: '#8B9BB4' }}>{p}</button>)}
          </div>
        </div>
      )}

      {isActive && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 272px', flex: 1, overflow: 'hidden' }}>
          <div style={{ display: 'flex', flexDirection: 'column', borderRight: '1px solid #1a1a2e', overflow: 'hidden' }}>
            <div style={{ padding: '10px 22px', borderBottom: '1px solid #1a1a2e', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 11, color: '#8B9BB4' }}>Claim:</span>
              <span style={{ fontSize: 12, color: '#e8eaf0', flex: 1 }}>{claim}</span>
              <span style={{ fontSize: 10, color: status === 'debating' ? '#D4730A' : '#2d9e5d', flexShrink: 0 }}>{status === 'debating' ? '● Live' : '● Done'}</span>
              <button onClick={reset} style={{ fontSize: 10, padding: '4px 10px', cursor: 'pointer', marginLeft: 8 }}>← New</button>
            </div>

            {latestScores && (
              <div style={{ padding: '10px 22px', borderBottom: '1px solid #1a1a2e' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                  <span style={{ color: '#C1121F', fontWeight: 700, fontSize: 13 }}>PRO {proTotal}</span>
                  <span style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Score</span>
                  <span style={{ color: '#0077B6', fontWeight: 700, fontSize: 13 }}>{defTotal} DEF</span>
                </div>
                <ScoreBar label="Logic" pro={latestScores.pro_logic} def={latestScores.def_logic} />
                <ScoreBar label="Evidence" pro={latestScores.pro_evidence} def={latestScores.def_evidence} />
                <ScoreBar label="Rhetoric" pro={latestScores.pro_rhetoric} def={latestScores.def_rhetoric} />
                <div style={{ textAlign: 'center', fontSize: 10, color: latestScores.round_winner === 'prosecutor' ? '#C1121F' : '#0077B6', marginTop: 5 }}>
                  R{latestScores.round} · {latestScores.reasoning}
                </div>
              </div>
            )}

            <div ref={feedRef} style={{ flex: 1, overflowY: 'auto', padding: '16px 22px' }}>
              {roundNums.map(r => (
                <div key={r}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '14px 0 10px' }}>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,0.07)' }} />
                    <span style={{ fontSize: 10, color: '#8B9BB4', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Round {r}</span>
                    <div style={{ flex: 1, height: '0.5px', background: 'rgba(255,255,255,0.07)' }} />
                  </div>
                  {allArgs.filter(a => a.round === r).map((arg, i) => (
                    <ArgumentBubble key={i} arg={arg} side={arg.side}
                      argFallacies={fallacies.filter(f => f.agent === arg.agent && f.round === arg.round)} />
                  ))}
                </div>
              ))}
              {status === 'debating' && activeAgent && <ThinkingDot agent={activeAgent} />}
              {verdict && <VerdictCard verdict={verdict} proTotal={proTotal} defTotal={defTotal} claim={claim} debateId={debateId} />}
            </div>
          </div>

          <div style={{ overflowY: 'auto', padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid #1a1a2e' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#D4730A', display: 'inline-block', animation: status === 'debating' ? 'blink 2s infinite' : 'none' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: '#D4730A', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Fallacy panel</span>
              {fallacies.length > 0 && <span style={{ marginLeft: 'auto', background: 'rgba(212,115,10,0.2)', color: '#D4730A', fontSize: 10, padding: '1px 8px', borderRadius: 99 }}>{fallacies.length} caught</span>}
            </div>
            {fallacies.length === 0
              ? <p style={{ fontSize: 11, color: '#8B9BB4', textAlign: 'center', marginTop: 28, lineHeight: 1.7 }}>No fallacies detected yet.<br />Monitoring both agents…</p>
              : fallacies.map((f, i) => <FallacyPill key={i} f={f} />)
            }
            {fallacies.length >= 2 && (
              <div style={{ marginTop: 14, padding: 10, background: 'rgba(255,255,255,0.02)', borderRadius: 8, border: '1px solid #1a1a2e' }}>
                <div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 7 }}>By agent</div>
                {[{ l: 'PRO', a: 'prosecutor', c: '#C1121F' }, { l: 'DEF', a: 'defender', c: '#0077B6' }].map(x => (
                  <div key={x.l} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <span style={{ fontSize: 11, color: x.c, fontWeight: 700 }}>{x.l}</span>
                    <span style={{ fontSize: 11, color: '#8B9BB4' }}>{fallacies.filter(f => f.agent === x.a).length} fallacies</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Root App ──────────────────────────────────────────────────────────────────

export default function App() {
  return (
    <div style={{ minHeight: '100vh', background: '#0A0A0F', color: '#e8eaf0', fontFamily: "'Trebuchet MS', sans-serif" }}>
      <Navbar />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/trending" element={<TrendingPage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/debate/:id" element={<SharePage />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        
        <Route path="/human-vs-ai" element={<HumanVsAIPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/scores" element={<ScoreLeaderboardPage />} />
        <Route path="/daily-debate" element={<DailyDebatePage />} />
        <Route path="/debate" element={<DebatePage />} />
      </Routes>
    </div>
  )
}
