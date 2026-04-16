import { useState, useCallback, useRef } from 'react'

export function useDebateStream(getToken = null) {
  const [status, setStatus] = useState('idle')
  const [claim, setClaim] = useState('')
  const [debateId, setDebateId] = useState(null)
  const [proArgs, setProArgs] = useState([])
  const [defArgs, setDefArgs] = useState([])
  const [fallacies, setFallacies] = useState([])
  const [scores, setScores] = useState([])
  const [verdict, setVerdict] = useState(null)
  const [proTotal, setProTotal] = useState(0)
  const [defTotal, setDefTotal] = useState(0)
  const [activeAgent, setActiveAgent] = useState(null)
  const esRef = useRef(null)

  const startDebate = useCallback(async (claimText, maxRounds = 3, pdfDebateId = null) => {
    if (esRef.current) esRef.current.close()

    setClaim(claimText)
    setDebateId(null)
    setProArgs([])
    setDefArgs([])
    setFallacies([])
    setScores([])
    setVerdict(null)
    setProTotal(0)
    setDefTotal(0)
    setActiveAgent(null)
    setStatus('connecting')

    // Build URL with optional auth token via query param (SSE doesn't support headers)
    let token = null
    if (getToken) {
      try { token = await getToken() } catch {}
    }

    const params = new URLSearchParams({ claim: claimText, max_rounds: maxRounds })
    if (token) params.set('token', token)
    if (pdfDebateId) params.set('pdf_debate_id', pdfDebateId)

    const base = import.meta.env.VITE_API_URL || ''
    const url = `${base}/debate/stream?${params.toString()}`
    const es = new EventSource(url)
    esRef.current = es

    es.onmessage = (e) => {
      const event = JSON.parse(e.data)
      switch (event.type) {
        case 'connected':
          setStatus('debating')
          setDebateId(event.debate_id)
          setActiveAgent('prosecutor')
          break
        case 'argument':
          if (event.agent === 'prosecutor') {
            setProArgs(p => [...p, event])
            setActiveAgent('defender')
          } else {
            setDefArgs(p => [...p, event])
            setActiveAgent('judge')
          }
          break
        case 'fallacy_alert':
          setFallacies(p => [...p, event])
          break
        case 'round_score':
          setScores(p => [...p, event])
          setProTotal(event.pro_total)
          setDefTotal(event.def_total)
          setActiveAgent('prosecutor')
          break
        case 'verdict':
          setVerdict(event)
          setProTotal(event.pro_total)
          setDefTotal(event.def_total)
          setActiveAgent(null)
          break
        case 'done':
          setStatus('done')
          setActiveAgent(null)
          es.close()
          break
        case 'error':
          setStatus('error')
          setActiveAgent(null)
          es.close()
          break
      }
    }

    es.onerror = () => { setStatus('error'); es.close() }
  }, [getToken])

  const reset = useCallback(() => {
    if (esRef.current) esRef.current.close()
    setStatus('idle')
    setClaim('')
    setDebateId(null)
    setProArgs([])
    setDefArgs([])
    setFallacies([])
    setScores([])
    setVerdict(null)
    setProTotal(0)
    setDefTotal(0)
    setActiveAgent(null)
  }, [])

  return {
    status, claim, debateId,
    proArgs, defArgs, fallacies, scores, verdict,
    proTotal, defTotal, activeAgent,
    startDebate, reset,
  }
}
