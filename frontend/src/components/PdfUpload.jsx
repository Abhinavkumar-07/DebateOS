import { useState, useRef } from 'react'
import { api } from '../lib/api'

export default function PdfUpload({ onReady }) {
  const [state, setState] = useState('idle') // idle | uploading | ready | error
  const [filename, setFilename] = useState('')
  const [debateId, setDebateId] = useState(null)
  const inputRef = useRef(null)

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      setState('error')
      return
    }

    setState('uploading')
    setFilename(file.name)

    try {
      const result = await api.uploadPdf(file)
      setDebateId(result.debate_id)
      setState('ready')
      onReady(result.debate_id)
    } catch (err) {
      console.error(err)
      setState('error')
    }
  }

  const reset = () => {
    setState('idle')
    setFilename('')
    setDebateId(null)
    onReady(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div style={{ marginBottom: 12 }}>
      {state === 'idle' && (
        <label style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer',
          fontSize: 12, color: '#8B9BB4', padding: '7px 14px',
          border: '1px dashed #2a2a4a', borderRadius: 8,
          transition: 'border-color 0.15s',
        }}
          onMouseEnter={e => e.currentTarget.style.borderColor = '#D4730A'}
          onMouseLeave={e => e.currentTarget.style.borderColor = '#2a2a4a'}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#D4730A" strokeWidth="2" strokeLinecap="round">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          Upload PDF to debate its claims
          <input ref={inputRef} type="file" accept="application/pdf" onChange={handleFile} style={{ display: 'none' }} />
        </label>
      )}

      {state === 'uploading' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#D4730A', padding: '7px 14px', border: '1px solid rgba(212,115,10,0.3)', borderRadius: 8, background: 'rgba(212,115,10,0.08)' }}>
          <div style={{ width: 10, height: 10, borderRadius: '50%', border: '2px solid #D4730A', borderTopColor: 'transparent', animation: 'spin 0.8s linear infinite' }} />
          Indexing {filename}…
        </div>
      )}

      {state === 'ready' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '7px 14px', border: '1px solid rgba(45,158,93,0.4)', borderRadius: 8, background: 'rgba(45,158,93,0.08)' }}>
          <span style={{ color: '#2d9e5d', fontWeight: 700 }}>✓</span>
          <span style={{ color: '#8B9BB4' }}>{filename} indexed — agents will debate using this document</span>
          <button onClick={reset} style={{ marginLeft: 'auto', fontSize: 10, color: '#8B9BB4', background: 'none', border: 'none', cursor: 'pointer', padding: '2px 6px' }}>Remove</button>
        </div>
      )}

      {state === 'error' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#C1121F', padding: '7px 14px', border: '1px solid rgba(193,18,31,0.3)', borderRadius: 8 }}>
          Upload failed — please use a valid PDF
          <button onClick={reset} style={{ marginLeft: 'auto', fontSize: 10, color: '#8B9BB4', background: 'none', border: 'none', cursor: 'pointer' }}>Try again</button>
        </div>
      )}
    </div>
  )
}
