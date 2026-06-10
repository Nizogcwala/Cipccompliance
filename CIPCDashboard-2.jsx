// file: CIPCDashboard.jsx
// CIPC "Red-to-Green" Compliance Engine — Combined Dashboard
// Modules: Securities Register + Beneficial Ownership Declaration
// Self-contained · jsPDF via esm.sh · No external dependencies

import { useState, useCallback, useMemo, useEffect, useReducer } from "react";

// ══════════════════════════════════════════════════════════════════════════════
// SHARED VALIDATORS
// ══════════════════════════════════════════════════════════════════════════════
function validateSAID(id) {
  if (!/^\d{13}$/.test(id)) return false;
  const d = id.split("").map(Number);
  let odd = 0, even = "";
  for (let i = 0; i < 12; i++) { if (i % 2 === 0) odd += d[i]; else even += d[i]; }
  const es = String(Number(even) * 2).split("").reduce((a, c) => a + +c, 0);
  return (10 - ((odd + es) % 10)) % 10 === d[12];
}
function validateRegNr(r) { return /^\d{4}\/\d{6}\/\d{2}$/.test((r || "").trim()); }

// ══════════════════════════════════════════════════════════════════════════════
// SESSION STORE  (in-memory, shared across modules)
// ══════════════════════════════════════════════════════════════════════════════
const SESSION_KEY = "cipc_session";
function loadSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)) || {}; } catch { return {}; }
}
function saveSession(data) {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch {}
}

// ══════════════════════════════════════════════════════════════════════════════
// PDF — SECURITIES REGISTER
// ══════════════════════════════════════════════════════════════════════════════
async function generateSR_PDF(form) {
  const mod = await import("https://esm.sh/jspdf@2.5.1");
  const jsPDF = mod.default || mod.jsPDF;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const PW = 210, M = 16, CW = PW - M * 2;
  let y = 0;

  doc.setFillColor(10, 15, 35); doc.rect(0, 0, PW, 32, "F");
  doc.setFillColor(37, 99, 235); doc.rect(0, 29, PW, 3, "F");
  doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(14);
  doc.text("SECURITIES REGISTER", M, 13);
  doc.setFont("helvetica","normal"); doc.setFontSize(7.5); doc.setTextColor(148,163,184);
  doc.text("CIPC Practice Note 2 of 2022 — Companies Act 71 of 2008", M, 21);
  doc.text(`Generated: ${new Date().toLocaleDateString("en-ZA",{day:"2-digit",month:"long",year:"numeric"})}`, PW-M, 21, {align:"right"});
  y = 40;

  doc.setFillColor(241,245,249); doc.roundedRect(M,y,CW,26,2,2,"F");
  doc.setTextColor(100,116,139); doc.setFont("helvetica","bold"); doc.setFontSize(7);
  doc.text("COMPANY NAME", M+6, y+8); doc.text("REGISTRATION NUMBER", M+CW/2+4, y+8);
  doc.setTextColor(10,15,35); doc.setFont("helvetica","bold"); doc.setFontSize(11);
  doc.text(form.companyName.toUpperCase(), M+6, y+16);
  doc.setFontSize(10); doc.text(form.registrationNumber, M+CW/2+4, y+16);
  doc.setTextColor(100,116,139); doc.setFont("helvetica","normal"); doc.setFontSize(7);
  doc.text("AUTHORISED CAPITAL", M+6, y+23);
  doc.setTextColor(37,99,235); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text(`${Number(form.authorisedCapital).toLocaleString()} shares`, M+42, y+23);
  y += 34;

  doc.setTextColor(37,99,235); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text("SHAREHOLDER REGISTER", M, y);
  doc.setDrawColor(37,99,235); doc.setLineWidth(0.5); doc.line(M,y+2.5,M+CW,y+2.5); y+=9;

  const cols=[{l:"SHAREHOLDER",x:M,w:40},{l:"ID/PASSPORT",x:M+40,w:30},{l:"CLASS",x:M+70,w:17},{l:"QTY",x:M+87,w:22},{l:"CERT NR",x:M+109,w:22},{l:"DATE",x:M+131,w:24},{l:"PAID (R)",x:M+155,w:CW-155}];
  doc.setFillColor(10,15,35); doc.rect(M,y,CW,8,"F");
  doc.setTextColor(148,163,184); doc.setFont("helvetica","bold"); doc.setFontSize(6.5);
  cols.forEach(c=>doc.text(c.l,c.x+2,y+5.2)); y+=8;

  form.shareholders.forEach((sh,i)=>{
    i%2===0?doc.setFillColor(255,255,255):doc.setFillColor(248,250,252);
    doc.rect(M,y,CW,9,"F");
    doc.setTextColor(10,15,35); doc.setFont("helvetica","normal"); doc.setFontSize(7.5);
    [sh.name,sh.idNumber||"—",sh.shareClass,Number(sh.quantity).toLocaleString(),sh.certificateNumber,sh.dateIssued,`R ${Number(sh.amountPaid).toLocaleString()}`]
      .forEach((v,ci)=>doc.text(String(v).substring(0,20),cols[ci].x+2,y+6));
    y+=9;
  });

  const totS=form.shareholders.reduce((s,sh)=>s+Number(sh.quantity||0),0);
  const totP=form.shareholders.reduce((s,sh)=>s+Number(sh.amountPaid||0),0);
  doc.setFillColor(37,99,235); doc.rect(M,y,CW,9,"F");
  doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text("TOTALS",M+2,y+6); doc.text(totS.toLocaleString(),cols[3].x+2,y+6);
  doc.text(`R ${totP.toLocaleString()}`,cols[6].x+2,y+6); y+=18;

  doc.setFillColor(240,253,244); doc.roundedRect(M,y,CW,10,2,2,"F");
  doc.setDrawColor(22,163,74); doc.setLineWidth(0.4); doc.roundedRect(M,y,CW,10,2,2,"S");
  doc.setTextColor(22,163,74); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text("✓  Share capital validated — issued shares equal authorised capital",M+5,y+6.5); y+=20;

  const sw=(CW-8)/2;
  doc.setDrawColor(100,116,139); doc.setLineWidth(0.3);
  [[M,"AUTHORISED SIGNATORY — Director"],[M+sw+8,"DATE (DD/MM/YYYY)"]].forEach(([sx,lbl])=>{
    doc.line(sx,y+12,sx+sw,y+12);
    doc.setTextColor(100,116,139); doc.setFont("helvetica","normal"); doc.setFontSize(7);
    doc.text(lbl,sx,y+16);
  });

  doc.setFillColor(10,15,35); doc.rect(0,278,PW,19,"F");
  doc.setTextColor(71,85,105); doc.setFont("helvetica","normal"); doc.setFontSize(6);
  doc.text("Generated in compliance with Companies Act 71 of 2008 and CIPC Practice Note 2 of 2022. Controlled document.",PW/2,284,{align:"center"});
  doc.setTextColor(37,99,235); doc.setFontSize(6.5); doc.text("Page 1 of 1",PW/2,293,{align:"center"});

  doc.save(`SR_${form.companyName.replace(/\s+/g,"_")}_${Date.now()}.pdf`);
}

// ══════════════════════════════════════════════════════════════════════════════
// PDF — BENEFICIAL OWNERSHIP
// ══════════════════════════════════════════════════════════════════════════════
const LEGAL_FOOTER = "This document is generated for CIPC compliance. Data processing is conducted in strict accordance with the Protection of Personal Information Act (POPIA). Refund Policy: As a digital document generation service, no refunds are provided for user-input errors. Refunds are only applicable in the event of a documented platform technical failure.";

