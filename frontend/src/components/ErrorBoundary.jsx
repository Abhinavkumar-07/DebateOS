import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[DebateOS Error]', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '60vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          padding: '40px 24px', textAlign: 'center',
          fontFamily: "'Trebuchet MS', sans-serif",
        }}>
          <div style={{ fontSize: 48, fontWeight: 800, color: '#C1121F', fontFamily: 'Georgia, serif', marginBottom: 12 }}>!</div>
          <h2 style={{ fontSize: 20, color: '#e8eaf0', margin: '0 0 8px', fontWeight: 600 }}>Something went wrong</h2>
          <p style={{ fontSize: 13, color: '#8B9BB4', maxWidth: 380, lineHeight: 1.7, margin: '0 0 24px' }}>
            The debate arena hit an unexpected error. Your debate history is safe in your account.
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => this.setState({ hasError: false, error: null })}
              style={{ padding: '9px 20px', background: '#C1121F', border: 'none', borderRadius: 7, color: '#fff', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
            <button
              onClick={() => window.location.href = '/'}
              style={{ padding: '9px 20px', background: 'transparent', border: '1px solid #1a1a2e', borderRadius: 7, color: '#8B9BB4', fontSize: 13, cursor: 'pointer' }}
            >
              Go home
            </button>
          </div>
          {import.meta.env.DEV && (
            <pre style={{ marginTop: 24, fontSize: 10, color: '#444', textAlign: 'left', maxWidth: 600, overflowX: 'auto' }}>
              {this.state.error?.toString()}
            </pre>
          )}
        </div>
      )
    }
    return this.props.children
  }
}
