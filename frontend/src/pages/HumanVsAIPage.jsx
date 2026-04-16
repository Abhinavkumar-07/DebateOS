import { useState, useRef, useEffect } from 'react'
import { useAuth } from '../hooks/useAuth'
import { api } from '../lib/api'

const BASE = import.meta.env.VITE_API_URL || ''

export default function HumanVsAIPage() {
  const { getToken } = useAuth()
  const [claim, setClaim] = useState('')
  const [userSide, setUserSide] = useState('pro')
  const [started, setStarted] = useState(false)
  const [messages, setMessages] = useState([])
  const [userInput, setUserInput] = useState('')
  const [aiThinking, setAiThinking] = useState(false)
  const [round, setRound] = useState(1)
  const [scores, setScores] = useState({ user: 0, ai: 0 })
  const [gameOver, setGameOver] = useState(false)
  const MAX_ROUNDS = 3
  const feedRef = useRef(null)

  useEffect(() => {
    if (feedRef.current) feedRef.current.scrollTop = feedRef.current.scrollHeight
  }, [messages, aiThinking])

  const start = () => {
    if (!claim.trim()) return
    setStarted(true)
    setMessages([{ role: 'system', text: `Debate started. You are arguing ${userSide === 'pro' ? 'FOR' : 'AGAINST'} the claim. Make your opening argument for Round 1.` }])
  }

  const getAIResponse = async (userArg) => {
    setAiThinking(true)
    try {
      const res = await fetch(`${BASE}/human-vs-ai/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          claim,
          userSide,
          history: messages
            .filter(m => m.role !== 'system' && m.role !== 'judge')
            .map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
          userArg,
        })
      })
      const data = await res.json()
      return data.text || 'I concede this point.'
    } catch {
      return 'Unable to generate response.'
    } finally {
      setAiThinking(false)
    }
  }

  const getJudgeScore = async (userArg, aiArg) => {
    try {
      const res = await fetch(`${BASE}/human-vs-ai/judge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ claim, userArg, aiArg })
      })
      return await res.json()
    } catch {
      return { user: 5, ai: 5, reasoning: 'Round scored.' }
    }
  }

  const submitArgument = async () => {
    if (!userInput.trim() || aiThinking || gameOver) return
    const userArg = userInput.trim()
    setUserInput('')

    setMessages(m => [...m, { role: 'user', text: userArg, label: `You (Round ${round})` }])

    const aiArg = await getAIResponse(userArg)
    setMessages(m => [...m, { role: 'ai', text: aiArg, label: `AI (Round ${round})` }])

    const score = await getJudgeScore(userArg, aiArg)
    setScores(s => ({ user: s.user + score.user, ai: s.ai + score.ai }))
    setMessages(m => [...m, { role: 'judge', text: `Round ${round} — You: ${score.user}/10 · AI: ${score.ai}/10. ${score.reasoning}` }])

    if (round >= MAX_ROUNDS) {
      setGameOver(true)
      // Update critical thinking score
      const won = scores.user + score.user > scores.ai + score.ai
      try {
        await api.updateScore({
          logic: Math.round((scores.user + score.user) / MAX_ROUNDS),
          evidence: Math.round((scores.user + score.user) / MAX_ROUNDS),
          rhetoric: Math.round((scores.user + score.user) / MAX_ROUNDS),
          fallacies: 0,
          won,
        }, getToken)
      } catch (e) {
        console.log('Score update failed:', e)
      }
    } else {
      setRound(r => r + 1)
    }
  }

  const C = { pro: '#C1121F', def: '#0077B6', judge: '#7B2D8B' }
  const userColor = userSide === 'pro' ? C.pro : C.def
  const aiColor = userSide === 'pro' ? C.def : C.pro

  if (!started) return (
    <div style={{ maxWidth: 600, margin: '60px auto', padding: '0 24px', fontFamily: "'Trebuchet MS', sans-serif" }}>
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 11, color: '#D4730A', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Human vs AI mode</div>
        <h1 style={{ fontSize: 32, fontWeight: 800, fontFamily: 'Georgia, serif', color: '#e8eaf0', margin: '0 0 8px' }}>Argue against the machine.</h1>
        <p style={{ fontSize: 13, color: '#8B9BB4', lineHeight: 1.7, margin: 0 }}>You argue one side. Gemini argues the other. An AI judge scores each round. Practice debate, interview prep, exam answers — all in one.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <input value={claim} onChange={e => setClaim(e.target.value)} placeholder="Enter a claim to debate…"
          style={{ fontSize: 14, padding: '12px 16px' }} />

        <div>
          <div style={{ fontSize: 11, color: '#8B9BB4', marginBottom: 8 }}>Choose your side:</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[['pro', 'Argue FOR', C.pro], ['def', 'Argue AGAINST', C.def]].map(([id, label, color]) => (
              <button key={id} onClick={() => setUserSide(id)}
                style={{ padding: '12px', fontSize: 13, fontWeight: 600, cursor: 'pointer', border: userSide === id ? `2px solid ${color}` : '1px solid #1a1a2e', borderRadius: 10, background: userSide === id ? `${color}15` : 'transparent', color: userSide === id ? color : '#8B9BB4' }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <button onClick={start} style={{ padding: '13px', fontSize: 14, fontWeight: 700, cursor: 'pointer', background: C.pro, border: 'none', borderRadius: 8, color: '#fff' }}>
          Start debate →
        </button>
      </div>
    </div>
  )

  return (
    <div style={{ maxWidth: 700, margin: '0 auto', padding: '24px', fontFamily: "'Trebuchet MS', sans-serif", display: 'flex', flexDirection: 'column', height: 'calc(100vh - 53px)' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11, color: '#8B9BB4' }}>Claim: <span style={{ color: '#e8eaf0' }}>{claim}</span></div>
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, color: userColor, fontFamily: 'Georgia, serif' }}>{scores.user}</div><div style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase' }}>You</div></div>
          <div style={{ textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, color: aiColor, fontFamily: 'Georgia, serif' }}>{scores.ai}</div><div style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase' }}>AI</div></div>
          <div style={{ textAlign: 'center' }}><div style={{ fontSize: 18, fontWeight: 800, color: '#8B9BB4', fontFamily: 'Georgia, serif' }}>{round}/{MAX_ROUNDS}</div><div style={{ fontSize: 9, color: '#8B9BB4', textTransform: 'uppercase' }}>Round</div></div>
        </div>
      </div>

      {/* Feed */}
      <div ref={feedRef} style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
        {messages.map((m, i) => (
          <div key={i} style={{
            padding: '10px 14px', borderRadius: 10,
            background: m.role === 'user' ? `${userColor}10` : m.role === 'ai' ? `${aiColor}10` : 'rgba(123,45,139,0.1)',
            border: `1px solid ${m.role === 'user' ? userColor : m.role === 'ai' ? aiColor : C.judge}30`,
            fontSize: 13, color: m.role === 'system' ? '#8B9BB4' : '#e8eaf0', lineHeight: 1.65
          }}>
            {m.label && <div style={{ fontSize: 10, fontWeight: 700, color: m.role === 'user' ? userColor : m.role === 'ai' ? aiColor : C.judge, marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{m.label}</div>}
            {m.text}
          </div>
        ))}
        {aiThinking && (
          <div style={{ display: 'flex', gap: 5, alignItems: 'center', padding: '10px 14px' }}>
            {[0,1,2].map(i => <div key={i} style={{ width: 7, height: 7, borderRadius: '50%', background: aiColor, animation: `bounce 1.2s ${i*0.2}s infinite ease-in-out` }} />)}
            <span style={{ fontSize: 12, color: '#8B9BB4', marginLeft: 6 }}>AI is building its argument…</span>
          </div>
        )}
        {gameOver && (
          <div style={{ padding: '16px', background: 'rgba(255,255,255,0.03)', border: '1px solid #1a1a2e', borderRadius: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 800, fontFamily: 'Georgia, serif', color: scores.user > scores.ai ? userColor : scores.ai > scores.user ? aiColor : '#8B9BB4', marginBottom: 6 }}>
              {scores.user > scores.ai ? 'You win!' : scores.ai > scores.user ? 'AI wins' : 'Draw'}
            </div>
            <div style={{ fontSize: 13, color: '#8B9BB4' }}>Final score — You: {scores.user} · AI: {scores.ai}</div>
            <button onClick={() => window.location.reload()} style={{ marginTop: 12, padding: '8px 20px', background: C.pro, border: 'none', borderRadius: 7, color: '#fff', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Debate again</button>
          </div>
        )}
      </div>

      {/* Input */}
      {!gameOver && (
        <div style={{ display: 'flex', gap: 8 }}>
          <textarea value={userInput} onChange={e => setUserInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitArgument() } }}
            placeholder={`Your argument for Round ${round}… (Enter to submit)`}
            style={{ flex: 1, fontSize: 13, padding: '10px 14px', borderRadius: 8, resize: 'none', minHeight: 60, fontFamily: 'inherit' }} />
          <button onClick={submitArgument} disabled={aiThinking}
            style={{ padding: '10px 18px', background: C.pro, border: 'none', borderRadius: 8, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer', opacity: aiThinking ? 0.5 : 1 }}>
            Submit →
          </button>
        </div>
      )}
    </div>
  )
}