async function generateBO_PDF(form) {
  const mod = await import("https://esm.sh/jspdf@2.5.1");
  const jsPDF = mod.default || mod.jsPDF;
  const doc = new jsPDF({ orientation:"portrait", unit:"mm", format:"a4" });
  const PW=210, M=16, CW=PW-M*2; let y=0;
  const pageNr=()=>doc.internal.getCurrentPageInfo().pageNumber;

  const footer=()=>{
    doc.setFillColor(10,15,35); doc.rect(0,275,PW,22,"F");
    doc.setDrawColor(124,58,237); doc.setLineWidth(0.5); doc.line(0,275,PW,275);
    doc.setTextColor(71,85,105); doc.setFont("helvetica","normal"); doc.setFontSize(5.8);
    doc.splitTextToSize(LEGAL_FOOTER,CW).forEach((l,i)=>doc.text(l,PW/2,279+i*3.8,{align:"center"}));
    doc.setTextColor(124,58,237); doc.setFontSize(6.5); doc.text(`Page ${pageNr()}`,PW/2,294,{align:"center"});
  };
  const newPage=(needed=20)=>{ if(y+needed>268){footer();doc.addPage();y=20;} };

  doc.setFillColor(10,15,35); doc.rect(0,0,PW,34,"F");
  doc.setFillColor(124,58,237); doc.rect(0,31,PW,3,"F");
  doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(13);
  doc.text("BENEFICIAL OWNERSHIP DECLARATION",M,13);
  doc.setFont("helvetica","normal"); doc.setFontSize(7.5); doc.setTextColor(148,163,184);
  doc.text("CIPC Practice Note 2 of 2022 — Companies Act 71 of 2008",M,21);
  doc.text(`Generated: ${new Date().toLocaleDateString("en-ZA",{day:"2-digit",month:"long",year:"numeric"})}`,PW-M,21,{align:"right"});
  y=42;

  doc.setFillColor(241,245,249); doc.roundedRect(M,y,CW,26,2,2,"F");
  doc.setTextColor(100,116,139); doc.setFont("helvetica","bold"); doc.setFontSize(7);
  doc.text("COMPANY NAME",M+6,y+8); doc.text("REGISTRATION NUMBER",M+CW/2+4,y+8);
  doc.setTextColor(10,15,35); doc.setFont("helvetica","bold"); doc.setFontSize(11);
  doc.text(form.companyName.toUpperCase(),M+6,y+16);
  doc.setFontSize(10); doc.text(form.registrationNumber,M+CW/2+4,y+16);
  doc.setTextColor(100,116,139); doc.setFont("helvetica","normal"); doc.setFontSize(7);
  doc.text("REF",M+6,y+23); doc.setTextColor(124,58,237); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text(`BO-${form.registrationNumber.replace(/\//g,"")}-${Date.now().toString().slice(-6)}`,M+14,y+23);
  y+=34;

  doc.setFillColor(219,234,254); doc.roundedRect(M,y,CW,12,2,2,"F");
  doc.setTextColor(30,64,175); doc.setFont("helvetica","bold"); doc.setFontSize(7);
  doc.text("✓  POPIA CONSENT CONFIRMED",M+5,y+6);
  doc.setFont("helvetica","normal"); doc.setFontSize(6.5);
  doc.text("Personal information processed under POPIA for CIPC regulatory compliance only.",M+5,y+10.5);
  y+=20;

  doc.setTextColor(124,58,237); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text("REGISTERED BENEFICIAL OWNERS",M,y);
  doc.setDrawColor(124,58,237); doc.setLineWidth(0.5); doc.line(M,y+2.5,M+CW,y+2.5); y+=9;

  form.owners.forEach((o,i)=>{
    newPage(70);
    doc.setFillColor(10,15,35); doc.rect(M,y,CW,8,"F");
    doc.setTextColor(148,163,184); doc.setFont("helvetica","bold"); doc.setFontSize(7);
    doc.text(`BENEFICIAL OWNER ${i+1}`,M+3,y+5.2);
    doc.setTextColor(124,58,237); doc.setFontSize(8);
    doc.text(`${Number(o.votingRights).toFixed(2)}%`,PW-M-3,y+5.2,{align:"right"});
    y+=8;
    [["Full Legal Name",o.fullName],["SA ID / Passport",o.idNumber||"—"],["Date of Birth",o.dateOfBirth],["Effective Date",o.effectiveDate],["Voting Rights",`${Number(o.votingRights).toFixed(2)}%`],["Residential Address",o.residentialAddress],["Postal Address",o.postalAddress||"Same as residential"]]
      .forEach(([k,v],ri)=>{
        ri%2===0?doc.setFillColor(255,255,255):doc.setFillColor(248,250,252);
        doc.rect(M,y,CW,8,"F");
        doc.setTextColor(100,116,139); doc.setFont("helvetica","normal"); doc.setFontSize(6.8); doc.text(k,M+3,y+5.2);
        doc.setTextColor(10,15,35); doc.setFont("helvetica",ri===4?"bold":"normal"); doc.setFontSize(7.5);
        doc.text(String(v).substring(0,80),M+68,y+5.2); y+=8;
      });
    doc.setDrawColor(124,58,237); doc.setLineWidth(0.3); doc.line(M,y,M+CW,y); y+=6;
  });

  newPage(30); y+=4;
  doc.setTextColor(124,58,237); doc.setFont("helvetica","bold"); doc.setFontSize(7.5);
  doc.text("CONTROL SUMMARY",M,y);
  doc.setDrawColor(124,58,237); doc.line(M,y+2.5,M+CW,y+2.5); y+=9;

  doc.setFillColor(10,15,35); doc.rect(M,y,CW,8,"F");
  doc.setTextColor(148,163,184); doc.setFont("helvetica","bold"); doc.setFontSize(6.5);
  doc.text("NAME",M+3,y+5.2); doc.text("ID / PASSPORT",M+72,y+5.2);
  doc.text("EFF. DATE",M+118,y+5.2); doc.text("VOTING %",PW-M-3,y+5.2,{align:"right"});
  y+=8;

  form.owners.forEach((o,i)=>{
    i%2===0?doc.setFillColor(255,255,255):doc.setFillColor(248,250,252);
    doc.rect(M,y,CW,8,"F");
    doc.setTextColor(10,15,35); doc.setFont("helvetica","normal"); doc.setFontSize(7.5);
    doc.text(String(o.fullName).substring(0,26),M+3,y+5.5);
    doc.text(String(o.idNumber||"—").substring(0,16),M+72,y+5.5);
    doc.text(String(o.effectiveDate||"—"),M+118,y+5.5);
    doc.setFont("helvetica","bold"); doc.text(`${Number(o.votingRights).toFixed(2)}%`,PW-M-3,y+5.5,{align:"right"});
    y+=8;
  });
  const totV=form.owners.reduce((s,o)=>s+Number(o.votingRights||0),0);
  doc.setFillColor(124,58,237); doc.rect(M,y,CW,9,"F");
  doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(8);
  doc.text("TOTAL",M+3,y+6); doc.text(`${totV.toFixed(2)}%`,PW-M-3,y+6,{align:"right"});
  y+=18;

  newPage(60);
  const sw3=(CW-12)/3;
  [["BENEFICIAL OWNER","Full Name & Date"],["AUTHORISED DIRECTOR","Name, Capacity & Date"],["COMMISSIONER OF OATHS","Name, Reg. Nr & Date"]].forEach((sc,i)=>{
    const sx=M+i*(sw3+6);
    doc.setFillColor(248,250,252); doc.roundedRect(sx,y,sw3,32,2,2,"F");
    doc.setDrawColor(226,232,240); doc.setLineWidth(0.3); doc.roundedRect(sx,y,sw3,32,2,2,"S");
    doc.setTextColor(100,116,139); doc.setFont("helvetica","bold"); doc.setFontSize(6);
    doc.text(sc[0],sx+sw3/2,y+7,{align:"center"});
    doc.setFont("helvetica","normal"); doc.setFontSize(5.8); doc.setTextColor(148,163,184);
    doc.text(sc[1],sx+sw3/2,y+11,{align:"center"});
    doc.setDrawColor(100,116,139); doc.setLineWidth(0.4);
    doc.line(sx+4,y+23,sx+sw3-4,y+23); doc.line(sx+4,y+30,sx+sw3-4,y+30);
    doc.setTextColor(148,163,184); doc.setFontSize(5.8);
    doc.text("Signature",sx+sw3/2,y+27,{align:"center"});
    doc.text("Date",sx+sw3/2,y+34,{align:"center"});
  });

  footer();
  doc.save(`BO_${form.companyName.replace(/\s+/g,"_")}_${Date.now()}.pdf`);
}

