import { useState, useEffect } from "react";

/* ── Tokens ── */
const C = {
  cream:"#FAF7F2", ink:"#1C1917", muted:"#9C9085", rule:"#E5E0D8",
  A:{ bg:"#FDF0E8", border:"#E8B89A", accent:"#D4845A", light:"#FDEBD0", text:"#B5622B" },
  D:{ bg:"#EAF4F1", border:"#A3CECA", accent:"#6B9E8F", light:"#E0F0EE", text:"#377368" },
};
const NAMES = { A:"Adinda", D:"Daniel" };
const PRIORITY = {
  low:   { label:"Low",    color:"#6B9E8F", bg:"#EAF4F1" },
  medium:{ label:"Medium", color:"#D4845A", bg:"#FDF0E8" },
  high:  { label:"High",   color:"#C0392B", bg:"#FDEDEC" },
};
const STATUS = {
  open:       { label:"Open",        emoji:"🔴" },
  in_progress:{ label:"In progress", emoji:"🟡" },
  resolved:   { label:"Resolved",    emoji:"🟢" },
};
const MOODS = ["❤️","👏","😅","😬","💡","🙏"];
const FREQ = {
  daily:    { label:"Daily",           icon:"☀️" },
  alternate:{ label:"Every other day", icon:"📅" },
  weekly:   { label:"Weekly",          icon:"🗓️" },
  asneeded: { label:"As needed",       icon:"✨" },
};
const WEEKDAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

/* ── Date helpers ── */
function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}
function getWeekStr() {
  const d = new Date();
  // ISO week: Monday = start of week
  const day = d.getDay() === 0 ? 7 : d.getDay(); // 1=Mon … 7=Sun
  const monday = new Date(d);
  monday.setDate(d.getDate() - (day - 1));
  return monday.toISOString().split("T")[0]; // e.g. "2026-05-27"
}
function getDayOfWeek() {
  // 0=Mon … 6=Sun
  return (new Date().getDay() + 6) % 7;
}

/* ── Initial data ── */
const INITIAL_CHORES = [
  { id:"a1", text:"Cook dinner",            assignedTo:"A", freq:"daily",     weekDay:1, done:false, ref:Date.now()-86400000*3, tally:{ week:"", count:0 }, lastChecked:"" },
  { id:"a2", text:"Laundry",                assignedTo:"A", freq:"weekly",    weekDay:6, done:false, ref:Date.now()-86400000*10 },
  { id:"a3", text:"Take out plastic waste", assignedTo:"A", freq:"asneeded",  weekDay:1, done:false, ref:Date.now()-86400000*2 },
  { id:"a4", text:"Vacuuming",              assignedTo:"A", freq:"alternate", weekDay:1, done:false, ref:Date.now()-86400000*4 },
  { id:"d1", text:"Clean kitchen",          assignedTo:"D", freq:"daily",     weekDay:1, done:false, ref:Date.now()-86400000*3, tally:{ week:"", count:0 }, lastChecked:"" },
  { id:"d2", text:"Clean bathroom",         assignedTo:"D", freq:"weekly",    weekDay:0, done:false, ref:Date.now()-86400000*7 },
  { id:"d3", text:"Clean living room",      assignedTo:"D", freq:"weekly",    weekDay:3, done:false, ref:Date.now()-86400000*7 },
];

/* ── Helpers ── */
function load(key, fb) { try { const v=localStorage.getItem(key); return v?JSON.parse(v):fb; } catch { return fb; } }
function save(key, v)  { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }

function daysBetween(dateStrA, dateStrB) {
  const a = new Date(dateStrA); const b = new Date(dateStrB);
  return Math.round((b - a) / 86400000);
}

function isDueToday(chore) {
  if (chore.freq === "daily" || chore.freq === "asneeded") return true;
  if (chore.freq === "alternate") {
    if (!chore.lastDone) return true; // never done → due
    const daysSince = daysBetween(chore.lastDone, getTodayStr());
    return daysSince >= 2;
  }
  if (chore.freq === "weekly") return new Date().getDay() === chore.weekDay;
  return true;
}

function alternateSummary(chore) {
  if (!chore.lastDone) return "📅 Every other day · didn't do it today yet";
  const daysSince = daysBetween(chore.lastDone, getTodayStr());
  if (daysSince === 0) return "📅 Done today · due again tomorrow";
  if (daysSince === 1) return "📅 Done yesterday · due today";
  if (daysSince === 2) return "📅 Due today · last done 2 days ago";
  return `📅 Due today · last done ${daysSince} days ago`;
}

function freqSummary(chore) {
  if (chore.freq === "alternate") return alternateSummary(chore);
  if (chore.freq === "weekly") return `${FREQ.weekly.icon} Every ${WEEKDAYS[chore.weekDay]}`;
  return `${FREQ[chore.freq].icon} ${FREQ[chore.freq].label}`;
}

// Get fresh tally state, resetting if it's a new week
function freshTally(chore) {
  const week = getWeekStr();
  const tally = chore.tally || { week:"", count:0 };
  const lastChecked = chore.lastChecked || "";
  if (tally.week !== week) return { tally:{ week, count:0 }, lastChecked:"" };
  return { tally, lastChecked };
}

