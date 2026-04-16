import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { api } from '../lib/api'

// ─── Live demo data (pre-run debate, shown like MiroFish's live demo) ──────────
const DEMO_DEBATE = {
  claim: "Artificial intelligence will replace programmers within 5 years",
  stats: { agents: 3, rounds: 3, arguments: 6, fallacies: 3, duration: "2 min" },
  verdict: { winner: "defender", confidence: 67, pro_total: 71, def_total: 82 },
  transcript: [
    {
      round: 1, agent: "prosecutor", side: "pro",
      content: "AI coding tools like GitHub Copilot already complete 46% of code in files where they're enabled. Studies show junior developer tasks are being fully automated — the trajectory is clear.",
      evidence: "GitHub's own 2023 data shows Copilot completes 46% of code — github.blog/2023-06-27",
      fallacy: null,
    },
    {
      round: 1, agent: "defender", side: "def",
      content: "Code completion is not programming. Programming is architecture, debugging complex systems, understanding business requirements, and making judgment calls. These require human reasoning that AI demonstrably lacks.",
      evidence: "Stack Overflow 2024 survey: 62% of developers report AI tools require significant manual correction — survey.stackoverflow.co/2024",
      fallacy: null,
    },
    {
      round: 2, agent: "prosecutor", side: "pro",
      content: "Devin AI completed 14% of real SWE-Bench tasks autonomously — a benchmark designed for senior engineers. The rate of improvement follows an exponential curve.",
      evidence: "SWE-Bench evaluation, Cognition AI, 2024 — cognition.ai/blog/swe-bench-technical",
      fallacy: null,
    },
    {
      round: 2, agent: "defender", side: "def",
      content: "14% autonomously means 86% failure. And 'within 5 years' is a specific claim that ignores the wall of complexity: security, multi-system integration, regulatory compliance, and liability — none of which AI can own.",
      evidence: "McKinsey Global Institute: less than 30% of developer work is automatable by 2030 — mckinsey.com/capabilities/quantumblack",
      fallacy: { type: "Hasty generalisation", severity: "medium", quote: "the rate of improvement follows an exponential curve" },
    },
    {
      round: 3, agent: "prosecutor", side: "pro",
      content: "History shows every major technological shift was underestimated. Assembly programmers said C would never replace them. The question is not if, but when.",
      evidence: "Historical precedent: every automation wave eliminated the predicted jobs within a decade",
      fallacy: { type: "Appeal to emotion", severity: "low", quote: "History shows every major technological shift was underestimated" },
    },
    {
      round: 3, agent: "defender", side: "def",
      content: "Previous automation created more programming jobs, not fewer — COBOL programmers are still paid $200/hour in 2024. Demand for software grows faster than AI can supply it. The 5-year claim is falsifiable and all evidence contradicts it.",
      evidence: "BLS Occupational Outlook: Software developer jobs projected +25% growth through 2032 — bls.gov/ooh/computer-and-information-technology",
      fallacy: null,
    },
  ],
}

// Fetched live from backend
const DEBATE_OF_DAY_FALLBACK = {
  claim: "India should make voting mandatory for all citizens",
  debates_today: 1847,
  pro_wins: 52,
  def_wins: 38,
  draws: 10,
  top_fallacy: "Appeal to authority",
  ends_in: "6h 23m",
}

const HOW_IT_WORKS = [
  { step: "01", title: "Submit any claim", body: "Type any claim — political, scientific, business, philosophical. Or pick from today's trending topics." },
  { step: "02", title: "Agents retrieve real evidence", body: "Prosecutor and Defender agents search the live web for real sources. No hallucination — every argument cites a URL." },
  { step: "03", title: "Watch the live debate", body: "Arguments stream in real time. The Fallacy Detection Panel catches bad reasoning as it happens." },
  { step: "04", title: "Get a verified verdict", body: "The Judge scores logic, evidence, and rhetoric. You get a confidence-scored verdict you can share, challenge, or build on." },
]