// ══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ══════════════════════════════════════════════════════════════════════════════
const SHARE_CLASSES = ["Ordinary","Preference","Class A","Class B","Class C","Non-voting"];
const EMPTY_SH = { name:"",idNumber:"",shareClass:"Ordinary",quantity:"",certificateNumber:"",dateIssued:"",amountPaid:"" };
const EMPTY_OWN = { fullName:"",idNumber:"",dateOfBirth:"",residentialAddress:"",postalAddress:"",effectiveDate:"",votingRights:"" };

// ══════════════════════════════════════════════════════════════════════════════
// SHARED UI PRIMITIVES
// ══════════════════════════════════════════════════════════════════════════════
function Toast({ msg, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 5000); return () => clearTimeout(t); }, []);
  const s = { error:{bg:"#450a0a",border:"#dc2626",col:"#fca5a5",ic:"✗"}, success:{bg:"#052e16",border:"#16a34a",col:"#86efac",ic:"✓"}, info:{bg:"#172554",border:"#2563eb",col:"#93c5fd",ic:"ℹ"} }[type]||{};
  return (
    <div style={{ position:"fixed",bottom:24,right:24,zIndex:9999,background:s.bg,color:s.col,border:`1px solid ${s.border}40`,borderLeft:`3px solid ${s.border}`,borderRadius:10,padding:"13px 18px",fontSize:13,fontWeight:600,maxWidth:380,boxShadow:"0 8px 32px rgba(0,0,0,.5)",display:"flex",alignItems:"flex-start",gap:10 }}>
      <span style={{ fontSize:16,lineHeight:1.2 }}>{s.ic}</span>
      <span style={{ flex:1,lineHeight:1.5 }}>{msg}</span>
      <button onClick={onClose} style={{ background:"none",border:"none",cursor:"pointer",fontSize:18,color:s.col,lineHeight:1,padding:0,marginLeft:4 }}>×</button>
    </div>
  );
}

function Field({ label, children, error, hint, required }) {
  return (
    <div style={{ display:"flex",flexDirection:"column",gap:5 }}>
      <label style={{ fontSize:11,fontWeight:700,color:"#64748b",letterSpacing:0.8,textTransform:"uppercase" }}>
        {label}{required && <span style={{ color:"#ef4444" }}> *</span>}
        {hint && <span style={{ color:"#334155",fontWeight:400,textTransform:"none",fontSize:10.5 }}> · {hint}</span>}
      </label>
      {children}
      {error && <span style={{ fontSize:11,color:"#ef4444",fontWeight:600 }}>⚠ {error}</span>}
    </div>
  );
}

const inp = (err=false, accent="#2563eb") => ({
  style: { padding:"9px 12px", border:`1.5px solid ${err?"#dc2626":"#1e293b"}`, borderRadius:8, fontSize:13, color:"#e2e8f0", background:err?"rgba(220,38,38,.07)":"rgba(255,255,255,.05)", width:"100%", boxSizing:"border-box", outline:"none", fontFamily:"inherit" }
});

function StepBar({ steps, current, accent }) {
  return (
    <div style={{ display:"flex",alignItems:"center",gap:0 }}>
      {steps.map((s,i)=>{
        const done=current>i+1, active=current===i+1;
        return (
          <div key={i} style={{ display:"flex",alignItems:"center" }}>
            <div style={{ display:"flex",alignItems:"center",gap:6,padding:"5px 12px",borderRadius:20, background:active?accent:done?"#1a2e1a":"#1e293b", color:active?"#fff":done?"#86efac":"#475569", fontSize:11.5,fontWeight:active?700:500,transition:"all .2s" }}>
              <div style={{ width:18,height:18,borderRadius:"50%", background:active?"rgba(255,255,255,.2)":done?"#16a34a":"#334155", display:"flex",alignItems:"center",justifyContent:"center", fontSize:10,fontWeight:800,flexShrink:0 }}>
                {done?"✓":i+1}
              </div>
              <span style={{ whiteSpace:"nowrap" }}>{s}</span>
            </div>
            {i<steps.length-1 && <div style={{ width:16,height:1,background:current>i+1?accent:"#1e293b",margin:"0 1px" }} />}
          </div>
        );
      })}
    </div>
  );
}

function BalanceMeter({ value, total, label, accent, unit="%" }) {
  const pct = total > 0 ? Math.min(100, (value/total)*100) : 0;
  const balanced = total > 0 && Math.abs(value-total)<0.001;
  const over = value > total;
  const barColor = balanced?"#16a34a":over?"#dc2626":accent;
  return (
    <div style={{ background:"rgba(255,255,255,.03)",border:`1px solid ${balanced?"#16a34a30":over?"#dc262630":"#1e293b"}`,borderRadius:12,padding:"14px 18px",marginBottom:18 }}>
      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:9,flexWrap:"wrap",gap:8 }}>
        <span style={{ color:"#94a3b8",fontSize:12.5 }}>{label}: <strong style={{ color:"#fff" }}>{typeof value==="number"?unit==="%"?value.toFixed(2)+"%":value.toLocaleString():value}</strong><span style={{ color:"#475569" }}> / {unit==="%"?"100%":Number(total).toLocaleString()}</span></span>
        <span style={{ fontSize:11.5,fontWeight:700,padding:"3px 11px",borderRadius:20, background:balanced?"#14532d":over?"#450a0a":"#172554", color:balanced?"#86efac":over?"#fca5a5":"#93c5fd" }}>
          {balanced?"✓ Balanced":over?`${unit==="%" ? (value-total).toFixed(2)+"%" : (value-total).toLocaleString()} over`:`${unit==="%" ? (total-value).toFixed(2)+"%" : (total-value).toLocaleString()} remaining`}
        </span>
      </div>
      <div style={{ height:5,background:"#1e293b",borderRadius:3,overflow:"hidden" }}>
        <div style={{ height:"100%",width:`${pct}%`,borderRadius:3,background:barColor,transition:"width .35s,background .35s" }} />
      </div>
      {!balanced && <div style={{ marginTop:9,padding:"7px 11px",background:`rgba(${over?"220,38,38":"37,99,235"},.08)`,border:`1px solid rgba(${over?"220,38,38":"37,99,235"},.25)`,borderRadius:7,color:over?"#fca5a5":"#93c5fd",fontSize:12,fontWeight:700 }}>
        ⚠ {unit==="%"?`Total voting rights must equal 100%. Current: ${value.toFixed(2)}%`:`Issued shares must equal authorised capital. Difference: ${Math.abs(total-value).toLocaleString()}`}
      </div>}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MODULE: SECURITIES REGISTER
