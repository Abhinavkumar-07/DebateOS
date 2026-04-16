import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export default function Navbar() {
  const { user, signInWithGoogle, signOut } = useAuth()
  const { pathname } = useLocation()

  const link = (to, label) => (
    <Link to={to} style={{
      textDecoration: 'none', fontSize: 12, padding: '5px 11px', borderRadius: 6,
      color: pathname === to ? '#e8eaf0' : '#8B9BB4',
      background: pathname === to ? 'rgba(255,255,255,0.07)' : 'transparent',
      transition: 'all 0.15s', whiteSpace: 'nowrap',
    }}>{label}</Link>
  )

  return (
    <nav style={{
      borderBottom: '1px solid #1a1a2e', padding: '13px 24px',
      display: 'flex', alignItems: 'center', gap: 6,
      background: '#0A0A0F', position: 'sticky', top: 0, zIndex: 100,
      flexWrap: 'wrap',
    }}>
      {/* Logo */}
      <Link to="/" style={{ display: 'flex', textDecoration: 'none', marginRight: 8, flexShrink: 0 }}>
        <span style={{ background: '#C1121F', color: '#fff', fontWeight: 800, fontSize: 14, padding: '4px 10px', borderRadius: '6px 0 0 6px', letterSpacing: '0.06em' }}>DEBATE</span>
        <span style={{ background: '#0077B6', color: '#fff', fontWeight: 800, fontSize: 14, padding: '4px 10px', borderRadius: '0 6px 6px 0', letterSpacing: '0.06em' }}>OS</span>
      </Link>

      {/* Nav links */}
      {link('/', 'Home')}
      {link('/debate', 'Debate')}
      {link('/human-vs-ai', 'vs AI')}
      {link('/trending', 'Trending')}
      {link('/leaderboard', 'Leaderboard')}
      {link('/scores', 'Score Ranks')}
      {link('/daily-debate', "Today's Debate")}
      {user && link('/history', 'History')}
      {user && link('/profile', 'My Score')}

      {/* Auth */}
      <div style={{ marginLeft: 'auto' }}>
        {user ? (
          <div
            onClick={signOut}
            title={`${user.email} — click to sign out`}
            style={{
              width: 32, height: 32, borderRadius: '50%',
              background: '#C1121F', display: 'flex', alignItems: 'center',
              justifyContent: 'center', fontSize: 12, fontWeight: 700,
              color: '#fff', cursor: 'pointer',
            }}
          >
            {user.email?.slice(0, 2).toUpperCase()}
          </div>
        ) : (
          <button
            onClick={signInWithGoogle}
            style={{
              fontSize: 12, padding: '6px 14px', cursor: 'pointer',
              background: 'rgba(193,18,31,0.15)', border: '1px solid rgba(193,18,31,0.4)',
              borderRadius: 6, color: '#C1121F', fontWeight: 600,
            }}
          >
            Sign in →
          </button>
        )}
      </div>
    </nav>
  )
}