const MODES = [
  { id: "ai_vs_ai", label: "AI vs AI", desc: "Two agents argue. You watch and learn.", color: "#C1121F", tag: "Classic" },
  { id: "human_vs_ai", label: "Human vs AI", desc: "You argue one side. AI argues the other. Judge scores you.", color: "#0077B6", tag: "Practice" },
  { id: "friend_vs_friend", label: "Friend vs Friend", desc: "Two humans debate. AI acts as impartial judge only.", color: "#7B2D8B", tag: "Multiplayer" },
  { id: "daily", label: "Debate of the Day", desc: "One claim. Everyone debates it. Rankings reset at midnight.", color: "#D4730A", tag: "Daily" },
]

const PRICING = [
  { plan: "Free", price: "0", per: "forever", features: ["3 debates/day", "AI vs AI mode", "Share results", "Trending topics"], cta: "Start free", highlight: false },
  { plan: "Pro", price: "9", per: "month", features: ["Unlimited debates", "Human vs AI mode", "Friend debates", "Critical thinking score", "Debate history", "PDF debates"], cta: "Start Pro", highlight: true },
  { plan: "Teams", price: "49", per: "month", features: ["Everything in Pro", "5 seats included", "Shared workspace", "Team leaderboard", "Teacher dashboard", "Priority support"], cta: "Start Teams", highlight: false },
]

// ─── Sub-components ────────────────────────────────────────────────────────────

function StatPill({ label, value, color }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
      <span style={{ fontSize: 20, fontWeight: 800, color, fontFamily: 'Georgia, serif' }}>{value}</span>
      <span style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
    </div>
  )
}

