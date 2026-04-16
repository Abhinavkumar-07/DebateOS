import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function AuthCallback() {
  const navigate = useNavigate()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) navigate('/', { replace: true })
      else navigate('/history', { replace: true })
    })
  }, [])

  return (
    <div style={{ textAlign: 'center', padding: 80, color: '#8B9BB4', fontSize: 14 }}>
      Signing you in…
    </div>
  )
}
