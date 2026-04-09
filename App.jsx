import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import Auth from './Auth'
import BrandCast from './BrandCast'

const ACCENT = "#0F766E"

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      setSession(session)
    })
    return () => subscription.unsubscribe()
  }, [])

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'100vh', background:'#FAFAF8', flexDirection:'column', gap:12 }}>
      <div style={{ width:36, height:36, borderRadius:'50%', border:`3px solid #E5E7EB`, borderTopColor:ACCENT, animation:'spin 1s linear infinite' }}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )

  return session
    ? <BrandCast user={session.user} supabase={supabase} />
    : <Auth supabase={supabase} />
}