function DemoArgument({ arg, index, visible }) {
  if (!visible) return null
  const isLeft = arg.side === 'pro'
  return (
    <div style={{ display: 'flex', flexDirection: isLeft ? 'row' : 'row-reverse', gap: 8, marginBottom: 12, animation: 'fadeSlide 0.4s ease' }}>
      <div style={{ width: 28, height: 28, borderRadius: '50%', background: isLeft ? '#C1121F' : '#0077B6', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff', flexShrink: 0, marginTop: 2 }}>
        {isLeft ? 'PRO' : 'DEF'}
      </div>
      <div style={{ maxWidth: '82%' }}>
        <div style={{ background: isLeft ? 'rgba(193,18,31,0.08)' : 'rgba(0,119,182,0.08)', border: `1px solid ${isLeft ? 'rgba(193,18,31,0.2)' : 'rgba(0,119,182,0.2)'}`, borderRadius: isLeft ? '0 10px 10px 10px' : '10px 0 10px 10px', padding: '10px 12px' }}>
          <p style={{ margin: '0 0 6px', fontSize: 12, color: '#e8eaf0', lineHeight: 1.6 }}>{arg.content}</p>
          <p style={{ margin: 0, fontSize: 10, color: '#8B9BB4' }}>
            <span style={{ color: isLeft ? '#C1121F' : '#0077B6', fontWeight: 600 }}>Source: </span>
            {arg.evidence.split(' — ')[0]}
          </p>
        </div>
        {arg.fallacy && (
          <div style={{ marginTop: 4, padding: '3px 8px', background: 'rgba(212,115,10,0.1)', border: '1px solid rgba(212,115,10,0.3)', borderRadius: 6, display: 'flex', gap: 6, alignItems: 'center' }}>
            <span style={{ background: '#D4730A', color: '#fff', fontSize: 8, fontWeight: 700, padding: '1px 5px', borderRadius: 3, textTransform: 'uppercase' }}>{arg.fallacy.type}</span>
            <span style={{ fontSize: 10, color: '#D4730A', fontStyle: 'italic' }}>"{arg.fallacy.quote}"</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Main Landing Page ─────────────────────────────────────────────────────────

export default function LandingPage() {
  const navigate = useNavigate()
  const { user, signInWithGoogle } = useAuth()
  const [dotd, setDotd] = useState(DEBATE_OF_DAY_FALLBACK)
  const [inputClaim, setInputClaim] = useState('')
  const [visibleArgs, setVisibleArgs] = useState(0)

  // Fetch live Debate of the Day
  useEffect(() => {
    api.debateOfDay().then(setDotd).catch(() => { })

  }, [])
  const [activeMode, setActiveMode] = useState('ai_vs_ai')
  const [activeTab, setActiveTab] = useState('transcript')

  // Animate demo transcript on scroll / load
  useEffect(() => {
    const interval = setInterval(() => {
      setVisibleArgs(v => {
        if (v >= DEMO_DEBATE.transcript.length) { clearInterval(interval); return v }
        return v + 1
      })
    }, 900)
    return () => clearInterval(interval)
  }, [])

  const handleStart = () => {
    if (inputClaim.trim()) navigate('/debate', { state: { prefill: inputClaim.trim(), autoStart: true } })
  }

  const C = { pro: '#C1121F', def: '#0077B6', judge: '#7B2D8B', fallacy: '#D4730A', gold: '#FFB703' }

  return (
    <div style={{ background: '#0A0A0F', color: '#e8eaf0', fontFamily: "'Trebuchet MS', sans-serif" }}>

      {/* ── HERO ── */}
      <section style={{ maxWidth: 900, margin: '0 auto', padding: '80px 24px 60px', textAlign: 'center' }}>
        <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center', background: 'rgba(212,115,10,0.12)', border: '1px solid rgba(212,115,10,0.3)', borderRadius: 99, padding: '5px 14px', marginBottom: 24 }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#D4730A', animation: 'blink 2s infinite', display: 'inline-block' }} />
          <span style={{ fontSize: 11, color: '#D4730A', fontWeight: 600 }}>RAG-powered · Fallacy Detection Panel active · 3 agents per debate</span>
        </div>

        <h1 style={{ fontSize: 60, fontWeight: 800, fontFamily: 'Georgia, serif', margin: '0 0 16px', lineHeight: 1.05 }}>
          <span style={{ color: C.pro }}>Argue</span> any claim.<br />
          <span style={{ color: '#e8eaf0' }}>Get a </span>
          <span style={{ color: C.def }}>verified</span>
          <span style={{ color: '#e8eaf0' }}> verdict.</span>
        </h1>

        <p style={{ fontSize: 16, color: '#8B9BB4', maxWidth: 560, margin: '0 auto 36px', lineHeight: 1.7 }}>
          Two AI agents argue opposite sides of any claim using real web evidence. A judge scores every argument. Fallacies are caught live. No hallucination. No bias. Just structured truth.
        </p>

        <div style={{ display: 'flex', gap: 8, maxWidth: 560, margin: '0 auto 16px' }}>
          <input value={inputClaim} onChange={e => setInputClaim(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleStart()}
            placeholder="Enter any claim to debate…" style={{ flex: 1, fontSize: 14, padding: '13px 16px' }} />
          <button onClick={handleStart}
            style={{ padding: '13px 24px', fontSize: 14, cursor: 'pointer', fontWeight: 700, background: C.pro, border: 'none', color: '#fff', borderRadius: 8, whiteSpace: 'nowrap' }}>
            Debate it →
          </button>
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap' }}>
          {['AI will replace programmers', 'Social media harms democracy', 'Remote work is more productive'].map(p => (
            <button key={p} onClick={() => setInputClaim(p)}
              style={{ fontSize: 11, padding: '5px 12px', cursor: 'pointer', color: '#8B9BB4', borderRadius: 99 }}>
              {p}
            </button>
          ))}
        </div>

        {/* Social proof */}
        <div style={{ display: 'flex', gap: 24, justifyContent: 'center', marginTop: 36, flexWrap: 'wrap' }}>
          {[['10,000+', 'debates run'], ['12+', 'fallacy types detected'], ['3', 'isolated AI agents'], ['<2 min', 'per full debate']].map(([n, l]) => (
            <div key={l} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#e8eaf0', fontFamily: 'Georgia, serif' }}>{n}</div>
              <div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.06em', marginTop: 2 }}>{l}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── LIVE DEMO (MiroFish-inspired) ── */}
      <section style={{ maxWidth: 880, margin: '0 auto', padding: '0 24px 80px' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ display: 'inline-block', background: 'rgba(45,158,93,0.12)', border: '1px solid rgba(45,158,93,0.3)', borderRadius: 99, padding: '4px 14px', fontSize: 11, color: '#2d9e5d', fontWeight: 600, marginBottom: 10 }}>
            Live demo — a real debate DebateOS ran
          </div>
          <h2 style={{ fontSize: 28, fontWeight: 700, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: 0 }}>See exactly what your debate looks like</h2>
        </div>

        <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid #1a1a2e', borderRadius: 16, overflow: 'hidden' }}>

          {/* Demo header */}
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #1a1a2e', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, color: '#8B9BB4', marginBottom: 4 }}>Claim debated</div>
              <div style={{ fontSize: 13, color: '#e8eaf0', fontWeight: 500 }}>"{DEMO_DEBATE.claim}"</div>
            </div>
            <div style={{ display: 'flex', gap: 16, flexShrink: 0 }}>
              <StatPill label="Agents" value={DEMO_DEBATE.stats.agents} color={C.judge} />
              <StatPill label="Rounds" value={DEMO_DEBATE.stats.rounds} color={C.def} />
              <StatPill label="Arguments" value={DEMO_DEBATE.stats.arguments} color="#e8eaf0" />
              <StatPill label="Fallacies" value={DEMO_DEBATE.stats.fallacies} color={C.fallacy} />
              <StatPill label="Duration" value={DEMO_DEBATE.stats.duration} color="#8B9BB4" />
            </div>
          </div>

          {/* Tabs */}
          <div style={{ display: 'flex', borderBottom: '1px solid #1a1a2e' }}>
            {[['transcript', 'Debate transcript'], ['verdict', 'Verdict'], ['fallacies', 'Fallacies caught (3)']].map(([id, label]) => (
              <button key={id} onClick={() => setActiveTab(id)}
                style={{ padding: '10px 18px', fontSize: 12, cursor: 'pointer', background: 'none', border: 'none', color: activeTab === id ? '#e8eaf0' : '#8B9BB4', fontWeight: activeTab === id ? 600 : 400, borderBottom: activeTab === id ? `2px solid ${C.pro}` : '2px solid transparent' }}>
                {label}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div style={{ padding: '20px' }}>

            {activeTab === 'transcript' && (
              <div>
                {DEMO_DEBATE.transcript.map((arg, i) => (
                  <DemoArgument key={i} arg={arg} index={i} visible={i < visibleArgs} />
                ))}
                {visibleArgs < DEMO_DEBATE.transcript.length && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#8B9BB4', fontSize: 12 }}>
                    <div style={{ display: 'flex', gap: 3 }}>
                      {[0, 1, 2].map(i => <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: '#8B9BB4', animation: `bounce 1.2s ${i * 0.2}s infinite ease-in-out` }} />)}
                    </div>
                    Agents deliberating…
                  </div>
                )}
              </div>
            )}

            {activeTab === 'verdict' && (
              <div style={{ textAlign: 'center', padding: '20px 0' }}>
                <div style={{ fontSize: 11, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Final verdict · {DEMO_DEBATE.verdict.confidence}% confidence</div>
                <div style={{ fontSize: 36, fontWeight: 800, fontFamily: 'Georgia, serif', color: C.def, marginBottom: 16 }}>Defender wins</div>
                <div style={{ display: 'flex', justifyContent: 'center', gap: 32 }}>
                  <div><div style={{ fontSize: 26, fontWeight: 800, color: C.pro, fontFamily: 'Georgia, serif' }}>{DEMO_DEBATE.verdict.pro_total}</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>PRO score</div></div>
                  <div><div style={{ fontSize: 26, fontWeight: 800, color: C.def, fontFamily: 'Georgia, serif' }}>{DEMO_DEBATE.verdict.def_total}</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>DEF score</div></div>
                  <div><div style={{ fontSize: 26, fontWeight: 800, color: C.fallacy, fontFamily: 'Georgia, serif' }}>3</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>Fallacies caught</div></div>
                </div>
                <p style={{ fontSize: 13, color: '#8B9BB4', maxWidth: 480, margin: '20px auto 0', lineHeight: 1.7 }}>
                  The Defender won on superior empirical grounding — BLS projections and McKinsey data outweighed the Prosecutor's extrapolated trends. A Hasty Generalisation fallacy in Round 2 cost the Prosecutor 2 evidence points.
                </p>
              </div>
            )}

            {activeTab === 'fallacies' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {DEMO_DEBATE.transcript.filter(a => a.fallacy).map((arg, i) => (
                  <div key={i} style={{ background: 'rgba(212,115,10,0.08)', border: '1px solid rgba(212,115,10,0.25)', borderRadius: 10, padding: '12px 14px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 6 }}>
                      <span style={{ background: C.fallacy, color: '#fff', fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 4, textTransform: 'uppercase' }}>{arg.fallacy.type}</span>
                      <span style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>{arg.agent === 'prosecutor' ? 'PRO' : 'DEF'} · Round {arg.round} · {arg.fallacy.severity} severity</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: C.fallacy, fontStyle: 'italic' }}>"{arg.fallacy.quote}"</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CTA inside demo */}
          <div style={{ padding: '14px 20px', borderTop: '1px solid #1a1a2e', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: '#8B9BB4' }}>This is a real debate DebateOS ran. Yours takes under 2 minutes.</span>
            <button onClick={() => navigate('/debate')} style={{ padding: '8px 18px', background: C.pro, border: 'none', borderRadius: 7, color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
              Run your own debate →
            </button>
          </div>
        </div>
      </section>

      {/* ── DEBATE OF THE DAY ── */}
      <section style={{ background: 'rgba(193,18,31,0.05)', borderTop: '1px solid rgba(193,18,31,0.15)', borderBottom: '1px solid rgba(193,18,31,0.15)', padding: '40px 24px' }}>
        <div style={{ maxWidth: 760, margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: C.pro, display: 'inline-block', animation: 'blink 1.5s infinite' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: C.pro, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Debate of the Day</span>
            </div>
            <span style={{ fontSize: 11, color: '#8B9BB4' }}>Resets in {dotd.ends_in} · {dotd?.debates_today?.toLocaleString() || 0}
              debates today</span>
          </div>
          <p style={{ fontSize: 20, fontWeight: 600, color: '#e8eaf0', margin: '0 0 16px', fontFamily: 'Georgia, serif' }}>"{dotd.claim}"</p>
          <div style={{ display: 'flex', gap: 24, marginBottom: 20, flexWrap: 'wrap' }}>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 22, fontWeight: 800, color: C.pro, fontFamily: 'Georgia, serif' }}>{dotd.pro_wins}%</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>PRO wins</div></div>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 22, fontWeight: 800, color: C.def, fontFamily: 'Georgia, serif' }}>{dotd.def_wins}%</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>DEF wins</div></div>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 22, fontWeight: 800, color: '#8B9BB4', fontFamily: 'Georgia, serif' }}>{dotd.draws}%</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>Draws</div></div>
            <div style={{ textAlign: 'center' }}><div style={{ fontSize: 22, fontWeight: 800, color: C.fallacy, fontFamily: 'Georgia, serif' }}>{dotd.top_fallacy}</div><div style={{ fontSize: 10, color: '#8B9BB4', textTransform: 'uppercase' }}>Top fallacy today</div></div>
          </div>
          <button onClick={() => navigate('/daily-debate')} style={{ padding: '10px 22px', background: C.pro, border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
            Join today's debate →
          </button>
        </div>
      </section>

      {/* ── MODES ── */}
      <section style={{ maxWidth: 880, margin: '0 auto', padding: '72px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 40 }}>
          <h2 style={{ fontSize: 32, fontWeight: 700, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 10px' }}>Four ways to debate</h2>
          <p style={{ fontSize: 14, color: '#8B9BB4', margin: 0 }}>Different modes for different goals</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}>
          {MODES.map(m => (
            <div key={m.id} onClick={() => setActiveMode(m.id)}
              style={{ background: activeMode === m.id ? `${m.color}15` : 'rgba(255,255,255,0.02)', border: `1px solid ${activeMode === m.id ? m.color : '#1a1a2e'}`, borderRadius: 14, padding: '18px 16px', cursor: 'pointer', transition: 'all 0.2s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                <span style={{ fontSize: 14, fontWeight: 600, color: '#e8eaf0' }}>{m.label}</span>
                <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', background: `${m.color}20`, color: m.color, borderRadius: 99, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{m.tag}</span>
              </div>
              <p style={{ fontSize: 12, color: '#8B9BB4', margin: 0, lineHeight: 1.6 }}>{m.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section style={{ background: 'rgba(255,255,255,0.02)', borderTop: '1px solid #1a1a2e', borderBottom: '1px solid #1a1a2e', padding: '72px 24px' }}>
        <div style={{ maxWidth: 880, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 48 }}>
            <h2 style={{ fontSize: 32, fontWeight: 700, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 10px' }}>How it works</h2>
            <p style={{ fontSize: 14, color: '#8B9BB4', margin: 0 }}>From claim to verified verdict in under 2 minutes</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 24 }}>
            {HOW_IT_WORKS.map((step, i) => (
              <div key={i}>
                <div style={{ fontSize: 32, fontWeight: 800, color: C.pro, fontFamily: 'Georgia, serif', opacity: 0.4, marginBottom: 10 }}>{step.step}</div>
                <div style={{ fontSize: 15, fontWeight: 600, color: '#e8eaf0', marginBottom: 8 }}>{step.title}</div>
                <p style={{ fontSize: 12, color: '#8B9BB4', margin: 0, lineHeight: 1.7 }}>{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section style={{ maxWidth: 880, margin: '0 auto', padding: '72px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <h2 style={{ fontSize: 32, fontWeight: 700, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 10px' }}>Simple pricing</h2>
          <p style={{ fontSize: 14, color: '#8B9BB4', margin: 0 }}>Start free. Upgrade when you're ready.</p>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
          {PRICING.map(p => (
            <div key={p.plan} style={{ background: p.highlight ? 'rgba(193,18,31,0.08)' : 'rgba(255,255,255,0.02)', border: p.highlight ? `2px solid ${C.pro}` : '1px solid #1a1a2e', borderRadius: 16, padding: '24px 20px', position: 'relative' }}>
              {p.highlight && <div style={{ position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)', background: C.pro, color: '#fff', fontSize: 10, fontWeight: 700, padding: '3px 12px', borderRadius: 99, textTransform: 'uppercase', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>Most popular</div>}
              <div style={{ fontSize: 14, fontWeight: 600, color: '#8B9BB4', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{p.plan}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 20 }}>
                <span style={{ fontSize: 38, fontWeight: 800, color: '#e8eaf0', fontFamily: 'Georgia, serif' }}>${p.price}</span>
                <span style={{ fontSize: 12, color: '#8B9BB4' }}>/{p.per}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}>
                {p.features.map(f => (
                  <div key={f} style={{ display: 'flex', gap: 8, fontSize: 12, color: '#8B9BB4' }}>
                    <span style={{ color: '#2d9e5d', flexShrink: 0 }}>✓</span>{f}
                  </div>
                ))}
              </div>
              <button onClick={() => user ? navigate('/debate') : signInWithGoogle()}
                style={{ width: '100%', padding: '10px', fontSize: 13, fontWeight: 600, cursor: 'pointer', background: p.highlight ? C.pro : 'transparent', border: p.highlight ? 'none' : `1px solid #1a1a2e`, borderRadius: 8, color: p.highlight ? '#fff' : '#e8eaf0' }}>
                {p.cta}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section style={{ textAlign: 'center', padding: '72px 24px', borderTop: '1px solid #1a1a2e' }}>
        <h2 style={{ fontSize: 40, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 14px', lineHeight: 1.1 }}>
          Stop guessing.<br /><span style={{ color: C.pro }}>Start knowing.</span>
        </h2>
        <p style={{ fontSize: 15, color: '#8B9BB4', maxWidth: 440, margin: '0 auto 28px', lineHeight: 1.7 }}>
          Any claim. Any topic. Grounded in real sources. Verified by adversarial AI. Under 2 minutes.
        </p>
        <button onClick={() => user ? navigate('/debate') : signInWithGoogle()}
          style={{ padding: '14px 36px', background: C.pro, border: 'none', borderRadius: 10, color: '#fff', fontSize: 15, fontWeight: 700, cursor: 'pointer' }}>
          {user ? 'Start debating →' : 'Start free — no credit card →'}
        </button>
        <p style={{ fontSize: 11, color: '#8B9BB4', marginTop: 10 }}>3 free debates/day · No credit card · Cancel anytime</p>
      </section>

    </div>
  )
}
