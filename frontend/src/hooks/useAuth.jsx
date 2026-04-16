import { useState, useEffect, createContext, useContext } from 'react'
import { supabase, SUPABASE_AVAILABLE } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!SUPABASE_AVAILABLE) {
      setLoading(false)
      return
    }

    // Get initial session
    supabase.auth.getSession()
      .then(({ data: { session } }) => {
        setUser(session?.user ?? null)
        setLoading(false)
      })
      .catch(() => setLoading(false))

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription?.unsubscribe()
  }, [])

  const signInWithGoogle = async () => {
    if (!SUPABASE_AVAILABLE) {
      alert('Login requires Supabase to be configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env')
      return
    }
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    })
  }

  const signOut = async () => {
    if (!SUPABASE_AVAILABLE) return
    await supabase.auth.signOut()
    setUser(null)
  }

  const getToken = async () => {
    if (!SUPABASE_AVAILABLE) return null
    try {
      const { data: { session } } = await supabase.auth.getSession()
      return session?.access_token ?? null
    } catch {
      return null
    }
  }

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, signOut, getToken }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}