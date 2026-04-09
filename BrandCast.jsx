import { useState, useEffect } from 'react'
import {
  Globe, Zap, BookOpen, Settings2, Copy, RefreshCw,
  BookmarkPlus, Check, AlertCircle, Sparkles, ChevronRight,
  Trash2, Calendar, ChevronLeft, X, Clock, LogOut,
} from 'lucide-react'

const ACCENT  = "#0F766E"
const ACCENTL = "#CCFBF1"
const ACCENTD = "#0D6660"
const SIDEBG  = "#111827"
const MAINBG  = "#FAFAF8"

const PLATFORMS = [
  { id:"instagram", name:"Instagram", short:"IG", color:"#E1306C", bg:"#FFF0F5" },
  { id:"facebook",  name:"Facebook",  short:"FB", color:"#1877F2", bg:"#EFF6FF" },
  { id:"klaviyo",   name:"Klaviyo",   short:"KL", color:"#00B3A6", bg:"#F0FFFE" },
  { id:"mailchimp", name:"Mailchimp", short:"MC", color:"#E37B00", bg:"#FFFBEB" },
  { id:"shopify",   name:"Shopify",   short:"SH", color:"#5A8F45", bg:"#F0FDF4" },
]

const isEmail = id => ["klaviyo","mailchimp"].includes(id)
const MONTHS   = ["January","February","March","April","May","June","July","August","September","October","November","December"]
const WEEKDAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]
const API_KEY  = import.meta.env.VITE_ANTHROPIC_API_KEY

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=Outfit:wght@300;400;500;600&display=swap');
*{box-sizing:border-box;margin:0;padding:0}
body,input,textarea,button{font-family:'Outfit',sans-serif}
.logo{font-family:'Syne',sans-serif!important}
@keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
@keyframes sweep{0%{transform:translateX(-100%)}100%{transform:translateX(500%)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
.up{animation:fadeUp .5s ease-out both}
.d1{animation-delay:.08s}.d2{animation-delay:.16s}
.spin{animation:spin 1s linear infinite}
.pulse{animation:pulse 1.6s ease-in-out infinite}
.sweep{animation:sweep 2s ease-in-out infinite}
button{cursor:pointer}
::-webkit-scrollbar{width:4px}
::-webkit-scrollbar-thumb{background:#D1D5DB;border-radius:3px}
input:focus,textarea:focus{outline:none}
input[type=date]{color-scheme:light}
`

// ── date utils ─────────────────────────────────────────────────────────────
function dkey(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}` }
function fmtD(k){ return new Date(k+"T12:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}) }
function calGrid(y,m){
  const fd=new Date(y,m,1).getDay(),dim=new Date(y,m+1,0).getDate(),pt=new Date(y,m,0).getDate()
  const c=[]
  for(let i=fd-1;i>=0;i--)c.push({d:new Date(y,m-1,pt-i),cur:false})
  for(let d=1;d<=dim;d++)c.push({d:new Date(y,m,d),cur:true})
  let n=1;while(c.length%7)c.push({d:new Date(y,m+1,n++),cur:false})
  return c
}

// ── Claude API ─────────────────────────────────────────────────────────────
const SCAN_SYS=`You are a brand analyst. Search and analyze the provided website URL to extract its brand DNA.
Respond ONLY with a single valid JSON object — no markdown, no explanation:
{"brandName":"","industry":"","toneDescriptors":["","","",""],"targetAudience":"","brandPersonality":"","valueProps":["","",""],"samplePhrases":["","",""],"colorMood":""}`

const GEN_SYS=`You are an expert copywriter crafting perfectly on-brand content that matches the provided Brand DNA. Respond ONLY with a valid JSON array — no markdown.`

async function callAPI(msgs, sys, search=false) {
  const body = { model:"claude-sonnet-4-20250514", max_tokens:1500, system:sys, messages:msgs }
  if (search) body.tools = [{ type:"web_search_20250305", name:"web_search" }]
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method:"POST",
    headers:{ "Content-Type":"application/json", "x-api-key": API_KEY, "anthropic-version":"2023-06-01", "anthropic-dangerous-direct-browser-access":"true" },
    body: JSON.stringify(body),
  })
  if (!r.ok) { const e=await r.json().catch(()=>({})); throw new Error(e.error?.message||`API error ${r.status}`) }
  return r.json()
}

async function scanBrand(url) {
  let msgs=[{role:"user",content:`Analyze this website and extract brand DNA: ${url}`}]
  let data=await callAPI(msgs,SCAN_SYS,true); let i=0
  while (data.stop_reason==="tool_use" && i++<5) {
    msgs.push({role:"assistant",content:data.content})
    msgs.push({role:"user",content:data.content.filter(b=>b.type==="tool_use").map(b=>({type:"tool_result",tool_use_id:b.id,content:"Search executed."}))})
    data=await callAPI(msgs,SCAN_SYS,true)
  }
  const txt=data.content?.find(b=>b.type==="text")?.text||""
  const m=txt.match(/\{[\s\S]*\}/)
  if (!m) throw new Error("Could not parse brand data — try another URL.")
  return JSON.parse(m[0])
}

async function genContent(dna, platform, goal, ctx) {
  const plat=PLATFORMS.find(p=>p.id===platform)
  const emailNote=isEmail(platform)?"Include a compelling subject line for each variation.":""
  const hashNote=platform==="instagram"?"Include 5–8 relevant hashtags at the end.":""
  const prompt=`Brand DNA:\n${JSON.stringify(dna,null,2)}\n\nPlatform: ${plat?.name}\nGoal/Theme: ${goal}${ctx?`\nExtra Context: ${ctx}`:""}\n\nGenerate 3 distinct on-brand content variations. ${emailNote} ${hashNote}\nJSON array: [{"id":1,"content":"...","angle":"creative angle"${isEmail(platform)?',"subjectLine":"..."':''}},{"id":2,...},{"id":3,...}]`
  const data=await callAPI([{role:"user",content:prompt}],GEN_SYS)
  const txt=data.content?.find(b=>b.type==="text")?.text||""
  const m=txt.match(/\[[\s\S]*\]/)
  if (!m) throw new Error(`Could not generate for ${plat?.name} — please try again.`)
  return JSON.parse(m[0])
}

// ── copy hook ──────────────────────────────────────────────────────────────
function useCopy() {
  const [id,setId]=useState(null)
  const copy=(txt,cid)=>{
    const done=()=>{ setId(cid); setTimeout(()=>setId(null),2000) }
    navigator.clipboard?.writeText(txt).then(done).catch(()=>{
      const el=document.createElement("textarea"); el.value=txt
      document.body.appendChild(el); el.select(); document.execCommand("copy"); document.body.removeChild(el); done()
    })
  }
  return [id,copy]
}

// ── atoms ──────────────────────────────────────────────────────────────────
function Toast({msg,onDone}){ useEffect(()=>{const t=setTimeout(onDone,2800);return()=>clearTimeout(t);}); return <div style={{position:"fixed",bottom:28,left:"50%",transform:"translateX(-50%)",background:"#111827",color:"#F9FAFB",padding:"10px 20px",borderRadius:12,fontSize:13,fontWeight:500,display:"flex",alignItems:"center",gap:8,boxShadow:"0 4px 24px rgba(0,0,0,.2)",zIndex:9999}}><Check size={13} color="#34D399"/>{msg}</div> }
function Pill({label,filled}){ return <span style={{padding:"4px 13px",borderRadius:20,fontSize:12,fontWeight:500,background:filled?ACCENT:ACCENTL,color:filled?"#FFF":ACCENTD}}>{label}</span> }
function PBadge({p,size=26}){ return <div style={{width:size,height:size,borderRadius:size*.3,background:p?.color||"#6B7280",color:"#FFF",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:size*.35,fontWeight:700,fontFamily:"'Syne',sans-serif"}}>{p?.short}</div> }
function FL({children}){ return <div style={{fontSize:10,fontWeight:600,color:"#6B7280",textTransform:"uppercase",letterSpacing:".9px",marginBottom:8}}>{children}</div> }
function TI({value,onChange,onKeyDown,placeholder}){ const[f,sf]=useState(false); return <input value={value} onChange={onChange} onKeyDown={onKeyDown} placeholder={placeholder} onFocus={()=>sf(true)} onBlur={()=>sf(false)} style={{width:"100%",padding:"11px 14px",borderRadius:10,fontSize:14,color:"#111827",background:"#FFF",fontFamily:"'Outfit',sans-serif",border:`2px solid ${f?ACCENT:"#E5E7EB"}`,transition:"border-color .18s"}}/> }
function DS({label,children,last=false}){ return <div style={{marginBottom:last?0:20}}><div style={{fontSize:10,fontWeight:600,color:"#9CA3AF",textTransform:"uppercase",letterSpacing:".9px",marginBottom:10}}>{label}</div>{children}</div> }

// ── Scan screen ────────────────────────────────────────────────────────────
function ScanScreen({ onDone }) {
  const [url,setUrl]=useState(""); const [busy,setBusy]=useState(false); const [ph,setPh]=useState(0); const [err,setErr]=useState("")
  const PH=["Fetching website content…","Analyzing brand identity…","Extracting tone & voice…","Building your Brand DNA…"]
  useEffect(()=>{ if(!busy)return; const t=setInterval(()=>setPh(p=>(p+1)%PH.length),2300); return()=>clearInterval(t) },[busy])
  const go=async()=>{ let u=url.trim(); if(!u)return; if(!u.startsWith("http"))u="https://"+u; setBusy(true); setErr(""); try{ onDone(await scanBrand(u),u) }catch(e){ setErr(e.message); setBusy(false) } }
  return(
    <div style={{minHeight:"100vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:32,background:`linear-gradient(150deg,${MAINBG} 0%,#E0F7F4 100%)`}}>
      <div className="logo up" style={{textAlign:"center",marginBottom:52}}>
        <div style={{fontSize:36,fontWeight:800,letterSpacing:-1.5,color:"#111827"}}>brand<span style={{color:ACCENT}}>cast</span></div>
        <div style={{color:"#9CA3AF",fontSize:14,marginTop:6}}>AI-powered content, perfectly on-brand.</div>
      </div>
      <div className="up d1" style={{background:"#FFF",borderRadius:22,padding:"44px 48px",width:"100%",maxWidth:480,border:"1px solid #E5E7EB",boxShadow:"0 4px 32px rgba(0,0,0,.05)"}}>
        {!busy?(<>
          <h2 className="logo" style={{fontSize:22,fontWeight:700,color:"#111827",marginBottom:8,letterSpacing:-.5}}>Scan your website</h2>
          <p style={{color:"#6B7280",fontSize:14,lineHeight:1.65,marginBottom:28}}>Our AI reads your site and builds a Brand DNA profile — capturing your tone, voice, and style automatically.</p>
          <div style={{display:"flex",alignItems:"center",border:`2px solid #E5E7EB`,borderRadius:12,marginBottom:14,overflow:"hidden"}} onFocusCapture={e=>e.currentTarget.style.borderColor=ACCENT} onBlurCapture={e=>e.currentTarget.style.borderColor="#E5E7EB"}>
            <Globe size={16} color="#9CA3AF" style={{margin:"0 14px",flexShrink:0}}/>
            <input value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>e.key==="Enter"&&go()} placeholder="yourbrand.com" style={{flex:1,padding:"14px 0",border:"none",fontSize:15,color:"#111827",background:"transparent",fontFamily:"'Outfit',sans-serif"}}/>
          </div>
          {err&&<div style={{display:"flex",alignItems:"center",gap:8,padding:"11px 14px",background:"#FEF2F2",borderRadius:10,color:"#DC2626",fontSize:13,marginBottom:14}}><AlertCircle size={14}/>{err}</div>}
          <button onClick={go} disabled={!url.trim()} style={{width:"100%",padding:"14px 0",borderRadius:12,fontSize:15,fontWeight:600,border:"none",background:url.trim()?ACCENT:"#E5E7EB",color:url.trim()?"#FFF":"#9CA3AF",display:"flex",alignItems:"center",justifyContent:"center",gap:8,fontFamily:"'Outfit',sans-serif"}}>
            <Sparkles size={15}/> Scan &amp; Extract Brand DNA
          </button>
        </>):(
          <div style={{textAlign:"center",padding:"10px 0"}}>
            <div style={{width:64,height:64,borderRadius:"50%",background:ACCENTL,margin:"0 auto 22px",display:"flex",alignItems:"center",justifyContent:"center"}}><Globe size={28} color={ACCENT} className="spin"/></div>
            <div className="logo" style={{fontSize:19,fontWeight:700,color:"#111827",marginBottom:8}}>Scanning your brand</div>
            <div className="pulse" style={{color:"#6B7280",fontSize:14,marginBottom:30,minHeight:21}}>{PH[ph]}</div>
            <div style={{height:3,background:"#E5E7EB",borderRadius:4,overflow:"hidden",position:"relative"}}><div className="sweep" style={{position:"absolute",top:0,left:0,width:"35%",height:"100%",background:`linear-gradient(90deg,transparent,${ACCENT},transparent)`}}/></div>
          </div>
        )}
      </div>
      {!busy&&<p className="up d2" style={{marginTop:20,color:"#9CA3AF",fontSize:12}}>Works with any public website · No account required</p>}
    </div>
  )
}

// ── DNA confirm screen ─────────────────────────────────────────────────────
function DNAScreen({ dna, onConfirm }) {
  return(
    <div style={{minHeight:"100vh",background:MAINBG,display:"flex",flexDirection:"column",alignItems:"center",padding:"48px 24px",overflowY:"auto"}}>
      <div className="logo up" style={{textAlign:"center",marginBottom:28}}>
        <div style={{fontSize:28,fontWeight:800,letterSpacing:-1,color:"#111827"}}>brand<span style={{color:ACCENT}}>cast</span></div>
        <div style={{display:"inline-flex",alignItems:"center",gap:6,marginTop:10,background:"#D1FAE5",color:"#065F46",padding:"5px 14px",borderRadius:20,fontSize:12,fontWeight:500}}><Check size={12}/> Brand DNA extracted successfully</div>
      </div>
      <div style={{width:"100%",maxWidth:580}}>
        <div className="up d1" style={{background:"#FFF",borderRadius:20,padding:"32px 36px",border:"1px solid #E5E7EB",marginBottom:16}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
            <div><div className="logo" style={{fontSize:22,fontWeight:700,color:"#111827"}}>{dna.brandName}</div><div style={{color:"#6B7280",fontSize:13,marginTop:3}}>{dna.industry}</div></div>
            <span style={{background:ACCENTL,color:ACCENT,padding:"5px 12px",borderRadius:8,fontSize:11,fontWeight:600}}>Brand DNA</span>
          </div>
          <DS label="Tone & Voice"><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{dna.toneDescriptors?.map(t=><Pill key={t} label={t} filled/>)}</div></DS>
          <DS label="Target Audience"><div style={{padding:"14px",background:"#F9FAFB",borderRadius:10}}><p style={{fontSize:14,color:"#374151",lineHeight:1.65}}>{dna.targetAudience}</p></div></DS>
          <DS label="Brand Personality"><div style={{padding:"14px",background:"#F9FAFB",borderRadius:10}}><p style={{fontSize:14,color:"#374151",lineHeight:1.65,fontStyle:"italic"}}>"{dna.brandPersonality}"</p></div></DS>
          <DS label="Value Propositions">{dna.valueProps?.map((v,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:10,marginBottom:5,fontSize:14,color:"#374151"}}><div style={{width:5,height:5,borderRadius:"50%",background:ACCENT,flexShrink:0}}/>{v}</div>)}</DS>
          <DS label="On-Brand Sample Phrases" last>{dna.samplePhrases?.map((p,i)=><div key={i} style={{padding:"10px 14px",marginBottom:i<2?8:0,background:"#F5FFFD",borderRadius:10,borderLeft:`3px solid ${ACCENT}`,fontSize:13,color:"#374151",fontStyle:"italic",lineHeight:1.55}}>"{p}"</div>)}</DS>
        </div>
        <button onClick={()=>onConfirm(dna)} style={{width:"100%",padding:"15px 0",borderRadius:14,background:ACCENT,color:"#FFF",fontSize:15,fontWeight:600,border:"none",display:"flex",alignItems:"center",justifyContent:"center",gap:10,fontFamily:"'Outfit',sans-serif"}}>
          Looks great — start creating <ChevronRight size={17}/>
        </button>
      </div>
    </div>
  )
}

// ── Sidebar ────────────────────────────────────────────────────────────────
const NAV=[{id:"gen",Icon:Zap,label:"Generate"},{id:"cal",Icon:Calendar,label:"Calendar"},{id:"lib",Icon:BookOpen,label:"Library"},{id:"dna",Icon:Settings2,label:"Brand DNA"}]

function Sidebar({ tab, setTab, user, onSignOut }) {
  return(
    <div style={{width:66,background:SIDEBG,flexShrink:0,display:"flex",flexDirection:"column",alignItems:"center",padding:"20px 0",borderRight:"1px solid #1F2937"}}>
      <div className="logo" style={{color:"#FFF",fontSize:19,fontWeight:800,marginBottom:36,letterSpacing:-.5}}>B</div>
      {NAV.map(({id,Icon,label})=>{ const on=tab===id; return <button key={id} title={label} onClick={()=>setTab(id)} style={{width:42,height:42,borderRadius:10,marginBottom:6,background:on?"#1F2937":"transparent",border:`1px solid ${on?"#374151":"transparent"}`,color:on?"#FFF":"#6B7280",display:"flex",alignItems:"center",justifyContent:"center",transition:"all .15s"}}><Icon size={18}/></button> })}
      {/* User avatar + sign out at bottom */}
      <div style={{marginTop:"auto",display:"flex",flexDirection:"column",alignItems:"center",gap:8}}>
        <div title={user.email} style={{width:32,height:32,borderRadius:"50%",background:"#1F2937",border:"1px solid #374151",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:600,color:"#9CA3AF"}}>
          {user.email?.[0]?.toUpperCase()}
        </div>
        <button onClick={onSignOut} title="Sign out" style={{width:32,height:32,borderRadius:8,background:"transparent",border:"none",color:"#4B5563",display:"flex",alignItems:"center",justifyContent:"center",transition:"all .15s"}}>
          <LogOut size={15}/>
        </button>
      </div>
    </div>
  )
}

// ── Generator ──────────────────────────────────────────────────────────────
function GenScreen({ dna, supabase, userId, setLib, toast }) {
  const [plats,   setPlats]  = useState([])
  const [goal,    setGoal]   = useState("")
  const [ctx,     setCtx]    = useState("")
  const [busy,    setBusy]   = useState(false)
  const [results, setResults]= useState({})
  const [actP,    setActP]   = useState(null)
  const [actV,    setActV]   = useState(0)
  const [err,     setErr]    = useState("")
  const [date,    setDate]   = useState("")
  const [saved,   setSaved]  = useState({})
  const [copied,  copy]      = useCopy()

  const tog  = pid=>setPlats(p=>p.includes(pid)?p.filter(x=>x!==pid):[...p,pid])
  const curP = PLATFORMS.find(p=>p.id===actP)
  const vars = actP?(results[actP]||[]):[]
  const res  = vars[actV]
  const sk   = `${actP}-${actV}`
  const can  = plats.length>0&&goal.trim()&&!busy

  useEffect(()=>{ setDate(""); setSaved({}) },[results])

  const generate = async () => {
    if (!can) return; setBusy(true); setErr(""); setResults({}); setSaved({})
    try {
      const pairs = await Promise.all(plats.map(pid=>genContent(dna,pid,goal,ctx).then(v=>[pid,v])))
      setResults(Object.fromEntries(pairs)); setActP(plats[0]); setActV(0)
    } catch(e) { setErr(e.message) }
    setBusy(false)
  }

  const save = async (item) => {
    // Use explicit fields — do NOT spread item directly as item.id (1/2/3) overwrites the real id
    const row = { user_id:userId, platform:actP, platform_name:curP?.name, goal, content:item.content, subject_line:item.subjectLine||null, angle:item.angle||null, saved_at:new Date().toLocaleDateString(), scheduled_date:date||null }
    const { data, error } = await supabase.from('library').insert(row).select().single()
    if (error) { toast("Error saving — please try again"); return }
    setLib(prev=>[{ id:data.id, platform:actP, platformName:curP?.name, goal, ...item, savedAt:data.saved_at, scheduledDate:date||null },...prev])
    setSaved(s=>({...s,[sk]:true}))
    toast(date?`Saved & scheduled for ${fmtD(date)}!`:"Saved to library!")
  }

  const copyText = res ? (isEmail(actP)&&res.subjectLine ? `Subject: ${res.subjectLine}\n\n${res.content}` : res.content) : ""
  const btnLabel = plats.length===0?"Select platforms below":plats.length===1?`Generate for ${PLATFORMS.find(p=>p.id===plats[0])?.name}`:`Generate for ${plats.length} platforms`

  return(
    <div style={{flex:1,overflowY:"auto",background:MAINBG,padding:"32px 36px"}}>
      <div style={{maxWidth:760}}>
        <div style={{marginBottom:28}}>
          <h1 className="logo" style={{fontSize:24,fontWeight:700,color:"#111827",letterSpacing:-.5}}>Generate Content</h1>
          <p style={{color:"#6B7280",fontSize:14,marginTop:5}}>Writing as <strong style={{color:"#374151"}}>{dna.brandName}</strong>{dna.toneDescriptors?.length>0&&<> · {dna.toneDescriptors.slice(0,2).join(", ")}</>}</p>
        </div>

        <div style={{marginBottom:24}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
            <FL>Select platforms</FL>
            {plats.length>0&&<button onClick={()=>setPlats([])} style={{fontSize:11,color:"#9CA3AF",background:"none",border:"none",padding:0}}>Clear</button>}
          </div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            {PLATFORMS.map(p=>{ const sel=plats.includes(p.id); return(
              <button key={p.id} onClick={()=>tog(p.id)} style={{padding:"9px 16px",borderRadius:10,fontFamily:"'Outfit',sans-serif",border:`2px solid ${sel?p.color:"#E5E7EB"}`,background:sel?p.bg:"#FFF",color:sel?p.color:"#374151",fontSize:13,fontWeight:sel?600:400,display:"flex",alignItems:"center",gap:8,transition:"all .15s",position:"relative"}}>
                <PBadge p={p} size={22}/>{p.name}
                {sel&&<div style={{position:"absolute",top:-7,right:-7,width:18,height:18,borderRadius:"50%",background:p.color,display:"flex",alignItems:"center",justifyContent:"center",border:"2px solid #FFF"}}><Check size={9} color="#FFF"/></div>}
              </button>
            )})}
          </div>
        </div>

        <div style={{display:"flex",gap:16,marginBottom:22,flexWrap:"wrap"}}>
          <div style={{flex:2,minWidth:200}}><FL>Campaign goal or theme *</FL><TI value={goal} onChange={e=>setGoal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&generate()} placeholder="e.g. Summer sale, New product launch…"/></div>
          <div style={{flex:1,minWidth:160}}><FL>Extra context</FL><TI value={ctx} onChange={e=>setCtx(e.target.value)} placeholder="Promo code, URL, deadline…"/></div>
        </div>

        {err&&<div style={{display:"flex",alignItems:"center",gap:8,padding:"11px 16px",background:"#FEF2F2",borderRadius:10,color:"#DC2626",fontSize:13,marginBottom:16}}><AlertCircle size={13}/>{err}</div>}

        <button onClick={generate} disabled={!can} style={{padding:"13px 28px",borderRadius:12,fontSize:14,fontWeight:600,border:"none",background:can?ACCENT:"#E5E7EB",color:can?"#FFF":"#9CA3AF",display:"flex",alignItems:"center",gap:8,fontFamily:"'Outfit',sans-serif"}}>
          {busy?<><Spinner/> Generating{plats.length>1?` ${plats.length} platforms`:""}…</>:<><Sparkles size={14}/>{btnLabel}</>}
        </button>

        {Object.keys(results).length>0&&(
          <div style={{marginTop:36}}>
            {plats.length>1&&(
              <div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>
                {plats.map(pid=>{ const p=PLATFORMS.find(pl=>pl.id===pid); const vc=(results[pid]||[]).length; return(
                  <button key={pid} onClick={()=>{ setActP(pid); setActV(0) }} style={{padding:"8px 16px",borderRadius:10,border:`2px solid ${actP===pid?p.color:"#E5E7EB"}`,background:actP===pid?p.bg:"#FFF",color:actP===pid?p.color:"#374151",fontSize:13,fontWeight:actP===pid?600:400,display:"flex",alignItems:"center",gap:8,transition:"all .15s"}}>
                    <PBadge p={p} size={20}/>{p.name}
                    {vc>0&&<span style={{background:actP===pid?p.color+"22":"#F3F4F6",color:actP===pid?p.color:"#6B7280",fontSize:10,fontWeight:700,padding:"1px 6px",borderRadius:10}}>{vc}</span>}
                  </button>
                )})}
              </div>
            )}
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
              <span className="logo" style={{fontSize:15,fontWeight:700,color:"#111827"}}>Variations{plats.length===1&&curP&&<span style={{fontSize:12,fontWeight:400,color:"#6B7280",fontFamily:"'Outfit',sans-serif"}}> · {curP.name}</span>}</span>
              <div style={{display:"flex",gap:6}}>
                {vars.map((_,i)=><button key={i} onClick={()=>setActV(i)} style={{width:30,height:30,borderRadius:8,border:"none",fontSize:13,fontWeight:600,fontFamily:"'Outfit',sans-serif",background:actV===i?ACCENT:"#E5E7EB",color:actV===i?"#FFF":"#6B7280"}}>{i+1}</button>)}
                <button onClick={generate} title="Regenerate" style={{width:30,height:30,borderRadius:8,background:"#F3F4F6",color:"#6B7280",border:"none",display:"flex",alignItems:"center",justifyContent:"center"}}><RefreshCw size={13}/></button>
              </div>
            </div>
            {res&&(
              <div className="up" style={{background:"#FFF",borderRadius:16,border:`2px solid ${curP?.color}28`,overflow:"hidden"}}>
                <div style={{padding:"14px 20px",background:`linear-gradient(135deg,${curP?.bg},#FFF)`,borderBottom:"1px solid #F3F4F6",display:"flex",alignItems:"center",gap:10}}>
                  <PBadge p={curP}/><span style={{fontSize:13,fontWeight:600,color:curP?.color}}>{curP?.name}</span>
                  {res.angle&&<span style={{fontSize:11,color:"#6B7280",fontStyle:"italic",background:"#F3F4F6",padding:"2px 8px",borderRadius:10}}>{res.angle}</span>}
                </div>
                {isEmail(actP)&&res.subjectLine&&<div style={{padding:"12px 20px",borderBottom:"1px solid #F3F4F6",background:"#FAFAFA"}}><span style={{fontSize:10,fontWeight:600,color:"#9CA3AF",textTransform:"uppercase",letterSpacing:".8px"}}>Subject · </span><span style={{fontSize:14,color:"#111827",fontWeight:500}}>{res.subjectLine}</span></div>}
                <div style={{padding:"20px",fontSize:15,color:"#374151",lineHeight:1.75,whiteSpace:"pre-wrap"}}>{res.content}</div>
                <div style={{padding:"14px 20px",borderTop:"1px solid #F3F4F6",background:"#FAFAFA"}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
                    <Clock size={13} color="#9CA3AF"/>
                    <span style={{fontSize:12,color:"#9CA3AF"}}>Schedule (optional):</span>
                    <input type="date" value={date} onChange={e=>setDate(e.target.value)} style={{border:"1px solid #E5E7EB",borderRadius:7,padding:"4px 8px",fontSize:12,color:"#374151",background:"#FFF",cursor:"pointer"}}/>
                    {date&&<button onClick={()=>setDate("")} style={{border:"none",background:"none",color:"#9CA3AF",padding:0,display:"flex"}}><X size={12}/></button>}
                  </div>
                  <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                    <button onClick={()=>copy(copyText,sk+"c")} style={{display:"flex",alignItems:"center",gap:6,padding:"9px 18px",borderRadius:9,background:"#F3F4F6",border:"none",fontSize:13,fontWeight:500,color:"#374151",fontFamily:"'Outfit',sans-serif"}}>
                      {copied===sk+"c"?<Check size={13} color="#065F46"/>:<Copy size={13}/>}
                      {copied===sk+"c"?isEmail(actP)?"Copied (subject + body)":"Copied!":isEmail(actP)?"Copy subject + body":"Copy"}
                    </button>
                    <button onClick={()=>save(res)} disabled={!!saved[sk]} style={{display:"flex",alignItems:"center",gap:6,padding:"9px 20px",borderRadius:9,border:"none",fontSize:13,fontWeight:600,fontFamily:"'Outfit',sans-serif",marginLeft:"auto",background:saved[sk]?"#D1FAE5":ACCENT,color:saved[sk]?"#065F46":"#FFF",transition:"all .2s"}}>
                      {saved[sk]?<><Check size={14}/> Saved</>:<><BookmarkPlus size={14}/> Save to Library</>}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Calendar ───────────────────────────────────────────────────────────────
function CalScreen({ lib, setLib, supabase }) {
  const today=new Date(); const [y,setY]=useState(today.getFullYear()); const [m,setM]=useState(today.getMonth())
  const [sel,setSel]=useState(null); const [editId,setEditId]=useState(null); const [editV,setEditV]=useState("")
  const [copied,copy]=useCopy()
  const sched=lib.reduce((a,i)=>{ if(i.scheduledDate){ if(!a[i.scheduledDate])a[i.scheduledDate]=[]; a[i.scheduledDate].push(i) } return a },{})
  const grid=calGrid(y,m); const tk=dkey(today); const selItems=sel?(sched[sel]||[]):[]
  const total=lib.filter(i=>i.scheduledDate).length
  const prev=()=>{ if(m===0){setY(y=>y-1);setM(11)}else setM(m=>m-1); setSel(null) }
  const next=()=>{ if(m===11){setY(y=>y+1);setM(0)}else setM(m=>m+1); setSel(null) }
  const apply=async(id,v)=>{
    await supabase.from('library').update({ scheduled_date:v||null }).eq('id',id)
    setLib(p=>p.map(i=>i.id===id?{...i,scheduledDate:v||null}:i))
    setEditId(null); if(!v)setSel(null)
  }
  return(
    <div style={{flex:1,overflowY:"auto",background:MAINBG,padding:"32px 36px"}}>
      <div style={{maxWidth:720}}>
        <div style={{marginBottom:24}}><h1 className="logo" style={{fontSize:24,fontWeight:700,color:"#111827",letterSpacing:-.5}}>Content Calendar</h1><p style={{color:"#6B7280",fontSize:14,marginTop:5}}>{total} {total===1?"piece":"pieces"} scheduled</p></div>
        <div style={{background:"#FFF",borderRadius:16,border:"1px solid #E5E7EB",overflow:"hidden",marginBottom:16}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 20px",borderBottom:"1px solid #F3F4F6"}}>
            <button onClick={prev} style={{width:32,height:32,borderRadius:8,background:"#F3F4F6",border:"none",color:"#374151",display:"flex",alignItems:"center",justifyContent:"center"}}><ChevronLeft size={16}/></button>
            <span className="logo" style={{fontSize:16,fontWeight:700,color:"#111827"}}>{MONTHS[m]} {y}</span>
            <button onClick={next} style={{width:32,height:32,borderRadius:8,background:"#F3F4F6",border:"none",color:"#374151",display:"flex",alignItems:"center",justifyContent:"center"}}><ChevronRight size={16}/></button>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",padding:"10px 12px 4px"}}>{WEEKDAYS.map(d=><div key={d} style={{textAlign:"center",fontSize:10,fontWeight:600,color:"#9CA3AF",letterSpacing:".5px",padding:"2px 0",textTransform:"uppercase"}}>{d}</div>)}</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,padding:"4px 12px 12px"}}>
            {grid.map(({d,cur})=>{ const key=dkey(d); const items=sched[key]||[]; const isT=key===tk; const isSel=key===sel; return(
              <div key={key} onClick={()=>items.length>0?setSel(isSel?null:key):null} style={{minHeight:62,padding:"5px 6px",borderRadius:8,border:`${isT||isSel?"2":"1"}px solid ${isSel?ACCENT:isT?ACCENT+"50":"transparent"}`,background:isSel?ACCENTL:isT?"#F0FEFA":items.length>0?"#F9FAFB":"transparent",cursor:items.length>0?"pointer":"default",opacity:cur?1:0.35}}>
                <div style={{fontSize:11,fontWeight:isT?700:400,color:isT?ACCENT:"#6B7280",textAlign:"right",marginBottom:3}}>{d.getDate()}</div>
                {items.slice(0,3).map((item,i)=>{ const p=PLATFORMS.find(pl=>pl.id===item.platform); return <div key={i} style={{marginBottom:2,padding:"1px 5px",borderRadius:3,background:p?.color||"#6B7280",color:"#FFF",fontSize:9,fontWeight:700,fontFamily:"'Syne',sans-serif",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}}>{p?.short}</div> })}
                {items.length>3&&<div style={{fontSize:9,color:"#9CA3AF"}}>+{items.length-3}</div>}
              </div>
            )})}
          </div>
        </div>
        {sel&&selItems.length>0&&(
          <div className="up" style={{background:"#FFF",borderRadius:14,border:"1px solid #E5E7EB",overflow:"hidden",marginBottom:16}}>
            <div style={{padding:"14px 20px",borderBottom:"1px solid #F3F4F6",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <span className="logo" style={{fontSize:14,fontWeight:700,color:"#111827"}}>{new Date(sel+"T12:00:00").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"})}</span>
              <button onClick={()=>setSel(null)} style={{width:26,height:26,borderRadius:6,background:"#F3F4F6",border:"none",color:"#9CA3AF",display:"flex",alignItems:"center",justifyContent:"center"}}><X size={13}/></button>
            </div>
            <div style={{padding:"12px 16px",display:"flex",flexDirection:"column",gap:10}}>
              {selItems.map(item=>{ const p=PLATFORMS.find(pl=>pl.id===item.platform); const ct=isEmail(item.platform)&&item.subjectLine?`Subject: ${item.subjectLine}\n\n${item.content}`:item.content; return(
                <div key={item.id} style={{display:"flex",gap:12,alignItems:"flex-start",padding:"12px 14px",background:"#F9FAFB",borderRadius:10}}>
                  <PBadge p={p||PLATFORMS[0]} size={24}/>
                  <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,color:"#6B7280",marginBottom:4}}>{item.platformName} · {item.goal}</div>{item.subjectLine&&<div style={{fontSize:12,fontWeight:600,color:"#374151",marginBottom:4}}>Subject: {item.subjectLine}</div>}<div style={{fontSize:13,color:"#374151",lineHeight:1.55,display:"-webkit-box",WebkitLineClamp:2,WebkitBoxOrient:"vertical",overflow:"hidden"}}>{item.content}</div></div>
                  <div style={{display:"flex",flexDirection:"column",gap:6}}>
                    <button onClick={()=>copy(ct,item.id)} style={{width:28,height:28,borderRadius:7,border:"none",background:copied===item.id?"#D1FAE5":"#F3F4F6",color:copied===item.id?"#065F46":"#6B7280",display:"flex",alignItems:"center",justifyContent:"center"}}>{copied===item.id?<Check size={12} color="#065F46"/>:<Copy size={12}/>}</button>
                    <button onClick={()=>{ setEditId(item.id); setEditV(item.scheduledDate||"") }} style={{width:28,height:28,borderRadius:7,border:"none",background:"#F3F4F6",color:"#6B7280",display:"flex",alignItems:"center",justifyContent:"center"}}><Clock size={12}/></button>
                  </div>
                </div>
              )})}
            </div>
          </div>
        )}
        {editId&&(<div className="up" style={{background:"#FFF",borderRadius:12,border:`2px solid ${ACCENT}`,padding:"14px 20px",marginBottom:16,display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}><Clock size={14} color={ACCENT}/><span style={{fontSize:13,color:"#374151",fontWeight:500}}>Reschedule:</span><input type="date" value={editV} onChange={e=>setEditV(e.target.value)} style={{border:"1px solid #E5E7EB",borderRadius:8,padding:"6px 10px",fontSize:13,color:"#374151"}}/><button onClick={()=>apply(editId,editV)} style={{padding:"6px 16px",borderRadius:8,background:ACCENT,color:"#FFF",border:"none",fontSize:13,fontWeight:600,fontFamily:"'Outfit',sans-serif"}}>Save</button><button onClick={()=>apply(editId,null)} style={{padding:"6px 12px",borderRadius:8,background:"#FEF2F2",color:"#DC2626",border:"none",fontSize:13,fontFamily:"'Outfit',sans-serif"}}>Remove</button><button onClick={()=>setEditId(null)} style={{marginLeft:"auto",background:"none",border:"none",color:"#9CA3AF",display:"flex"}}><X size={14}/></button></div>)}
        {total===0&&(<div style={{padding:"56px 32px",textAlign:"center",background:"#FFF",borderRadius:14,border:"2px dashed #E5E7EB"}}><Calendar size={32} color="#D1D5DB" style={{marginBottom:12}}/><div className="logo" style={{fontSize:15,fontWeight:600,color:"#9CA3AF"}}>No content scheduled yet</div><p style={{fontSize:13,color:"#D1D5DB",marginTop:6}}>Add a date when saving from the Generator</p></div>)}
      </div>
    </div>
  )
}

// ── Library ────────────────────────────────────────────────────────────────
function LibScreen({ lib, setLib, supabase, toast }) {
  const [filter,setFilter]=useState("all"); const [copied,copy]=useCopy(); const [editDate,setEditDate]=useState(null)
  const filtered=filter==="all"?lib:lib.filter(i=>i.platform===filter)
  const seen=[...new Set(lib.map(i=>i.platform))]
  const applyD=async(id,v)=>{
    await supabase.from('library').update({ scheduled_date:v||null }).eq('id',id)
    setLib(p=>p.map(i=>i.id===id?{...i,scheduledDate:v||null}:i))
    setEditDate(null); toast(v?`Scheduled for ${fmtD(v)}`:"Date removed")
  }
  const remove=async(id)=>{
    await supabase.from('library').delete().eq('id',id)
    setLib(p=>p.filter(i=>i.id!==id)); toast("Removed.")
  }
  return(
    <div style={{flex:1,overflowY:"auto",background:MAINBG,padding:"32px 36px"}}>
      <div style={{maxWidth:720}}>
        <div style={{marginBottom:24}}><h1 className="logo" style={{fontSize:24,fontWeight:700,color:"#111827",letterSpacing:-.5}}>Content Library</h1><p style={{color:"#6B7280",fontSize:14,marginTop:5}}>{lib.length} saved {lib.length===1?"piece":"pieces"}</p></div>
        {lib.length>0&&<div style={{display:"flex",gap:8,marginBottom:20,flexWrap:"wrap"}}>{["all",...seen].map(f=>{ const p=PLATFORMS.find(pl=>pl.id===f); return <button key={f} onClick={()=>setFilter(f)} style={{padding:"5px 14px",borderRadius:8,border:"none",fontSize:13,fontWeight:500,fontFamily:"'Outfit',sans-serif",background:filter===f?"#111827":"#F3F4F6",color:filter===f?"#FFF":"#374151"}}>{f==="all"?"All":(p?.name||f)}</button> })}</div>}
        {filtered.length===0?(<div style={{padding:"64px 32px",textAlign:"center",background:"#FFF",borderRadius:16,border:"2px dashed #E5E7EB"}}><BookOpen size={32} color="#D1D5DB" style={{marginBottom:12}}/><div className="logo" style={{fontSize:15,fontWeight:700,color:"#9CA3AF"}}>{lib.length===0?"No saved content yet":"Nothing here"}</div><p style={{color:"#D1D5DB",fontSize:13,marginTop:6}}>Generate and click "Save to Library"</p></div>):(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            {filtered.map(item=>{ const p=PLATFORMS.find(pl=>pl.id===item.platform)||PLATFORMS[0]; const isEd=editDate?.id===item.id; const ct=isEmail(item.platform)&&item.subjectLine?`Subject: ${item.subjectLine}\n\n${item.content}`:item.content; return(
              <div key={item.id} style={{background:"#FFF",borderRadius:14,border:"1px solid #F3F4F6",overflow:"hidden"}}>
                <div style={{padding:"11px 16px",background:`linear-gradient(135deg,${p.bg},#FFF)`,borderBottom:"1px solid #F3F4F6",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:6}}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}><PBadge p={p} size={22}/><span style={{fontSize:13,fontWeight:600,color:"#374151"}}>{item.platformName}</span><span style={{fontSize:12,color:"#9CA3AF"}}>· {item.goal}</span>{item.scheduledDate&&<span style={{display:"flex",alignItems:"center",gap:4,fontSize:11,color:ACCENT,background:ACCENTL,padding:"2px 8px",borderRadius:10,fontWeight:500}}><Clock size={10}/>{fmtD(item.scheduledDate)}</span>}</div>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:11,color:"#D1D5DB"}}>{item.savedAt}</span>
                    <button onClick={()=>setEditDate(isEd?null:{id:item.id,val:item.scheduledDate||""})} style={{width:28,height:28,borderRadius:7,border:"none",background:isEd?"#D1FAE5":"#F3F4F6",color:isEd?"#065F46":"#6B7280",display:"flex",alignItems:"center",justifyContent:"center"}}><Clock size={12}/></button>
                    <button onClick={()=>copy(ct,item.id)} title={isEmail(item.platform)?"Copy subject + body":"Copy"} style={{width:28,height:28,borderRadius:7,border:"none",background:copied===item.id?"#D1FAE5":"#F3F4F6",color:copied===item.id?"#065F46":"#6B7280",display:"flex",alignItems:"center",justifyContent:"center"}}>{copied===item.id?<Check size={12} color="#065F46"/>:<Copy size={12}/>}</button>
                    <button onClick={()=>remove(item.id)} style={{width:28,height:28,borderRadius:7,border:"none",background:"#F3F4F6",color:"#9CA3AF",display:"flex",alignItems:"center",justifyContent:"center"}}><Trash2 size={12}/></button>
                  </div>
                </div>
                {isEd&&<div style={{padding:"10px 16px",borderBottom:"1px solid #F3F4F6",background:"#F9FAFB",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}><Clock size={13} color={ACCENT}/><input type="date" value={editDate.val} onChange={e=>setEditDate(d=>({...d,val:e.target.value}))} style={{border:"1px solid #E5E7EB",borderRadius:8,padding:"5px 10px",fontSize:13,color:"#374151"}}/><button onClick={()=>applyD(item.id,editDate.val)} style={{padding:"5px 14px",borderRadius:8,background:ACCENT,color:"#FFF",border:"none",fontSize:13,fontWeight:600,fontFamily:"'Outfit',sans-serif"}}>Save</button>{item.scheduledDate&&<button onClick={()=>applyD(item.id,null)} style={{padding:"5px 10px",borderRadius:8,background:"#FEF2F2",color:"#DC2626",border:"none",fontSize:13,fontFamily:"'Outfit',sans-serif"}}>Remove</button>}</div>}
                {isEmail(item.platform)&&item.subjectLine&&<div style={{padding:"9px 16px",borderBottom:"1px solid #F3F4F6",background:"#FAFAFA"}}><span style={{fontSize:10,fontWeight:600,color:"#9CA3AF",textTransform:"uppercase",letterSpacing:".8px"}}>Subject · </span><span style={{fontSize:13,color:"#111827",fontWeight:500}}>{item.subjectLine}</span></div>}
                <div style={{padding:"12px 16px",fontSize:13,color:"#374151",lineHeight:1.65,display:"-webkit-box",WebkitLineClamp:3,WebkitBoxOrient:"vertical",overflow:"hidden",whiteSpace:"pre-wrap"}}>{item.content}</div>
              </div>
            )})}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Brand DNA view ─────────────────────────────────────────────────────────
function DNAView({ dna, url, onRescan }) {
  return(
    <div style={{flex:1,overflowY:"auto",background:MAINBG,padding:"32px 36px"}}>
      <div style={{maxWidth:560}}>
        <div style={{marginBottom:26,display:"flex",alignItems:"flex-start",justifyContent:"space-between"}}>
          <div><h1 className="logo" style={{fontSize:24,fontWeight:700,color:"#111827",letterSpacing:-.5}}>Brand DNA</h1><p style={{color:"#6B7280",fontSize:14,marginTop:5}}>Scanned from <span style={{color:ACCENT,fontWeight:500}}>{url}</span></p></div>
          <button onClick={onRescan} style={{padding:"8px 16px",borderRadius:9,background:"#F3F4F6",border:"none",fontSize:13,color:"#374151",fontFamily:"'Outfit',sans-serif",fontWeight:500}}>Re-scan</button>
        </div>
        <div style={{background:"#FFF",borderRadius:16,padding:"28px 32px",border:"1px solid #E5E7EB"}}>
          <div style={{marginBottom:22}}><div className="logo" style={{fontSize:21,fontWeight:700,color:"#111827"}}>{dna.brandName}</div><div style={{color:"#6B7280",fontSize:13,marginTop:3}}>{dna.industry}</div></div>
          <DS label="Tone & Voice"><div style={{display:"flex",flexWrap:"wrap",gap:8}}>{dna.toneDescriptors?.map(t=><Pill key={t} label={t}/>)}</div></DS>
          <DS label="Target Audience"><div style={{padding:"12px 14px",background:"#F9FAFB",borderRadius:10,fontSize:14,color:"#374151",lineHeight:1.65}}>{dna.targetAudience}</div></DS>
          <DS label="Brand Personality"><div style={{padding:"12px 14px",background:"#F9FAFB",borderRadius:10,fontSize:14,color:"#374151",lineHeight:1.65,fontStyle:"italic"}}>"{dna.brandPersonality}"</div></DS>
          <DS label="Value Propositions">{dna.valueProps?.map((v,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:10,marginBottom:5,fontSize:14,color:"#374151"}}><div style={{width:5,height:5,borderRadius:"50%",background:ACCENT,flexShrink:0}}/>{v}</div>)}</DS>
          <DS label="Sample On-Brand Phrases" last>{dna.samplePhrases?.map((p,i)=><div key={i} style={{padding:"10px 14px",marginBottom:i<2?8:0,background:"#F5FFFD",borderRadius:10,borderLeft:`3px solid ${ACCENT}`,fontSize:13,color:"#374151",fontStyle:"italic",lineHeight:1.55}}>"{p}"</div>)}</DS>
        </div>
      </div>
    </div>
  )
}

function Spinner() {
  return <div style={{width:14,height:14,borderRadius:"50%",border:"2px solid rgba(255,255,255,.3)",borderTopColor:"#FFF",animation:"spin 1s linear infinite"}}/>
}

// ── Root ───────────────────────────────────────────────────────────────────
export default function BrandCast({ user, supabase }) {
  const [stage, setStage] = useState("loading")  // loading | scan | dna | app
  const [dna,   setDna]   = useState(null)
  const [url,   setUrl]   = useState("")
  const [tab,   setTab]   = useState("gen")
  const [lib,   setLib]   = useState([])
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const el = document.createElement("style"); el.textContent = CSS; document.head.appendChild(el)
    return () => document.head.removeChild(el)
  }, [])

  // Load saved brand DNA + library on mount
  useEffect(() => {
    const load = async () => {
      // Load brand
      const { data: profile } = await supabase.from('profiles').select('brand_dna, site_url').eq('id', user.id).maybeSingle()
      if (profile?.brand_dna) {
        setDna(profile.brand_dna); setUrl(profile.site_url||""); setStage("app")
      } else {
        setStage("scan")
      }
      // Load library
      const { data: items } = await supabase.from('library').select('*').eq('user_id', user.id).order('created_at', { ascending:false })
      if (items) {
        setLib(items.map(i=>({ id:i.id, platform:i.platform, platformName:i.platform_name, goal:i.goal, content:i.content, subjectLine:i.subject_line, angle:i.angle, savedAt:i.saved_at, scheduledDate:i.scheduled_date })))
      }
    }
    load()
  }, [user.id])

  const showToast = msg => { setToast(msg); setTimeout(()=>setToast(null),2800) }

  const handleDNAConfirm = async (d, u) => {
    setDna(d); setUrl(u)
    await supabase.from('profiles').upsert({ id:user.id, brand_dna:d, site_url:u, updated_at:new Date().toISOString() })
    setStage("app")
  }

  const handleRescan = async () => {
    setDna(null); setUrl(""); setStage("scan")
  }

  const handleSignOut = () => supabase.auth.signOut()

  if (stage === "loading") return (
    <div style={{display:"flex",alignItems:"center",justifyContent:"center",height:"100vh",background:MAINBG,flexDirection:"column",gap:12}}>
      <div className="spin" style={{width:32,height:32,borderRadius:"50%",border:`3px solid #E5E7EB`,borderTopColor:ACCENT}}/>
    </div>
  )

  if (stage === "scan") return <ScanScreen onDone={(d,u)=>{ setDna(d); setUrl(u); setStage("dna") }}/>
  if (stage === "dna")  return <DNAScreen  dna={dna} onConfirm={d=>handleDNAConfirm(d, url)}/>

  return (
    <div style={{display:"flex",height:"100vh",overflow:"hidden"}}>
      <Sidebar tab={tab} setTab={setTab} user={user} onSignOut={handleSignOut}/>
      {tab==="gen"&&<GenScreen dna={dna} supabase={supabase} userId={user.id} setLib={setLib} toast={showToast}/>}
      {tab==="cal"&&<CalScreen lib={lib} setLib={setLib} supabase={supabase}/>}
      {tab==="lib"&&<LibScreen lib={lib} setLib={setLib} supabase={supabase} toast={showToast}/>}
      {tab==="dna"&&<DNAView  dna={dna} url={url} onRescan={handleRescan}/>}
      {toast&&<Toast msg={toast} onDone={()=>setToast(null)}/>}
    </div>
  )
}