function toggleChore(chore) {
  // Every other day: toggle lastDone between today and cleared
  if (chore.freq === "alternate") {
    const today = getTodayStr();
    const alreadyDoneToday = chore.lastDone === today;
    return { ...chore, lastDone: alreadyDoneToday ? (chore.prevLastDone || "") : today,
      prevLastDone: alreadyDoneToday ? chore.prevLastDone : chore.lastDone };
  }
  if (chore.freq !== "daily") {
    return { ...chore, done: !chore.done };
  }
  // Daily: tally logic
  const today = getTodayStr();
  const { tally, lastChecked } = freshTally(chore);
  const doneToday = lastChecked === today;
  if (doneToday) {
    return { ...chore, tally:{ ...tally, count: Math.max(0, tally.count-1) }, lastChecked:"" };
  } else {
    return { ...chore, tally:{ ...tally, count: tally.count+1 }, lastChecked: today };
  }
}

/* ── Shared UI ── */
function Avatar({ person, size=36 }) {
  const col = C[person];
  return <div style={{ width:size,height:size,borderRadius:"50%",background:col.accent,color:"#fff",
    display:"flex",alignItems:"center",justifyContent:"center",
    fontFamily:"Georgia,serif",fontSize:size*0.42,fontWeight:700,flexShrink:0 }}>{person}</div>;
}
function BackBtn({ onClick }) {
  return <button onClick={onClick} style={{ background:"none",border:"none",cursor:"pointer",
    color:C.muted,fontSize:"0.82rem",marginBottom:"1rem",fontFamily:"inherit",padding:0 }}>← Back</button>;
}
function FormField({ label, children }) {
  return <div style={{ marginBottom:"0.9rem" }}>
    <label style={{ fontSize:"0.68rem",color:C.muted,letterSpacing:"0.1em",textTransform:"uppercase",
      display:"block",marginBottom:4 }}>{label}</label>{children}
  </div>;
}
function Empty({ text }) {
  return <div style={{ textAlign:"center",padding:"2rem 1rem",color:C.muted,fontSize:"0.85rem" }}>{text}</div>;
}
const cardStyle = { background:"#fff",border:`1.5px solid ${C.rule}`,borderRadius:16,padding:"1.1rem 1.2rem",marginBottom:"0.55rem" };
const inputStyle = { width:"100%",padding:"0.55rem 0.8rem",borderRadius:10,border:`1.5px solid ${C.rule}`,
  background:C.cream,fontSize:"0.87rem",fontFamily:"inherit",outline:"none",color:C.ink,display:"block" };
const submitBtnStyle = (bg) => ({ width:"100%",padding:"0.65rem",borderRadius:12,background:bg,border:"none",
  color:"#fff",fontSize:"0.87rem",fontWeight:500,cursor:"pointer",fontFamily:"inherit",marginTop:"0.4rem" });

/* ── Tally dots (daily chores) ── */
function TallyDots({ count, col }) {
  const day = getDayOfWeek(); // 0=Mon … 6=Sun, how far through week we are
  const total = 7;
  return (
    <div style={{ display:"flex", gap:3, alignItems:"center" }}>
      {[...Array(total)].map((_,i) => {
        const filled = i < count;
        const isToday = i === day;
        return (
          <div key={i} style={{
            width: isToday ? 9 : 7,
            height: isToday ? 9 : 7,
            borderRadius:"50%",
            background: filled ? col.accent : col.border,
            outline: isToday ? `2px solid ${col.accent}` : "none",
            outlineOffset: 1,
            transition:"background 0.2s",
          }}/>
        );
      })}
      <span style={{ fontSize:"0.62rem",color:col.text,marginLeft:4,fontWeight:600 }}>{count}/7</span>
    </div>
  );
}

