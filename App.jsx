import { useState, useEffect, useRef, useCallback } from "react";

// ─── STYLES ───────────────────────────────────────────────────────────────────
const css = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700;800&display=swap');
  *{box-sizing:border-box;margin:0;padding:0;}
  body{background:#0a0a0a;color:#f0f0f0;font-family:'Inter',sans-serif;}
  ::-webkit-scrollbar{width:4px;} ::-webkit-scrollbar-track{background:#111;} ::-webkit-scrollbar-thumb{background:#333;border-radius:2px;}
  @keyframes fadeup{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
  @keyframes spin{to{transform:rotate(360deg)}}
  @keyframes scanline{0%,100%{top:10%}50%{top:82%}}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}
  .fadeup{animation:fadeup .3s ease forwards;}
  .spin{animation:spin .9s linear infinite;}
  .scanline{animation:scanline 2.2s ease-in-out infinite;}
  .pulse{animation:pulse 1.8s ease infinite;}
  input,button,select,textarea{font-family:'Inter',sans-serif;}
  input:focus,select:focus,textarea:focus{outline:none;border-color:#f59e0b!important;}
  button:hover{filter:brightness(1.1);}
  button:active{transform:scale(.97);}
  button:disabled{opacity:.4;cursor:not-allowed;filter:none;}
  table{border-collapse:collapse;width:100%;}
  th,td{text-align:left;padding:8px 10px;border-bottom:1px solid #1a1a1a;font-size:12px;}
  th{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#555;}
`;
if (!document.getElementById("em-css")) {
  const s = document.createElement("style"); s.id="em-css"; s.textContent=css; document.head.appendChild(s);
}

// ─── STORAGE ──────────────────────────────────────────────────────────────────
const Store = {
  async get(k)    { try { const r=await window.storage.get(k); return r?JSON.parse(r.value):null; } catch { return null; } },
  async set(k,v)  { try { await window.storage.set(k,JSON.stringify(v)); } catch {} },
};

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const MASTER_PIN   = "AJ2026";
const MEAL_OPTS    = ["Veg","Non-Veg","Jain","No Meal"];
const MEMBER_CLR   = {Admin:"#f59e0b",Core:"#38bdf8","non-Core":"#a3a3a3"};
const MEMBER_BG    = {Admin:"#1c1200",Core:"#001c2a","non-Core":"#1a1a1a"};
const MEMBERS      = ["non-Core","Core","Admin"];

// ─── UTILS ────────────────────────────────────────────────────────────────────
const uid        = ()=>"ID-"+Date.now()+"-"+Math.floor(Math.random()*9999);
const fmt        = iso=>iso?new Date(iso).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}):"—";
const fmtDate    = iso=>iso?new Date(iso).toLocaleDateString([],{day:"numeric",month:"short",year:"numeric"}):"—";
const fmtShort   = iso=>iso?new Date(iso).toLocaleDateString([],{day:"numeric",month:"short"}):"—";
const maskPhone  = p=>p?"••••"+p.slice(-4):"";
const qrUrl      = (text,size=200)=>`https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}&color=f59e0b&bgcolor=0a0a0a&margin=8`;
const normName   = n=>{
  let s=n.toLowerCase().replace(/\(.*?\)/g,"").replace(/\b(dr\.?|mr\.?|mrs\.?|family)\b/g,"").replace(/[^a-z\s]/g,"").replace(/\s+/g," ").trim();
  return s.split(" ").sort().join(" ");
};

// ─── SAMPLE MEMBERS (replace via Import) ──────────────────────────────────────
const SAMPLE_MEMBERS = [
  {id:"M001",name:"Ahmed Khan",      phone:"0411000001",email:"ahmed@mail.com",  category:"VIP"},
  {id:"M002",name:"Priya Singh",     phone:"0411000004",email:"priya@mail.com",  category:"Core"},
  {id:"M003",name:"Mohammed Patel",  phone:"0411000006",email:"mo@mail.com",     category:"General"},
  {id:"M004",name:"Sunita Kumar",    phone:"0411000008",email:"sunita@mail.com", category:"VIP"},
  {id:"M005",name:"Aisha Rahman",    phone:"0411000010",email:"aisha@mail.com",  category:"General"},
  {id:"M006",name:"Deepa Sharma",    phone:"0411000011",email:"deepa@mail.com",  category:"Core"},
  {id:"M007",name:"Tariq Hussain",   phone:"0411000014",email:"tariq@mail.com",  category:"VIP"},
  {id:"M008",name:"Lakshmi Nair",    phone:"0411000017",email:"lakshmi@mail.com",category:"Core"},
];

// ─── ROOT ─────────────────────────────────────────────────────────────────────
export default function App() {
  const [screen,   setScreen]   = useState("home");  // home|rsvp|confirm|staff|admin
  const [members,  setMembers]  = useState(SAMPLE_MEMBERS);
  const [events,   setEvents]   = useState([]);
  const [rsvps,    setRsvps]    = useState([]);
  const [logs,     setLogs]     = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [confirmData, setConfirm] = useState(null);
  const [activeEventId, setActiveEventId] = useState(null); // for rsvp flow
  const [staffEventId,  setStaffEventId]  = useState(null); // for staff flow

  useEffect(()=>{
    (async()=>{
      const m=await Store.get("members"); if(m) setMembers(m);
      const e=await Store.get("events");  if(e) setEvents(e);
      const r=await Store.get("rsvps");   if(r) setRsvps(r);
      const l=await Store.get("logs");    if(l) setLogs(l);
      setLoading(false);
    })();
  },[]);

  const saveM = async v=>{ setMembers(v); await Store.set("members",v); };
  const saveE = async v=>{ setEvents(v);  await Store.set("events",v);  };
  const saveR = async v=>{ setRsvps(v);   await Store.set("rsvps",v);   };
  const saveL = async v=>{ setLogs(v);    await Store.set("logs",v);    };

  const handleRsvpSubmit = async(group, eventId)=>{
    const updated=[group,...rsvps]; await saveR(updated);
    setConfirm({group, eventId}); setScreen("confirm");
  };
  const handleCheckIn = async(rsvpId, staffName, eventId)=>{
    const updated=rsvps.map(r=>r.id===rsvpId?{...r,checkedIn:true,checkedInAt:new Date().toISOString(),checkedInBy:staffName}:r);
    await saveR(updated);
    const g=updated.find(r=>r.id===rsvpId);
    await saveL([{...g,ts:new Date().toISOString(),staffName,eventId},...logs]);
    return g;
  };

  if(loading) return <Spinner/>;

  // Active events (open for RSVP)
  const activeEvents = events.filter(e=>e.rsvpOpen && !e.archived);
  const now = new Date();

  return (
    <div style={{minHeight:"100vh",background:"#0a0a0a"}}>
      {screen==="home"    && <HomePage    events={activeEvents} allEvents={events} onRsvp={(eid)=>{setActiveEventId(eid);setScreen("rsvp");}} onStaff={()=>setScreen("staff")} onAdmin={()=>setScreen("admin")} rsvps={rsvps}/>}
      {screen==="rsvp"    && <RsvpPage    eventId={activeEventId} events={events} members={members} rsvps={rsvps} onSubmit={handleRsvpSubmit} onBack={()=>setScreen("home")}/>}
      {screen==="confirm" && <ConfirmPage data={confirmData} events={events} onBack={()=>setScreen("home")}/>}
      {screen==="staff"   && <StaffPage   events={events} rsvps={rsvps} logs={logs} members={members} onCheckIn={handleCheckIn} onBack={()=>setScreen("home")} onSaveRsvps={saveR}/>}
      {screen==="admin"   && <AdminPage   events={events} members={members} rsvps={rsvps} logs={logs} onSaveEvents={saveE} onSaveMembers={saveM} onSaveRsvps={saveR} onBack={()=>setScreen("home")}/>}
    </div>
  );
}

// ─── HOME ─────────────────────────────────────────────────────────────────────
function HomePage({events, allEvents, onRsvp, onStaff, onAdmin, rsvps}) {
  return (
    <div style={{minHeight:"100vh",background:"linear-gradient(160deg,#0a0a0a 55%,#1a0f00)",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24}}>
      <div style={{textAlign:"center",marginBottom:40}}>
        <div style={{fontSize:44,marginBottom:12}}>◈</div>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:26,fontWeight:800,color:"#f59e0b",lineHeight:1.2}}>Event Manager</div>
        <div style={{fontSize:11,color:"#444",letterSpacing:"0.18em",textTransform:"uppercase",marginTop:6}}>Community Event Platform</div>
      </div>

      {/* Active events */}
      {events.length>0 ? (
        <div style={{width:"100%",maxWidth:360,marginBottom:24}}>
          <div style={S.sectionLabel}>Open for Registration</div>
          {events.map(e=>{
            const eRsvps=rsvps.filter(r=>r.eventId===e.id);
            const total=eRsvps.reduce((s,r)=>s+r.totalGuests,0);
            const pct=e.capacity?Math.min(100,Math.round(total/e.capacity*100)):0;
            const full=total>=e.capacity;
            return(
              <div key={e.id} style={{...S.eventCard,opacity:full?.7:1}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>{e.name}</div>
                  <div style={{fontSize:11,color:"#666",marginTop:3}}>{fmtDate(e.date)} · {e.venue||"Venue TBD"}</div>
                  <div style={{height:3,background:"#1a1a1a",borderRadius:2,marginTop:8}}>
                    <div style={{height:3,background:full?"#ef4444":"linear-gradient(90deg,#f59e0b,#22c55e)",width:`${pct}%`,borderRadius:2,transition:"width .5s"}}/>
                  </div>
                  <div style={{fontSize:9,color:full?"#ef4444":"#555",marginTop:4,letterSpacing:"0.08em"}}>
                    {full?"FULL":""}  {total}/{e.capacity} spots
                  </div>
                </div>
                <button onClick={()=>onRsvp(e.id)} disabled={full} style={{...S.primaryBtn,fontSize:11,padding:"8px 14px",marginLeft:12,flexShrink:0}}>
                  RSVP →
                </button>
              </div>
            );
          })}
        </div>
      ):(
        <div style={{fontSize:12,color:"#333",marginBottom:28,textAlign:"center",lineHeight:1.8}}>
          No events open for registration.<br/>Check back soon or contact the organising team.
        </div>
      )}

      <div style={{display:"flex",flexDirection:"column",gap:10,width:"100%",maxWidth:360}}>
        <button onClick={onStaff} style={{...S.outlineBtn,width:"100%",padding:"12px",display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
          <span>🔒</span> Staff Check-In
        </button>
        <button onClick={onAdmin} style={{...S.outlineBtn,width:"100%",padding:"12px",borderColor:"#1a1a1a",color:"#444",display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
          <span>⚙</span> Admin Panel
        </button>
      </div>
    </div>
  );
}

// ─── RSVP PAGE ────────────────────────────────────────────────────────────────
function RsvpPage({eventId, events, members, rsvps, onSubmit, onBack}) {
  const event = events.find(e=>e.id===eventId);
  const eventRsvps = rsvps.filter(r=>r.eventId===eventId);
  const totalIn = eventRsvps.reduce((s,r)=>s+r.totalGuests,0);
  const spotsLeft = event ? Math.max(0, event.capacity - totalIn) : 999;
  const takenIds = eventRsvps.flatMap(g=>g.members.map(m=>m.id));

  const [step,          setStep]         = useState(1);
  const [query,         setQuery]         = useState("");
  const [phone4,        setPhone4]        = useState("");
  const [searchRes,     setSearchRes]     = useState([]);
  const [leader,        setLeader]        = useState(null);
  const [groupMembers,  setGroupMembers]  = useState([]);
  const [extGuests,     setExtGuests]     = useState([]);
  const [extName,       setExtName]       = useState("");
  const [kids,          setKids]          = useState(0);
  const [meals,         setMeals]         = useState({});
  const [kidsMeal,      setKidsMeal]      = useState(false);
  const [submitting,    setSubmitting]    = useState(false);
  const [memberSearch,  setMemberSearch]  = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [dupInfo,       setDupInfo]       = useState(null);

  useEffect(()=>{
    if(query.length<2&&phone4.length<4){setSearchRes([]);return;}
    const lq=query.toLowerCase();
    setSearchRes(members.filter(m=>{
      const nm=query.length>=2&&m.name.toLowerCase().includes(lq);
      const ph=phone4.length>=4&&m.phone&&m.phone.replace(/\D/,"").endsWith(phone4);
      return nm||ph;
    }).slice(0,8));
  },[query,phone4,members]);

  useEffect(()=>{
    if(memberSearch.length<2){setMemberResults([]);return;}
    const lq=memberSearch.toLowerCase();
    const already=[leader?.id,...groupMembers.map(m=>m.id)];
    setMemberResults(members.filter(m=>!already.includes(m.id)&&m.name.toLowerCase().includes(lq)).slice(0,6));
  },[memberSearch,members,leader,groupMembers]);

  const selectLeader=m=>{
    const dup=eventRsvps.find(g=>g.members.some(x=>x.id===m.id));
    if(dup){setDupInfo({member:m,group:dup});return;}
    setLeader(m); setMeals(p=>({...p,[m.id]:"Veg"})); setStep(2);
  };
  const addMember=m=>{
    const dup=eventRsvps.find(g=>g.members.some(x=>x.id===m.id));
    if(dup){alert(`${m.name} is already registered in another group.`);return;}
    setGroupMembers(p=>[...p,m]); setMeals(p=>({...p,[m.id]:"Veg"})); setMemberSearch("");
  };
  const removeMember=id=>{setGroupMembers(p=>p.filter(m=>m.id!==id));setMeals(p=>{const n={...p};delete n[id];return n;});};
  const addExt=()=>{if(!extName.trim())return;const id="EXT-"+Date.now();setExtGuests(p=>[...p,{id,name:extName.trim()}]);setMeals(p=>({...p,[id]:"Veg"}));setExtName("");};
  const removeExt=id=>{setExtGuests(p=>p.filter(e=>e.id!==id));setMeals(p=>{const n={...p};delete n[id];return n;});};

  const allAdults=leader?[leader,...groupMembers,...extGuests]:[];
  const groupTotal=allAdults.length+kids;

  const handleSubmit=async()=>{
    setSubmitting(true);
    await new Promise(r=>setTimeout(r,500));
    await onSubmit({
      id:uid(), eventId,
      leader, members:[leader,...groupMembers],
      externalGuests:extGuests, kids, kidsMeal, meals,
      totalGuests:groupTotal,
      registeredAt:new Date().toISOString(),
      checkedIn:false, checkedInAt:null, checkedInBy:null,
    }, eventId);
    setSubmitting(false);
  };

  if(!event) return <div style={{padding:40,textAlign:"center",color:"#555"}}>Event not found.</div>;

  const STEPS=["Find Yourself","Your Group","Meals"];
  return (
    <div style={{minHeight:"100vh",background:"#0a0a0a"}}>
      <div style={S.topBar}>
        <button onClick={onBack} style={S.backBtn}>← Back</button>
        <div style={{textAlign:"center"}}>
          <div style={{fontFamily:"'Playfair Display',serif",fontSize:14,color:"#f59e0b",fontWeight:700}}>{event.name}</div>
          <div style={{fontSize:9,color:"#555",marginTop:1}}>{fmtDate(event.date)}{event.venue?` · ${event.venue}`:""}</div>
        </div>
        <div style={{fontSize:10,color:spotsLeft<10?"#ef4444":"#555"}}>{spotsLeft} left</div>
      </div>

      <div style={{maxWidth:500,margin:"0 auto",padding:"20px 16px"}}>
        {/* Step bar */}
        <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:24,flexWrap:"wrap"}}>
          {STEPS.map((s,i)=>(
            <div key={s} style={{display:"flex",alignItems:"center",gap:5}}>
              <div style={{width:22,height:22,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,fontWeight:700,
                background:step>i+1?"#f59e0b":step===i+1?"#f59e0b":"#1a1a1a",color:step>=i+1?"#000":"#444"}}>
                {step>i+1?"✓":i+1}
              </div>
              <span style={{fontSize:10,color:step===i+1?"#f59e0b":"#444",fontWeight:step===i+1?600:400}}>{s}</span>
              {i<STEPS.length-1&&<div style={{width:14,height:1,background:"#1a1a1a"}}/>}
            </div>
          ))}
        </div>

        {/* STEP 1 */}
        {step===1&&(
          <div className="fadeup">
            <div style={S.stepTitle}>Find Your Name</div>
            <div style={S.stepSub}>Search by name or last 4 digits of phone</div>
            {dupInfo&&(
              <div style={S.warnBox} className="fadeup">
                <div style={{fontSize:13,fontWeight:600,color:"#f59e0b",marginBottom:4}}>⚠ Already Registered</div>
                <div style={{fontSize:11,color:"#aaa",lineHeight:1.7}}>
                  <strong style={{color:"#fff"}}>{dupInfo.member.name}</strong> is already in <strong style={{color:"#fff"}}>{dupInfo.group.leader.name}'s group</strong> for this event.
                </div>
                <button onClick={()=>setDupInfo(null)} style={{...S.outlineBtn,fontSize:10,padding:"5px 12px",marginTop:8}}>Search again</button>
              </div>
            )}
            <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:14}}>
              <div><div style={S.label}>Your Name</div>
                <input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Type your name…" style={{...S.input,width:"100%"}} autoFocus/>
              </div>
              <div style={{textAlign:"center",fontSize:10,color:"#2a2a2a"}}>— or —</div>
              <div><div style={S.label}>Last 4 digits of phone</div>
                <input value={phone4} onChange={e=>setPhone4(e.target.value.replace(/\D/g,"").slice(0,4))} placeholder="e.g. 5678" style={{...S.input,width:"100%"}} inputMode="numeric"/>
              </div>
            </div>
            {searchRes.length>0&&(
              <div style={S.dropBox} className="fadeup">
                <div style={S.dropHead}>SELECT YOUR NAME</div>
                {searchRes.map(m=>{
                  const taken=takenIds.includes(m.id);
                  return(
                    <div key={m.id} onClick={()=>!taken&&selectLeader(m)} style={{...S.dropRow,opacity:taken?.5:1,cursor:taken?"default":"pointer"}}>
                      <div>
                        <div style={{fontSize:13,fontWeight:600}}>{m.name}</div>
                        <div style={{fontSize:10,color:"#555",marginTop:1}}>{maskPhone(m.phone)}</div>
                      </div>
                      {taken?<span style={{fontSize:9,color:"#22c55e",border:"1px solid #22c55e33",padding:"2px 6px"}}>✓ RSVP'd</span>:<span style={{color:"#444",fontSize:18}}>›</span>}
                    </div>
                  );
                })}
              </div>
            )}
            {(query.length>=2||phone4.length>=4)&&searchRes.length===0&&(
              <div style={S.empty}>Not found — please contact the organising team</div>
            )}
          </div>
        )}

        {/* STEP 2 */}
        {step===2&&leader&&(
          <div className="fadeup">
            <div style={S.stepTitle}>Who's Coming With You?</div>
            <div style={S.stepSub}>Add family members or guests</div>

            <div style={{...S.memberChip,borderColor:"#f59e0b44",background:"#1a0e00",marginBottom:10}}>
              <div style={{flex:1}}>
                <div style={{fontSize:13,fontWeight:600}}>{leader.name}<span style={{fontSize:9,color:"#f59e0b",marginLeft:6}}>YOU</span></div>
                <div style={{fontSize:10,color:"#555",marginTop:1}}>{maskPhone(leader.phone)}</div>
              </div>
              <MembershipBadge cat={leader.category}/>
            </div>

            {groupMembers.map(m=>(
              <div key={m.id} style={{...S.memberChip,marginBottom:6}}>
                <div style={{flex:1}}><div style={{fontSize:13}}>{m.name}</div><div style={{fontSize:10,color:"#555",marginTop:1}}>{maskPhone(m.phone)}</div></div>
                <button onClick={()=>removeMember(m.id)} style={S.removeBtn}>✕</button>
              </div>
            ))}
            {extGuests.map(e=>(
              <div key={e.id} style={{...S.memberChip,borderColor:"#38bdf833",marginBottom:6}}>
                <div style={{flex:1}}><div style={{fontSize:13}}>{e.name}</div><div style={{fontSize:10,color:"#38bdf8"}}>External guest</div></div>
                <button onClick={()=>removeExt(e.id)} style={S.removeBtn}>✕</button>
              </div>
            ))}

            <div style={{background:"#111",border:"1px solid #1a1a1a",padding:12,marginBottom:8}}>
              <div style={S.label}>Add community member</div>
              <input value={memberSearch} onChange={e=>setMemberSearch(e.target.value)} placeholder="Search name…" style={{...S.input,width:"100%"}}/>
              {memberResults.length>0&&(
                <div style={{marginTop:6,border:"1px solid #1a1a1a"}}>
                  {memberResults.map(m=>(
                    <div key={m.id} onClick={()=>addMember(m)} style={{...S.dropRow,cursor:"pointer"}}>
                      <span style={{fontSize:12}}>{m.name}</span><span style={{fontSize:10,color:"#555"}}>{maskPhone(m.phone)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{background:"#111",border:"1px solid #1a1a2a",padding:12,marginBottom:14}}>
              <div style={S.label}>Add external guest</div>
              <div style={{display:"flex",gap:8}}>
                <input value={extName} onChange={e=>setExtName(e.target.value)} onKeyDown={e=>e.key==="Enter"&&addExt()} placeholder="Guest name…" style={{...S.input,flex:1}}/>
                <button onClick={addExt} style={S.primaryBtn} disabled={!extName.trim()}>Add</button>
              </div>
            </div>

            <div style={{background:"#111",border:"1px solid #1a1a1a",padding:12,marginBottom:16}}>
              <div style={S.label}>Children attending</div>
              <Counter value={kids} min={0} max={20} onChange={setKids}/>
              {kids>0&&(
                <div style={{display:"flex",alignItems:"center",gap:10,marginTop:10}}>
                  <span style={{fontSize:11,color:"#888"}}>Kids meal?</span>
                  {[true,false].map(v=>(
                    <button key={String(v)} onClick={()=>setKidsMeal(v)} style={{fontSize:10,padding:"5px 12px",cursor:"pointer",fontWeight:600,
                      background:kidsMeal===v?"#f59e0b":"none",color:kidsMeal===v?"#000":"#666",border:kidsMeal===v?"1px solid #f59e0b":"1px solid #2a2a2a"}}>
                      {v?"Yes":"No"}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{fontSize:12,color:"#888",marginBottom:14}}>
              Total: <strong style={{color:"#f59e0b"}}>{allAdults.length} adult{allAdults.length!==1?"s":""}{kids>0?` + ${kids} kid${kids!==1?"s":""}`:""}  = ${groupTotal} people</strong>
              {groupTotal>spotsLeft&&<span style={{color:"#ef4444",marginLeft:8}}>⚠ Exceeds spots!</span>}
            </div>
            <button onClick={()=>setStep(3)} disabled={groupTotal>spotsLeft} style={{...S.primaryBtn,width:"100%",padding:"12px"}}>Next: Meal Preferences →</button>
            <button onClick={()=>setStep(1)} style={{...S.outlineBtn,width:"100%",marginTop:8,fontSize:11}}>← Back</button>
          </div>
        )}

        {/* STEP 3 */}
        {step===3&&(
          <div className="fadeup">
            <div style={S.stepTitle}>Meal Preferences</div>
            <div style={S.stepSub}>Select a meal for each adult</div>
            <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
              {allAdults.map((m,i)=>(
                <div key={m.id} style={{background:"#111",border:"1px solid #1a1a1a",padding:"10px 14px"}}>
                  <div style={{fontSize:12,fontWeight:500,marginBottom:8,color:"#ccc"}}>
                    {m.name}{i===0&&<span style={{fontSize:9,color:"#f59e0b",marginLeft:6}}>YOU</span>}{m.id.startsWith("EXT")&&<span style={{fontSize:9,color:"#38bdf8",marginLeft:6}}>GUEST</span>}
                  </div>
                  <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
                    {MEAL_OPTS.map(opt=>(
                      <button key={opt} onClick={()=>setMeals(p=>({...p,[m.id]:opt}))} style={{fontSize:10,padding:"5px 11px",cursor:"pointer",fontWeight:600,
                        background:meals[m.id]===opt?"#f59e0b":"none",color:meals[m.id]===opt?"#000":"#555",
                        border:meals[m.id]===opt?"1px solid #f59e0b":"1px solid #222",transition:"all .15s"}}>
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {kids>0&&(
                <div style={{background:"#111",border:"1px solid #1a1a1a",padding:"10px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                  <span style={{fontSize:12,color:"#ccc"}}>{kids} {kids===1?"Child":"Children"}</span>
                  <span style={{fontSize:11,color:kidsMeal?"#22c55e":"#555"}}>{kidsMeal?"Kids meal ✓":"No kids meal"}</span>
                </div>
              )}
            </div>
            <div style={{...S.summaryBox,marginBottom:14}}>
              <div style={{fontSize:9,color:"#f59e0b",letterSpacing:"0.14em",marginBottom:10}}>RSVP SUMMARY</div>
              <SRow l="Lead" v={leader.name}/>
              <SRow l="Group members" v={groupMembers.length}/>
              <SRow l="External guests" v={extGuests.length}/>
              <SRow l="Children" v={kids}/>
              <SRow l="Total" v={<strong style={{color:"#f59e0b"}}>{groupTotal} people</strong>}/>
            </div>
            <button onClick={handleSubmit} disabled={submitting} style={{...S.primaryBtn,width:"100%",padding:"14px",fontSize:14}}>
              {submitting?<span className="pulse">Registering…</span>:"✓ Confirm RSVP"}
            </button>
            <button onClick={()=>setStep(2)} style={{...S.outlineBtn,width:"100%",marginTop:8,fontSize:11}}>← Back</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── CONFIRM PAGE ─────────────────────────────────────────────────────────────
function ConfirmPage({data, events, onBack}) {
  if(!data) return null;
  const {group, eventId} = data;
  const event = events.find(e=>e.id===eventId);
  const allAdults=[group.leader,...group.members.filter(m=>m.id!==group.leader.id),...group.externalGuests];
  return (
    <div style={{minHeight:"100vh",background:"#0a0a0a",display:"flex",flexDirection:"column",alignItems:"center",padding:"32px 16px"}}>
      <div style={{maxWidth:380,width:"100%",textAlign:"center"}} className="fadeup">
        <div style={{fontSize:52,marginBottom:12}}>🎉</div>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:22,color:"#f59e0b",fontWeight:800,marginBottom:6}}>You're Registered!</div>
        {event&&<div style={{fontSize:12,color:"#666",marginBottom:4}}>{event.name} · {fmtDate(event.date)}</div>}
        <div style={{fontSize:13,color:"#888",marginBottom:24,lineHeight:1.7}}>
          Thank you, <strong style={{color:"#fff"}}>{group.leader.name}</strong>.<br/>Show this QR at the entrance.
        </div>
        <div style={{background:"#111",border:"2px solid #f59e0b",padding:20,display:"inline-block",marginBottom:20}}>
          <img src={qrUrl(group.id,200)} alt="QR" style={{width:200,height:200,display:"block"}}/>
          <div style={{fontSize:9,color:"#444",marginTop:8,letterSpacing:"0.1em"}}>{group.id}</div>
        </div>
        <div style={{...S.summaryBox,textAlign:"left",marginBottom:16}}>
          {allAdults.map((m,i)=>(
            <div key={m.id} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #111"}}>
              <span style={{fontSize:11,color:"#ccc"}}>{m.name}{i===0?" (you)":""}</span>
              <span style={{fontSize:10,color:"#555"}}>{group.meals[m.id]||"—"}</span>
            </div>
          ))}
          {group.kids>0&&(
            <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #111"}}>
              <span style={{fontSize:11,color:"#ccc"}}>{group.kids} children</span>
              <span style={{fontSize:10,color:"#555"}}>{group.kidsMeal?"Kids meal":"No meal"}</span>
            </div>
          )}
          <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",marginTop:4}}>
            <span style={{fontSize:11,fontWeight:600}}>Total</span>
            <span style={{fontSize:12,color:"#f59e0b",fontWeight:700}}>{group.totalGuests} people</span>
          </div>
        </div>
        <div style={{fontSize:11,color:"#333",marginBottom:16,lineHeight:1.8}}>📱 Screenshot this QR to use at entrance</div>
        <button onClick={onBack} style={{...S.primaryBtn,width:"100%"}}>← Back to Home</button>
      </div>
    </div>
  );
}

// ─── STAFF PAGE ───────────────────────────────────────────────────────────────
function StaffPage({events, rsvps, logs, members, onCheckIn, onBack, onSaveRsvps}) {
  const [phase,     setPhase]     = useState("pick");  // pick|auth|dashboard
  const [pickedEv,  setPickedEv]  = useState(null);
  const [pin,       setPin]       = useState("");
  const [nameInp,   setNameInp]   = useState("");
  const [staffName, setStaffName] = useState(()=>sessionStorage.getItem("staffName")||"");
  const [tab,       setTab]       = useState("scan");

  const doAuth=()=>{
    if(!pickedEv) return;
    if(pin===pickedEv.staffPin&&nameInp.trim()){
      sessionStorage.setItem("staffName",nameInp.trim());
      setStaffName(nameInp.trim()); setPhase("dashboard");
    } else alert(pin!==pickedEv.staffPin?"Wrong PIN — check with your event admin":"Enter your name");
  };

  const evRsvps = rsvps.filter(r=>r.eventId===pickedEv?.id);
  const evLogs  = logs.filter(l=>l.eventId===pickedEv?.id);

  if(phase==="pick") return (
    <div style={{minHeight:"100vh",background:"#0a0a0a",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div style={{maxWidth:340,width:"100%"}}>
        <button onClick={onBack} style={{...S.backBtn,marginBottom:20}}>← Back</button>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,color:"#f59e0b",fontWeight:800,marginBottom:4}}>Staff Check-In</div>
        <div style={{fontSize:11,color:"#444",marginBottom:20}}>Select the event you are working</div>
        {events.length===0&&<div style={S.empty}>No events created yet — ask your admin</div>}
        {events.map(e=>(
          <div key={e.id} onClick={()=>{setPickedEv(e);setPhase("auth");}} style={{...S.eventCard,cursor:"pointer",marginBottom:8}}>
            <div style={{flex:1}}>
              <div style={{fontSize:13,fontWeight:600}}>{e.name}</div>
              <div style={{fontSize:10,color:"#555",marginTop:2}}>{fmtDate(e.date)}{e.venue?` · ${e.venue}`:""}</div>
            </div>
            <span style={{color:"#444",fontSize:18}}>›</span>
          </div>
        ))}
      </div>
    </div>
  );

  if(phase==="auth") return (
    <div style={{minHeight:"100vh",background:"#0a0a0a",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div style={{maxWidth:300,width:"100%"}}>
        <button onClick={()=>setPhase("pick")} style={{...S.backBtn,marginBottom:20}}>← Back</button>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,color:"#f59e0b",fontWeight:800,marginBottom:2}}>{pickedEv.name}</div>
        <div style={{fontSize:10,color:"#444",marginBottom:20}}>{fmtDate(pickedEv.date)}</div>
        <div style={S.label}>Your Name</div>
        <input value={nameInp} onChange={e=>setNameInp(e.target.value)} placeholder="e.g. Priya" style={{...S.input,width:"100%",marginBottom:10}} autoFocus/>
        <div style={S.label}>Staff PIN</div>
        <input value={pin} onChange={e=>setPin(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doAuth()} type="password" placeholder="••••" style={{...S.input,width:"100%",marginBottom:14}}/>
        <button onClick={doAuth} style={{...S.primaryBtn,width:"100%"}}>Enter →</button>
        <div style={{fontSize:9,color:"#333",marginTop:8,textAlign:"center"}}>Contact your event admin for the PIN</div>
      </div>
    </div>
  );

  // Dashboard
  const checkedIn   = evRsvps.filter(r=>r.checkedIn).length;
  const totalGuests = evRsvps.reduce((s,r)=>s+r.totalGuests,0);
  const checkedInG  = evRsvps.filter(r=>r.checkedIn).reduce((s,r)=>s+r.totalGuests,0);
  const pct         = evRsvps.length?Math.round(checkedIn/evRsvps.length*100):0;
  const TABS=[{id:"scan",l:"⬡ Scan"},{id:"manual",l:"✎ Manual"},{id:"list",l:"≡ List"},{id:"log",l:"◎ Log"},{id:"report",l:"📊 Report"}];

  return (
    <div style={{minHeight:"100vh",background:"#0a0a0a"}}>
      <div style={{background:"#0d0d0d",borderBottom:"1px solid #1a1a1a",padding:"10px 16px"}}>
        <div style={{maxWidth:720,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <button onClick={onBack} style={S.backBtn}>← Exit</button>
            <div>
              <div style={{fontFamily:"'Playfair Display',serif",fontSize:13,color:"#f59e0b",fontWeight:700}}>{pickedEv.name}</div>
              <div style={{fontSize:9,color:"#444"}}>{staffName} · <button onClick={()=>{sessionStorage.clear();setPhase("pick");setPin("");setNameInp("");}} style={{background:"none",border:"none",color:"#444",fontSize:9,cursor:"pointer",textDecoration:"underline"}}>switch</button></div>
            </div>
          </div>
          <div style={{display:"flex",gap:14}}>
            <StatM v={`${checkedIn}/${evRsvps.length}`} l="Groups" c="#22c55e"/>
            <StatM v={`${checkedInG}/${totalGuests}`}   l="People" c="#38bdf8"/>
            <StatM v={`${pct}%`}                        l="Rate"   c="#f59e0b"/>
          </div>
        </div>
        <div style={{maxWidth:720,margin:"6px auto 0",height:2,background:"#1a1a1a"}}>
          <div style={{height:2,background:"linear-gradient(90deg,#f59e0b,#22c55e)",width:`${pct}%`,transition:"width .6s"}}/>
        </div>
      </div>
      <div style={{borderBottom:"1px solid #1a1a1a",background:"#080808",overflowX:"auto"}}>
        <div style={{maxWidth:720,margin:"0 auto",display:"flex"}}>
          {TABS.map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:10,letterSpacing:"0.07em",padding:"10px 13px",whiteSpace:"nowrap",color:tab===t.id?"#f59e0b":"#555",boxShadow:tab===t.id?"inset 0 -2px 0 #f59e0b":"none",fontWeight:tab===t.id?600:400}}>
              {t.l}
            </button>
          ))}
        </div>
      </div>
      <div style={{maxWidth:720,margin:"0 auto",padding:"20px 16px"}}>
        {tab==="scan"   && <StaffScan   rsvps={evRsvps} staffName={staffName} eventId={pickedEv.id} onCheckIn={onCheckIn}/>}
        {tab==="manual" && <StaffManual rsvps={evRsvps} staffName={staffName} eventId={pickedEv.id} onCheckIn={onCheckIn}/>}
        {tab==="list"   && <StaffList   rsvps={evRsvps} staffName={staffName} eventId={pickedEv.id} onCheckIn={onCheckIn} onSaveRsvps={onSaveRsvps} allRsvps={rsvps}/>}
        {tab==="log"    && <StaffLog    log={evLogs}/>}
        {tab==="report" && <StaffReport rsvps={evRsvps} event={pickedEv}/>}
      </div>
    </div>
  );
}

// ─── STAFF SCAN ───────────────────────────────────────────────────────────────
function StaffScan({rsvps,staffName,eventId,onCheckIn}) {
  const [val,setVal]=useState(""); const [result,setResult]=useState(null); const [busy,setBusy]=useState(false); const ref=useRef();
  useEffect(()=>{ref.current?.focus();},[]);
  const doScan=useCallback(async raw=>{
    const id=raw.trim(); if(!id) return;
    setBusy(true); await new Promise(r=>setTimeout(r,380));
    const g=rsvps.find(x=>x.id===id);
    if(!g) setResult({ok:false,error:"QR not found — use Manual tab"});
    else if(g.checkedIn) setResult({ok:false,error:"Already checked in",group:g});
    else { const u=await onCheckIn(id,staffName,eventId); setResult({ok:true,group:u}); }
    setBusy(false); setVal(""); ref.current?.focus();
    setTimeout(()=>setResult(null),6000);
  },[rsvps,staffName,eventId,onCheckIn]);
  const pending=rsvps.filter(r=>!r.checkedIn).slice(0,4);
  return (
    <div style={{display:"flex",flexDirection:"column",gap:20,alignItems:"center"}}>
      <div style={{width:200,height:200,background:"#0d0d0d",border:"1px solid #1a1a1a",position:"relative",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
        <Corner pos="tl"/><Corner pos="tr"/><Corner pos="bl"/><Corner pos="br"/>
        {busy?<div className="spin" style={{width:32,height:32,border:"3px solid #1a1a1a",borderTopColor:"#f59e0b",borderRadius:"50%"}}/>
          :<><div style={{textAlign:"center",opacity:.07,fontSize:48}}>▣</div><div className="scanline" style={{position:"absolute",left:12,right:12,height:2,background:"linear-gradient(90deg,transparent,#f59e0b,transparent)",top:"30%",zIndex:2}}/></>}
      </div>
      <div style={{width:"100%",maxWidth:460}}>
        <div style={S.label}>Scan QR or enter Group ID</div>
        <div style={{display:"flex",gap:8}}>
          <input ref={ref} value={val} onChange={e=>setVal(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doScan(val)} placeholder="Scan or paste ID…" style={{...S.input,flex:1}}/>
          <button onClick={()=>doScan(val)} style={S.primaryBtn} disabled={busy}>{busy?"…":"SCAN"}</button>
        </div>
        {pending.length>0&&<div style={{display:"flex",gap:6,marginTop:8,flexWrap:"wrap",alignItems:"center"}}>
          <span style={{fontSize:9,color:"#333"}}>Demo:</span>
          {pending.map(g=><button key={g.id} onClick={()=>doScan(g.id)} style={{...S.chip,fontSize:9}}>{g.leader.name.split(" ")[0]}</button>)}
        </div>}
      </div>
      {result&&(
        <div className="fadeup" style={{...S.resultCard,width:"100%",maxWidth:460,borderColor:result.ok?"#22c55e":"#ef4444",background:result.ok?"rgba(34,197,94,.05)":"rgba(239,68,68,.05)"}}>
          {result.ok?(<>
            <div style={{fontSize:28,color:"#22c55e"}}>✓</div>
            <div style={{fontSize:17,fontWeight:700}}>{result.group.leader.name}'s Group</div>
            <div style={{fontSize:12,color:"#888"}}>{result.group.totalGuests} people · {fmt(result.group.checkedInAt)}</div>
            <MembershipBadge cat={result.group.leader.category}/>
          </>):(<>
            <div style={{fontSize:28,color:"#ef4444"}}>✕</div>
            <div style={{fontSize:13,fontWeight:600}}>{result.error}</div>
            {result.group&&<div style={{fontSize:11,color:"#555"}}>Checked in at {fmt(result.group.checkedInAt)}</div>}
          </>)}
        </div>
      )}
    </div>
  );
}

// ─── STAFF MANUAL ─────────────────────────────────────────────────────────────
function StaffManual({rsvps,staffName,eventId,onCheckIn}) {
  const [q,setQ]=useState(""); const [results,setResults]=useState([]); const [sel,setSel]=useState(null); const [done,setDone]=useState(false); const [showQR,setShowQR]=useState(false);
  useEffect(()=>{
    if(q.length<2){setResults([]);return;}
    const lq=q.toLowerCase();
    setResults(rsvps.filter(g=>g.leader.name.toLowerCase().includes(lq)||g.members.some(m=>m.name.toLowerCase().includes(lq))||g.id.toLowerCase().includes(lq)).slice(0,8));
    setSel(null);setDone(false);setShowQR(false);
  },[q,rsvps]);
  const doCI=async()=>{if(!sel||sel.checkedIn)return;const u=await onCheckIn(sel.id,staffName,eventId);setSel(u);setDone(true);};
  const allA=sel?[sel.leader,...sel.members.filter(m=>m.id!==sel.leader.id),...sel.externalGuests]:[];
  return (
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{fontSize:11,color:"#555"}}>Search any name in the group</div>
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search name…" style={{...S.input,width:"100%"}} autoFocus/>
      {results.length>0&&!sel&&(
        <div style={S.dropBox} className="fadeup">
          {results.map(g=>(
            <div key={g.id} onClick={()=>{setSel(g);setDone(false);setShowQR(false);}} style={{...S.dropRow,cursor:"pointer",opacity:g.checkedIn?.6:1}}>
              <div>
                <div style={{fontSize:13,fontWeight:600,display:"flex",alignItems:"center",gap:8}}>{g.leader.name}'s Group <MembershipBadge cat={g.leader.category}/></div>
                <div style={{fontSize:10,color:"#555",marginTop:2}}>{g.totalGuests} people</div>
              </div>
              {g.checkedIn?<span style={{fontSize:9,color:"#22c55e"}}>✓ IN</span>:<span style={{color:"#444",fontSize:18}}>›</span>}
            </div>
          ))}
        </div>
      )}
      {q.length>=2&&results.length===0&&<div style={S.empty}>No group found</div>}
      {sel&&(
        <div style={{background:"#111",border:"1px solid #1a1a2a",padding:14}} className="fadeup">
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:10}}>
            <div>
              <div style={{fontSize:16,fontWeight:700,display:"flex",alignItems:"center",gap:8}}>{sel.leader.name}'s Group <MembershipBadge cat={sel.leader.category}/></div>
              <div style={{fontSize:9,color:"#444",marginTop:2}}>{sel.id}</div>
            </div>
            <button onClick={()=>{setSel(null);setDone(false);}} style={{background:"none",border:"none",color:"#444",cursor:"pointer",fontSize:18}}>✕</button>
          </div>
          <div style={{marginBottom:10}}>
            {allA.map((m,i)=>(
              <div key={m.id} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #111"}}>
                <span style={{fontSize:11,color:"#ccc"}}>{m.name}{i===0&&<span style={{fontSize:9,color:"#f59e0b",marginLeft:4}}>LEADER</span>}{m.id.startsWith("EXT")&&<span style={{fontSize:9,color:"#38bdf8",marginLeft:4}}>GUEST</span>}</span>
                <span style={{fontSize:10,color:"#555"}}>{sel.meals[m.id]||"—"}</span>
              </div>
            ))}
            {sel.kids>0&&<div style={{display:"flex",justifyContent:"space-between",padding:"5px 0"}}><span style={{fontSize:11,color:"#888"}}>{sel.kids} children</span><span style={{fontSize:10,color:"#555"}}>{sel.kidsMeal?"Kids meal":"No meal"}</span></div>}
          </div>
          <button onClick={()=>setShowQR(!showQR)} style={{...S.outlineBtn,fontSize:10,marginBottom:showQR?8:10}}>{showQR?"Hide QR":"⬡ Show QR"}</button>
          {showQR&&<div style={{textAlign:"center",padding:10,background:"#0a0a0a",marginBottom:10}} className="fadeup"><img src={qrUrl(sel.id,150)} alt="QR" style={{width:150,height:150}}/></div>}
          {!done?<button onClick={doCI} disabled={sel.checkedIn} style={{...S.primaryBtn,width:"100%",padding:"12px",opacity:sel.checkedIn?.4:1,cursor:sel.checkedIn?"not-allowed":"pointer"}}>{sel.checkedIn?"Already Checked In":"✓ Check In Group"}</button>
            :<div style={{...S.resultCard,borderColor:"#22c55e",background:"rgba(34,197,94,.05)",padding:10,textAlign:"center"}} className="fadeup"><span style={{color:"#22c55e",fontWeight:700}}>✓ {sel.totalGuests} people checked in</span></div>}
        </div>
      )}
    </div>
  );
}

// ─── STAFF LIST ───────────────────────────────────────────────────────────────
function StaffList({rsvps,staffName,eventId,onCheckIn,onSaveRsvps,allRsvps}) {
  const [filter,setFilter]=useState("All"); const [search,setSearch]=useState(""); const [qrFor,setQrFor]=useState(null);
  const list=rsvps.filter(g=>(filter==="All"||filter==="Pending"&&!g.checkedIn||filter==="Checked"&&g.checkedIn||g.leader.category===filter)&&(!search||g.leader.name.toLowerCase().includes(search.toLowerCase())||g.members.some(m=>m.name.toLowerCase().includes(search.toLowerCase()))));
  const updateCat=async(gId,cat)=>{const u=allRsvps.map(r=>r.id===gId?{...r,leader:{...r.leader,category:cat}}:r);await onSaveRsvps(u);};
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search…" style={{...S.input,flex:1,minWidth:130}}/>
        <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
          {["All","Pending","Checked","VIP","Core","General"].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{...S.chip,borderColor:filter===f?"#f59e0b":"#2a2a2a",color:filter===f?"#f59e0b":"#555"}}>{f}</button>
          ))}
        </div>
      </div>
      <div style={{fontSize:10,color:"#444"}}>{list.filter(g=>g.checkedIn).length}/{list.length} groups · {list.reduce((s,g)=>s+g.totalGuests,0)} guests</div>
      {list.map(g=>(
        <div key={g.id} style={{background:g.checkedIn?"rgba(34,197,94,.04)":"#0d0d0d",border:`1px solid ${g.checkedIn?"#1a2e1a":"#1a1a1a"}`,padding:"9px 12px"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                <div style={{width:6,height:6,borderRadius:"50%",background:g.checkedIn?"#22c55e":"#2a2a2a"}}/>
                <span style={{fontSize:13,fontWeight:600}}>{g.leader.name}'s Group</span><MembershipBadge cat={g.leader.category}/>
              </div>
              <div style={{fontSize:10,color:"#444",marginTop:3,paddingLeft:14}}>
                {g.totalGuests} people · {g.members.length+g.externalGuests.length} adults · {g.kids} kids
                {g.checkedIn&&` · ✓ ${fmt(g.checkedInAt)} by ${g.checkedInBy}`}
              </div>
            </div>
            <div style={{display:"flex",gap:5}}>
              <button onClick={()=>setQrFor(qrFor===g.id?null:g.id)} style={S.iconBtn}>⬡</button>
              {!g.checkedIn&&<button onClick={()=>onCheckIn(g.id,staffName,eventId)} style={{...S.iconBtn,color:"#22c55e",borderColor:"#1a2e1a"}}>✓</button>}
            </div>
          </div>
        </div>
      ))}
      {list.length===0&&<div style={S.empty}>No groups found</div>}
      {qrFor&&(()=>{const g=rsvps.find(x=>x.id===qrFor);return g?(
        <div style={S.qrOverlay} onClick={()=>setQrFor(null)}>
          <div style={S.qrPopup} onClick={e=>e.stopPropagation()} className="fadeup">
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:14,fontWeight:800,marginBottom:4}}>{g.leader.name}'s Group</div>
            <div style={{fontSize:10,color:"#555",marginBottom:12}}>{g.totalGuests} people</div>
            <img src={qrUrl(g.id,200)} alt="QR" style={{width:200,height:200,display:"block",margin:"0 auto"}}/>
            <div style={{fontSize:9,color:"#444",marginTop:8,textAlign:"center"}}>Tap outside to close</div>
          </div>
        </div>
      ):null;})()}
    </div>
  );
}

// ─── STAFF LOG ────────────────────────────────────────────────────────────────
function StaffLog({log}) {
  return (
    <div>
      <div style={{fontSize:9,color:"#444",marginBottom:12,letterSpacing:"0.1em"}}>ACTIVITY · {log.length} check-ins</div>
      {log.length===0&&<div style={S.empty}>No check-ins yet</div>}
      {log.map((e,i)=>(
        <div key={i} style={{display:"flex",gap:12,padding:"10px 0",borderBottom:"1px solid #0f0f0f"}} className={i===0?"fadeup":""}>
          <div style={{width:6,height:6,borderRadius:"50%",background:"#22c55e",flexShrink:0,marginTop:4}}/>
          <div style={{flex:1}}>
            <div style={{fontSize:12,fontWeight:600}}>{e.leader.name}'s Group <MembershipBadge cat={e.leader.category}/></div>
            <div style={{fontSize:10,color:"#444",marginTop:2}}>{e.totalGuests} people · {fmt(e.ts)} · by {e.checkedInBy}</div>
          </div>
          <div style={{fontSize:9,color:"#22c55e",alignSelf:"center"}}>✓ IN</div>
        </div>
      ))}
    </div>
  );
}

// ─── STAFF REPORT ─────────────────────────────────────────────────────────────
function StaffReport({rsvps,event}) {
  const checkedIn   = rsvps.filter(r=>r.checkedIn).length;
  const totalA      = rsvps.reduce((s,r)=>s+r.members.length+r.externalGuests.length,0);
  const totalK      = rsvps.reduce((s,r)=>s+r.kids,0);
  const totalG      = rsvps.reduce((s,r)=>s+r.totalGuests,0);
  const checkedInG  = rsvps.filter(r=>r.checkedIn).reduce((s,r)=>s+r.totalGuests,0);
  const meals       = MEAL_OPTS.reduce((acc,m)=>({...acc,[m]:rsvps.reduce((s,r)=>s+Object.values(r.meals).filter(x=>x===m).length,0)}),{});
  const kidsM       = rsvps.filter(r=>r.kidsMeal).reduce((s,r)=>s+r.kids,0);
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <BigStat l="Groups Registered" v={rsvps.length}   c="#f59e0b"/>
        <BigStat l="Groups Checked In" v={checkedIn}      c="#22c55e"/>
        <BigStat l="Total Guests"      v={totalG}         c="#38bdf8"/>
        <BigStat l="Capacity"          v={`${totalG}/${event.capacity||"∞"}`} c="#a3a3a3"/>
        <BigStat l="Adults"            v={totalA}         c="#f59e0b"/>
        <BigStat l="Children"          v={totalK}         c="#a78bfa"/>
      </div>
      <div style={{background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"14px 16px"}}>
        <div style={{fontSize:9,color:"#f59e0b",letterSpacing:"0.14em",marginBottom:12}}>MEAL COUNT</div>
        {MEAL_OPTS.map(m=>(
          <div key={m} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #0f0f0f"}}>
            <span style={{fontSize:12,color:"#ccc"}}>{m}</span><span style={{fontSize:14,fontWeight:700,color:"#f59e0b"}}>{meals[m]||0}</span>
          </div>
        ))}
        <div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #0f0f0f"}}>
          <span style={{fontSize:12,color:"#ccc"}}>Kids Meals</span><span style={{fontSize:14,fontWeight:700,color:"#a78bfa"}}>{kidsM}</span>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",padding:"8px 0",marginTop:4}}>
          <span style={{fontSize:12,fontWeight:600}}>Total</span><span style={{fontSize:14,fontWeight:700,color:"#fff"}}>{Object.values(meals).reduce((a,b)=>a+b,0)+kidsM}</span>
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN PAGE ───────────────────────────────────────────────────────────────
function AdminPage({events,members,rsvps,logs,onSaveEvents,onSaveMembers,onSaveRsvps,onBack}) {
  const [authed,  setAuthed]  = useState(()=>!!sessionStorage.getItem("adminOk"));
  const [pin,     setPin]     = useState("");
  const [tab,     setTab]     = useState("events");

  const doAuth=()=>{
    if(pin===MASTER_PIN){sessionStorage.setItem("adminOk","1");setAuthed(true);}
    else alert("Wrong admin PIN");
  };

  if(!authed) return (
    <div style={{minHeight:"100vh",background:"#0a0a0a",display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <div style={{maxWidth:280,width:"100%"}}>
        <button onClick={onBack} style={{...S.backBtn,marginBottom:20}}>← Back</button>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,color:"#f59e0b",fontWeight:800,marginBottom:4}}>Admin Panel</div>
        <div style={{fontSize:10,color:"#444",marginBottom:20}}>Manage events & member database</div>
        <div style={S.label}>Master PIN</div>
        <input value={pin} onChange={e=>setPin(e.target.value)} onKeyDown={e=>e.key==="Enter"&&doAuth()} type="password" placeholder="••••••" style={{...S.input,width:"100%",marginBottom:12}} autoFocus/>
        <button onClick={doAuth} style={{...S.primaryBtn,width:"100%"}}>Enter →</button>
        <div style={{fontSize:9,color:"#333",marginTop:8,textAlign:"center"}}>Default: AJ2026</div>
      </div>
    </div>
  );

  const TABS=[{id:"events",l:"📅 Events"},{id:"members",l:"👥 Members"},{id:"import",l:"⬇ Import"},{id:"overview",l:"📊 Overview"}];
  const totalRsvps  = rsvps.length;
  const totalGuests = rsvps.reduce((s,r)=>s+r.totalGuests,0);

  return (
    <div style={{minHeight:"100vh",background:"#0a0a0a"}}>
      <div style={{background:"#0d0d0d",borderBottom:"1px solid #1a1a1a",padding:"10px 16px"}}>
        <div style={{maxWidth:760,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <button onClick={onBack} style={S.backBtn}>← Exit</button>
            <div style={{fontFamily:"'Playfair Display',serif",fontSize:14,color:"#f59e0b",fontWeight:700}}>Admin Panel</div>
          </div>
          <div style={{display:"flex",gap:14}}>
            <StatM v={events.length}   l="Events"  c="#f59e0b"/>
            <StatM v={members.length}  l="Members" c="#38bdf8"/>
            <StatM v={totalRsvps}      l="RSVPs"   c="#22c55e"/>
            <StatM v={totalGuests}     l="Guests"  c="#a78bfa"/>
          </div>
        </div>
      </div>
      <div style={{borderBottom:"1px solid #1a1a1a",background:"#080808",overflowX:"auto"}}>
        <div style={{maxWidth:760,margin:"0 auto",display:"flex"}}>
          {TABS.map(t=><button key={t.id} onClick={()=>setTab(t.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:10,letterSpacing:"0.07em",padding:"10px 14px",whiteSpace:"nowrap",color:tab===t.id?"#f59e0b":"#555",boxShadow:tab===t.id?"inset 0 -2px 0 #f59e0b":"none",fontWeight:tab===t.id?600:400}}>{t.l}</button>)}
        </div>
      </div>
      <div style={{maxWidth:760,margin:"0 auto",padding:"20px 16px"}}>
        {tab==="events"   && <EventsTab   events={events} rsvps={rsvps} onSave={onSaveEvents}/>}
        {tab==="members"  && <MembersTab  members={members} onSave={onSaveMembers}/>}
        {tab==="import"   && <ImportTab   members={members} onSave={onSaveMembers}/>}
        {tab==="overview" && <OverviewTab events={events} rsvps={rsvps} members={members}/>}
      </div>
    </div>
  );
}

// ─── EVENTS TAB ───────────────────────────────────────────────────────────────
function EventsTab({events,rsvps,onSave}) {
  const [editing,setEditing]=useState(null); // null=list, "new"=create, id=edit
  const blank={id:"",name:"",date:"",venue:"",capacity:150,staffPin:"",rsvpOpen:true,archived:false};
  const [form,setForm]=useState(blank);

  const startNew=()=>{setForm({...blank,id:uid()});setEditing("new");};
  const startEdit=e=>{setForm({...e});setEditing(e.id);};
  const cancel=()=>{setEditing(null);setForm(blank);};

  const save=async()=>{
    if(!form.name.trim()||!form.staffPin.trim()){alert("Event name and staff PIN are required");return;}
    let updated;
    if(editing==="new") updated=[...events,form];
    else updated=events.map(e=>e.id===editing?form:e);
    await onSave(updated); setEditing(null); setForm(blank);
  };

  const archive=async id=>{
    if(!confirm("Archive this event? It will hide from staff and public.")) return;
    await onSave(events.map(e=>e.id===id?{...e,archived:true,rsvpOpen:false}:e));
  };

  const toggle=async(id,field)=>{
    await onSave(events.map(e=>e.id===id?{...e,[field]:!e[field]}:e));
  };

  if(editing!==null) return (
    <div style={{maxWidth:460}}>
      <div style={{fontFamily:"'Playfair Display',serif",fontSize:18,color:"#f59e0b",fontWeight:800,marginBottom:20}}>
        {editing==="new"?"Create New Event":"Edit Event"}
      </div>
      {[
        {l:"Event Name *",      k:"name",      ph:"e.g. Ambedkar Jayanti 2026", type:"text"},
        {l:"Date",              k:"date",      ph:"",                            type:"date"},
        {l:"Venue",             k:"venue",     ph:"e.g. Community Hall, NJ",    type:"text"},
        {l:"Max Capacity",      k:"capacity",  ph:"150",                         type:"number"},
        {l:"Staff PIN *",       k:"staffPin",  ph:"e.g. AJ2026staff",           type:"text"},
      ].map(f=>(
        <div key={f.k} style={{marginBottom:12}}>
          <div style={S.label}>{f.l}</div>
          <input type={f.type} value={form[f.k]} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))}
            placeholder={f.ph} style={{...S.input,width:"100%"}}/>
        </div>
      ))}
      <div style={{marginBottom:16}}>
        <div style={S.label}>RSVP Open</div>
        <div style={{display:"flex",gap:8,marginTop:6}}>
          {[true,false].map(v=>(
            <button key={String(v)} onClick={()=>setForm(p=>({...p,rsvpOpen:v}))} style={{flex:1,padding:"9px",cursor:"pointer",fontWeight:700,fontSize:11,
              background:form.rsvpOpen===v?(v?"#14401a":"#401414"):"none",color:form.rsvpOpen===v?(v?"#22c55e":"#ef4444"):"#555",
              border:`1px solid ${form.rsvpOpen===v?(v?"#22c55e44":"#ef444444"):"#2a2a2a"}`}}>
              {v?"🟢 Open":"🔴 Closed"}
            </button>
          ))}
        </div>
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={save} style={{...S.primaryBtn,flex:1,padding:"12px"}}>Save Event</button>
        <button onClick={cancel} style={{...S.outlineBtn,flex:1,padding:"12px"}}>Cancel</button>
      </div>
    </div>
  );

  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
        <div style={{fontFamily:"'Playfair Display',serif",fontSize:16,color:"#f59e0b",fontWeight:700}}>Events</div>
        <button onClick={startNew} style={{...S.primaryBtn,fontSize:11}}>+ New Event</button>
      </div>
      {events.length===0&&<div style={S.empty}>No events yet — create your first one</div>}
      {events.map(e=>{
        const eR=rsvps.filter(r=>r.eventId===e.id);
        const eG=eR.reduce((s,r)=>s+r.totalGuests,0);
        const pct=e.capacity?Math.min(100,Math.round(eG/e.capacity*100)):0;
        return(
          <div key={e.id} style={{background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"12px 14px",marginBottom:8,opacity:e.archived?.5:1}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div style={{flex:1}}>
                <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap"}}>
                  <span style={{fontSize:14,fontWeight:700}}>{e.name}</span>
                  {e.archived?<span style={{fontSize:9,color:"#555",border:"1px solid #2a2a2a",padding:"1px 5px"}}>ARCHIVED</span>
                    :e.rsvpOpen?<span style={{fontSize:9,color:"#22c55e",border:"1px solid #22c55e33",padding:"1px 5px"}}>OPEN</span>
                    :<span style={{fontSize:9,color:"#ef4444",border:"1px solid #ef444433",padding:"1px 5px"}}>CLOSED</span>}
                </div>
                <div style={{fontSize:10,color:"#555",marginTop:3}}>{fmtDate(e.date)}{e.venue?` · ${e.venue}`:""}</div>
                <div style={{height:3,background:"#1a1a1a",borderRadius:2,marginTop:6,maxWidth:200}}>
                  <div style={{height:3,background:"#f59e0b",borderRadius:2,width:`${pct}%`}}/>
                </div>
                <div style={{fontSize:9,color:"#555",marginTop:3}}>{eR.length} groups · {eG}/{e.capacity} guests</div>
              </div>
              <div style={{display:"flex",gap:6}}>
                <button onClick={()=>toggle(e.id,"rsvpOpen")} style={{...S.chip,fontSize:9,color:e.rsvpOpen?"#22c55e":"#ef4444"}}>{e.rsvpOpen?"Close":"Open"}</button>
                <button onClick={()=>startEdit(e)} style={S.iconBtn}>✎</button>
                {!e.archived&&<button onClick={()=>archive(e.id)} style={{...S.iconBtn,color:"#555"}}>▾</button>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── MEMBERS TAB ──────────────────────────────────────────────────────────────
function MembersTab({members,onSave}) {
  const [search,setSearch]=useState(""); const [editing,setEditing]=useState(null); const [form,setForm]=useState({});
  const list=members.filter(m=>!search||m.name.toLowerCase().includes(search.toLowerCase())||m.phone?.includes(search)||m.email?.includes(search));
  const startEdit=m=>{setForm({...m});setEditing(m.id);};
  const save=async()=>{await onSave(members.map(m=>m.id===editing?form:m));setEditing(null);};
  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
        <div style={{fontSize:11,color:"#555"}}>{members.length} members · {members.filter(m=>m.email&&m.phone).length} complete</div>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search…" style={{...S.input,width:180}}/>
      </div>
      {editing&&(
        <div style={{background:"#111",border:"1px solid #1a1a2a",padding:14,marginBottom:14}} className="fadeup">
          <div style={{fontWeight:600,marginBottom:12}}>Edit Member</div>
          {[{l:"Name",k:"name"},{l:"Phone",k:"phone"},{l:"Email",k:"email"}].map(f=>(
            <div key={f.k} style={{marginBottom:8}}>
              <div style={S.label}>{f.l}</div>
              <input value={form[f.k]||""} onChange={e=>setForm(p=>({...p,[f.k]:e.target.value}))} style={{...S.input,width:"100%"}}/>
            </div>
          ))}
          <div style={{marginBottom:12}}>
            <div style={S.label}>Category</div>
            <div style={{display:"flex",gap:6,marginTop:6}}>
              {MEMBERS.map(c=><button key={c} onClick={()=>setForm(p=>({...p,category:c}))} style={{fontSize:10,padding:"5px 12px",cursor:"pointer",background:form.category===c?MEMBER_BG[c]:"none",color:form.category===c?MEMBER_CLR[c]:"#555",border:`1px solid ${form.category===c?MEMBER_CLR[c]+"44":"#2a2a2a"}`}}>{c}</button>)}
            </div>
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={save} style={{...S.primaryBtn,flex:1}}>Save</button>
            <button onClick={()=>setEditing(null)} style={{...S.outlineBtn,flex:1}}>Cancel</button>
          </div>
        </div>
      )}
      <table>
        <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Cat</th><th></th></tr></thead>
        <tbody>
          {list.slice(0,50).map(m=>(
            <tr key={m.id} style={{opacity:(!m.email&&!m.phone)?.5:1}}>
              <td style={{fontWeight:500}}>{m.name}</td>
              <td style={{color:m.phone?"#ccc":"#333"}}>{m.phone||"—"}</td>
              <td style={{color:m.email?"#ccc":"#333",fontSize:10}}>{m.email||"—"}</td>
              <td><MembershipBadge cat={m.category}/></td>
              <td><button onClick={()=>startEdit(m)} style={{...S.iconBtn,fontSize:10}}>✎</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length>50&&<div style={{fontSize:10,color:"#444",marginTop:8,textAlign:"center"}}>Showing 50 of {list.length} — use search to filter</div>}
    </div>
  );
}

// ─── IMPORT TAB ───────────────────────────────────────────────────────────────
function ImportTab({members,onSave}) {
  const [csv,setCsv]=useState(""); const [status,setStatus]=useState(null); const [preview,setPreview]=useState([]);
  const parse=raw=>{
    const lines=raw.trim().split("\n").filter(Boolean);
    if(lines.length<2) return [];
    const headers=lines[0].split(/,|\t/).map(h=>h.trim().toLowerCase().replace(/\s+/g,"").replace(/[^a-z]/g,""));
    return lines.slice(1).map((line,i)=>{
      const vals=line.split(/,|\t/).map(v=>v.trim().replace(/^"|"$/g,""));
      const obj={};headers.forEach((h,j)=>obj[h]=vals[j]||"");
      return {id:obj.id||"M-"+Date.now()+i,name:obj.name||"",phone:obj.phone||obj.mobile||"",email:obj.email||"",
        category:(["VIP","Core","General"].find(c=>c.toLowerCase()===(obj.category||"").toLowerCase())||"General")};
    }).filter(r=>r.name.trim());
  };
  const handlePreview=()=>{const r=parse(csv);setPreview(r);setStatus(r.length>0?{ok:`${r.length} records parsed`}:{err:"No valid rows"});};
  const handleImport=async()=>{
    const rows=parse(csv);if(!rows.length)return;
    const merged=[...members];
    rows.forEach(r=>{const idx=merged.findIndex(x=>x.id===r.id||(r.phone&&x.phone===r.phone));if(idx>=0)merged[idx]={...merged[idx],...r};else merged.push(r);});
    await onSave(merged);setStatus({ok:`✓ ${rows.length} records imported. Total: ${merged.length}`});setCsv("");setPreview([]);
  };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{fontSize:11,color:"#888",lineHeight:1.8}}>Paste CSV or copy-paste from Google Sheets.<br/><strong style={{color:"#f59e0b"}}>Columns:</strong> id, name, phone, email, category</div>
      <div style={{background:"#080808",border:"1px solid #1a1a1a",padding:12}}>
        <div style={{fontSize:9,color:"#f59e0b",letterSpacing:"0.12em",marginBottom:6}}>EXAMPLE</div>
        <pre style={{fontSize:10,color:"#555",lineHeight:1.8}}>{`id,name,phone,email,category\nM001,Ahmed Khan,0411000001,ahmed@mail.com,VIP\nM002,Priya Singh,0411000004,priya@mail.com,Core`}</pre>
      </div>
      <textarea value={csv} onChange={e=>setCsv(e.target.value)} placeholder="Paste CSV here…" style={{...S.input,width:"100%",minHeight:140,resize:"vertical",lineHeight:1.7,fontSize:11}}/>
      <div style={{display:"flex",gap:8}}>
        <button onClick={handlePreview} style={{...S.outlineBtn,flex:1}} disabled={!csv.trim()}>Preview</button>
        <button onClick={handleImport}  style={{...S.primaryBtn,flex:1}} disabled={!csv.trim()}>Import →</button>
      </div>
      {status&&<div style={{fontSize:11,padding:"8px 12px",background:"#111",color:status.ok?"#22c55e":"#ef4444"}}>{status.ok||status.err}</div>}
      {preview.length>0&&<div className="fadeup">
        <div style={{fontSize:9,color:"#555",marginBottom:6}}>PREVIEW ({preview.length} rows)</div>
        {preview.slice(0,5).map((r,i)=><div key={i} style={{fontSize:11,color:"#aaa",padding:"5px 10px",background:"#0d0d0d",borderBottom:"1px solid #111",display:"flex",gap:10}}><span style={{color:"#f59e0b",minWidth:55,fontSize:9}}>{r.id}</span><span style={{flex:1}}>{r.name}</span><MembershipBadge cat={r.category}/></div>)}
      </div>}
      <div style={{fontSize:10,color:"#444"}}>Current: <strong style={{color:"#888"}}>{members.length} members</strong></div>
    </div>
  );
}

// ─── OVERVIEW TAB ─────────────────────────────────────────────────────────────
function OverviewTab({events,rsvps,members}) {
  return (
    <div style={{display:"flex",flexDirection:"column",gap:12}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        <BigStat l="Total Events"   v={events.length}                                       c="#f59e0b"/>
        <BigStat l="Total Members"  v={members.length}                                      c="#38bdf8"/>
        <BigStat l="Total RSVPs"    v={rsvps.length}                                        c="#22c55e"/>
        <BigStat l="Total Guests"   v={rsvps.reduce((s,r)=>s+r.totalGuests,0)}             c="#a78bfa"/>
        <BigStat l="Checked In"     v={rsvps.filter(r=>r.checkedIn).length}                c="#22c55e"/>
        <BigStat l="Members w/Both" v={members.filter(m=>m.email&&m.phone).length}         c="#f59e0b"/>
      </div>
      <div style={{background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"14px 16px"}}>
        <div style={{fontSize:9,color:"#f59e0b",letterSpacing:"0.14em",marginBottom:12}}>ALL EVENTS</div>
        {events.length===0&&<div style={S.empty}>No events yet</div>}
        {events.map(e=>{
          const eR=rsvps.filter(r=>r.eventId===e.id);
          const eG=eR.reduce((s,r)=>s+r.totalGuests,0);
          const eCI=eR.filter(r=>r.checkedIn).length;
          return(
            <div key={e.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 0",borderBottom:"1px solid #111"}}>
              <div>
                <div style={{fontSize:12,fontWeight:600}}>{e.name}</div>
                <div style={{fontSize:9,color:"#555",marginTop:1}}>{fmtShort(e.date)}</div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontSize:12,color:"#f59e0b"}}>{eR.length} groups · {eG} guests</div>
                <div style={{fontSize:9,color:"#22c55e",marginTop:1}}>{eCI} checked in</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── SMALL COMPONENTS ─────────────────────────────────────────────────────────
const Spinner = ()=><div style={{minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",background:"#0a0a0a"}}><div className="spin" style={{width:36,height:36,border:"3px solid #1a1a1a",borderTopColor:"#f59e0b",borderRadius:"50%"}}/></div>;
const Corner = ({pos})=>{const tl=pos==="tl",tr=pos==="tr",bl=pos==="bl";return <div style={{position:"absolute",width:18,height:18,top:(tl||tr)?8:"auto",bottom:(bl||!tl&&!tr)?8:"auto",left:(tl||bl)?8:"auto",right:(tr||!tl&&!bl)?8:"auto",borderTop:(tl||tr)?"2px solid #f59e0b":"none",borderBottom:(bl||!tl&&!tr)?"2px solid #f59e0b":"none",borderLeft:(tl||bl)?"2px solid #f59e0b":"none",borderRight:(tr||!tl&&!bl)?"2px solid #f59e0b":"none"}}/>;};
const MembershipBadge = ({cat})=><span style={{fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",fontWeight:700,padding:"2px 6px",background:MEMBER_BG[cat]||"#1a1a1a",color:MEMBER_CLR[cat]||"#aaa",border:`1px solid ${(MEMBER_CLR[cat]||"#aaa")}33`}}>{cat||"—"}</span>;
const Counter  = ({value,min,max,onChange})=><div style={{display:"flex",alignItems:"center",gap:12}}><button onClick={()=>onChange(Math.max(min,value-1))} style={{...S.iconBtn,width:34,height:34,fontSize:18}}>−</button><span style={{fontSize:20,fontWeight:700,minWidth:30,textAlign:"center"}}>{value}</span><button onClick={()=>onChange(Math.min(max,value+1))} style={{...S.iconBtn,width:34,height:34,fontSize:18}}>+</button></div>;
const StatM    = ({v,l,c})=><div style={{textAlign:"center"}}><div style={{fontSize:15,fontWeight:700,color:c}}>{v}</div><div style={{fontSize:8,color:"#444",letterSpacing:"0.1em",textTransform:"uppercase"}}>{l}</div></div>;
const BigStat  = ({l,v,c})=><div style={{background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"12px 14px"}}><div style={{fontSize:26,fontWeight:800,color:c,fontFamily:"'Playfair Display',serif"}}>{v}</div><div style={{fontSize:9,color:"#444",marginTop:2,letterSpacing:"0.1em",textTransform:"uppercase"}}>{l}</div></div>;
const SRow     = ({l,v})=><div style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:"1px solid #111"}}><span style={{fontSize:10,color:"#555",letterSpacing:"0.08em",textTransform:"uppercase"}}>{l}</span><span style={{fontSize:11,color:"#ccc",textAlign:"right",maxWidth:"60%"}}>{v}</span></div>;

const S = {
  topBar:     {display:"flex",alignItems:"center",justifyContent:"space-between",padding:"11px 16px",background:"#0d0d0d",borderBottom:"1px solid #1a1a1a",position:"sticky",top:0,zIndex:10},
  backBtn:    {background:"none",border:"none",color:"#555",cursor:"pointer",fontSize:12},
  primaryBtn: {background:"#f59e0b",border:"none",cursor:"pointer",color:"#000",fontSize:12,fontWeight:700,letterSpacing:"0.1em",padding:"10px 18px",transition:"all .2s"},
  outlineBtn: {background:"none",border:"1px solid #2a2a2a",color:"#777",cursor:"pointer",fontSize:11,letterSpacing:"0.06em",padding:"8px 14px",transition:"all .2s"},
  iconBtn:    {background:"none",border:"1px solid #2a2a2a",color:"#555",cursor:"pointer",fontSize:12,padding:"5px 9px",display:"flex",alignItems:"center",justifyContent:"center"},
  chip:       {background:"none",border:"1px solid #2a2a2a",color:"#555",cursor:"pointer",fontSize:9,padding:"4px 10px",letterSpacing:"0.06em",transition:"all .15s"},
  removeBtn:  {background:"none",border:"none",color:"#444",cursor:"pointer",fontSize:16,padding:"0 4px"},
  input:      {background:"#111",border:"1px solid #1e1e1e",color:"#f0f0f0",fontSize:12,padding:"10px 13px",transition:"border-color .2s"},
  label:      {fontSize:9,color:"#555",letterSpacing:"0.15em",textTransform:"uppercase",marginBottom:6},
  stepTitle:  {fontFamily:"'Playfair Display',serif",fontSize:20,fontWeight:800,color:"#f59e0b",marginBottom:4},
  stepSub:    {fontSize:11,color:"#555",marginBottom:16,lineHeight:1.6},
  dropBox:    {border:"1px solid #1a1a1a",background:"#0d0d0d"},
  dropHead:   {fontSize:9,color:"#444",padding:"7px 12px",borderBottom:"1px solid #111",letterSpacing:"0.12em"},
  dropRow:    {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 14px",borderBottom:"1px solid #0a0a0a",transition:"background .15s"},
  memberChip: {display:"flex",alignItems:"center",gap:10,background:"#111",border:"1px solid #1a1a1a",padding:"10px 14px"},
  warnBox:    {background:"#1a1000",border:"1px solid #f59e0b33",padding:14,marginBottom:8},
  summaryBox: {background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"14px 16px",display:"flex",flexDirection:"column",gap:0},
  resultCard: {border:"1px solid",padding:20,display:"flex",flexDirection:"column",alignItems:"center",gap:6,textAlign:"center"},
  eventCard:  {background:"#0d0d0d",border:"1px solid #1a1a1a",padding:"12px 14px",display:"flex",alignItems:"center"},
  qrOverlay:  {position:"fixed",inset:0,background:"rgba(0,0,0,.88)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:100},
  qrPopup:    {background:"#111",border:"1px solid #2a2a2a",padding:28,textAlign:"center",maxWidth:280},
  sectionLabel:{fontSize:9,color:"#555",letterSpacing:"0.18em",textTransform:"uppercase",marginBottom:10},
  empty:      {textAlign:"center",color:"#333",padding:"28px 0",fontSize:11,letterSpacing:"0.1em"},
};