// ══════════════════════════════════════════════════════════════════════════════
function SecuritiesModule({ shared, setShared, onComplete }) {
  const [step,setStep]=useState(1);
  const [errors,setErrors]=useState({});
  const [generating,setGenerating]=useState(false);
  const [form,setForm]=useState({
    companyName:shared.companyName||"", registrationNumber:shared.registrationNumber||"",
    authorisedCapital:"", shareholders:[{...EMPTY_SH}]
  });

  const totalShares = useMemo(()=>form.shareholders.reduce((s,sh)=>s+Number(sh.quantity||0),0),[form.shareholders]);
  const authorised = Number(form.authorisedCapital)||0;
  const capitalMatch = authorised>0 && totalShares===authorised;

  const sf=(f,v)=>{ setForm(x=>({...x,[f]:v})); setErrors(e=>({...e,[f]:undefined})); };
  const ssh=(i,f,v)=>{ setForm(x=>{const s=[...x.shareholders];s[i]={...s[i],[f]:v};return{...x,shareholders:s};}); setErrors(e=>({...e,[`sh_${i}_${f}`]:undefined})); };
  const addSH=()=>setForm(x=>({...x,shareholders:[...x.shareholders,{...EMPTY_SH}]}));
  const remSH=(i)=>setForm(x=>({...x,shareholders:x.shareholders.filter((_,idx)=>idx!==i)}));

  const v1=()=>{
    const e={};
    if(!form.companyName.trim())e.companyName="Required";
    if(!validateRegNr(form.registrationNumber))e.registrationNumber="Format: YYYY/NNNNNN/NN";
    if(!form.authorisedCapital||authorised<=0)e.authorisedCapital="Must be > 0";
    setErrors(e); return Object.keys(e).length===0;
  };
  const v2=()=>{
    const e={};
    form.shareholders.forEach((sh,i)=>{
      if(!sh.name.trim())e[`sh_${i}_name`]="Required";
      if(sh.idNumber&&!validateSAID(sh.idNumber)&&!/^[A-Z0-9]{6,12}$/.test(sh.idNumber))e[`sh_${i}_idNumber`]="Invalid";
      if(!sh.quantity||Number(sh.quantity)<=0)e[`sh_${i}_quantity`]="Required";
      if(!sh.certificateNumber.trim())e[`sh_${i}_certificateNumber`]="Required";
      if(!sh.dateIssued)e[`sh_${i}_dateIssued`]="Required";
      if(sh.amountPaid===""||Number(sh.amountPaid)<0)e[`sh_${i}_amountPaid`]="Required";
    });
    setErrors(e); return Object.keys(e).length===0;
  };

  const next=()=>{
    if(step===1&&v1()){ setShared(s=>({...s,companyName:form.companyName,registrationNumber:form.registrationNumber})); setStep(2); }
    if(step===2&&v2()&&capitalMatch) setStep(3);
    if(step===2&&v2()&&!capitalMatch) setErrors(e=>({...e,_balance:"Shares must equal authorised capital"}));
  };

  const generate=async()=>{
    if(!capitalMatch||generating) return;
    setGenerating(true);
    try {
      await generateSR_PDF(form);
      onComplete("sr", { companyName:form.companyName, registrationNumber:form.registrationNumber, shareholders:form.shareholders.length, generatedAt:new Date().toISOString() });
    } finally { setGenerating(false); }
  };

  const ACCENT="#2563eb";

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <div style={{ fontSize:10.5,fontWeight:700,letterSpacing:2,color:ACCENT,textTransform:"uppercase",marginBottom:7 }}>Securities Register · Step {step} of 3</div>
        <h2 style={{ fontSize:24,fontWeight:900,color:"#fff",margin:"0 0 6px",letterSpacing:-0.6 }}>
          {["Company Details","Shareholders","Review & Export"][step-1]}
        </h2>
        <StepBar steps={["Company","Shareholders","Export"]} current={step} accent={ACCENT} />
      </div>

      {step===1 && (
        <div style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:14,padding:24,display:"flex",flexDirection:"column",gap:20 }}>
          <Field label="Company Name" error={errors.companyName} required>
            <input {...inp(!!errors.companyName)} placeholder="e.g. Acme Proprietary Limited" value={form.companyName} onChange={e=>sf("companyName",e.target.value)} />
          </Field>
          <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(220px,1fr))",gap:18 }}>
            <Field label="Registration Number" error={errors.registrationNumber} required hint="YYYY/NNNNNN/NN">
              <input {...inp(!!errors.registrationNumber)} placeholder="2021/123456/07" value={form.registrationNumber} onChange={e=>sf("registrationNumber",e.target.value)} />
            </Field>
            <Field label="Authorised Share Capital" error={errors.authorisedCapital} required hint="Total shares">
              <input {...inp(!!errors.authorisedCapital)} type="number" min="1" placeholder="1000" value={form.authorisedCapital} onChange={e=>sf("authorisedCapital",e.target.value)} />
            </Field>
          </div>
        </div>
      )}

      {step===2 && (
        <div>
          <BalanceMeter value={totalShares} total={authorised} label="Issued shares" accent={ACCENT} unit="shares" />
          <div style={{ display:"flex",flexDirection:"column",gap:14 }}>
            {form.shareholders.map((sh,i)=>(
              <div key={i} style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden" }}>
                <div style={{ background:"rgba(37,99,235,.08)",borderBottom:"1px solid #1e293b",padding:"9px 16px",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                  <div style={{ display:"flex",alignItems:"center",gap:9 }}>
                    <div style={{ width:24,height:24,background:ACCENT,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:"#fff" }}>{i+1}</div>
                    <span style={{ color:"#93c5fd",fontSize:12,fontWeight:700 }}>SHAREHOLDER {i+1}</span>
                    {sh.name&&<span style={{ color:"#475569",fontSize:11.5 }}>— {sh.name}</span>}
                  </div>
                  {form.shareholders.length>1&&<button onClick={()=>remSH(i)} style={{ fontSize:11,color:"#ef4444",background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:6,padding:"3px 9px",cursor:"pointer",fontWeight:700 }}>Remove</button>}
                </div>
                <div style={{ padding:16,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(190px,1fr))",gap:14 }}>
                  {[["Full Name","name","text","First Middle Surname",true],["SA ID / Passport","idNumber","text","13-digit ID",false],["Certificate Nr","certificateNumber","text","CERT-001",true],["Quantity","quantity","number","0",true],["Date Issued","dateIssued","date","",true],["Amount Paid (R)","amountPaid","number","0.00",true]].map(([lbl,field,type,ph,req])=>(
                    <Field key={field} label={lbl} error={errors[`sh_${i}_${field}`]} required={req}>
                      <input {...inp(!!errors[`sh_${i}_${field}`])} type={type} placeholder={ph} value={sh[field]} onChange={e=>ssh(i,field,e.target.value)} />
                    </Field>
                  ))}
                  <Field label="Share Class" required>
                    <select style={inp().style} value={sh.shareClass} onChange={e=>ssh(i,"shareClass",e.target.value)}>
                      {SHARE_CLASSES.map(c=><option key={c}>{c}</option>)}
                    </select>
                  </Field>
                </div>
              </div>
            ))}
          </div>
          <button onClick={addSH} style={{ display:"block",width:"100%",marginTop:12,padding:"10px",background:"transparent",border:"1.5px dashed #2563eb40",borderRadius:10,color:ACCENT,fontSize:13,fontWeight:700,cursor:"pointer" }}>+ Add Shareholder</button>
        </div>
      )}

      {step===3 && (
        <div>
          <div style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden",marginBottom:14 }}>
            <div style={{ background:"#0a0f23",padding:"7px 16px",borderBottom:"1px solid #1e293b" }}>
              <span style={{ color:"#475569",fontSize:10,fontWeight:700,letterSpacing:2 }}>SUMMARY</span>
            </div>
            {[["Company",form.companyName],["Reg Nr",form.registrationNumber],["Auth. Capital",`${authorised.toLocaleString()} shares`],["Shareholders",form.shareholders.length]].map(([k,v])=>(
              <div key={k} style={{ display:"flex",padding:"9px 16px",borderBottom:"1px solid #0f172a",gap:14 }}>
                <span style={{ color:"#475569",fontSize:12,width:130,flexShrink:0 }}>{k}</span>
                <span style={{ color:"#e2e8f0",fontSize:12.5,fontWeight:600 }}>{v}</span>
              </div>
            ))}
          </div>

          <div style={{ overflowX:"auto",background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden",marginBottom:14 }}>
            <table style={{ width:"100%",borderCollapse:"collapse",fontSize:12 }}>
              <thead><tr style={{ background:"#0a0f23" }}>
                {["Name","ID","Class","Qty","Cert Nr","Date","Paid (R)"].map(h=><th key={h} style={{ padding:"8px 10px",textAlign:"left",color:"#475569",fontSize:10,fontWeight:700,letterSpacing:0.8,whiteSpace:"nowrap",borderBottom:"1px solid #1e293b" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {form.shareholders.map((sh,i)=>(
                  <tr key={i} style={{ background:i%2===0?"transparent":"rgba(255,255,255,.02)" }}>
                    {[sh.name,sh.idNumber||"—",sh.shareClass,Number(sh.quantity).toLocaleString(),sh.certificateNumber,sh.dateIssued,`R ${Number(sh.amountPaid).toLocaleString()}`].map((v,ci)=>(
                      <td key={ci} style={{ padding:"8px 10px",color:"#cbd5e1",borderBottom:"1px solid #0f172a",whiteSpace:"nowrap" }}>{v}</td>
                    ))}
                  </tr>
                ))}
                <tr style={{ background:"rgba(37,99,235,.12)" }}>
                  <td colSpan={3} style={{ padding:"8px 10px",color:"#93c5fd",fontWeight:800 }}>TOTAL</td>
                  <td style={{ padding:"8px 10px",color:"#93c5fd",fontWeight:800 }}>{totalShares.toLocaleString()}</td>
                  <td colSpan={3} />
                </tr>
              </tbody>
            </table>
          </div>

          <div style={{ padding:"12px 16px",borderRadius:10,marginBottom:20,border:`1px solid ${capitalMatch?"#16a34a40":"#dc262640"}`,background:capitalMatch?"rgba(22,163,74,.07)":"rgba(220,38,38,.07)",display:"flex",gap:10,alignItems:"flex-start" }}>
            <span style={{ fontSize:17 }}>{capitalMatch?"✅":"❌"}</span>
            <div style={{ color:capitalMatch?"#86efac":"#fca5a5",fontWeight:700,fontSize:13 }}>
              {capitalMatch?"Share capital validated — ready to generate PDF.":` Mismatch: issued ${totalShares.toLocaleString()} vs authorised ${authorised.toLocaleString()}.`}
            </div>
          </div>
        </div>
      )}

      {/* Actions */}
      <div style={{ display:"flex",justifyContent:"space-between",marginTop:22,gap:12,flexWrap:"wrap" }}>
        {step>1 && <button onClick={()=>setStep(s=>s-1)} style={{ padding:"10px 22px",background:"transparent",color:"#64748b",border:"1px solid #1e293b",borderRadius:9,fontSize:13,fontWeight:600,cursor:"pointer" }}>← Back</button>}
        {step<3 && <button onClick={next} style={{ marginLeft:"auto",padding:"10px 26px",background:`linear-gradient(135deg,${ACCENT},#1d4ed8)`,color:"#fff",border:"none",borderRadius:9,fontSize:13.5,fontWeight:700,cursor:"pointer",boxShadow:`0 4px 18px ${ACCENT}30` }}>Continue →</button>}
        {step===3 && (
          <button onClick={generate} disabled={!capitalMatch||generating}
            style={{ marginLeft:"auto",padding:"11px 28px",background:capitalMatch&&!generating?`linear-gradient(135deg,#16a34a,#15803d)`:"#1e293b",color:capitalMatch&&!generating?"#fff":"#475569",border:"none",borderRadius:9,fontSize:14,fontWeight:800,cursor:capitalMatch&&!generating?"pointer":"not-allowed",boxShadow:capitalMatch&&!generating?"0 4px 20px #16a34a35":"none",display:"flex",alignItems:"center",gap:9 }}>
            {generating?<><Spin/>Generating…</>:"⬇  Download Securities Register PDF"}
          </button>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MODULE: BENEFICIAL OWNERSHIP
// ══════════════════════════════════════════════════════════════════════════════
function BOModule({ shared, setShared, onComplete }) {
  const [step,setStep]=useState(1);
  const [errors,setErrors]=useState({});
  const [generating,setGenerating]=useState(false);
  const [popiaConsent,setPopiaConsent]=useState(false);
  const [form,setForm]=useState({
    companyName:shared.companyName||"", registrationNumber:shared.registrationNumber||"",
    owners:[{...EMPTY_OWN}]
  });

  const totalVotes=useMemo(()=>form.owners.reduce((s,o)=>s+Number(o.votingRights||0),0),[form.owners]);
  const votesOK=Math.abs(totalVotes-100)<0.001;

  const sf=(f,v)=>{ setForm(x=>({...x,[f]:v})); setErrors(e=>({...e,[f]:undefined})); };
  const so=(i,f,v)=>{ setForm(x=>{const o=[...x.owners];o[i]={...o[i],[f]:v};return{...x,owners:o};}); setErrors(e=>({...e,[`o_${i}_${f}`]:undefined})); };
  const addO=()=>setForm(x=>({...x,owners:[...x.owners,{...EMPTY_OWN}]}));
  const remO=(i)=>setForm(x=>({...x,owners:x.owners.filter((_,idx)=>idx!==i)}));

  const v1=()=>{
    const e={};
    if(!form.companyName.trim())e.companyName="Required";
    if(!validateRegNr(form.registrationNumber))e.registrationNumber="Format: YYYY/NNNNNN/NN";
    setErrors(e); return Object.keys(e).length===0;
  };
  const v2=()=>{
    const e={};
    form.owners.forEach((o,i)=>{
      if(!o.fullName.trim())e[`o_${i}_fullName`]="Required";
      if(o.idNumber&&!validateSAID(o.idNumber)&&!/^[A-Z0-9]{6,12}$/.test(o.idNumber))e[`o_${i}_idNumber`]="Invalid";
      if(!o.dateOfBirth)e[`o_${i}_dateOfBirth`]="Required";
      if(!o.residentialAddress.trim())e[`o_${i}_residentialAddress`]="Required";
      if(!o.effectiveDate)e[`o_${i}_effectiveDate`]="Required";
      if(!o.votingRights||Number(o.votingRights)<=0)e[`o_${i}_votingRights`]="Required";
    });
    setErrors(e); return Object.keys(e).length===0;
  };

  const next=()=>{
    if(step===1&&v1()){ setShared(s=>({...s,companyName:form.companyName,registrationNumber:form.registrationNumber})); setStep(2); }
    if(step===2&&v2()&&votesOK) setStep(3);
    if(step===2&&v2()&&!votesOK) {}
  };

  const generate=async()=>{
    if(!votesOK||!popiaConsent||generating) return;
    setGenerating(true);
    try {
      await generateBO_PDF(form);
      onComplete("bo",{ companyName:form.companyName,registrationNumber:form.registrationNumber,owners:form.owners.length,generatedAt:new Date().toISOString() });
    } finally { setGenerating(false); }
  };

  const ACCENT="#7c3aed";
  const canGen=votesOK&&popiaConsent&&!generating;

  return (
    <div>
      <div style={{ marginBottom:24 }}>
        <div style={{ fontSize:10.5,fontWeight:700,letterSpacing:2,color:ACCENT,textTransform:"uppercase",marginBottom:7 }}>Beneficial Ownership · Step {step} of 3</div>
        <h2 style={{ fontSize:24,fontWeight:900,color:"#fff",margin:"0 0 6px",letterSpacing:-0.6 }}>
          {["Company Details","Beneficial Owners","Review & Sign"][step-1]}
        </h2>
        <StepBar steps={["Company","Owners","Sign"]} current={step} accent={ACCENT} />
      </div>

      {step===1 && (
        <div style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:14,padding:24,display:"flex",flexDirection:"column",gap:20 }}>
          {shared.companyName && (
            <div style={{ background:"rgba(124,58,237,.08)",border:"1px solid rgba(124,58,237,.25)",borderRadius:9,padding:"10px 14px",display:"flex",alignItems:"center",gap:10 }}>
              <span style={{ fontSize:16 }}>⚡</span>
              <span style={{ color:"#c4b5fd",fontSize:12.5,fontWeight:600 }}>Company details carried over from Securities Register</span>
            </div>
          )}
          <Field label="Company Name" error={errors.companyName} required>
            <input {...inp(!!errors.companyName)} placeholder="e.g. Acme Proprietary Limited" value={form.companyName} onChange={e=>sf("companyName",e.target.value)} />
          </Field>
          <Field label="Registration Number" error={errors.registrationNumber} required hint="YYYY/NNNNNN/NN">
            <input {...inp(!!errors.registrationNumber)} placeholder="2021/123456/07" value={form.registrationNumber} onChange={e=>sf("registrationNumber",e.target.value)} />
          </Field>
        </div>
      )}

      {step===2 && (
        <div>
          <BalanceMeter value={totalVotes} total={100} label="Total voting rights" accent={ACCENT} unit="%" />
          <div style={{ display:"flex",flexDirection:"column",gap:14 }}>
            {form.owners.map((o,i)=>(
              <div key={i} style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden" }}>
                <div style={{ background:"rgba(124,58,237,.08)",borderBottom:"1px solid #1e293b",padding:"9px 16px",display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                  <div style={{ display:"flex",alignItems:"center",gap:9 }}>
                    <div style={{ width:24,height:24,background:ACCENT,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,fontWeight:800,color:"#fff" }}>{i+1}</div>
                    <span style={{ color:"#c4b5fd",fontSize:12,fontWeight:700 }}>OWNER {i+1}</span>
                    {o.fullName&&<span style={{ color:"#475569",fontSize:11.5 }}>— {o.fullName}</span>}
                    {o.votingRights&&<span style={{ color:ACCENT,fontSize:11.5,fontWeight:700 }}>({o.votingRights}%)</span>}
                  </div>
                  {form.owners.length>1&&<button onClick={()=>remO(i)} style={{ fontSize:11,color:"#ef4444",background:"rgba(239,68,68,.1)",border:"1px solid rgba(239,68,68,.2)",borderRadius:6,padding:"3px 9px",cursor:"pointer",fontWeight:700 }}>Remove</button>}
                </div>
                <div style={{ padding:16,display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(200px,1fr))",gap:14 }}>
                  <Field label="Full Legal Name" error={errors[`o_${i}_fullName`]} required>
                    <input {...inp(!!errors[`o_${i}_fullName`])} placeholder="As per ID document" value={o.fullName} onChange={e=>so(i,"fullName",e.target.value)} />
                  </Field>
                  <Field label="SA ID / Passport" error={errors[`o_${i}_idNumber`]}>
                    <input {...inp(!!errors[`o_${i}_idNumber`])} placeholder="13-digit SA ID" value={o.idNumber} onChange={e=>so(i,"idNumber",e.target.value)} />
                  </Field>
                  <Field label="Date of Birth" error={errors[`o_${i}_dateOfBirth`]} required>
                    <input {...inp(!!errors[`o_${i}_dateOfBirth`])} type="date" value={o.dateOfBirth} onChange={e=>so(i,"dateOfBirth",e.target.value)} />
                  </Field>
                  <Field label="Effective Date" error={errors[`o_${i}_effectiveDate`]} required>
                    <input {...inp(!!errors[`o_${i}_effectiveDate`])} type="date" value={o.effectiveDate} onChange={e=>so(i,"effectiveDate",e.target.value)} />
                  </Field>
                  <Field label="Voting Rights %" error={errors[`o_${i}_votingRights`]} required hint="0–100">
                    <input {...inp(!!errors[`o_${i}_votingRights`])} type="number" min="0.01" max="100" step="0.01" placeholder="50.00" value={o.votingRights} onChange={e=>so(i,"votingRights",e.target.value)} />
                  </Field>
                  <Field label="Residential Address" error={errors[`o_${i}_residentialAddress`]} required>
                    <textarea {...inp(!!errors[`o_${i}_residentialAddress`])} rows={2} placeholder="Street, Suburb, City, Code" value={o.residentialAddress} onChange={e=>so(i,"residentialAddress",e.target.value)} style={{ ...inp().style,resize:"vertical",minHeight:56 }} />
                  </Field>
                  <Field label="Postal Address" hint="Optional">
                    <textarea {...inp()} rows={2} placeholder="PO Box / same as above" value={o.postalAddress} onChange={e=>so(i,"postalAddress",e.target.value)} style={{ ...inp().style,resize:"vertical",minHeight:56 }} />
                  </Field>
                </div>
              </div>
            ))}
          </div>
          <button onClick={addO} style={{ display:"block",width:"100%",marginTop:12,padding:"10px",background:"transparent",border:"1.5px dashed #7c3aed40",borderRadius:10,color:ACCENT,fontSize:13,fontWeight:700,cursor:"pointer" }}>+ Add Beneficial Owner</button>
        </div>
      )}

      {step===3 && (
        <div>
          <div style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden",marginBottom:14 }}>
            <div style={{ background:"#0a0f23",padding:"7px 16px",borderBottom:"1px solid #1e293b" }}><span style={{ color:"#475569",fontSize:10,fontWeight:700,letterSpacing:2 }}>SUMMARY</span></div>
            {[["Company",form.companyName],["Reg Nr",form.registrationNumber],["Owners",form.owners.length]].map(([k,v])=>(
              <div key={k} style={{ display:"flex",padding:"9px 16px",borderBottom:"1px solid #0f172a",gap:14 }}>
                <span style={{ color:"#475569",fontSize:12,width:130,flexShrink:0 }}>{k}</span>
                <span style={{ color:"#e2e8f0",fontSize:12.5,fontWeight:600 }}>{v}</span>
              </div>
            ))}
          </div>

          <div style={{ overflowX:"auto",background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:12,overflow:"hidden",marginBottom:14 }}>
            <table style={{ width:"100%",borderCollapse:"collapse",fontSize:12 }}>
              <thead><tr style={{ background:"#0a0f23" }}>
                {["Name","ID","DOB","Eff. Date","Rights %"].map(h=><th key={h} style={{ padding:"8px 10px",textAlign:"left",color:"#475569",fontSize:10,fontWeight:700,borderBottom:"1px solid #1e293b" }}>{h}</th>)}
              </tr></thead>
              <tbody>
                {form.owners.map((o,i)=>(
                  <tr key={i} style={{ background:i%2===0?"transparent":"rgba(255,255,255,.02)" }}>
                    <td style={{ padding:"8px 10px",color:"#e2e8f0",borderBottom:"1px solid #0f172a" }}>{o.fullName}</td>
                    <td style={{ padding:"8px 10px",color:"#94a3b8",borderBottom:"1px solid #0f172a" }}>{o.idNumber||"—"}</td>
                    <td style={{ padding:"8px 10px",color:"#94a3b8",borderBottom:"1px solid #0f172a" }}>{o.dateOfBirth}</td>
                    <td style={{ padding:"8px 10px",color:"#94a3b8",borderBottom:"1px solid #0f172a" }}>{o.effectiveDate}</td>
                    <td style={{ padding:"8px 10px",color:"#c4b5fd",fontWeight:700,borderBottom:"1px solid #0f172a" }}>{Number(o.votingRights).toFixed(2)}%</td>
                  </tr>
                ))}
                <tr style={{ background:"rgba(124,58,237,.12)" }}>
                  <td colSpan={4} style={{ padding:"8px 10px",color:"#c4b5fd",fontWeight:800 }}>TOTAL</td>
                  <td style={{ padding:"8px 10px",color:"#c4b5fd",fontWeight:800 }}>{totalVotes.toFixed(2)}%</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* POPIA */}
          <div style={{ background:"rgba(255,255,255,.03)",border:`1.5px solid ${popiaConsent?"#7c3aed50":"#1e293b"}`,borderRadius:12,padding:18,marginBottom:16,transition:"border-color .2s" }}>
            <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:12 }}>
              <span style={{ fontSize:16 }}>🔒</span>
              <span style={{ color:"#c4b5fd",fontWeight:700,fontSize:13 }}>POPIA Consent — Mandatory</span>
            </div>
            <div style={{ background:"rgba(124,58,237,.06)",border:"1px solid rgba(124,58,237,.2)",borderRadius:8,padding:"11px 14px",marginBottom:14,color:"#64748b",fontSize:12,lineHeight:1.7 }}>
              Personal information collected will be processed solely for CIPC Beneficial Ownership Register compliance under the Companies Act 71 of 2008. Data will not be shared with third parties except as required by law.
            </div>
            <label style={{ display:"flex",alignItems:"flex-start",gap:12,cursor:"pointer" }}>
              <div onClick={()=>setPopiaConsent(v=>!v)} style={{ width:20,height:20,borderRadius:5,border:`2px solid ${popiaConsent?"#7c3aed":"#334155"}`,background:popiaConsent?"#7c3aed":"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,marginTop:2,cursor:"pointer",transition:"all .15s" }}>
                {popiaConsent&&<span style={{ color:"#fff",fontSize:12,lineHeight:1,fontWeight:900 }}>✓</span>}
              </div>
              <span style={{ color:"#94a3b8",fontSize:12.5,lineHeight:1.65 }}>
                <strong style={{ color:"#e2e8f0" }}>I hereby consent</strong> to the processing of my personal information in accordance with POPIA, for the sole purpose of CIPC regulatory compliance. I confirm all information is accurate and I am authorised to submit this declaration.
              </span>
            </label>
          </div>

          <div style={{ padding:"10px 14px",borderRadius:9,marginBottom:18,background:"rgba(255,255,255,.02)",border:"1px solid #1e293b" }}>
            <div style={{ color:"#334155",fontSize:10.5,fontWeight:700,marginBottom:4,letterSpacing:0.5 }}>REFUND POLICY</div>
            <div style={{ color:"#334155",fontSize:11,lineHeight:1.6 }}>No refunds for user-input errors. Refunds only for documented platform technical failures.</div>
          </div>

          <div style={{ padding:"11px 16px",borderRadius:10,marginBottom:20,border:`1px solid ${votesOK?"#16a34a40":"#dc262640"}`,background:votesOK?"rgba(22,163,74,.07)":"rgba(220,38,38,.07)",display:"flex",gap:10,alignItems:"center" }}>
            <span style={{ fontSize:16 }}>{votesOK?"✅":"❌"}</span>
            <span style={{ color:votesOK?"#86efac":"#fca5a5",fontWeight:700,fontSize:13 }}>
              {votesOK?"Voting rights validated — 100% accounted for.":"Voting rights must total 100%."}
            </span>
          </div>
        </div>
      )}

      <div style={{ display:"flex",justifyContent:"space-between",marginTop:22,gap:12,flexWrap:"wrap" }}>
        {step>1&&<button onClick={()=>setStep(s=>s-1)} style={{ padding:"10px 22px",background:"transparent",color:"#64748b",border:"1px solid #1e293b",borderRadius:9,fontSize:13,fontWeight:600,cursor:"pointer" }}>← Back</button>}
        {step<3&&<button onClick={next} style={{ marginLeft:"auto",padding:"10px 26px",background:`linear-gradient(135deg,${ACCENT},#6d28d9)`,color:"#fff",border:"none",borderRadius:9,fontSize:13.5,fontWeight:700,cursor:"pointer",boxShadow:`0 4px 18px ${ACCENT}30` }}>Continue →</button>}
        {step===3&&<button onClick={generate} disabled={!canGen} style={{ marginLeft:"auto",padding:"11px 28px",background:canGen?"linear-gradient(135deg,#7c3aed,#6d28d9)":"#1e293b",color:canGen?"#fff":"#475569",border:"none",borderRadius:9,fontSize:14,fontWeight:800,cursor:canGen?"pointer":"not-allowed",boxShadow:canGen?"0 4px 20px #7c3aed35":"none",display:"flex",alignItems:"center",gap:9 }}>
          {generating?<><Spin/>Generating…</>:"⬇  Download BO Declaration PDF"}
        </button>}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// SPINNER
// ══════════════════════════════════════════════════════════════════════════════
function Spin() {
  return <span style={{ width:15,height:15,border:"2px solid rgba(255,255,255,.25)",borderTopColor:"#fff",borderRadius:"50%",display:"inline-block",animation:"spin .7s linear infinite",flexShrink:0 }} />;
}

// ══════════════════════════════════════════════════════════════════════════════
// DASHBOARD SHELL
// ══════════════════════════════════════════════════════════════════════════════
export default function CIPCDashboard() {
  const [activeModule, setActiveModule] = useState(null); // null = home
  const [shared, setShared] = useState({ companyName:"", registrationNumber:"" });
  const [history, setHistory] = useState([]);
  const [toast, setToast] = useState(null);

  const onComplete = useCallback((type, data) => {
    setHistory(h => [{ type, ...data }, ...h]);
    setToast({ msg:`${type==="sr"?"Securities Register":"BO Declaration"} PDF downloaded.`, type:"success" });
    setTimeout(()=>setActiveModule(null), 800);
  }, []);

  const srDone = history.some(h=>h.type==="sr");
  const boDone = history.some(h=>h.type==="bo");
  const bothDone = srDone && boDone;

  return (
    <div style={{ minHeight:"100vh",background:"linear-gradient(135deg,#0a0f23 0%,#0f172a 60%,#0a1628 100%)",fontFamily:"'Inter','Segoe UI',system-ui,sans-serif",color:"#e2e8f0" }}>
      {toast&&<Toast msg={toast.msg} type={toast.type} onClose={()=>setToast(null)} />}

      {/* ── TOPBAR ── */}
      <div style={{ borderBottom:"1px solid #1e293b",background:"rgba(10,15,35,.97)",backdropFilter:"blur(12px)",position:"sticky",top:0,zIndex:100 }}>
        <div style={{ maxWidth:980,margin:"0 auto",padding:"13px 24px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,flexWrap:"wrap" }}>
          <button onClick={()=>setActiveModule(null)} style={{ display:"flex",alignItems:"center",gap:12,background:"none",border:"none",cursor:"pointer",padding:0 }}>
            <div style={{ width:38,height:38,background:"linear-gradient(135deg,#2563eb,#7c3aed)",borderRadius:9,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:900,fontSize:12,color:"#fff",letterSpacing:0.5,boxShadow:"0 0 22px #2563eb30" }}>
              R→G
            </div>
            <div style={{ textAlign:"left" }}>
              <div style={{ color:"#fff",fontWeight:800,fontSize:14.5,letterSpacing:-0.3 }}>CIPC Compliance Engine</div>
              <div style={{ color:"#334155",fontSize:10.5,marginTop:1 }}>Red-to-Green Document Factory</div>
            </div>
          </button>

          {activeModule && (
            <div style={{ display:"flex",alignItems:"center",gap:10 }}>
              <div style={{ width:8,height:8,borderRadius:"50%",background:activeModule==="sr"?"#2563eb":"#7c3aed",boxShadow:`0 0 8px ${activeModule==="sr"?"#2563eb":"#7c3aed"}` }} />
              <span style={{ color:activeModule==="sr"?"#93c5fd":"#c4b5fd",fontSize:12.5,fontWeight:700 }}>
                {activeModule==="sr"?"Securities Register":"Beneficial Ownership"}
              </span>
              <button onClick={()=>setActiveModule(null)} style={{ marginLeft:8,fontSize:11,color:"#475569",background:"#1e293b",border:"1px solid #334155",borderRadius:6,padding:"4px 10px",cursor:"pointer",fontWeight:600 }}>← Dashboard</button>
            </div>
          )}

          {/* Compliance badge */}
          <div style={{ display:"flex",alignItems:"center",gap:8,padding:"5px 14px",borderRadius:20,background:bothDone?"rgba(22,163,74,.12)":"rgba(255,255,255,.03)",border:`1px solid ${bothDone?"#16a34a40":"#1e293b"}` }}>
            <div style={{ width:7,height:7,borderRadius:"50%",background:bothDone?"#16a34a":srDone||boDone?"#f59e0b":"#dc2626" }} />
            <span style={{ fontSize:11.5,fontWeight:700,color:bothDone?"#86efac":srDone||boDone?"#fcd34d":"#fca5a5" }}>
              {bothDone?"Fully Compliant":srDone||boDone?"Partially Compliant":"Non-Compliant"}
            </span>
          </div>
        </div>
        <div style={{ height:2,background:`linear-gradient(90deg,#2563eb,#7c3aed,#2563eb)`,backgroundSize:"200% 100%",animation:"shimmer 3s linear infinite" }} />
      </div>

      <div style={{ maxWidth:980,margin:"0 auto",padding:"36px 24px 80px" }}>

        {/* ══ HOME DASHBOARD ══ */}
        {!activeModule && (
          <div>
            {/* Hero */}
            <div style={{ marginBottom:36,textAlign:"center" }}>
              <div style={{ fontSize:11,fontWeight:700,letterSpacing:3,color:"#334155",textTransform:"uppercase",marginBottom:12 }}>
                Companies Act 71 of 2008 · CIPC Practice Note 2 of 2022
              </div>
              <h1 style={{ fontSize:36,fontWeight:900,color:"#fff",margin:"0 0 12px",letterSpacing:-1.2,lineHeight:1.15 }}>
                From <span style={{ color:"#dc2626" }}>Red</span> to <span style={{ color:"#16a34a" }}>Green</span>
              </h1>
              <p style={{ color:"#475569",fontSize:15,maxWidth:520,margin:"0 auto",lineHeight:1.6 }}>
                Generate CIPC-compliant Securities Register and Beneficial Ownership documents — validated, flattened, ready to file.
              </p>
            </div>

            {/* Compliance progress */}
            <div style={{ background:"rgba(255,255,255,.03)",border:"1px solid #1e293b",borderRadius:14,padding:20,marginBottom:28 }}>
              <div style={{ fontSize:10.5,fontWeight:700,letterSpacing:2,color:"#334155",textTransform:"uppercase",marginBottom:14 }}>Compliance Checklist</div>
              <div style={{ display:"flex",flexDirection:"column",gap:0 }}>
                {[
                  { id:"sr",label:"Securities Register",desc:"Proof of legal ownership — shareholders, share classes, certificates",accent:"#2563eb",icon:"📋" },
                  { id:"bo",label:"Beneficial Ownership Declaration",desc:"Proof of actual control — voting rights, POPIA consent, director sign-off",accent:"#7c3aed",icon:"🔐" },
                ].map((m,i)=>{
                  const done=history.some(h=>h.type===m.id);
                  const rec=history.find(h=>h.type===m.id);
                  return (
                    <div key={m.id} style={{ display:"flex",alignItems:"center",gap:16,padding:"14px 0",borderBottom:i===0?"1px solid #1e293b":"none" }}>
                      <div style={{ width:42,height:42,borderRadius:10,background:done?"rgba(22,163,74,.12)":`rgba(${m.id==="sr"?"37,99,235":"124,58,237"},.1)`,border:`1px solid ${done?"#16a34a40":m.id==="sr"?"#2563eb30":"#7c3aed30"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,flexShrink:0 }}>
                        {done?"✅":m.icon}
                      </div>
                      <div style={{ flex:1,minWidth:0 }}>
                        <div style={{ display:"flex",alignItems:"center",gap:8,marginBottom:3 }}>
                          <span style={{ color:"#e2e8f0",fontWeight:700,fontSize:14 }}>{m.label}</span>
                          <span style={{ fontSize:10.5,fontWeight:700,padding:"2px 8px",borderRadius:10,background:done?"#14532d":"#1e293b",color:done?"#86efac":"#475569" }}>
                            {done?"DONE":"PENDING"}
                          </span>
                        </div>
                        <div style={{ color:"#475569",fontSize:12,lineHeight:1.5 }}>{m.desc}</div>
                        {rec&&<div style={{ color:"#334155",fontSize:11,marginTop:3 }}>Generated {new Date(rec.generatedAt).toLocaleString("en-ZA")}</div>}
                      </div>
                      <button onClick={()=>setActiveModule(m.id)}
                        style={{ padding:"9px 20px",background:`linear-gradient(135deg,${m.accent},${m.id==="sr"?"#1d4ed8":"#6d28d9"})`,color:"#fff",border:"none",borderRadius:9,fontSize:13,fontWeight:700,cursor:"pointer",boxShadow:`0 3px 14px ${m.accent}30`,whiteSpace:"nowrap",flexShrink:0 }}>
                        {done?"Re-generate →":"Start →"}
                      </button>
                    </div>
                  );
                })}
              </div>
              {/* Progress bar */}
              <div style={{ marginTop:16 }}>
                <div style={{ display:"flex",justifyContent:"space-between",marginBottom:6 }}>
                  <span style={{ color:"#475569",fontSize:11.5 }}>Overall compliance</span>
                  <span style={{ color:bothDone?"#86efac":"#94a3b8",fontSize:11.5,fontWeight:700 }}>{bothDone?"100%":srDone||boDone?"50%":"0%"}</span>
                </div>
                <div style={{ height:5,background:"#1e293b",borderRadius:3,overflow:"hidden" }}>
                  <div style={{ height:"100%",width:bothDone?"100%":srDone||boDone?"50%":"0%",background:"linear-gradient(90deg,#2563eb,#7c3aed)",borderRadius:3,transition:"width .5s" }} />
                </div>
              </div>
            </div>

            {/* Module cards */}
            <div style={{ display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(280px,1fr))",gap:16,marginBottom:28 }}>
              {[
                { id:"sr",title:"Securities Register",icon:"📋",accent:"#2563eb",shadow:"#2563eb",desc:"Capture shareholders, share classes, certificate numbers and validate against authorised capital before generating a CIPC-compliant PDF.",items:["SA ID / passport validation","Authorised capital balancing","Certificate number tracking","Flattened, non-editable PDF"] },
                { id:"bo",title:"Beneficial Ownership",icon:"🔐",accent:"#7c3aed",shadow:"#7c3aed",desc:"Declare all natural persons holding 5%+ voting rights. Enforces 100% total and requires POPIA consent before generation.",items:["Voting rights must total 100%","POPIA consent required","Residential & postal addresses","Signature block for 3 parties"] },
              ].map(m=>(
                <div key={m.id} onClick={()=>setActiveModule(m.id)} style={{ background:"rgba(255,255,255,.03)",border:`1px solid ${m.accent}25`,borderRadius:16,padding:24,cursor:"pointer",transition:"border-color .2s,transform .15s",position:"relative",overflow:"hidden" }}
                  onMouseEnter={e=>{e.currentTarget.style.borderColor=m.accent+"60";e.currentTarget.style.transform="translateY(-2px)";}}
                  onMouseLeave={e=>{e.currentTarget.style.borderColor=m.accent+"25";e.currentTarget.style.transform="translateY(0)";}}>
                  <div style={{ position:"absolute",top:-20,right:-20,width:80,height:80,borderRadius:"50%",background:`${m.accent}08` }} />
                  <div style={{ fontSize:28,marginBottom:12 }}>{m.icon}</div>
                  <div style={{ fontSize:15,fontWeight:800,color:"#fff",marginBottom:6,letterSpacing:-0.3 }}>{m.title}</div>
                  <div style={{ fontSize:12.5,color:"#475569",lineHeight:1.65,marginBottom:16 }}>{m.desc}</div>
                  <div style={{ display:"flex",flexDirection:"column",gap:6,marginBottom:18 }}>
                    {m.items.map(item=>(
                      <div key={item} style={{ display:"flex",alignItems:"center",gap:8 }}>
                        <div style={{ width:4,height:4,borderRadius:"50%",background:m.accent,flexShrink:0 }} />
                        <span style={{ color:"#64748b",fontSize:11.5 }}>{item}</span>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:"flex",alignItems:"center",gap:8,color:m.accent,fontSize:13,fontWeight:700 }}>
                    Open module <span style={{ fontSize:16 }}>→</span>
                  </div>
                </div>
              ))}
            </div>

            {/* History */}
            {history.length>0 && (
              <div style={{ background:"rgba(255,255,255,.02)",border:"1px solid #1e293b",borderRadius:14,overflow:"hidden" }}>
                <div style={{ background:"#0a0f23",padding:"8px 18px",borderBottom:"1px solid #1e293b" }}>
                  <span style={{ color:"#334155",fontSize:10,fontWeight:700,letterSpacing:2 }}>GENERATION HISTORY · THIS SESSION</span>
                </div>
                {history.map((h,i)=>(
                  <div key={i} style={{ display:"flex",alignItems:"center",padding:"11px 18px",borderBottom:i<history.length-1?"1px solid #0f172a":"none",gap:14 }}>
                    <div style={{ width:7,height:7,borderRadius:"50%",background:h.type==="sr"?"#2563eb":"#7c3aed",flexShrink:0 }} />
                    <div style={{ flex:1 }}>
                      <span style={{ color:"#e2e8f0",fontSize:13,fontWeight:600 }}>{h.type==="sr"?"Securities Register":"BO Declaration"}</span>
                      <span style={{ color:"#334155",fontSize:12,marginLeft:10 }}>{h.companyName}</span>
                    </div>
                    <span style={{ color:"#334155",fontSize:11.5 }}>{new Date(h.generatedAt).toLocaleTimeString("en-ZA")}</span>
                    <span style={{ fontSize:11,fontWeight:700,padding:"2px 9px",borderRadius:8,background:"#14532d",color:"#86efac" }}>Downloaded</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ ACTIVE MODULE ══ */}
        {activeModule==="sr" && (
          <SecuritiesModule shared={shared} setShared={setShared} onComplete={onComplete} />
        )}
        {activeModule==="bo" && (
          <BOModule shared={shared} setShared={setShared} onComplete={onComplete} />
        )}
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes shimmer { 0% { background-position: 0% 0; } 100% { background-position: 200% 0; } }
        * { box-sizing: border-box; }
        input:focus, select:focus, textarea:focus { border-color: #2563eb !important; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
        button:hover:not(:disabled) { filter: brightness(1.08); }
        textarea { font-family: inherit; }
        ::-webkit-scrollbar { width: 5px; height: 5px; }
        ::-webkit-scrollbar-track { background: #0f172a; }
        ::-webkit-scrollbar-thumb { background: #1e293b; border-radius: 3px; }
      `}</style>
    </div>
  );
}