/* ── Chore Row ── */
function ChoreRow({ chore: rawChore, col, onToggle, onEdit, due }) {
  // Always apply freshTally so display is correct
  const { tally, lastChecked } = rawChore.freq === "daily" ? freshTally(rawChore) : { tally: null, lastChecked: null };
  const chore = rawChore.freq === "daily" ? { ...rawChore, tally, lastChecked } : rawChore;

  const isDaily     = chore.freq === "daily";
  const isAlternate = chore.freq === "alternate";
  const checkedToday = isDaily
    ? chore.lastChecked === getTodayStr()
    : isAlternate
      ? chore.lastDone === getTodayStr()
      : chore.done;
  const opacity = !due ? 0.45 : 1;

  return (
    <div style={{ display:"flex",alignItems:"center",gap:"0.55rem",
      background: due ? "rgba(255,255,255,0.65)" : "rgba(255,255,255,0.25)",
      border:"1px solid rgba(255,255,255,0.9)",borderRadius:12,
      padding:"0.6rem 0.7rem",opacity }}>

      {/* Checkbox */}
      <div onClick={due ? onToggle : undefined} style={{
        width:22,height:22,borderRadius:7,flexShrink:0,
        border:`2px solid ${checkedToday && due ? col.accent : col.border}`,
        background: checkedToday && due ? col.accent : "transparent",
        display:"flex",alignItems:"center",justifyContent:"center",
        cursor: due ? "pointer" : "default", transition:"all 0.15s" }}>
        {checkedToday && due && <span style={{ color:"#fff",fontSize:"0.6rem",fontWeight:700 }}>✓</span>}
      </div>

      {/* Text + freq/tally */}
      <div style={{ flex:1,minWidth:0 }}>
        <div style={{ fontSize:"0.88rem",color:C.ink,
          textDecoration: !isDaily && chore.done && due ? "line-through" : "none",
          whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis" }}>{chore.text}</div>
        <div style={{ marginTop:3 }}>
          {isDaily && due
            ? <TallyDots count={chore.tally?.count || 0} col={col}/>
            : <span style={{ fontSize:"0.65rem",color: due ? col.text : C.muted }}>
                {due ? freqSummary(chore) : isAlternate
                  ? `${alternateSummary(chore)} · not due today`
                  : `${freqSummary(chore)} · not due today`}
              </span>
          }
        </div>
      </div>

      {/* Edit */}
      <button onClick={onEdit} style={{ background:"none",border:"none",cursor:"pointer",
        color:C.muted,fontSize:"0.75rem",padding:"2px 4px",flexShrink:0 }}>✏️</button>
    </div>
  );
}

/* ── Chore Modal ── */
function ChoreModal({ chore, onSave, onDelete, onClose, activePerson }) {
  const isNew = !chore.id;
  const [form, setForm] = useState({
    text: chore.text || "",
    assignedTo: chore.assignedTo || activePerson,
    freq: chore.freq || "daily",
    weekDay: chore.weekDay ?? new Date().getDay(),
  });
  const accent = C[form.assignedTo].accent;

  const save = () => {
    if (!form.text.trim()) return;
    const base = { ...chore, ...form, text:form.text.trim(),
      id: chore.id || `chore_${Date.now()}`,
      ref: chore.ref || Date.now(), done: chore.done || false };
    // Ensure daily chores have tally fields
    if (form.freq === "daily") {
      base.tally = chore.tally || { week:"", count:0 };
      base.lastChecked = chore.lastChecked || "";
    }
    onSave(base);
  };

  return (
    <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.4)",zIndex:100,
      display:"flex",alignItems:"flex-end",justifyContent:"center" }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:"#fff",borderRadius:"20px 20px 0 0",
        padding:"1.4rem 1.4rem 2rem",width:"100%",maxWidth:520,maxHeight:"90vh",overflowY:"auto" }}>
        <div style={{ width:36,height:4,borderRadius:2,background:C.rule,margin:"0 auto 1.1rem" }}/>
        <div style={{ fontFamily:"Georgia,serif",fontSize:"1.05rem",color:C.ink,marginBottom:"1rem" }}>
          {isNew ? "Add chore" : "Edit chore"}
        </div>

        <FormField label="Chore name">
          <input value={form.text} onChange={e=>setForm(f=>({...f,text:e.target.value}))}
            placeholder="e.g. Water the plants" style={inputStyle} autoFocus />
        </FormField>

        <FormField label="Assigned to">
          <div style={{ display:"flex",gap:"0.5rem" }}>
            {["A","D"].map(p=>(
              <div key={p} onClick={()=>setForm(f=>({...f,assignedTo:p}))} style={{
                flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:7,
                padding:"0.48rem",borderRadius:10,cursor:"pointer",
                border:`1.5px solid ${form.assignedTo===p?C[p].accent:C.rule}`,
                background:form.assignedTo===p?C[p].bg:"#fff" }}>
                <Avatar person={p} size={22}/>
                <span style={{ fontSize:"0.84rem",fontWeight:form.assignedTo===p?600:400,
                  color:form.assignedTo===p?C[p].text:C.muted }}>{NAMES[p]}</span>
              </div>
            ))}
          </div>
        </FormField>

        <FormField label="Frequency">
          <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:"0.4rem" }}>
            {Object.entries(FREQ).map(([key,val])=>(
              <div key={key} onClick={()=>setForm(f=>({...f,freq:key}))} style={{
                padding:"0.5rem 0.7rem",borderRadius:10,cursor:"pointer",
                border:`1.5px solid ${form.freq===key?accent:C.rule}`,
                background:form.freq===key?C[form.assignedTo].bg:"#fff",
                display:"flex",alignItems:"center",gap:6 }}>
                <span style={{ fontSize:"1rem" }}>{val.icon}</span>
                <div>
                  <div style={{ fontSize:"0.8rem",color:form.freq===key?C[form.assignedTo].text:C.muted,
                    fontWeight:form.freq===key?600:400 }}>{val.label}</div>
                  {key==="daily" && <div style={{ fontSize:"0.6rem",color:C.muted,marginTop:1 }}>Tallies weekly</div>}
                </div>
              </div>
            ))}
          </div>
        </FormField>

        {form.freq==="weekly" && (
          <FormField label="Which day?">
            <div style={{ display:"flex",gap:"0.3rem",flexWrap:"wrap" }}>
              {WEEKDAYS.map((day,i)=>(
                <div key={i} onClick={()=>setForm(f=>({...f,weekDay:i}))} style={{
                  padding:"0.35rem 0.6rem",borderRadius:8,cursor:"pointer",fontSize:"0.75rem",
                  border:`1.5px solid ${form.weekDay===i?accent:C.rule}`,
                  background:form.weekDay===i?C[form.assignedTo].bg:"#fff",
                  color:form.weekDay===i?C[form.assignedTo].text:C.muted,
                  fontWeight:form.weekDay===i?600:400 }}>{day.slice(0,3)}</div>
              ))}
            </div>
          </FormField>
        )}

        <button onClick={save} style={submitBtnStyle(accent)}>
          {isNew ? "Add chore" : "Save changes"}
        </button>
        {!isNew && (
          <button onClick={()=>onDelete(chore.id)} style={{ width:"100%",padding:"0.6rem",borderRadius:12,
            background:"transparent",border:"1.5px solid #FADBD8",color:"#C0392B",
            fontSize:"0.84rem",cursor:"pointer",fontFamily:"inherit",marginTop:"0.45rem" }}>
            Delete chore
          </button>
        )}
      </div>
    </div>
  );
}

