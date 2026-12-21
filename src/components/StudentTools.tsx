import { useState } from 'react';
import { createPortal } from 'react-dom';
import { GraduationCap, Wallet, FileText, ArrowRight, ArrowLeft, Check, X, Clock, Printer, Receipt, KeyRound, AlertCircle } from 'lucide-react';
import { fmt, uid, type SessionUser } from '../lib/store';
import { ToolHeader, inp, Field, StatusPill } from './Portal';
import ReportCard from './ReportCard';
import ProfilePhoto from './ProfilePhoto';

function currentTool(){ const h=window.location.hash; if(h.includes('profile-photo')) return 'profile-photo'; if(h.includes('change-password')) return 'change-password'; if(h.includes('fees')) return 'fees'; return 'results'; }

export default function StudentTools({db,mutate,user,navigate}:{db:any;mutate:(fn:(d:any)=>any)=>void;user:SessionUser;navigate:(h:string)=>void}){
  const tool=currentTool();
  if(tool==='fees') return <Fees db={db} user={user}/>;
  if(tool==='change-password') return <ChangePassword db={db} mutate={mutate} user={user}/>;
  if(tool==='profile-photo') return <ProfilePhoto db={db} mutate={mutate} user={user}/>;
  return <MyResults db={db} user={user}/>; 
}

