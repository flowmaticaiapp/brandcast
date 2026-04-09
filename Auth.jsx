import { useState } from 'react'
import { Sparkles, AlertCircle } from 'lucide-react'

const ACCENT  = "#0F766E"
const ACCENTL = "#CCFBF1"

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Outfit:wght@400;500;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body,input,button{font-family:'Outfit',sans-serif}
.logo{font-family:'Syne',sans-serif!important}
@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
.up{animation:fadeUp .5s ease-out both}
.d1{animation-delay:.08s}
button{cursor:pointer}
input:focus{outline:none}
`

export default function Auth({ supabase }) {
  const [mode,  setMode]  = useState('login')   // 'login' | 'signup'
  const [email, setEmail] = useState('')
  const [pass,  setPass]  = useState('')
  const [busy,  setBusy]  = useState(false)
  const [err,   setErr]   = useState('')
  const [done,  setDone]  = useState(false)     // email confirmation sent

  const submit = async () => {
    if (!email.trim() || !pass.trim()) return
    setBusy(true); setErr('')
    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password: pass })
        if (error) throw error
        setDone(true)
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password: pass })
        if (error) throw error
      }
    } catch (e) {
      setErr(e.message)
    }
    setBusy(false)
  }

  const onKey = e => e.key === 'Enter' && submit()

  return (
    <>
      <style>{CSS}</style>
      <div style={{ minHeight:'100vh', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:32, background:`linear-gradient(150deg,#FAFAF8 0%,#E0F7F4 100%)` }}>

        {/* Logo */}
        <div className="logo up" style={{ textAlign:'center', marginBottom:48 }}>
          <div style={{ fontSize:34, fontWeight:800, letterSpacing:-1.5, color:'#111827' }}>
            brand<span style={{ color:ACCENT }}>cast</span>
          </div>
          <div style={{ color:'#9CA3AF', fontSize:14, marginTop:6 }}>AI-powered content, perfectly on-brand.</div>
        </div>

        {done ? (
          /* ── Email confirmation notice ── */
          <div className="up d1" style={{ background:'#FFF', borderRadius:20, padding:'40px 44px', width:'100%', maxWidth:420, border:'1px solid #E5E7EB', boxShadow:'0 4px 32px rgba(0,0,0,.05)', textAlign:'center' }}>
            <div style={{ width:56, height:56, borderRadius:'50%', background:ACCENTL, margin:'0 auto 20px', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Sparkles size={24} color={ACCENT}/>
            </div>
            <div className="logo" style={{ fontSize:20, fontWeight:700, color:'#111827', marginBottom:8 }}>Check your email</div>
            <p style={{ color:'#6B7280', fontSize:14, lineHeight:1.65 }}>
              We sent a confirmation link to <strong style={{ color:'#374151' }}>{email}</strong>. Click it to activate your account, then come back and log in.
            </p>
            <button onClick={()=>{ setDone(false); setMode('login'); }} style={{ marginTop:24, fontSize:13, color:ACCENT, background:'none', border:'none', fontWeight:600, cursor:'pointer' }}>
              Back to login →
            </button>
          </div>
        ) : (
          /* ── Login / Signup form ── */
          <div className="up d1" style={{ background:'#FFF', borderRadius:20, padding:'40px 44px', width:'100%', maxWidth:420, border:'1px solid #E5E7EB', boxShadow:'0 4px 32px rgba(0,0,0,.05)' }}>
            <h2 className="logo" style={{ fontSize:20, fontWeight:700, color:'#111827', marginBottom:6, letterSpacing:-.5 }}>
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p style={{ color:'#9CA3AF', fontSize:13, marginBottom:28 }}>
              {mode === 'login' ? 'Sign in to your BrandCast account.' : 'Free to start — takes 30 seconds.'}
            </p>

            {/* Email */}
            <div style={{ marginBottom:14 }}>
              <div style={{ fontSize:11, fontWeight:600, color:'#6B7280', textTransform:'uppercase', letterSpacing:'.8px', marginBottom:7 }}>Email</div>
              <Input value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={onKey} placeholder="you@yourbrand.com" type="email"/>
            </div>

            {/* Password */}
            <div style={{ marginBottom:22 }}>
              <div style={{ fontSize:11, fontWeight:600, color:'#6B7280', textTransform:'uppercase', letterSpacing:'.8px', marginBottom:7 }}>Password</div>
              <Input value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={onKey} placeholder={mode==='signup'?"At least 6 characters":""} type="password"/>
            </div>

            {err && (
              <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', background:'#FEF2F2', borderRadius:10, color:'#DC2626', fontSize:13, marginBottom:16 }}>
                <AlertCircle size={14}/>{err}
              </div>
            )}

            <button onClick={submit} disabled={busy||!email.trim()||!pass.trim()} style={{
              width:'100%', padding:'13px 0', borderRadius:12, fontSize:14, fontWeight:600, border:'none',
              background:(busy||!email.trim()||!pass.trim())?"#E5E7EB":ACCENT,
              color:(busy||!email.trim()||!pass.trim())?"#9CA3AF":"#FFF",
              display:'flex', alignItems:'center', justifyContent:'center', gap:8,
              fontFamily:"'Outfit',sans-serif", transition:'background .2s',
            }}>
              {busy
                ? <><Spinner/> {mode==='login'?'Signing in…':'Creating account…'}</>
                : mode==='login' ? 'Sign in' : 'Create account'
              }
            </button>

            <div style={{ marginTop:20, textAlign:'center', fontSize:13, color:'#9CA3AF' }}>
              {mode==='login' ? "Don't have an account? " : "Already have an account? "}
              <button onClick={()=>{ setMode(mode==='login'?'signup':'login'); setErr(''); }} style={{ color:ACCENT, fontWeight:600, background:'none', border:'none', fontSize:13, cursor:'pointer' }}>
                {mode==='login' ? 'Sign up free' : 'Sign in'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}

function Input({ value, onChange, onKeyDown, placeholder, type='text' }) {
  const [f,sf] = useState(false)
  return (
    <input value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder={placeholder} type={type}
      onFocus={()=>sf(true)} onBlur={()=>sf(false)}
      style={{ width:'100%', padding:'11px 14px', borderRadius:10, fontSize:14, color:'#111827', background:'#FFF', fontFamily:"'Outfit',sans-serif", border:`2px solid ${f?"#0F766E":"#E5E7EB"}`, transition:'border-color .18s' }}/>
  )
}

function Spinner() {
  return <div style={{ width:14, height:14, borderRadius:'50%', border:'2px solid rgba(255,255,255,.3)', borderTopColor:'#FFF', animation:'spin 1s linear infinite' }}/>
}