/* ── Chores Tab ── */
function ChoresTab({ chores, setChores, activePerson }) {
  const [modal, setModal] = useState(null);

  const toggle  = (id) => setChores(prev=>prev.map(c=>c.id===id ? toggleChore(c) : c));
  const saveChore = (chore) => {
    setChores(prev=>prev.some(c=>c.id===chore.id) ? prev.map(c=>c.id===chore.id?chore:c) : [...prev,chore]);
    setModal(null);
  };
  const deleteChore = (id) => { setChores(prev=>prev.filter(c=>c.id!==id)); setModal(null); };
  const resetDay = () => {
    if (!window.confirm("Reset all chores for today?")) return;
    setChores(prev=>prev.map(c => c.freq==="daily"
      ? { ...c, lastChecked:"" }  // just uncheck today; tally stays
      : { ...c, done:false }
    ));
  };

  return (
    <div>
      {modal && <ChoreModal chore={modal} onSave={saveChore} onDelete={deleteChore}
        onClose={()=>setModal(null)} activePerson={activePerson}/>}

      {["A","D"].map(person=>{
        const col = C[person];
        const mine = chores.filter(c=>c.assignedTo===person);
        const dueToday = mine.filter(isDueToday);
        const notDue   = mine.filter(c=>!isDueToday(c));

        // Progress for today
        const doneToday = dueToday.filter(c=>{
          if (c.freq==="daily")     return freshTally(c).lastChecked === getTodayStr();
          if (c.freq==="alternate") return c.lastDone === getTodayStr();
          return c.done;
        }).length;

        return (
          <div key={person} style={{ background:col.bg,border:`1.5px solid ${col.border}`,
            borderRadius:18,padding:"1.2rem 1.3rem 1.3rem",marginBottom:"0.9rem" }}>
            <div style={{ display:"flex",alignItems:"center",gap:"0.65rem",marginBottom:"0.9rem" }}>
              <Avatar person={person}/>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:500,color:C.ink,fontSize:"0.92rem" }}>{NAMES[person]}</div>
                <div style={{ fontSize:"0.68rem",color:C.muted,marginTop:1 }}>
                  {dueToday.length>0 ? `${doneToday}/${dueToday.length} done today` : "Nothing due today 🎉"}
                </div>
              </div>
              {dueToday.length>0 && (
                <div style={{ width:34,height:34,borderRadius:"50%",background:"rgba(255,255,255,0.6)",
                  display:"flex",alignItems:"center",justifyContent:"center",
                  fontSize:"0.7rem",color:col.text,fontWeight:700 }}>
                  {Math.round((doneToday/dueToday.length)*100)}%
                </div>
              )}
            </div>

            <div style={{ display:"flex",flexDirection:"column",gap:"0.35rem" }}>
              {dueToday.map(chore=>(
                <ChoreRow key={chore.id} chore={chore} col={col}
                  onToggle={()=>toggle(chore.id)} onEdit={()=>setModal(chore)} due/>
              ))}
              {notDue.map(chore=>(
                <ChoreRow key={chore.id} chore={chore} col={col}
                  onToggle={()=>toggle(chore.id)} onEdit={()=>setModal(chore)} due={false}/>
              ))}
            </div>

            <button onClick={()=>setModal({ assignedTo:person,freq:"daily",weekDay:1,done:false })} style={{
              marginTop:"0.7rem",width:"100%",padding:"0.45rem",borderRadius:10,
              background:"rgba(255,255,255,0.5)",border:`1.5px dashed ${col.border}`,
              color:col.text,fontSize:"0.77rem",cursor:"pointer",fontFamily:"inherit" }}>
              + Add chore for {NAMES[person]}
            </button>
          </div>
        );
      })}

      <button onClick={resetDay} style={{ width:"100%",padding:"0.58rem",borderRadius:12,
        background:"transparent",border:`1.5px solid ${C.rule}`,color:C.muted,
        fontSize:"0.76rem",cursor:"pointer",fontFamily:"inherit" }}>
        ↺ Reset for new day
      </button>
    </div>
  );
}