function ChangePassword({db,mutate,user}:{db:any;mutate:(fn:(d:any)=>any)=>void;user:SessionUser}){
  const [cur,setCur]=useState(''); const [next,setNext]=useState(''); const [confirm,setConfirm]=useState(''); const [err,setErr]=useState(''); const [done,setDone]=useState(false);
  const submit=(e:any)=>{ e.preventDefault(); setErr(''); setDone(false); const account=(db.accounts||[]).find((a:any)=>a.id===user.id); if(!account){ setErr('Your account could not be found. Please sign out and sign in again.'); return; } if(cur!==account.password){ setErr('Current password is incorrect. If you have forgotten it, ask the Administrator to reset it for you.'); return; } if(next.length<4){ setErr('Your new password must be at least 4 characters long.'); return; } if(next!==confirm){ setErr('New password and confirmation do not match.'); return; } if(next===cur){ setErr('Please choose a new password that is different from your current password.'); return; } mutate((d:any)=>{ const a=(d.accounts||[]).find((x:any)=>x.id===user.id); if(a) a.password=next; }); setDone(true); setCur(''); setNext(''); setConfirm(''); };
  return <div className="animate-fadeUp">
    <ToolHeader icon={<KeyRound size={22}/>} title="Change Password" desc="Change the password you use to sign in to the Student portal. Your username stays the same."/>
    <form onSubmit={submit} className="mt-6 max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="rounded-md bg-slate-50 px-4 py-3 text-sm"><p><span className="text-slate-400">Signed in as</span> <b>{user.name}</b></p><p className="mt-0.5"><span className="text-slate-400">Username</span> <b className="font-mono">{user.username}</b>{user.admissionNo?<> • <span className="text-slate-400">Admission No.</span> <b className="font-mono">{user.admissionNo}</b></>:null}</p></div>
      <div className="mt-5 space-y-4">
        <Field label="Current Password"><input type="password" value={cur} onChange={e=>setCur(e.target.value)} placeholder="Enter your current password" className={inp} autoComplete="current-password"/></Field>
        <Field label="New Password"><input type="password" value={next} onChange={e=>setNext(e.target.value)} placeholder="At least 4 characters" className={inp} autoComplete="new-password"/></Field>
        <Field label="Confirm New Password"><input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat the new password" className={inp} autoComplete="new-password"/></Field>
      </div>
      {err && <p className="mt-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{err}</p>}
      {done && <p className="mt-4 flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"><Check size={16} className="mt-0.5 shrink-0"/>Password changed successfully. Use your new password the next time you sign in — your username is unchanged.</p>}
      <button className="mt-5 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700">Change password</button>
      <p className="mt-3 text-sm text-slate-500">Forgotten your password? Ask the school Administrator to reset it for you.</p>
    </form>
  </div>;
}
function MyResults({db,user}:{db:any;user:SessionUser}){
  const [open,setOpen]=useState<any>(null);
  const mine=(db.results||[]).filter((r:any)=>r.admissionNo===user.admissionNo && r.release);
  const studentPhoto=(db.accounts||[]).find((account:any)=>account.admissionNo===user.admissionNo)?.photo;
  return <div className="animate-fadeUp">
    <ToolHeader icon={<GraduationCap size={22}/>} title="My Results" desc="Open a released term report to print it or save it as a PDF."/>
    <div className="mt-6 space-y-3">
      {mine.length===0 && <div className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No released report cards yet. When your term report is released, it will appear here.</div>}
      {mine.map((r:any)=>(<div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-sm"><div><p className="font-bold">{r.term}, {r.session}</p><p className="text-sm text-slate-500">{r.className}{r.classArm||''} / {r.average}% average {r.position?`• ${r.position} of ${r.classSize}`:''}</p></div><button onClick={()=>setOpen(r)} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold hover:border-brand-600 hover:text-brand-700"><FileText size={16}/> View report card</button></div>))}
    </div>
    {open && <ReportCard result={open} signatures={db.signatures} studentPhoto={studentPhoto} onClose={()=>setOpen(null)}/>}
  </div>;
}

function Fees({db,user}:{db:any;user:SessionUser}){
  const mine=(db.payments||[]).filter((p:any)=>p.admissionNo===user.admissionNo);
  const receipts=(db.receipts||[]).filter((r:any)=>r.admissionNo===user.admissionNo);
  const [printReceipt,setPrintReceipt]=useState<any>(null);
  const forPayment=(p:any)=>({receiptNo:p.receiptNo||'—',studentName:p.studentName,admissionNo:p.admissionNo,className:p.className,term:p.term,session:p.session,amount:p.amountPaid,totalDue:p.totalDue,balance:(p.totalDue||0)-(p.amountPaid||0),status:p.status,date:p.date,method:'Recorded by the Finance Officer / Administrator'});
  const forReceipt=(r:any)=>{ const pay=mine.find((p:any)=>p.term===r.term&&p.session===r.session); return {...r,balance:pay?Math.max(0,(pay.totalDue||0)-(pay.amountPaid||0)):null,status:pay?.status||'Paid'}; };
  return <div>
    <ToolHeader icon={<Wallet size={22}/>} title="My School Fees" desc="View your own fee payment record and print a receipt. Payments can be recorded or updated only by the Finance Officer or Administrator."/>
    <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
      <p className="font-bold">Fee information</p>
      <p className="mt-1 leading-6">Only the school office can confirm the current school fees.</p>
      <p className="mt-1 font-semibold">Please call or email the school office before making a payment, and keep your receipt reference.</p>
    </div>
    <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4"><h2 className="font-display text-xl font-semibold">Term balances — Inbuilt Spreadsheet</h2><span className="text-xs text-slate-400">Your own record only</span></div>
      <div className="overflow-x-auto scrollbar-thin px-2 pb-2 pt-3">
      <table className="w-full min-w-[720px] text-sm"><thead><tr className="bg-navy-900 text-left text-white">{['Student Name','Class','Admission No','Term / Session','Due','Paid','Status','Action'].map(h=><th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{mine.map((p:any)=>(<tr key={p.id} className="border-b border-slate-100"><td className="px-3 py-3 font-semibold">{p.studentName}</td><td className="px-3 py-3">{p.className}</td><td className="px-3 py-3">{p.admissionNo}</td><td className="px-3 py-3">{p.term} — {p.session}</td><td className="px-3 py-3 font-bold">{fmt(p.totalDue)}</td><td className="px-3 py-3 font-bold">{fmt(p.amountPaid)}</td><td className="px-3 py-3"><StatusPill status={p.status}/></td><td className="px-3 py-3">{(p.amountPaid||0)>0 ? <button onClick={()=>setPrintReceipt(forPayment(p))} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-[13px] font-bold hover:border-brand-600 hover:text-brand-700"><Printer size={14}/> Print receipt</button> : <span className="text-[13px] font-semibold text-slate-400">View only</span>}</td></tr>))}
      {mine.length===0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-500">No fee balances found for your admission number.</td></tr>}</tbody></table></div>
      <p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-[13px] text-amber-800">View only — fee payments are recorded and updated only by the Finance Officer or Administrator.</p>
    </div>
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="flex items-center gap-2 font-display text-xl font-semibold"><Receipt size={19}/> Payment History &amp; Receipts</h3>
      {receipts.length===0 ? <p className="mt-3 text-sm text-slate-500">No recorded payment receipts yet. Receipts recorded by the Finance Officer / Administrator will appear here, and you can also print a receipt for any amount already paid above.</p> : <div className="mt-3 divide-y divide-slate-100">{receipts.map((r:any)=>(<div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div><b>{r.receiptNo}</b> • {fmt(r.amount)} • {r.date}<p className="text-xs text-slate-400">{r.method} • {r.term}, {r.session}</p></div><button onClick={()=>setPrintReceipt(forReceipt(r))} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3.5 py-2 text-[13px] font-bold hover:border-brand-600 hover:text-brand-700"><Printer size={14}/> Print receipt</button></div>))}</div>}
    </div>
    {printReceipt && createPortal(<div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm" onClick={()=>setPrintReceipt(null)}>
      <div className="w-full max-w-md animate-pop">
        <div className="no-print mb-3 flex items-center justify-between gap-2"><p className="text-sm text-white/80">Your payment receipt</p><div className="flex gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-sm font-bold text-navy-900"><Printer size={16}/> Print receipt</button><button onClick={()=>setPrintReceipt(null)} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900"><X size={16}/> Close</button></div></div>
        <div id="print-report" className="overflow-hidden rounded-xl bg-white shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="bg-navy-900 px-6 py-5 text-center text-white"><img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 rounded-md bg-white object-cover p-0.5"/><h3 className="mt-3 font-display text-2xl font-semibold">Yerima Ahmadu <span className="hero-italic text-gold-300">Royal Academy</span></h3><p className="text-xs text-white/70" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p><p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">Payment Receipt</p></div>
          <div className="space-y-2.5 px-6 py-5 text-sm">
            <Row k="Receipt No." v={printReceipt.receiptNo}/><Row k="Receipt date" v={printReceipt.date||'—'}/><Row k="Student" v={printReceipt.studentName}/><Row k="Admission No." v={printReceipt.admissionNo}/><Row k="Class" v={printReceipt.className}/><Row k="Term / Session" v={`${printReceipt.term}, ${printReceipt.session}`}/><Row k="Payment status" v={printReceipt.status}/>
            <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-4"><Row k="Amount paid" v={fmt(printReceipt.amount)}/><Row k="Total due for term" v={fmt(printReceipt.totalDue||0)}/><Row k="Balance outstanding" v={printReceipt.balance===null||printReceipt.balance===undefined?'—':fmt(printReceipt.balance)}/></div>
            <p className="text-xs leading-relaxed text-slate-400">{printReceipt.method}. Please keep this receipt and quote the receipt number at the school office if you have any questions. Baba Ya’u, Jalingo • +234 803 426 4769</p>
          </div>
        </div>
      </div>
    </div>, document.body)}
  </div>;
}
function Row({k,v}:{k:string;v:any}){ return <div className="flex justify-between"><span className="text-slate-500">{k}</span><b>{v}</b></div>; }