/* ── Requests Tab ── */
function RequestsTab({ requests, setRequests, activePerson }) {
  const [view, setView]     = useState("list");
  const [selected, setSel]  = useState(null);
  const [subTab, setSubTab] = useState("inbox");
  const [form, setForm]     = useState({ title:"",body:"",priority:"medium" });
  const to = activePerson==="A"?"D":"A";
  const accent = C[activePerson].accent;
  const inbox = requests.filter(r=>r.to===activePerson);
  const sent  = requests.filter(r=>r.from===activePerson);
  const list  = subTab==="inbox"?inbox:sent;

  const submit = () => {
    if (!form.title.trim()) return;
    setRequests(prev=>[{ id:Date.now(),from:activePerson,to,...form,
      title:form.title.trim(),body:form.body.trim(),status:"open",
      createdAt:new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})
    },...prev]);
    setForm({ title:"",body:"",priority:"medium" });
    setView("list");
  };
  const updateStatus = (id,status) => {
    setRequests(prev=>prev.map(r=>r.id===id?{...r,status}:r));
    setSel(prev=>prev?.id===id?{...prev,status}:prev);
  };

  if (view==="detail"&&selected) {
    const pr=PRIORITY[selected.priority]; const st=STATUS[selected.status];
    return (
      <div>
        <BackBtn onClick={()=>setView("list")}/>
        <div style={cardStyle}>
          <div style={{ display:"flex",gap:"0.45rem",marginBottom:"0.8rem",flexWrap:"wrap" }}>
            <span style={{ fontSize:"0.64rem",padding:"3px 9px",borderRadius:20,background:pr.bg,color:pr.color,fontWeight:600,textTransform:"uppercase" }}>{pr.label}</span>
            <span style={{ fontSize:"0.64rem",padding:"3px 9px",borderRadius:20,background:"#f5f5f5",color:"#555" }}>{st.emoji} {st.label}</span>
          </div>
          <div style={{ fontFamily:"Georgia,serif",fontSize:"1rem",color:C.ink,marginBottom:"0.45rem" }}>{selected.title}</div>
          <div style={{ display:"flex",gap:5,alignItems:"center",marginBottom:"0.85rem" }}>
            <Avatar person={selected.from} size={20}/><span style={{ fontSize:"0.6rem",color:C.muted }}>→</span>
            <Avatar person={selected.to} size={20}/><span style={{ fontSize:"0.68rem",color:C.muted,marginLeft:3 }}>{selected.createdAt}</span>
          </div>
          {selected.body&&<p style={{ fontSize:"0.85rem",color:"#3D3630",lineHeight:1.55,background:C.cream,borderRadius:10,padding:"0.65rem 0.85rem",margin:"0 0 0.9rem" }}>{selected.body}</p>}
          {selected.to===activePerson&&(
            <div style={{ display:"flex",gap:"0.4rem",flexWrap:"wrap" }}>
              {Object.entries(STATUS).map(([key,val])=>(
                <button key={key} onClick={()=>updateStatus(selected.id,key)} style={{
                  padding:"0.4rem 0.8rem",borderRadius:10,
                  border:`1.5px solid ${selected.status===key?C.ink:C.rule}`,
                  background:selected.status===key?C.ink:"transparent",
                  color:selected.status===key?"#fff":C.muted,
                  fontSize:"0.73rem",cursor:"pointer",fontFamily:"inherit" }}>{val.emoji} {val.label}</button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (view==="new") {
    return (
      <div>
        <BackBtn onClick={()=>setView("list")}/>
        <div style={cardStyle}>
          <div style={{ fontFamily:"Georgia,serif",fontSize:"1.05rem",color:C.ink,marginBottom:"0.25rem" }}>New request</div>
          <p style={{ fontSize:"0.76rem",color:C.muted,marginBottom:"1rem" }}>Sending to <strong>{NAMES[to]}</strong></p>
          <FormField label="Title"><input value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="What do you need?" style={inputStyle}/></FormField>
          <FormField label="Details (optional)"><textarea value={form.body} onChange={e=>setForm(f=>({...f,body:e.target.value}))} placeholder="Add context…" rows={3} style={{...inputStyle,resize:"vertical"}}/></FormField>
          <FormField label="Priority">
            <div style={{ display:"flex",gap:"0.4rem" }}>
              {Object.entries(PRIORITY).map(([key,val])=>(
                <div key={key} onClick={()=>setForm(f=>({...f,priority:key}))} style={{
                  padding:"0.36rem 0.75rem",borderRadius:10,cursor:"pointer",
                  border:`1.5px solid ${form.priority===key?val.color:C.rule}`,
                  background:form.priority===key?val.bg:"#fff",
                  fontSize:"0.74rem",color:form.priority===key?val.color:C.muted,
                  fontWeight:form.priority===key?600:400 }}>{val.label}</div>
              ))}
            </div>
          </FormField>
          <button onClick={submit} style={submitBtnStyle(accent)}>Send request →</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display:"flex",gap:"0.4rem",marginBottom:"1rem",alignItems:"center" }}>
        {[["inbox",`Inbox (${inbox.length})`],["sent",`Sent (${sent.length})`]].map(([key,label])=>(
          <button key={key} onClick={()=>setSubTab(key)} style={{
            padding:"0.4rem 0.9rem",borderRadius:20,fontFamily:"inherit",
            border:`1.5px solid ${subTab===key?accent:C.rule}`,
            background:subTab===key?C[activePerson].bg:"transparent",
            color:subTab===key?C[activePerson].text:C.muted,
            fontSize:"0.75rem",cursor:"pointer",fontWeight:subTab===key?600:400 }}>{label}</button>
        ))}
        <button onClick={()=>setView("new")} style={{ marginLeft:"auto",padding:"0.4rem 0.9rem",borderRadius:20,background:accent,border:"none",color:"#fff",fontSize:"0.74rem",cursor:"pointer",fontFamily:"inherit",fontWeight:500 }}>+ New</button>
      </div>
      {list.length===0?<Empty text={subTab==="inbox"?"No requests yet 🎉":"Nothing sent yet"}/>:
        list.map(r=>{
          const pr=PRIORITY[r.priority]; const st=STATUS[r.status];
          return (
            <div key={r.id} onClick={()=>{setSel(r);setView("detail");}} style={{
              ...cardStyle,borderLeft:`4px solid ${pr.color}`,cursor:"pointer",marginBottom:"0.48rem" }}>
              <div style={{ display:"flex",alignItems:"flex-start",gap:"0.5rem" }}>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:"0.87rem",fontWeight:500,color:C.ink,marginBottom:3 }}>{r.title}</div>
                  <span style={{ fontSize:"0.65rem",color:C.muted }}>{st.emoji} {st.label} · {r.createdAt}</span>
                </div>
                <div style={{ display:"flex",alignItems:"center",gap:3 }}>
                  <Avatar person={r.from} size={19}/><span style={{ fontSize:"0.58rem",color:C.muted }}>→</span><Avatar person={r.to} size={19}/>
                </div>
              </div>
            </div>
          );
        })
      }
    </div>
  );
}

/* ── Feedback Tab ── */
function FeedbackTab({ feedback, setFeedback, activePerson }) {
  const [view, setView] = useState("wall");
  const [form, setForm] = useState({ body:"",mood:"❤️" });
  const to = activePerson==="A"?"D":"A";
  const accent = C[activePerson].accent;

  const submit = () => {
    if (!form.body.trim()) return;
    setFeedback(prev=>[{ id:Date.now(),from:activePerson,to,...form,body:form.body.trim(),
      createdAt:new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})
    },...prev]);
    setForm({ body:"",mood:"❤️" });
    setView("wall");
  };

  if (view==="new") {
    return (
      <div>
        <BackBtn onClick={()=>setView("wall")}/>
        <div style={cardStyle}>
          <div style={{ fontFamily:"Georgia,serif",fontSize:"1.05rem",color:C.ink,marginBottom:"0.25rem" }}>Leave feedback</div>
          <p style={{ fontSize:"0.76rem",color:C.muted,marginBottom:"1rem" }}>To <strong>{NAMES[to]}</strong> — appreciation, thoughts, anything 💬</p>
          <FormField label="Mood">
            <div style={{ display:"flex",gap:"0.38rem" }}>
              {MOODS.map(m=>(
                <div key={m} onClick={()=>setForm(f=>({...f,mood:m}))} style={{
                  width:36,height:36,borderRadius:10,display:"flex",alignItems:"center",
                  justifyContent:"center",fontSize:"1.1rem",cursor:"pointer",
                  border:`1.5px solid ${form.mood===m?accent:C.rule}`,
                  background:form.mood===m?C[activePerson].bg:"#fff" }}>{m}</div>
              ))}
            </div>
          </FormField>
          <FormField label="Message">
            <textarea value={form.body} onChange={e=>setForm(f=>({...f,body:e.target.value}))}
              placeholder="Say something nice (or honest)…" rows={4} style={{...inputStyle,resize:"vertical"}}/>
          </FormField>
          <button onClick={submit} style={submitBtnStyle(accent)}>Send feedback →</button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display:"flex",justifyContent:"flex-end",marginBottom:"1rem" }}>
        <button onClick={()=>setView("new")} style={{ padding:"0.4rem 0.9rem",borderRadius:20,background:accent,border:"none",color:"#fff",fontSize:"0.74rem",cursor:"pointer",fontFamily:"inherit",fontWeight:500 }}>+ Leave feedback</button>
      </div>
      {feedback.length===0?<Empty text="No feedback yet — be the first 🌱"/>:
        feedback.map(f=>{
          const isForMe=f.to===activePerson; const bc=C[f.from];
          return (
            <div key={f.id} style={{ display:"flex",flexDirection:isForMe?"row":"row-reverse",
              gap:"0.55rem",marginBottom:"0.85rem",alignItems:"flex-end" }}>
              <Avatar person={f.from} size={26}/>
              <div style={{ maxWidth:"76%",background:isForMe?bc.bg:"#fff",
                border:`1.5px solid ${isForMe?bc.border:C.rule}`,
                borderRadius:isForMe?"16px 16px 16px 4px":"16px 16px 4px 16px",
                padding:"0.65rem 0.85rem" }}>
                <div style={{ fontSize:"1rem",marginBottom:"0.2rem" }}>{f.mood}</div>
                <p style={{ fontSize:"0.84rem",color:C.ink,lineHeight:1.5,margin:0 }}>{f.body}</p>
                <div style={{ fontSize:"0.63rem",color:C.muted,marginTop:"0.3rem" }}>{f.createdAt}</div>
              </div>
            </div>
          );
        })
      }
    </div>
  );
}

/* ── Groceries Tab ── */
const GROCERY_CATEGORIES = ["🥦 Produce","🥩 Meat & Fish","🥛 Dairy","🧴 Toiletries","🥫 Pantry","🧹 Cleaning","🍞 Bakery","🧃 Drinks","❓ Other"];

function GroceriesTab({ groceries, setGroceries, activePerson }) {
  const [input, setInput]     = useState("");
  const [category, setCategory] = useState("❓ Other");
  const [showCats, setShowCats] = useState(false);

  const unchecked = groceries.filter(g=>!g.checked);
  const checked   = groceries.filter(g=>g.checked);

  const addItem = () => {
    const text = input.trim();
    if (!text) return;
    setGroceries(prev=>[...prev, {
      id: Date.now(), text, category,
      addedBy: activePerson, checked: false,
      addedAt: new Date().toLocaleString("en-GB",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"}),
    }]);
    setInput("");
  };

  const toggle  = (id) => setGroceries(prev=>prev.map(g=>g.id===id ? {...g, checked:!g.checked, checkedBy: activePerson} : g));
  const remove  = (id) => setGroceries(prev=>prev.filter(g=>g.id!==id));
  const clearDone = () => setGroceries(prev=>prev.filter(g=>!g.checked));

  // Group unchecked by category
  const byCategory = GROCERY_CATEGORIES.reduce((acc,cat)=>{
    const items = unchecked.filter(g=>g.category===cat);
    if (items.length) acc[cat] = items;
    return acc;
  }, {});

  const accent = C[activePerson].accent;
  const col    = C[activePerson];

  return (
    <div>
      {/* Add item row */}
      <div style={{ background:"#fff",border:`1.5px solid ${C.rule}`,borderRadius:16,
        padding:"1rem 1.1rem",marginBottom:"1rem" }}>
        <div style={{ display:"flex",gap:"0.5rem",marginBottom:"0.6rem" }}>
          <input
            value={input}
            onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&addItem()}
            placeholder="Add an item…"
            style={{ ...inputStyle, margin:0, flex:1 }}
          />
          <button onClick={addItem} style={{ padding:"0.55rem 1rem",borderRadius:10,background:accent,
            border:"none",color:"#fff",fontSize:"0.84rem",cursor:"pointer",fontFamily:"inherit",
            fontWeight:500,flexShrink:0 }}>Add</button>
        </div>
        {/* Category picker */}
        <div>
          <button onClick={()=>setShowCats(s=>!s)} style={{ background:"none",border:`1.5px solid ${C.rule}`,
            borderRadius:8,padding:"0.3rem 0.7rem",fontSize:"0.73rem",cursor:"pointer",
            fontFamily:"inherit",color:C.muted,display:"flex",alignItems:"center",gap:5 }}>
            {category} <span style={{ fontSize:"0.6rem" }}>{showCats?"▲":"▼"}</span>
          </button>
          {showCats && (
            <div style={{ display:"flex",flexWrap:"wrap",gap:"0.3rem",marginTop:"0.5rem" }}>
              {GROCERY_CATEGORIES.map(cat=>(
                <div key={cat} onClick={()=>{setCategory(cat);setShowCats(false);}} style={{
                  padding:"0.28rem 0.6rem",borderRadius:8,cursor:"pointer",fontSize:"0.72rem",
                  border:`1.5px solid ${category===cat?accent:C.rule}`,
                  background:category===cat?col.bg:"#fff",
                  color:category===cat?col.text:C.muted,
                  fontWeight:category===cat?600:400 }}>{cat}</div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Unchecked items grouped by category */}
      {unchecked.length === 0 && checked.length === 0 && <Empty text="List is empty — add something 🛒"/>}

      {Object.entries(byCategory).map(([cat, items])=>(
        <div key={cat} style={{ marginBottom:"0.8rem" }}>
          <div style={{ fontSize:"0.68rem",letterSpacing:"0.1em",textTransform:"uppercase",
            color:C.muted,marginBottom:"0.35rem",paddingLeft:"0.2rem" }}>{cat}</div>
          <div style={{ display:"flex",flexDirection:"column",gap:"0.35rem" }}>
            {items.map(g=>(
              <GroceryRow key={g.id} item={g} onToggle={()=>toggle(g.id)}
                onRemove={()=>remove(g.id)} col={col} accent={accent}/>
            ))}
          </div>
        </div>
      ))}

      {/* Checked / done section */}
      {checked.length > 0 && (
        <div style={{ marginTop:"0.5rem" }}>
          <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"0.4rem" }}>
            <div style={{ fontSize:"0.68rem",letterSpacing:"0.1em",textTransform:"uppercase",color:C.muted }}>
              ✓ In the basket ({checked.length})
            </div>
            <button onClick={clearDone} style={{ background:"none",border:"none",cursor:"pointer",
              fontSize:"0.7rem",color:C.muted,fontFamily:"inherit" }}>Clear all</button>
          </div>
          <div style={{ display:"flex",flexDirection:"column",gap:"0.3rem",opacity:0.5 }}>
            {checked.map(g=>(
              <GroceryRow key={g.id} item={g} onToggle={()=>toggle(g.id)}
                onRemove={()=>remove(g.id)} col={col} accent={accent} done/>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GroceryRow({ item, onToggle, onRemove, col, accent, done=false }) {
  return (
    <div style={{ display:"flex",alignItems:"center",gap:"0.55rem",
      background: done ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.8)",
      border:`1px solid ${C.rule}`,borderRadius:10,padding:"0.5rem 0.65rem" }}>
      {/* Checkbox */}
      <div onClick={onToggle} style={{ width:20,height:20,borderRadius:6,flexShrink:0,
        border:`2px solid ${done?col.accent:col.border}`,
        background:done?col.accent:"transparent",
        display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer" }}>
        {done && <span style={{ color:"#fff",fontSize:"0.58rem",fontWeight:700 }}>✓</span>}
      </div>
      {/* Text */}
      <span style={{ flex:1,fontSize:"0.88rem",color:C.ink,
        textDecoration:done?"line-through":"none" }}>{item.text}</span>
      {/* Added by */}
      <Avatar person={item.addedBy} size={18}/>
      {/* Remove */}
      <button onClick={onRemove} style={{ background:"none",border:"none",cursor:"pointer",
        color:"#D9D3CC",fontSize:"0.8rem",padding:"0 2px",flexShrink:0, lineHeight:1 }}>✕</button>
    </div>
  );
}

/* ── App Shell ── */
export default function App() {
  const [activePerson, setActivePerson] = useState(()=>load("hb_person","A"));
  const [activeTab,    setActiveTab]    = useState("chores");
  const [chores,    setChores]    = useState(()=>load("hb_chores",   INITIAL_CHORES));
  const [requests,  setRequests]  = useState(()=>load("hb_requests", []));
  const [feedback,  setFeedback]  = useState(()=>load("hb_feedback", []));
  const [groceries, setGroceries] = useState(()=>load("hb_groceries",[]));

  useEffect(()=>save("hb_person",   activePerson),[activePerson]);
  useEffect(()=>save("hb_chores",   chores),      [chores]);
  useEffect(()=>save("hb_requests", requests),    [requests]);
  useEffect(()=>save("hb_feedback", feedback),    [feedback]);
  useEffect(()=>save("hb_groceries",groceries),   [groceries]);

  const openReqs    = requests.filter(r=>r.to===activePerson&&r.status==="open").length;
  const groceryLeft = groceries.filter(g=>!g.checked).length;
  const tabs = [
    { key:"chores",    label:"Chores" },
    { key:"groceries", label: groceryLeft>0 ? `🛒 (${groceryLeft})` : "🛒 Groceries" },
    { key:"requests",  label: openReqs>0 ? `Requests (${openReqs})` : "Requests" },
    { key:"feedback",  label:"Feedback" },
  ];

  return (
    <div style={{ minHeight:"100dvh",background:C.cream,fontFamily:"'DM Sans',system-ui,sans-serif",
      maxWidth:520,margin:"0 auto",display:"flex",flexDirection:"column" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0} input,textarea{-webkit-appearance:none}`}</style>

      <div style={{ padding:"1.5rem 1.4rem 0",textAlign:"center" }}>
        <h1 style={{ fontFamily:"Georgia,serif",fontSize:"1.65rem",color:C.ink }}>🏠 Home Base</h1>
        <p style={{ fontSize:"0.66rem",letterSpacing:"0.15em",textTransform:"uppercase",color:C.muted,marginTop:3 }}>Your household, together</p>
      </div>

      <div style={{ padding:"1rem 1.4rem 0" }}>
        <p style={{ fontSize:"0.66rem",letterSpacing:"0.12em",textTransform:"uppercase",color:C.muted,marginBottom:5 }}>I am</p>
        <div style={{ display:"flex",gap:"0.55rem" }}>
          {["A","D"].map(p=>(
            <div key={p} onClick={()=>setActivePerson(p)} style={{ flex:1,display:"flex",alignItems:"center",
              justifyContent:"center",gap:7,padding:"0.5rem 1rem",borderRadius:12,cursor:"pointer",
              border:`1.5px solid ${activePerson===p?C[p].accent:C.rule}`,
              background:activePerson===p?C[p].bg:"#fff" }}>
              <Avatar person={p} size={26}/>
              <span style={{ fontSize:"0.86rem",fontWeight:activePerson===p?600:400,
                color:activePerson===p?C[p].text:C.muted }}>{NAMES[p]}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display:"flex",padding:"0.9rem 1.4rem 0",gap:"0.4rem" }}>
        {tabs.map(t=>(
          <button key={t.key} onClick={()=>setActiveTab(t.key)} style={{ flex:1,padding:"0.52rem 0.2rem",
            borderRadius:12,border:`1.5px solid ${activeTab===t.key?C[activePerson].accent:C.rule}`,
            background:activeTab===t.key?C[activePerson].bg:"transparent",
            color:activeTab===t.key?C[activePerson].text:C.muted,
            fontSize:"0.72rem",fontWeight:activeTab===t.key?600:400,
            cursor:"pointer",fontFamily:"inherit",whiteSpace:"nowrap" }}>{t.label}</button>
        ))}
      </div>

      <div style={{ padding:"1rem 1.4rem 2.5rem",flex:1,overflowY:"auto" }}>
        {activeTab==="chores"    && <ChoresTab    chores={chores}      setChores={setChores}    activePerson={activePerson}/>}
        {activeTab==="groceries" && <GroceriesTab  groceries={groceries} setGroceries={setGroceries} activePerson={activePerson}/>}
        {activeTab==="requests"  && <RequestsTab   requests={requests}   setRequests={setRequests}  activePerson={activePerson}/>}
        {activeTab==="feedback"  && <FeedbackTab   feedback={feedback}   setFeedback={setFeedback}   activePerson={activePerson}/>}
      </div>
    </div>
  );
}
