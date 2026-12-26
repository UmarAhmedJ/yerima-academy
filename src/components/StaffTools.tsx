import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GraduationCap, ClipboardCheck, FileText, CalendarDays, UserPlus, Wallet, Banknote, PenLine, Settings, Table as TableIcon, Plus, Trash2, Search, Download, Check, X, Eye, Upload, ShieldCheck, Pencil, Printer, MessageSquare, Send, KeyRound } from 'lucide-react';
import { CLASSES, TERMS, SESSIONS, CURRENT_SESSION, SECTIONS, ROLE_META, fmt, uid, grade, ordinal, recalculateSectionRankings, assignClassArm, getClassLabel, classMatchesStudent, getClassOptions, getBaseClassName, type SessionUser } from '../lib/store';
import { createAccount, setAccountActive, setAccountPassword, updateAccount } from '../lib/auth';
import { ToolHeader, inp, Field, StatusPill, ToolIcon } from './Portal';
import ReportCard, { BulkReportCards } from './ReportCard';
import ProfilePhoto, { Avatar, DEFAULT_STUDENT_PHOTO } from './ProfilePhoto';
import BulkStudents from './BulkStudents';

function sectionFor(cls:string){ const baseClass=getBaseClassName(cls); for(const s of Object.values(SECTIONS)) if(s.classes.includes(baseClass)){ const group=s.subjectGroups?.find(g=>g.classes.includes(baseClass)); return group?{...s,subjects:group.subjects}:s; } return SECTIONS.primary; }
function classesForUser(user:SessionUser,roster:any[]){
  const all=getClassOptions(roster);
  if(user.role!=='teacher'||!user.classes?.length) return all;
  return all.filter(cls=>user.classes.some(assigned=>{
    const label=getClassLabel(assigned);
    const base=getBaseClassName(label);
    return label===base ? getBaseClassName(cls)===base : cls===label;
  }));
}
function subjectsForUserClass(user:SessionUser,cls:string){
  const subjects=sectionFor(cls).subjects;
  return user.role==='teacher'&&user.subjects ? subjects.filter(subject=>user.subjects!.includes(subject)) : subjects;
}
function teacherHasClass(user:SessionUser,student:any){
  if(user.role!=='teacher'||!user.classes?.length) return true;
  const label=getClassLabel(student);
  const base=getBaseClassName(label);
  return user.classes.some(assigned=>{
    const assignedLabel=getClassLabel(assigned);
    const assignedBase=getBaseClassName(assignedLabel);
    return assignedLabel===assignedBase ? assignedBase===base : assignedLabel===label;
  });
}
function calcSubjects(subjects:any[]){ const subs=subjects.map(s=>({ ...s, ca1:Number(s.ca1)||0, ca2:Number(s.ca2)||0, exam:Number(s.exam)||0, total:(Number(s.ca1)||0)+(Number(s.ca2)||0)+(Number(s.exam)||0) })); const totalScore=subs.reduce((a,s)=>a+s.total,0); const average=subs.length?+(totalScore/subs.length).toFixed(1):0; return {subs,totalScore,average}; }
type MarksResult={id:string;admissionNo:string;studentName:string;className:string;classArm?:string;term:string;session:string;average?:number;examApproval?:unknown;release?:unknown};

export default function StaffTools({tool,db,mutate,user,navigate}:{tool:string;db:any;mutate:(fn:(d:any)=>any)=>void;user:SessionUser;navigate:(h:string)=>void}){
  switch(tool){
    case 'profile-photo': return <ProfilePhoto db={db} mutate={mutate} user={user}/>;
    case 'marks': return <Marks db={db} mutate={mutate} user={user}/>;
    case 'teacher-enrollment': return <TeacherEnrollment db={db} mutate={mutate} user={user}/>;
    case 'spreadsheet': return <Spreadsheet db={db} mutate={mutate} user={user}/>;
    case 'attendance': return <Attendance db={db} mutate={mutate} user={user}/>;
    case 'papers': return <Papers db={db} mutate={mutate} user={user}/>;
    case 'schedules': return <Schedules db={db} mutate={mutate} user={user}/>;
    case 'admissions': return <Admissions db={db} mutate={mutate} user={user}/>;
    case 'finance': return <Finance db={db} mutate={mutate} user={user}/>;
    case 'salary': return <SalaryVouchers db={db} mutate={mutate} user={user}/>;
    case 'salary-record': return <StaffSalaryPayments db={db} user={user}/>;
    case 'term-dates': return <TermDates db={db} mutate={mutate} user={user}/>;
    case 'messages': return <Messages db={db} mutate={mutate} user={user}/>;
    case 'signatures': return <Signatures db={db} mutate={mutate} user={user}/>;
    case 'administration': return <Administration db={db} mutate={mutate} user={user}/>;
    default: return <div className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-10 text-center text-slate-500">Select a tool from the workspace menu.</div>;
  }
}

function Marks({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const canUpload=user.role==='admin'||user.role==='finance-officer';
  const canRecord=canUpload||user.role==='teacher';
  const [q,setQ]=useState(''); const [open,setOpen]=useState<any>(null); const [showForm,setShowForm]=useState(false); const [msg,setMsg]=useState('');
  const allResults:MarksResult[]=(db.results||[]);
  const [bulkTerm,setBulkTerm]=useState(allResults[0]?.term||TERMS[0]);
  const [bulkSession,setBulkSession]=useState(allResults[0]?.session||SESSIONS[0]);
  const [printClass,setPrintClass]=useState('');
  const [printTerm,setPrintTerm]=useState(allResults[0]?.term||TERMS[0]);
  const [printSession,setPrintSession]=useState(allResults[0]?.session||SESSIONS[0]);
  const termOptions=[...new Set([...TERMS,...allResults.map((r:any)=>r.term).filter(Boolean)])];
  const sessionOptions=[...new Set([...SESSIONS,...allResults.map((r:any)=>r.session).filter(Boolean)])];
  const printClassOptions=getClassOptions([...(db.roster||[]),...allResults.map(r=>({className:r.className,classArm:r.classArm}))]);
  const printResults=allResults
    .filter(r=>printClass&&r.term===printTerm&&r.session===printSession&&classMatchesStudent({className:r.className,classArm:r.classArm},printClass))
    .sort((a,b)=>String(a.studentName||'').localeCompare(String(b.studentName||'')));
  const printPhotos:Record<string,string>={};
  const accounts:{admissionNo?:string;photo?:string}[]=db.accounts||[];
  accounts.forEach(account=>{ if(account.admissionNo&&account.photo) printPhotos[account.admissionNo]=account.photo; });
  const scopedResults=allResults.filter((r:any)=>r.term===bulkTerm&&r.session===bulkSession);
  const releaseCandidates=scopedResults.filter((r:any)=>r.examApproval&&!r.release);
  const withdrawCandidates=scopedResults.filter((r:any)=>r.release);
  const results=allResults.filter((r:any)=>!q || (r.studentName+' '+r.admissionNo+' '+r.className).toLowerCase().includes(q.toLowerCase()));
  const act=(id:string,kind:string)=>{ mutate((d:any)=>{ const r=(d.results||[]).find((x:any)=>x.id===id); if(!r) return; if(kind==='verify') r.examApproval={by:user.name,at:new Date().toISOString()}; if(kind==='release') r.release={by:user.name,at:new Date().toISOString()}; if(kind==='withdraw') delete r.release; if(kind==='delete') d.results=d.results.filter((x:any)=>x.id!==id); }); setMsg(kind==='delete'?'Result deleted.':kind==='release'?'Report released — the student can now view it.':kind==='verify'?'Marks verified by '+user.name+'.':'Report withdrawn.'); };
  const bulkAct=(kind:'release'|'withdraw')=>{
    const candidates=kind==='release'?releaseCandidates:withdrawCandidates;
    if(!candidates.length) return;
    const action=kind==='release'?'release':'withdraw';
    const prompt=kind==='release'
      ? `Release ${candidates.length} verified report(s) for ${bulkTerm}, ${bulkSession}? Students will be able to view them.`
      : `Withdraw ${candidates.length} released report(s) for ${bulkTerm}, ${bulkSession} from student access?`;
    if(!window.confirm(prompt)) return;
    const candidateIds=new Set(candidates.map((r:any)=>r.id));
    const at=new Date().toISOString();
    let changed=0;
    mutate((d:any)=>{
      d.results=(d.results||[]).map((r:any)=>{
        if(!candidateIds.has(r.id)) return r;
        if(action==='release'){
          if(!r.examApproval||r.release) return r;
          r.release={by:user.name,at};
        }else{
          if(!r.release) return r;
          delete r.release;
        }
        changed++;
        return r;
      });
    });
    setMsg(kind==='release'
      ? `${changed} verified report(s) released for ${bulkTerm}, ${bulkSession}.`
      : `${changed} report(s) withdrawn for ${bulkTerm}, ${bulkSession}.`);
  };
  return <div className="animate-fadeUp">
    <ToolHeader icon={<GraduationCap size={22}/>} title="Student Results" desc="Record each student’s scores for a specific subject — 1st C.A., 2nd C.A. and Exam — enter full results, and open reports. Verification and release are done by the Administrator / Finance Officer."/>
    {msg && <p className="mt-4 flex items-center gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16}/>{msg}</p>}
    <div className="mt-5 flex flex-wrap items-center gap-3">{canRecord && <button onClick={()=>setShowForm(v=>!v)} className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> Enter Result</button>}<label className="relative min-w-[220px] flex-1 sm:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Find a saved result…" className={inp+' pl-9'}/></label></div>
    {user.role==='admin' && <section className="mt-5 rounded-lg border border-amber-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-display text-xl font-semibold">Bulk report release</h3><p className="mt-1 text-sm text-slate-500">Actions apply to every class in the selected term and session, not just search results. Release includes verified reports only.</p></div>
        <div className="flex flex-wrap gap-3">
          <Field label="Term"><select value={bulkTerm} onChange={e=>setBulkTerm(e.target.value)} className={inp}>{termOptions.map((term:string)=><option key={term}>{term}</option>)}</select></Field>
          <Field label="School session"><select value={bulkSession} onChange={e=>setBulkSession(e.target.value)} className={inp}>{sessionOptions.map((session:string)=><option key={session}>{session}</option>)}</select></Field>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button disabled={!releaseCandidates.length} onClick={()=>bulkAct('release')} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"><ShieldCheck size={16}/> Release {releaseCandidates.length} verified</button>
        <button disabled={!withdrawCandidates.length} onClick={()=>bulkAct('withdraw')} className="inline-flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-900 disabled:cursor-not-allowed disabled:opacity-50"><X size={16}/> Withdraw {withdrawCandidates.length} released</button>
      </div>
    </section>}
    {canUpload && <section className="mt-5 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h3 className="font-display text-xl font-semibold">Bulk print student results</h3><p className="mt-1 text-sm text-slate-500">Choose a class, term and session to print every saved report for that group.</p></div>
        <div className="flex flex-wrap gap-3">
          <Field label="Class / Section"><select value={printClass} onChange={e=>setPrintClass(e.target.value)} className={inp}><option value="">Select a class</option>{printClassOptions.map(c=><option key={c}>{c}</option>)}</select></Field>
          <Field label="Term"><select value={printTerm} onChange={e=>setPrintTerm(e.target.value)} className={inp}>{termOptions.map((term:string)=><option key={term}>{term}</option>)}</select></Field>
          <Field label="School session"><select value={printSession} onChange={e=>setPrintSession(e.target.value)} className={inp}>{sessionOptions.map((session:string)=><option key={session}>{session}</option>)}</select></Field>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button disabled={!printResults.length} onClick={()=>setOpen(printResults)} className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"><Printer size={16}/> Print {printResults.length} {printResults.length===1?'result':'results'}</button>
        {printClass&&<p className="text-sm text-slate-500">{printResults.length?`${printResults.length} saved report(s) found for ${printClass}, ${printTerm} ${printSession}.`:`No saved reports for ${printClass}, ${printTerm} ${printSession}.`}</p>}
      </div>
    </section>}
    {showForm && canRecord && <ResultForm db={db} mutate={mutate} user={user} onDone={()=>{setShowForm(false); setMsg('Result saved. Verify and release it when ready.');}}/>}
    {canRecord && <SubjectScores db={db} mutate={mutate} user={user} onDone={(m:string)=>setMsg(m)}/>}
    <div className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto scrollbar-thin"><table className="w-full min-w-[760px] text-sm"><thead><tr className="bg-navy-900 text-left text-white"><th className="px-4 py-3">Student</th><th className="px-3 py-3">Class / Term</th><th className="px-3 py-3">Average</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Actions</th></tr></thead><tbody>
      {results.map((r:any)=>(<tr key={r.id} className="border-b border-slate-100"><td className="px-4 py-3"><b>{r.studentName}</b><p className="text-xs text-slate-400">{r.admissionNo}</p></td><td className="px-3 py-3">{r.className}{r.classArm||''}<p className="text-xs text-slate-400">{r.term} / {r.session}</p></td><td className="px-3 py-3 font-bold">{r.average}%</td><td className="px-3 py-3">{r.release?<span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">Released</span>:r.examApproval?<span className="rounded-full bg-brand-100 px-2.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-600/20">Verified</span>:<span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-600">Draft</span>}</td><td className="px-3 py-3"><div className="flex flex-wrap gap-1.5"><button onClick={()=>setOpen(r)} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:border-brand-600">Report</button>{canUpload && !r.examApproval && <button onClick={()=>act(r.id,'verify')} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:border-brand-600">Verify</button>}{canUpload && r.examApproval && !r.release && <button onClick={()=>act(r.id,'release')} className="rounded-md bg-brand-600 px-2.5 py-1.5 text-xs font-bold text-white">Release</button>}{canUpload && r.release && <button onClick={()=>act(r.id,'withdraw')} className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-800">Withdraw report</button>}{canUpload && <button onClick={()=>act(r.id,'delete')} className="rounded-md border border-red-200 px-2 py-1.5 text-red-600" aria-label="Delete result"><Trash2 size={14}/></button>}</div></td></tr>))}
      {results.length===0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No results match your search.</td></tr>}
    </tbody></table></div></div>
    {Array.isArray(open) ? <BulkReportCards results={open} signatures={db.signatures} studentPhotos={printPhotos} onClose={()=>setOpen(null)}/> : open && <ReportCard result={open} signatures={db.signatures} onClose={()=>setOpen(null)}/>}
  </div>;
}
function TeacherEnrollment({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const canApprove=user.role==='admin';
  const [form,setForm]=useState({name:'',phone:'',email:'',qualification:'',classes:[] as string[],subjects:[] as string[]});
  const [message,setMessage]=useState('');
  const [approvalId,setApprovalId]=useState('');
  const [username,setUsername]=useState('');
  const [password,setPassword]=useState('');
  const [approvalError,setApprovalError]=useState('');
  const [issuedCredentials,setIssuedCredentials]=useState<{name:string;username:string;password:string}|null>(null);
  const [approving,setApproving]=useState(false);
  const applications=db.teacherApplications||[];
  const availableSubjects=useMemo(()=>[...new Set(form.classes.flatMap(cls=>sectionFor(cls).subjects))],[form.classes]);

  const toggleClass=(cls:string)=>setForm(current=>{
    const classes=current.classes.includes(cls)?current.classes.filter(item=>item!==cls):[...current.classes,cls];
    const subjects=[...new Set(classes.flatMap(item=>sectionFor(item).subjects))];
    return {...current,classes,subjects:current.subjects.filter(subject=>subjects.includes(subject))};
  });
  const toggleSubject=(subject:string)=>setForm(current=>({...current,subjects:current.subjects.includes(subject)?current.subjects.filter(item=>item!==subject):[...current.subjects,subject]}));
  const submit=(event:any)=>{
    event.preventDefault();
    setMessage('');
    if(!form.name.trim()||!form.phone.trim()||!form.qualification.trim()){
      setMessage('Enter the teacher’s full name, phone number and qualification.');
      return;
    }
    if(!form.classes.length||!form.subjects.length){
      setMessage('Select at least one requested class and one subject.');
      return;
    }
    const application={id:uid('tapp'),...form,name:form.name.trim(),phone:form.phone.trim(),email:form.email.trim(),qualification:form.qualification.trim(),status:'Pending',submittedBy:user.name,submittedAt:new Date().toISOString()};
    mutate((draft:any)=>{ draft.teacherApplications=[application,...(draft.teacherApplications||[])]; });
    setForm({name:'',phone:'',email:'',qualification:'',classes:[],subjects:[]});
    setMessage('Teacher application added for Administrator review.');
  };
  const startApproval=(application:any)=>{
    const suggestedUsername=String(application.name||'teacher').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.+|\.+$/g,'');
    setApprovalId(application.id);
    setUsername(suggestedUsername);
    setPassword('');
    setApprovalError('');
    setIssuedCredentials(null);
  };
  const approve=async(application:any)=>{
    if(!canApprove||approving) return;
    const accountUsername=username.trim();
    if(!accountUsername||password.length<6){
      setApprovalError('Enter a username and a password with at least 6 characters.');
      return;
    }
    const currentApp=(db.teacherApplications||[]).find((item:any)=>item.id===application.id);
    if(!currentApp||currentApp.status!=='Pending'){
      setApprovalError('This application is no longer pending review.');
      setApprovalId('');
      return;
    }
    setApproving(true); setApprovalError('');
    try{
      const profile=await createAccount({ name:currentApp.name, username:accountUsername, password, role:'teacher' });
      mutate((draft:any)=>{
        const current=(draft.teacherApplications||[]).find((item:any)=>item.id===application.id);
        if(current){
          current.status='Approved';
          current.accountId=profile.id;
          current.approvedBy=user.name;
          current.approvedAt=new Date().toISOString();
        }
        const account={id:profile.id,name:profile.name,username:profile.username,role:'teacher',classes:current?.classes||currentApp.classes,subjects:current?.subjects||currentApp.subjects,phone:current?.phone||currentApp.phone,email:current?.email||currentApp.email,qualification:current?.qualification||currentApp.qualification,active:true};
        draft.accounts=[account,...(draft.accounts||[]).filter((item:any)=>item.id!==profile.id)];
      });
      setIssuedCredentials({name:currentApp.name,username:profile.username,password});
      setApprovalId('');
      setPassword('');
      setApprovalError('');
      setMessage('Teacher approved and sign-in account created.');
    }catch(e:any){
      setApprovalError(e instanceof Error?e.message:String(e));
    }finally{
      setApproving(false);
    }
  };
  const reject=(application:any)=>{
    if(!canApprove||!window.confirm(`Reject the teacher application for ${application.name}?`)) return;
    let rejected=false;
    mutate((draft:any)=>{
      const current=(draft.teacherApplications||[]).find((item:any)=>item.id===application.id);
      if(current?.status==='Pending'){
        current.status='Rejected';
        current.reviewedBy=user.name;
        current.reviewedAt=new Date().toISOString();
        rejected=true;
      }
    });
    setApprovalId('');
    setMessage(rejected?'Teacher application rejected.':'This application is no longer pending review.');
  };

  return <div className="animate-fadeUp">
    <ToolHeader icon={<UserPlus size={22}/>} title="Teacher Enrollment" desc="Administrator and Finance Officers can enter and review teacher applications. Only the Administrator can approve an application and create its sign-in account."/>
    {message&&<p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{message}</p>}
    {issuedCredentials&&canApprove&&<div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
      <p className="flex items-center gap-2 font-bold"><KeyRound size={16}/> Sign-in account created for {issuedCredentials.name}</p>
      <p className="mt-2">Username: <b className="font-mono">{issuedCredentials.username}</b></p>
      <p>Password: <b className="font-mono">{issuedCredentials.password}</b></p>
      <p className="mt-2 text-xs">Share these credentials directly with the teacher. This password is shown only for this approval.</p>
    </div>}
    <form onSubmit={submit} className="mt-5 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="font-display text-xl font-semibold">Enter a teacher application</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Teacher’s Full Name"><input value={form.name} onChange={event=>setForm(current=>({...current,name:event.target.value}))} placeholder="Full name" className={inp}/></Field>
        <Field label="Phone Number"><input type="tel" value={form.phone} onChange={event=>setForm(current=>({...current,phone:event.target.value}))} placeholder="Contact number" className={inp}/></Field>
        <Field label="Email (Optional)"><input type="email" value={form.email} onChange={event=>setForm(current=>({...current,email:event.target.value}))} placeholder="name@example.com" className={inp}/></Field>
        <Field label="Qualification"><input value={form.qualification} onChange={event=>setForm(current=>({...current,qualification:event.target.value}))} placeholder="e.g. NCE, B.Ed." className={inp}/></Field>
      </div>
      <div className="mt-5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-500">Requested Classes</p>
        <div className="flex flex-wrap gap-1.5">{CLASSES.map(cls=><button type="button" key={cls} onClick={()=>toggleClass(cls)} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${form.classes.includes(cls)?'bg-brand-600 text-white':'bg-slate-100 text-slate-600 hover:bg-brand-100'}`}>{cls}</button>)}</div>
      </div>
      {availableSubjects.length>0&&<div className="mt-5">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-500">Requested Subjects</p>
        <div className="flex flex-wrap gap-1.5">{availableSubjects.map(subject=><button type="button" key={subject} onClick={()=>toggleSubject(subject)} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${form.subjects.includes(subject)?'bg-brand-600 text-white':'bg-slate-100 text-slate-600 hover:bg-brand-100'}`}>{subject}</button>)}</div>
      </div>}
      <button className="mt-5 rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Save teacher application</button>
    </form>
    <section className="mt-7">
      <h2 className="font-display text-2xl font-semibold">Teacher Applications ({applications.length})</h2>
      {applications.length===0?<p className="mt-3 rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No teacher applications have been entered yet.</p>:<div className="mt-3 space-y-3">
        {applications.map((application:any)=><article key={application.id} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="font-bold">{application.name}</h3><p className="mt-1 text-sm text-slate-600">{application.phone}{application.email?` • ${application.email}`:''} • {application.qualification}</p><p className="mt-1 text-sm text-slate-500">Classes: {(application.classes||[]).join(', ')||'—'}</p><p className="text-sm text-slate-500">Subjects: {(application.subjects||[]).join(', ')||'—'}</p><p className="mt-1 text-xs text-slate-400">Entered by {application.submittedBy} • {new Date(application.submittedAt).toLocaleDateString('en-GB')}</p></div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${application.status==='Approved'?'bg-emerald-50 text-emerald-700':application.status==='Rejected'?'bg-red-50 text-red-700':'bg-amber-50 text-amber-800'}`}>{application.status}</span>
          </div>
          {application.status==='Pending'&&canApprove&&<div className="mt-4">
            {approvalId===application.id?<div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <p className="mb-3 flex items-center gap-2 font-bold"><KeyRound size={16}/> Approve and create teacher sign-in</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Username"><input value={username} onChange={event=>setUsername(event.target.value)} className={inp} autoComplete="off"/></Field>
                <Field label="Temporary Password"><input type="password" value={password} onChange={event=>setPassword(event.target.value)} className={inp} autoComplete="new-password"/></Field>
              </div>
              {approvalError&&<p className="mt-3 text-sm font-semibold text-red-700">{approvalError}</p>}
              <div className="mt-4 flex flex-wrap gap-2"><button onClick={()=>approve(application)} disabled={approving} className="rounded-md bg-brand-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">{approving?'Creating account…':'Approve & create account'}</button><button type="button" onClick={()=>{setApprovalId('');setApprovalError('');}} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold">Cancel</button></div>
            </div>:<div className="flex flex-wrap gap-2"><button onClick={()=>startApproval(application)} className="rounded-md bg-brand-600 px-4 py-2.5 text-sm font-bold text-white">Approve &amp; create sign-in</button><button onClick={()=>reject(application)} className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700">Reject application</button></div>}
          </div>}
          {application.status==='Approved'&&application.approvedBy&&<p className="mt-3 text-xs text-slate-400">Approved by {application.approvedBy} • A teacher sign-in account was created.</p>}
          {application.status==='Rejected'&&application.reviewedBy&&<p className="mt-3 text-xs text-slate-400">Reviewed by {application.reviewedBy}</p>}
        </article>)}
      </div>}
    </section>
  </div>;
}

function SubjectScores({db,mutate,user,onDone}:{db:any;mutate:any;user:SessionUser;onDone:(m:string)=>void}){
  const [cls,setCls]=useState(user.classes?.[0]||'Primary 4');
  const [subject,setSubject]=useState('Mathematics');
  const [term,setTerm]=useState('First Term'); const [session,setSession]=useState('2025/2026');
  const [grid,setGrid]=useState<Record<string,{ca1:string;ca2:string;exam:string}>>({});
  useEffect(()=>{ setGrid({}); },[cls,subject,term,session]);
  const subjectOptions=useMemo(()=>subjectsForUserClass(user,cls),[cls,user.role,user.subjects]);
  useEffect(()=>{ if(!subjectOptions.includes(subject)) setSubject(subjectOptions[0]||''); },[subjectOptions,subject]);
  const students=(db.roster||[]).filter((r:any)=>classMatchesStudent(r,cls)&&teacherHasClass(user,r));
  const existing=(adm:string)=>{ const res=(db.results||[]).find((r:any)=>r.admissionNo===adm&&r.term===term&&r.session===session); const row=res?.subjects?.find((s:any)=>s.subject===subject); return row?{ca1:String(row.ca1??''),ca2:String(row.ca2??''),exam:String(row.exam??'')}:{ca1:'',ca2:'',exam:''}; };
  const get=(adm:string)=>grid[adm]||existing(adm);
  const setCell=(adm:string,k:string,v:string)=>setGrid(g=>({...g,[adm]:{...get(adm),[k]:v}}));
  const save=(e:any)=>{ e.preventDefault(); propagateSave(); };
  const propagateSave=()=>{ let saved=0; mutate((d:any)=>{ students.forEach((stu:any)=>{ const c=get(stu.admissionNo); const ca1=Math.min(15,Math.max(0,Number(c.ca1)||0)), ca2=Math.min(15,Math.max(0,Number(c.ca2)||0)), exam=Math.min(70,Math.max(0,Number(c.exam)||0)); if(!ca1&&!ca2&&!exam) return; saved++; const total=ca1+ca2+exam; let res=(d.results||[]).find((r:any)=>r.admissionNo===stu.admissionNo&&r.term===term&&r.session===session); if(!res){ res={id:uid('res'),admissionNo:stu.admissionNo,studentName:stu.name,className:stu.className,classArm:stu.classArm||'',gender:stu.gender,position:'—',classSize:students.length,nextTermFees:7000,subjects:[],totalScore:0,average:0,term,session,termEnds:'',nextTermBegins:'',teacherComment:'',conduct:'Satisfactory',uploadedBy:user.name,uploadedAt:new Date().toISOString()}; d.results=[res,...(d.results||[])]; } const idx=res.subjects.findIndex((s:any)=>s.subject===subject); const row={subject,arabic:res.subjects[idx]?.arabic||'',ca1,ca2,exam,total}; if(idx>-1) res.subjects[idx]=row; else res.subjects=[...res.subjects,row]; const calc=calcSubjects(res.subjects); res.subjects=calc.subs; res.totalScore=calc.totalScore; res.average=calc.average; res.className=stu.className; res.classArm=stu.classArm||''; if(res.release) delete res.release; }); recalculateSectionRankings(d,term,session); }); onDone(saved?`Saved ${subject} scores (1st C.A., 2nd C.A. & Exam) for ${saved} student(s) in ${cls}.`:'Enter at least one score before saving.'); };
  const cellInp='w-[74px] rounded-md border border-slate-300 px-2 py-1.5 text-center';
  return <form onSubmit={save} className="mt-4 rounded-lg border border-brand-600/25 bg-white p-5 shadow-sm sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-xl font-semibold">Record Scores — {subject}</h3><p className="mt-1 text-sm text-slate-500">Enter each student’s <b>1st C.A.</b> (15), <b>2nd C.A.</b> (15) and <b>Exam</b> (70) score for this subject. Scores are saved onto the student’s {term} result{user.classes?.length?` • Your classes: ${user.classes.join(', ')}`:''}.</p></div></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-4">
      <Field label="Class / Section"><select value={cls} onChange={e=>setCls(e.target.value)} className={inp}>{classesForUser(user,db.roster).map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Subject"><select value={subject} onChange={e=>setSubject(e.target.value)} className={inp} disabled={!subjectOptions.length}>{subjectOptions.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Term"><select value={term} onChange={e=>setTerm(e.target.value)} className={inp}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Session"><select value={session} onChange={e=>setSession(e.target.value)} className={inp}>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></Field>
    </div>
    {!subjectOptions.length ? <p className="mt-4 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-800">No subjects are assigned to your account for {cls}. Ask the Administrator to update your account access.</p> : students.length===0 ? <p className="mt-4 rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-500">No students on the register for {cls} yet.</p> : <div className="mt-4 overflow-x-auto scrollbar-thin"><table className="w-full min-w-[620px] text-sm"><thead><tr className="bg-navy-900 text-left text-white"><th className="px-3 py-2.5">Student</th><th className="px-3 py-2.5">Adm. No.</th><th className="px-3 py-2.5 text-center">1st C.A. /15</th><th className="px-3 py-2.5 text-center">2nd C.A. /15</th><th className="px-3 py-2.5 text-center">Exam /70</th><th className="px-3 py-2.5 text-center">Total /100</th></tr></thead><tbody>
      {students.map((stu:any)=>{ const c=get(stu.admissionNo); const total=(Number(c.ca1)||0)+(Number(c.ca2)||0)+(Number(c.exam)||0); return <tr key={stu.admissionNo} className="border-b border-slate-100"><td className="px-3 py-2"><span className="flex items-center gap-2 font-semibold"><Avatar name={stu.name} photo={(db.accounts||[]).find((a:any)=>a.admissionNo===stu.admissionNo)?.photo} size={28} role="student"/>{stu.name}</span></td><td className="px-3 py-2 text-slate-500">{stu.admissionNo}</td>{(['ca1','ca2','exam'] as const).map(k=>(<td key={k} className="px-3 py-2 text-center"><input type="number" min="0" max={k==='exam'?70:15} value={c[k]} onChange={e=>setCell(stu.admissionNo,k,e.target.value)} placeholder="—" className={cellInp} aria-label={`${stu.name} ${k==='ca1'?'1st C.A.':k==='ca2'?'2nd C.A.':'Exam'}`}/></td>))}<td className="px-3 py-2 text-center font-bold">{total||'—'}</td></tr>; })}
    </tbody></table></div>}
    <button className="mt-4 rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Save {subject} scores</button>
  </form>;
}
function ResultForm({db,mutate,user,onDone}:{db:any;mutate:any;user:SessionUser;onDone:()=>void}){
  const roster=db.roster||[];
  const selectableRoster=roster.filter((r:any)=>teacherHasClass(user,r));
  const [sel,setSel]=useState(selectableRoster[0]?.admissionNo||'');
  const stu=selectableRoster.find((r:any)=>r.admissionNo===sel);
  const [term,setTerm]=useState('First Term'); const [session,setSession]=useState('2025/2026');
  const [meta,setMeta]=useState({position:'',classSize:'30',nextTermFees:'7000',termEnds:'2025-12-12',nextTermBegins:'2026-01-12',teacherComment:'Takes part in lessons. Regular revision will help build confidence.',conduct:'Satisfactory'});
  const [subjects,setSubjects]=useState<any[]>(()=>subjectsForUserClass(user,getClassLabel(selectableRoster[0]||{className:'Primary 4'})).map(s=>({subject:s,ca1:'',ca2:'',exam:''})));
  const applyStudent=(adm:string)=>{ setSel(adm); const r=selectableRoster.find((x:any)=>x.admissionNo===adm); if(r) setSubjects(subjectsForUserClass(user,getClassLabel(r)).map(s=>({subject:s,ca1:'',ca2:'',exam:''}))); };
  const setSub=(i:number,k:string,v:string)=>setSubjects(ss=>ss.map((s,j)=>j===i?{...s,[k]:v}:s));
  const save=(e:any)=>{ e.preventDefault(); if(!stu) return; const allowed=subjectsForUserClass(user,getClassLabel(stu)); const submitted=user.role==='teacher'?subjects.filter((s:any)=>allowed.includes(s.subject)):subjects; const {subs,totalScore,average}=calcSubjects(submitted); const sectionRoster=(roster||[]).filter((r:any)=>classMatchesStudent(r,getClassLabel(stu))); const entry={id:uid('res'),admissionNo:stu.admissionNo,studentName:stu.name,className:getBaseClassName(stu.className),classArm:stu.classArm||'',gender:stu.gender,position:'—',classSize:sectionRoster.length,nextTermFees:Number(meta.nextTermFees)||0,subjects:subs,totalScore,average,term,session,termEnds:meta.termEnds,nextTermBegins:meta.nextTermBegins,teacherComment:meta.teacherComment,conduct:meta.conduct,uploadedBy:user.name,uploadedAt:new Date().toISOString()}; mutate((d:any)=>{ d.results=[entry,...(d.results||[])]; recalculateSectionRankings(d,term,session); }); onDone(); };
  const m=(k:string)=>(e:any)=>setMeta(s=>({...s,[k]:e.target.value}));
  return <form onSubmit={save} className="animate-pop mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
    <h3 className="font-display text-xl font-semibold">Enter a new result</h3>
    <div className="mt-4 grid gap-4 sm:grid-cols-3">
      <Field label="Student"><select value={sel} onChange={e=>applyStudent(e.target.value)} className={inp}>{selectableRoster.map((r:any)=><option key={r.admissionNo} value={r.admissionNo}>{r.name} — {getClassLabel(r)}</option>)}</select></Field>
      <Field label="Term"><select value={term} onChange={e=>setTerm(e.target.value)} className={inp}>{TERMS.map(t=><option key={t}>{t}</option>)}</select></Field>
      <Field label="Session"><select value={session} onChange={e=>setSession(e.target.value)} className={inp}>{SESSIONS.map(t=><option key={t}>{t}</option>)}</select></Field>
      <Field label="Position"><input value="Calculated automatically" disabled className={inp}/></Field>
      <Field label="Section"><input value={getClassLabel(stu)} disabled className={inp}/></Field>
      <Field label="Next term fees (₦)"><input type="number" value={meta.nextTermFees} onChange={m('nextTermFees')} className={inp}/></Field>
      <Field label="Term ends"><input type="date" value={meta.termEnds} onChange={m('termEnds')} className={inp}/></Field>
      <Field label="Next term begins"><input type="date" value={meta.nextTermBegins} onChange={m('nextTermBegins')} className={inp}/></Field>
      <Field label="Conduct"><select value={meta.conduct} onChange={m('conduct')} className={inp}><option>Excellent</option><option>Very Good</option><option>Satisfactory</option><option>Fair</option><option>Poor</option></select></Field>
    </div>
    <div className="mt-4"><Field label="Teacher’s comment"><textarea value={meta.teacherComment} onChange={m('teacherComment')} rows={2} className={inp}/></Field></div>
    <div className="mt-5 overflow-x-auto scrollbar-thin"><table className="w-full min-w-[560px] text-sm"><thead><tr className="text-left text-slate-500"><th className="px-2 py-2">Subject</th><th className="px-2 py-2">C.A.1 /15</th><th className="px-2 py-2">C.A.2 /15</th><th className="px-2 py-2">Exam /70</th><th className="px-2 py-2">Total</th><th/></tr></thead><tbody>
      {subjects.map((s:any,i:number)=>(<tr key={i} className="border-t border-slate-100"><td className="px-2 py-1.5 font-medium">{s.subject}</td>{['ca1','ca2','exam'].map(k=>(<td key={k} className="px-2 py-1.5"><input type="number" min="0" max={k==='exam'?70:15} value={s[k]} onChange={e=>setSub(i,k,e.target.value)} className="w-20 rounded-md border border-slate-300 px-2 py-1.5"/></td>))}<td className="px-2 py-1.5 font-bold">{(Number(s.ca1)||0)+(Number(s.ca2)||0)+(Number(s.exam)||0)}</td><td className="px-2 py-1.5"><button type="button" onClick={()=>setSubjects(ss=>ss.filter((_,j)=>j!==i))} className="text-red-500"><Trash2 size={15}/></button></td></tr>))}
    </tbody></table></div>
    {user.role!=='teacher'&&<button type="button" onClick={()=>setSubjects(ss=>[...ss,{subject:'New Subject',ca1:'',ca2:'',exam:''}])} className="mt-2 text-sm font-bold text-brand-700 underline">+ Add subject row</button>}
    <div className="mt-5 flex flex-wrap gap-3"><button className="rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Save result</button><p className="self-center text-sm text-slate-500">Saved as a draft — verify, then release for the student to see.</p></div>
  </form>;
}

function Spreadsheet({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const [cls,setCls]=useState(()=>getClassOptions(db.roster)[0]||'Primary 4'); const [term,setTerm]=useState('First Term'); const [session,setSession]=useState('2025/2026'); const [msg,setMsg]=useState('');
  const subjects=sectionFor(getBaseClassName(cls)).subjects;
  const students=(db.roster||[]).filter((r:any)=>classMatchesStudent(r,cls));
  const [grid,setGrid]=useState<Record<string,any[]>>({});
  const keyFor=(adm:string)=>adm;
  const getRow=(adm:string,i:number)=>{ const g=grid[keyFor(adm)]; if(g && g[i]) return g[i]; const res=(db.results||[]).find((r:any)=>r.admissionNo===adm&&r.term===term&&r.session===session); const normS=(v:string)=>String(v||'').replace(/[’‘`]/g,"'").trim().toLowerCase(); const s=res?.subjects?.find((x:any)=>normS(x.subject)===normS(subjects[i])); return s?{ca1:s.ca1,ca2:s.ca2,exam:s.exam}:{ca1:'',ca2:'',exam:''}; };
  const setCell=(adm:string,i:number,k:string,v:string)=>{ setGrid(g=>{ const cur=g[keyFor(adm)]?[...g[keyFor(adm)]]:subjects.map((_:any,j:number)=>getRow(adm,j)); cur[i]={...cur[i],[k]:v}; return {...g,[keyFor(adm)]:cur}; }); };
  const rowTotal=(adm:string)=>subjects.reduce((a:any,_:any,i:number)=>{ const c=getRow(adm,i); return a+(Number(c.ca1)||0)+(Number(c.ca2)||0)+(Number(c.exam)||0); },0);
  const rowAverage=(adm:string)=>{ const tt=rowTotal(adm); return subjects.length?+(tt/subjects.length).toFixed(1):0; };
  const positions=useMemo(()=>{ const totals=students.map((stu:any)=>({adm:stu.admissionNo,total:rowTotal(stu.admissionNo)})).sort((a:any,b:any)=>b.total-a.total); const map:Record<string,string>={}; totals.forEach((x:any,index:number)=>{ map[x.adm]=ordinal(index+1); }); return map; },[grid,cls,term,session,students.length]); // eslint-disable-line
  const saveAll=()=>{ const rowsByAdm:Record<string,any[]>={}; students.forEach((stu:any)=>{ rowsByAdm[stu.admissionNo]=subjects.map((s:string,i:number)=>{ const c=getRow(stu.admissionNo,i); return {subject:s,ca1:Number(c.ca1)||0,ca2:Number(c.ca2)||0,exam:Number(c.exam)||0,total:(Number(c.ca1)||0)+(Number(c.ca2)||0)+(Number(c.exam)||0)}; }); }); const totals=students.map((stu:any)=>({adm:stu.admissionNo,total:Object.entries(rowsByAdm).find(([adm])=>adm===stu.admissionNo)?.[1].reduce((a:number,x:any)=>a+x.total,0)||0})).sort((a:any,b:any)=>b.total-a.total); const posOf=(adm:string)=>ordinal(totals.findIndex((x:any)=>x.adm===adm)+1);
    mutate((d:any)=>{ students.forEach((stu:any)=>{ const row=rowsByAdm[stu.admissionNo]; if(!row.some((x:any)=>x.total>0)) return; const {subs,totalScore,average}=calcSubjects(row); const ex=(d.results||[]).find((r:any)=>r.admissionNo===stu.admissionNo&&r.term===term&&r.session===session); if(ex){ ex.subjects=subs; ex.totalScore=totalScore; ex.average=average; ex.className=stu.className; ex.classArm=stu.classArm||''; ex.position=posOf(stu.admissionNo); ex.classSize=students.length; } else d.results=[{id:uid('res'),admissionNo:stu.admissionNo,studentName:stu.name,className:stu.className,classArm:stu.classArm||'',gender:stu.gender,position:posOf(stu.admissionNo),classSize:students.length,nextTermFees:7000,subjects:subs,totalScore,average,term,session,termEnds:'',nextTermBegins:'',teacherComment:'',conduct:'Satisfactory',uploadedBy:user.name,uploadedAt:new Date().toISOString()},...(d.results||[])]; }); recalculateSectionRankings(d,term,session); }); setMsg('All marks saved for '+cls+', '+term+' '+session+' — totals, averages and section positions updated.'); };
  const exportCsv=()=>{ const head=['Student Name','Adm No',...subjects.flatMap((s:string)=>[s+' 1st C.A',s+' 2nd C.A',s+' Exam']),'Total','Average','Position']; const lines=students.map((stu:any)=>{ const tt=rowTotal(stu.admissionNo); return [stu.name,stu.admissionNo,...subjects.flatMap((_:any,i:number)=>{const c=getRow(stu.admissionNo,i); return [c.ca1,c.ca2,c.exam];}),tt||'',tt?rowAverage(stu.admissionNo):'',positions[stu.admissionNo]||'']; }); const csv=[head,...lines].map((r:any)=>r.map((x:any)=>`"${String(x??'').replace(/"/g,'""')}"`).join(',')).join('\n'); const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})); const a=document.createElement('a'); a.href=url; a.download=`YARA-${cls.replace(/\s/g,'-')}-${term.replace(/\s/g,'-')}-${session.replace('/','-')}-marks.csv`; a.click(); URL.revokeObjectURL(url); };
  return <div className="animate-fadeUp">
    <ToolHeader icon={<TableIcon size={22}/>} title="Marks Spreadsheet" desc="Administrator view — enter 1st C.A., 2nd C.A. and Exam marks per student. Totals, averages and positions calculate automatically."/>
    {msg && <p className="mt-4 flex items-center gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16}/>{msg}</p>}
    <div className="mt-5 flex flex-wrap items-end gap-3">
      <Field label="Class / Section"><select value={cls} onChange={e=>{setCls(e.target.value); setGrid({});}} className={inp+' w-44'}>{getClassOptions(db.roster).map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Term"><select value={term} onChange={e=>{setTerm(e.target.value); setGrid({});}} className={inp+' w-40'}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Session"><select value={session} onChange={e=>{setSession(e.target.value); setGrid({});}} className={inp+' w-36'}>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <button onClick={saveAll} className="rounded-md bg-navy-900 px-4 py-2.5 font-bold text-white">Save All Marks</button>
      <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2.5 font-bold"><Download size={16}/> Export CSV</button>
    </div>
    {students.length===0 ? <p className="mt-5 rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No students on the register for {cls} yet. Approve an application for this class in the Admissions Desk, and they will appear here.</p> :
    <div className="mt-5 overflow-auto rounded-lg border border-slate-200 bg-white shadow-sm scrollbar-thin" style={{maxHeight:'62vh'}}>
      <table className="text-[13px]"><thead className="sticky top-0 z-10"><tr className="bg-navy-900 text-white"><th className="sticky left-0 z-20 bg-navy-900 px-3 py-2.5 text-left">Student Name</th><th className="bg-navy-900 px-3 py-2.5 text-left">Adm No</th>{subjects.map(s=><th key={s} colSpan={3} className="border-l border-white/15 px-2 py-2.5 text-center">{s}</th>)}<th className="bg-navy-900 px-3 py-2.5">Total</th><th className="bg-navy-900 px-3 py-2.5">Average</th><th className="bg-navy-900 px-3 py-2.5">Position</th></tr><tr className="bg-navy-700 text-white">{['',''].map((_,i)=><th key={i} className={i===0?'sticky left-0 bg-navy-700':''}/>)} 
      {subjects.map(s=>(['1st C.A','2nd C.A','Exam'].map(k=><th key={s+k} className="border-l border-white/10 px-1 py-1.5 text-center text-[11px] font-semibold">{k}</th>)))}<th className="bg-navy-700"/><th className="bg-navy-700"/><th className="bg-navy-700"/></tr></thead>
      <tbody>{students.map((stu:any)=>(<tr key={stu.admissionNo} className="border-b border-slate-100"><td className="sticky left-0 bg-white px-3 py-2 font-semibold whitespace-nowrap">{stu.name}</td><td className="px-3 py-2 whitespace-nowrap">{stu.admissionNo}</td>{subjects.map((_:any,i:number)=>(['ca1','ca2','exam'].map(k=>(<td key={k} className="border-l border-slate-100 px-1 py-1"><input type="number" min="0" max={k==='exam'?70:15} value={getRow(stu.admissionNo,i)[k]} onChange={e=>setCell(stu.admissionNo,i,k,e.target.value)} className="w-[52px] rounded border border-slate-200 px-1.5 py-1 text-center"/></td>))))}<td className="px-3 py-2 text-center font-bold">{rowTotal(stu.admissionNo)||''}</td><td className="px-3 py-2 text-center font-bold">{rowTotal(stu.admissionNo)?rowAverage(stu.admissionNo):''}</td><td className="px-3 py-2 text-center font-bold text-brand-700">{positions[stu.admissionNo]||''}</td></tr>))}</tbody></table>
    </div>}
    <p className="mt-3 text-sm text-slate-500">Tip: Administrator can view all classes. Enter 1st C.A. (/15), 2nd C.A. (/15) and Exam (/70) marks — Total, Average and Position update automatically. Click Save All to publish.</p>
  </div>;
}

function Attendance({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const [cls,setCls]=useState(user.classes?.[0]||'Primary 4'); const [date,setDate]=useState(new Date().toISOString().slice(0,10)); const [term,setTerm]=useState('First Term'); const [session,setSession]=useState('2025/2026');
  const [rows,setRows]=useState<{name:string;status:string}[]>([]); const [newName,setNewName]=useState(''); const [msg,setMsg]=useState('');
  const load=(mode:string)=>{ let names:string[]=[]; if(mode==='roster'){ names=(db.roster||[]).filter((r:any)=>classMatchesStudent(r,cls)).map((r:any)=>r.name); } else { const last=[...(db.attendance||[])].reverse().find((a:any)=>a.className===cls||classMatchesStudent({className:a.className,classArm:a.classArm},cls)); names=last?last.entries.map((e:any)=>e.studentName):[]; } if(!names.length){ setMsg('No list found for '+cls+(mode==='last'?' in previous records.':' on the register.')); return; } const prev=mode==='last'?[...(db.attendance||[])].reverse().find((a:any)=>a.className===cls||classMatchesStudent({className:a.className,classArm:a.classArm},cls)):null; setRows(names.map(n=>({name:n,status:prev?.entries.find((e:any)=>e.studentName===n)?.status||'Present'}))); setMsg(''); };
  const save=()=>{ if(!rows.length){ setMsg('Load a class list first.'); return; } mutate((d:any)=>{ d.attendance=[{id:uid('a'),date,className:cls,term,session,markedBy:user.name,markedAt:new Date().toISOString(),entries:rows.map(r=>({studentName:r.name,status:r.status}))},...(d.attendance||[])]; }); setMsg('Attendance saved for '+cls+' on '+date+'.'); };
  return <div className="animate-fadeUp">
    <ToolHeader icon={<ClipboardCheck size={22}/>} title="Mark Attendance" desc="Record attendance or reuse a class list from a previous record."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    <div className="mt-5 grid gap-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
      <Field label="Class / Section"><select value={cls} onChange={e=>setCls(e.target.value)} className={inp}>{getClassOptions(db.roster).map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Date"><input type="date" value={date} onChange={e=>setDate(e.target.value)} className={inp}/></Field>
      <Field label="Term"><select value={term} onChange={e=>setTerm(e.target.value)} className={inp}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Session"><select value={session} onChange={e=>setSession(e.target.value)} className={inp}>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></Field>
    </div>
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap gap-2"><button onClick={()=>load('roster')} className="rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white">Load class roster</button><button onClick={()=>load('last')} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold">Load last class list</button></div>
      <div className="mt-4 flex gap-2"><input value={newName} onChange={e=>setNewName(e.target.value)} placeholder="Add a student name" className={inp} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault(); if(newName.trim()){setRows(r=>[...r,{name:newName.trim(),status:'Present'}]); setNewName('');}}}}/><button onClick={()=>{if(newName.trim()){setRows(r=>[...r,{name:newName.trim(),status:'Present'}]); setNewName('');}}} className="shrink-0 rounded-md border border-slate-300 px-4 font-bold">Add Student</button></div>
      {rows.length>0 && <div className="mt-4 divide-y divide-slate-100">{rows.map((r,i)=>(<div key={i} className="flex flex-wrap items-center gap-3 py-2.5"><span className="w-7 text-sm text-slate-400">{i+1}</span><span className="min-w-[160px] flex-1 font-semibold">{r.name}</span><div className="flex overflow-hidden rounded-md border border-slate-300">{['Present','Absent','Late'].map(s=>(<button key={s} onClick={()=>setRows(rs=>rs.map((x,j)=>j===i?{...x,status:s}:x))} className={`px-3.5 py-1.5 text-[13px] font-bold ${r.status===s?(s==='Present'?'bg-emerald-600 text-white':s==='Absent'?'bg-red-600 text-white':'bg-amber-500 text-white'):'bg-white text-slate-600'}`}>{s}</button>))}</div><button onClick={()=>setRows(rs=>rs.filter((_,j)=>j!==i))} className="text-red-500" aria-label="Remove"><X size={16}/></button></div>))}
      <button onClick={save} className="mt-4 rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Save Attendance</button></div>}
      {rows.length===0 && <p className="mt-4 text-sm text-slate-500">Student List will appear here after you load the roster.</p>}
    </div>
    <h3 className="mt-8 font-display text-2xl font-semibold">Attendance Records ({(db.attendance||[]).length})</h3>
    <div className="mt-3 grid gap-3 md:grid-cols-2">{(db.attendance||[]).map((a:any)=>(<div key={a.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"><div className="flex items-start justify-between gap-2"><div><p className="font-bold">{a.className} • {a.date}</p><p className="text-xs text-slate-400">{a.term}, {a.session} • Marked by {a.markedBy}</p></div><button onClick={()=>mutate((d:any)=>{d.attendance=d.attendance.filter((x:any)=>x.id!==a.id);})} className="text-red-500"><Trash2 size={16}/></button></div><p className="mt-1 text-sm font-semibold text-brand-700">{a.entries.filter((e:any)=>e.status==='Present').length}/{a.entries.length} present</p><p className="mt-1 text-sm text-slate-500">{a.entries.map((e:any)=>`${e.studentName}: ${e.status}`).join(' • ')}</p></div>))}</div>
  </div>;
}

function Papers({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const canPublish=user.role==='admin'||user.role==='exam-officer';
  const [show,setShow]=useState(false); const [msg,setMsg]=useState(''); const [editingId,setEditingId]=useState<string|null>(null); const [printingPaper,setPrintingPaper]=useState<any>(null);
  const [f,setF]=useState({title:'',subject:'Mathematics',className:'Primary 4',kind:'Exam',term:'First Term',session:'2025/2026',duration:15,instructions:'Select one answer for each question.'});
  const [qs,setQs]=useState<any[]>([{prompt:'',options:['','','',''],correct:0}]);
  const [imgs,setImgs]=useState<string[]>([]); const [notes,setNotes]=useState(''); const [showSketch,setShowSketch]=useState(false); const [zoom,setZoom]=useState(100);
  const set=(k:string,v:any)=>setF(s=>({...s,[k]:v}));
  const resetEditor=()=>{ setEditingId(null); setF({title:'',subject:'Mathematics',className:'Primary 4',kind:'Exam',term:'First Term',session:'2025/2026',duration:15,instructions:'Select one answer for each question.'}); setQs([{prompt:'',options:['','','',''],correct:0}]); setImgs([]); setNotes(''); setShowSketch(false); };
  const editPaper=(paper:any)=>{
    setPrintingPaper(null);
    setEditingId(paper.id);
    setF({title:paper.title||'',subject:paper.subject||'Mathematics',className:paper.className||'Primary 4',kind:paper.kind||'Exam',term:paper.term||'First Term',session:paper.session||'2025/2026',duration:Number(paper.duration)||15,instructions:paper.instructions||''});
    setQs(Array.isArray(paper.questions)&&paper.questions.length?paper.questions.map((q:any)=>({...q,options:Array.isArray(q.options)?[...q.options]:['','','','']})):[{prompt:'',options:['','','',''],correct:0}]);
    setImgs(Array.isArray(paper.images)?paper.images:[]);
    setNotes(typeof paper.notes==='string'?paper.notes:'');
    setShowSketch(false);
    setShow(true);
    setMsg('');
  };
  const save=(status:string)=>{
    const previous=editingId?(db.assessments||[]).find((paper:any)=>paper.id===editingId):null;
    if(editingId&&!previous){ setMsg('This saved paper could not be found. Refresh and try again.'); return; }
    const questions=qs.filter(q=>q.prompt.trim()).map((q,i)=>({id:q.id||uid('q'+i),prompt:q.prompt,options:q.options.filter((o:string)=>o.trim()!==''||true),correct:q.correct}));
    if(!f.title.trim()||questions.length===0){ setMsg('Add a paper title and at least one question.'); return; }
    const savedStatus=status==='Published'&&!canPublish?'Submitted':status;
    const paper={id:editingId||uid('paper'),...f,duration:Number(f.duration)||15,images:imgs,notes,status:savedStatus,author:previous?.author||user.name,authorId:previous?.authorId||user.id,reviewer:savedStatus==='Published'&&canPublish?user.name:'',questions};
    mutate((d:any)=>{
      if(editingId) d.assessments=(d.assessments||[]).map((current:any)=>current.id===editingId?{...current,...paper}:current);
      else d.assessments=[paper,...(d.assessments||[])];
    });
    setShow(false);
    setMsg(savedStatus==='Published'?'Paper published to '+f.className+'.':'Paper saved as '+savedStatus.toLowerCase()+'.');
    resetEditor();
  };
  const act=(id:string,kind:string)=>{
    mutate((d:any)=>{ const p=(d.assessments||[]).find((x:any)=>x.id===id); if(p&&kind==='publish'){p.status='Published'; p.reviewer=user.name;} if(p&&kind==='unpublish'){p.status='Draft';p.reviewer='';} if(kind==='delete')d.assessments=(d.assessments||[]).filter((x:any)=>x.id!==id); });
    setMsg(kind==='publish'?'Paper published.':kind==='unpublish'?'Paper returned to draft.':'Paper deleted.');
  };
  const printSavedPaper=(paper:any)=>{ setShow(false); setEditingId(null); setPrintingPaper(paper); };
  const fmtCmd=(cmd:string,val?:string)=>{ document.execCommand(cmd,false,val); };
  const addPhotos=(files:FileList|null)=>{ if(!files) return; Array.from(files).forEach(file=>{ const r=new FileReader(); r.onload=()=>setImgs(prev=>[...prev,String(r.result)]); r.readAsDataURL(file); }); };
  const insertTable=()=>{ const el=document.getElementById('word-notes'); if(el){ el.focus(); fmtCmd('insertHTML','<table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%"><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td><td>&nbsp;</td></tr></table><p><br></p>'); } };
  const wordCount=useMemo(()=>{ const txt=[f.title,f.instructions,notes,...qs.flatMap((q:any)=>[q.prompt,...q.options])].join(' '); return txt.trim()?txt.trim().split(/\s+/).length:0; },[f.title,f.instructions,notes,qs]);
  return <div className="animate-fadeUp">
    <ToolHeader icon={<FileText size={22}/>} title="Exam Papers" desc="Type exam questions in the Word-style editor with the school header, submit papers for review and publish them to the assigned class. Students do not take exams on the website."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    <button onClick={()=>{ if(show){setShow(false);resetEditor();}else{resetEditor();setShow(true);} }} className="mt-5 inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> {show?'Close Editor':'Create Paper'}</button>
    {show && <div key={editingId||'new-paper'} className="animate-pop mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Paper Title"><input value={f.title} onChange={e=>set('title',e.target.value)} placeholder="e.g. Number Skills" className={inp}/></Field>
        <Field label="Subject"><input value={f.subject} onChange={e=>set('subject',e.target.value)} className={inp}/></Field>
        <Field label="Class"><select value={f.className} onChange={e=>set('className',e.target.value)} className={inp}>{CLASSES.map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="Kind"><select value={f.kind} onChange={e=>set('kind',e.target.value)} className={inp}><option>Exam</option><option>C.A.</option><option>Test</option><option>Assignment</option></select></Field>
        <Field label="Term"><select value={f.term} onChange={e=>set('term',e.target.value)} className={inp}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="Duration (minutes)"><input type="number" value={f.duration} onChange={e=>set('duration',e.target.value)} className={inp}/></Field>
      </div>
      <div className="mt-4"><Field label="Instructions"><input value={f.instructions} onChange={e=>set('instructions',e.target.value)} className={inp}/></Field></div>
      <div className="mt-6">
        <div className="no-print rounded-t-lg border border-slate-300 bg-[#f3f2f1] shadow-sm">
          <div className="flex items-center gap-1 border-b border-slate-300 bg-[#185abd] px-3 py-1.5 text-[13px] font-semibold text-white">
            <span className="rounded bg-white/20 px-3 py-1">Home</span><span className="px-3 py-1 text-white/75">Insert</span><span className="px-3 py-1 text-white/75">Design</span><span className="px-3 py-1 text-white/75">Layout</span>
            <span className="ml-auto hidden items-center gap-2 text-xs font-normal text-white/85 sm:flex">Exam Paper — {f.title||'Untitled'} &nbsp;•&nbsp; Yerima Ahmadu Royal Academy</span>
          </div>
          <div className="flex overflow-x-auto scrollbar-thin">
            <div className="flex items-start gap-1 border-r border-slate-300 px-3 py-2">
              <select aria-label="Font" onChange={e=>fmtCmd('fontName',e.target.value)} className="h-8 rounded border border-slate-300 bg-white px-1.5 text-[13px]" defaultValue="Calibri"><option>Calibri</option><option>Arial</option><option>Times New Roman</option><option>Georgia</option><option>Courier New</option></select>
              <select aria-label="Font size" onChange={e=>fmtCmd('fontSize',e.target.value)} className="h-8 w-[62px] rounded border border-slate-300 bg-white px-1.5 text-[13px]" defaultValue="4"><option value="2">8</option><option value="3">11</option><option value="4">14</option><option value="5">18</option><option value="6">24</option><option value="7">32</option></select>
              {([['bold','B','font-bold','Bold'],['italic','I','italic','Italic'],['underline','U','underline','Underline'],['strikeThrough','S','line-through','Strikethrough']] as const).map(([cmd,label,cls,title])=>(<button key={cmd} type="button" title={title} aria-label={title} onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd(cmd)} className={`grid h-8 w-8 shrink-0 place-items-center rounded text-[15px] hover:bg-slate-200 ${cls}`}>{label}</button>))}
              <label className="flex h-8 items-center gap-1 px-1 text-[11px] font-semibold text-slate-600" title="Font colour">A<input type="color" aria-label="Font colour" defaultValue="#0e2240" onChange={e=>fmtCmd('foreColor',e.target.value)} className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-white p-0.5"/></label>
              <label className="flex h-8 items-center gap-1 px-1 text-[11px] font-semibold text-slate-600" title="Highlight">HL<input type="color" aria-label="Text highlight" defaultValue="#fff3a6" onChange={e=>{ fmtCmd('hiliteColor',e.target.value); fmtCmd('backColor',e.target.value); }} className="h-6 w-7 cursor-pointer rounded border border-slate-300 bg-white p-0.5"/></label>
              <span className="self-center text-[9px] font-bold uppercase tracking-widest text-slate-400 [writing-mode:vertical-rl]">Font</span>
            </div>
            <div className="flex items-start gap-1 border-r border-slate-300 px-3 py-2">
              <button type="button" title="Heading" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('formatBlock','H3')} className="grid h-8 w-9 shrink-0 place-items-center rounded text-xs font-bold hover:bg-slate-200">H1</button>
              <button type="button" title="Align left" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('justifyLeft')} className="grid h-8 w-8 shrink-0 place-items-center rounded hover:bg-slate-200"><span className="block h-2.5 w-4 space-y-[3px]"><span className="block h-0.5 bg-slate-700"/><span className="block h-0.5 bg-slate-700"/><span className="block h-0.5 w-2.5 bg-slate-700"/></span></button>
              <button type="button" title="Align centre" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('justifyCenter')} className="grid h-8 w-8 shrink-0 place-items-center rounded hover:bg-slate-200"><span className="block h-2.5 w-4 space-y-[3px]"><span className="mx-auto block h-0.5 w-2.5 bg-slate-700"/><span className="block h-0.5 bg-slate-700"/><span className="mx-auto block h-0.5 w-2.5 bg-slate-700"/></span></button>
              <button type="button" title="Align right" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('justifyRight')} className="grid h-8 w-8 shrink-0 place-items-center rounded hover:bg-slate-200"><span className="block h-2.5 w-4 space-y-[3px]"><span className="block h-0.5 bg-slate-700"/><span className="block h-0.5 bg-slate-700"/><span className="ml-auto block h-0.5 w-2.5 bg-slate-700"/></span></button>
              <button type="button" title="Justify" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('justifyFull')} className="grid h-8 w-8 shrink-0 place-items-center rounded hover:bg-slate-200"><span className="block h-2.5 w-4 space-y-[3px]"><span className="block h-0.5 bg-slate-700"/><span className="block h-0.5 bg-slate-700"/><span className="block h-0.5 bg-slate-700"/></span></button>
              <button type="button" title="Bullet list" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('insertUnorderedList')} className="grid h-8 w-8 shrink-0 place-items-center rounded text-base font-bold hover:bg-slate-200">•</button>
              <button type="button" title="Numbered list" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('insertOrderedList')} className="grid h-8 w-9 shrink-0 place-items-center rounded text-xs font-bold hover:bg-slate-200">1.</button>
              <button type="button" title="Decrease indent" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('outdent')} className="grid h-8 w-8 shrink-0 place-items-center rounded text-sm hover:bg-slate-200">⇤</button>
              <button type="button" title="Increase indent" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('indent')} className="grid h-8 w-8 shrink-0 place-items-center rounded text-sm hover:bg-slate-200">⇥</button>
              <span className="self-center text-[9px] font-bold uppercase tracking-widest text-slate-400 [writing-mode:vertical-rl]">Paragraph</span>
            </div>
            <div className="flex items-start gap-1 px-3 py-2">
              <label className="grid h-8 cursor-pointer place-items-center rounded px-2.5 text-[13px] font-semibold hover:bg-slate-200" title="Insert photo">🖼 Photo<input type="file" accept="image/*" multiple className="hidden" aria-label="Insert photo" onChange={e=>addPhotos(e.target.files)}/></label>
              <button type="button" title="Sketch / draw a diagram" onClick={()=>setShowSketch(v=>!v)} className={`grid h-8 place-items-center rounded px-2.5 text-[13px] font-semibold hover:bg-slate-200 ${showSketch?'bg-brand-100 text-brand-700':''}`}>✎ Sketch</button>
              <button type="button" title="Insert table in the free-typing area" onMouseDown={e=>e.preventDefault()} onClick={insertTable} className="grid h-8 place-items-center rounded px-2.5 text-[13px] font-semibold hover:bg-slate-200">▦ Table</button>
              <button type="button" title="Horizontal line" onMouseDown={e=>e.preventDefault()} onClick={()=>fmtCmd('insertHTML','<hr/><p><br></p>')} className="grid h-8 place-items-center rounded px-2.5 text-[13px] font-semibold hover:bg-slate-200">― Line</button>
              <button type="button" onClick={()=>window.print()} className="ml-1 inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded bg-[#185abd] px-3 text-[13px] font-bold text-white hover:bg-[#144a9e]">Print paper</button>
              <span className="self-center text-[9px] font-bold uppercase tracking-widest text-slate-400 [writing-mode:vertical-rl]">Insert</span>
            </div>
          </div>
        </div>
        {showSketch && <SketchPad onInsert={(d:string)=>{ setImgs(prev=>[...prev,d]); setShowSketch(false); }} onClose={()=>setShowSketch(false)}/>}
        <div className="no-print h-5 border-x border-slate-300 bg-white" style={{backgroundImage:'repeating-linear-gradient(90deg,#cbd5e1 0 1px,transparent 1px 48px),repeating-linear-gradient(90deg,#e2e8f0 0 1px,transparent 1px 12px)',backgroundSize:'100% 6px,100% 4px',backgroundRepeat:'repeat-x'}} aria-hidden="true"/>
        <p className="no-print border-x border-slate-300 bg-brand-50 px-3 py-1.5 text-xs text-slate-500">Type freely in the document — select text and use the ribbon above, insert photos, or draw a sketch/diagram. Students do not take exams on the website; this paper is for class use / printing.</p>
        <div className="border border-slate-300 bg-[#e7e6e6] px-2 py-5 sm:px-6">
          <div id="print-report" style={{zoom:`${zoom}%`} as any} className="mx-auto min-h-[520px] max-w-3xl bg-white px-6 py-8 shadow-[0_2px_18px_rgba(0,0,0,0.25)] sm:px-10">
            <div className="flex items-center gap-4 border-b-[3px] border-double border-navy-900 pb-4">
              <img src="/assets/original/logo.png" alt="" className="h-16 w-14 shrink-0 rounded object-contain"/>
              <div className="min-w-0 flex-1 text-center">
                <h3 className="font-display text-[22px] font-bold leading-tight text-navy-900 sm:text-2xl">Yerima Ahmadu Royal Academy</h3>
                <p className="text-sm text-slate-600" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p>
                <p className="text-xs uppercase tracking-widest text-slate-500">Baba Ya’u, Jalingo, Taraba State</p>
              </div>
              <span className="hidden w-14 shrink-0 text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 sm:block">{f.className}</span>
            </div>
            <div className="pt-4 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-brand-700">{f.term} • {f.session} • {f.kind}</p>
              <h4 className="mt-1 font-display text-2xl font-semibold text-navy-900">{f.title||'Paper Title'}</h4>
              <p className="mt-1 text-sm text-slate-600">{f.subject} • {f.className} • Duration: {f.duration} minutes</p>
              <p className="mt-3 text-left text-sm italic text-slate-600">Instructions: <span suppressContentEditableWarning contentEditable className="outline-none" onBlur={(e:any)=>set('instructions',e.currentTarget.textContent||'')}>{f.instructions}</span></p>
              <p className="mt-2 text-left text-sm text-slate-500">Name: ______________________________________ &nbsp;&nbsp; Adm. No.: __________________ &nbsp;&nbsp; Class: {f.className}</p>
            </div>
            <div className="mt-5 space-y-5 text-[15px] leading-relaxed text-slate-800">
              {qs.map((q:any,i:number)=>(<div key={i}>
                <p><b>Question {i+1}.</b>{' '}<span suppressContentEditableWarning contentEditable data-placeholder="Type your question here…" className="inline-block min-w-[200px] outline-none" onBlur={(e:any)=>setQs(qs.map((x:any,j:number)=>j===i?{...x,prompt:e.currentTarget.textContent||''}:x))}>{q.prompt}</span></p>
                <ul className="mt-1.5 space-y-1 pl-8">
                  {q.options.map((op:string,oi:number)=>(<li key={oi}><b>{'ABCD'[oi]}.</b>{' '}<span suppressContentEditableWarning contentEditable data-placeholder={'Option '+'ABCD'[oi]} className="inline-block min-w-[120px] outline-none" onBlur={(e:any)=>setQs(qs.map((x:any,j:number)=>j===i?{...x,options:x.options.map((o:string,k:number)=>k===oi?(e.currentTarget.textContent||''):o)}:x))}>{op}</span></li>))}
                </ul>
              </div>))}
              {qs.length===0 && <p className="text-slate-400">Add a question below to start typing.</p>}
            </div>
            {imgs.length>0 && <div className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400">Photos, Sketches &amp; Diagrams</p>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {imgs.map((src:string,ii:number)=>(<figure key={ii} className="relative overflow-hidden rounded border border-slate-200"><img src={src} alt={`Inserted diagram ${ii+1}`} className="w-full object-contain"/><button type="button" onClick={()=>setImgs(prev=>prev.filter((_,j)=>j!==ii))} className="no-print absolute right-1.5 top-1.5 rounded-full bg-navy-950/70 px-2 py-0.5 text-[11px] font-bold text-white" aria-label="Remove image">Remove</button></figure>))}
              </div>
            </div>}
            <div className="mt-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-slate-400">Additional Notes — type freely below</p>
              <div id="word-notes" suppressContentEditableWarning contentEditable data-placeholder="Type additional notes, worked examples, tables or free text here… Use the ribbon (Table, Photo, Sketch) to add content." className="mt-1 min-h-[90px] rounded p-1 text-[15px] leading-relaxed text-slate-800 outline-none" onBlur={(e:any)=>setNotes(e.currentTarget.textContent||'')}>{notes}</div>
            </div>
            <p className="mt-8 border-t border-slate-200 pt-3 text-center text-xs text-slate-400">Yerima Ahmadu Royal Academy • Discipline and academic excellence • yerimaahmaduroyalacademy@gmail.com</p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-b-lg bg-[#185abd] px-4 py-2 text-xs text-white">
          <span>Page 1 of 1 &nbsp;•&nbsp; {wordCount} words &nbsp;•&nbsp; {imgs.length} photo(s)/diagram(s) &nbsp;•&nbsp; {qs.filter((q:any)=>q.prompt.trim()).length} question(s)</span>
          <label className="flex items-center gap-2">Zoom <input type="range" min="50" max="140" step="5" value={zoom} onChange={e=>setZoom(Number(e.target.value))} className="w-28 accent-white" aria-label="Editor zoom"/> {zoom}%</label>
        </div>
      </div>
      <div className="mt-5 space-y-4">{qs.map((q:any,i:number)=>(<div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-4"><div className="flex items-center justify-between"><p className="font-bold">Question {i+1}</p><button type="button" onClick={()=>setQs(qs.filter((_,j)=>j!==i))} className="text-red-500"><Trash2 size={16}/></button></div><input value={q.prompt} onChange={e=>setQs(qs.map((x,j)=>j===i?{...x,prompt:e.target.value}:x))} placeholder="Question prompt…" className={inp+' mt-2'}/><div className="mt-3 grid gap-2 sm:grid-cols-2">{q.options.map((op:string,oi:number)=>(<label key={oi} className={`flex items-center gap-2 rounded-md border px-3 py-2 ${q.correct===oi?'border-brand-600 bg-brand-50':'border-slate-300 bg-white'}`}><input type="radio" name={'c'+i} checked={q.correct===oi} onChange={()=>setQs(qs.map((x,j)=>j===i?{...x,correct:oi}:x))}/><span className="text-xs font-bold text-slate-400">{'ABCD'[oi]}</span><input value={op} onChange={e=>setQs(qs.map((x,j)=>j===i?{...x,options:x.options.map((o:string,k:number)=>k===oi?e.target.value:o)}:x))} placeholder={'Option '+'ABCD'[oi]} className="w-full bg-transparent text-[15px]"/></label>))}</div><p className="mt-1.5 text-xs text-slate-400">Select the radio beside the correct answer.</p></div>))}</div>
      <button type="button" onClick={()=>setQs([...qs,{prompt:'',options:['','','',''],correct:0}])} className="mt-3 text-sm font-bold text-brand-700 underline">+ Add question</button>
      <div className="mt-5 flex flex-wrap gap-2"><button onClick={()=>save('Draft')} className="rounded-md border border-slate-300 px-4 py-2.5 font-bold">{editingId?'Save Changes as Draft':'Save as Draft'}</button>{!canPublish && <button onClick={()=>save('Submitted')} className="rounded-md bg-brand-600 px-4 py-2.5 font-bold text-white">Submit for Review</button>}{canPublish && <button onClick={()=>save('Published')} className="rounded-md bg-brand-600 px-4 py-2.5 font-bold text-white">{editingId?'Save Changes & Publish':'Publish to Class'}</button>}</div>
    </div>}
    <div className="mt-6 space-y-3">{(db.assessments||[]).map((p:any)=>(<div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-sm"><div><p className="font-bold">{p.title}</p><p className="text-sm text-slate-500">{p.subject} / {p.className} / {p.kind} / {p.questions?.length||0} questions • {p.duration} min{p.images?.length?` • ${p.images.length} photo(s)/diagram(s)`:''}</p><p className="text-xs text-slate-400">By {p.author}{p.reviewer?` • Published by ${p.reviewer}`:''}</p></div><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${p.status==='Published'?'bg-emerald-50 text-emerald-700 ring-emerald-200':p.status==='Submitted'?'bg-amber-50 text-amber-700 ring-amber-200':'bg-slate-100 text-slate-600 ring-slate-200'}`}>{p.status}</span><button onClick={()=>printSavedPaper(p)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-bold"><Printer size={15}/> Print</button>{canPublish&&<button onClick={()=>editPaper(p)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-bold"><Pencil size={15}/> Edit</button>}{p.status!=='Published'&&canPublish&&<button onClick={()=>act(p.id,'publish')} className="rounded-md bg-brand-600 px-3.5 py-2 text-sm font-bold text-white">Publish</button>}{p.status==='Published'&&canPublish&&<button onClick={()=>act(p.id,'unpublish')} className="rounded-md border border-slate-300 px-3.5 py-2 text-sm font-bold">Unpublish</button>}<button onClick={()=>act(p.id,'delete')} className="text-red-500" aria-label="Delete paper"><Trash2 size={17}/></button></div></div>))}{(db.assessments||[]).length===0&&<p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No exam papers yet.</p>}</div>
    {(db.attempts||[]).length>0 && <div><h3 className="mt-8 font-display text-2xl font-semibold">Student attempts</h3><div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white px-4 shadow-sm">{db.attempts.map((a:any)=>(<p key={a.id} className="py-2.5 text-sm"><b>{a.studentName}</b> — {a.title}: <b>{a.score}/{a.total} ({a.percent}%)</b> <span className="text-slate-400">{new Date(a.at).toLocaleString('en-GB')}</span></p>))}</div></div>}
    {printingPaper && createPortal(<div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm" onClick={()=>setPrintingPaper(null)}>
      <div className="w-full max-w-3xl" onClick={e=>e.stopPropagation()}>
        <div className="no-print mb-3 flex justify-end gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-sm font-bold text-navy-900"><Printer size={16}/> Print paper</button><button onClick={()=>setPrintingPaper(null)} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900"><X size={16}/> Close</button></div>
        <div id="print-report" className="overflow-hidden rounded-lg bg-white px-6 py-8 shadow-2xl sm:px-10">
          <div className="flex items-center gap-4 border-b-[3px] border-double border-navy-900 pb-4">
            <img src="/assets/original/logo.png" alt="" className="h-16 w-14 shrink-0 rounded object-contain"/>
            <div className="min-w-0 flex-1 text-center"><h2 className="font-display text-2xl font-bold text-navy-900">Yerima Ahmadu Royal Academy</h2><p className="text-sm text-slate-600" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p><p className="text-xs uppercase tracking-widest text-slate-500">Baba Ya’u, Jalingo, Taraba State</p></div>
          </div>
          <div className="pt-4 text-center"><p className="text-[11px] font-bold uppercase tracking-[0.25em] text-brand-700">{printingPaper.term} • {printingPaper.session} • {printingPaper.kind}</p><h3 className="mt-1 font-display text-2xl font-semibold text-navy-900">{printingPaper.title}</h3><p className="mt-1 text-sm text-slate-600">{printingPaper.subject} • {printingPaper.className} • Duration: {printingPaper.duration} minutes</p><p className="mt-3 text-left text-sm italic text-slate-600">Instructions: {printingPaper.instructions}</p><p className="mt-2 text-left text-sm text-slate-500">Name: ____________________________________ &nbsp; Admission No.: __________________</p></div>
          <div className="mt-5 space-y-5 text-[15px] leading-relaxed text-slate-800">{(printingPaper.questions||[]).map((question:any,index:number)=><div key={question.id||index}><p><b>Question {index+1}.</b> {question.prompt}</p><ul className="mt-1.5 space-y-1 pl-8">{(question.options||[]).map((option:string,optionIndex:number)=><li key={optionIndex}><b>{'ABCD'[optionIndex]}.</b> {option}</li>)}</ul></div>)}</div>
          {(printingPaper.images||[]).length>0&&<div className="mt-6 grid gap-3 sm:grid-cols-2">{printingPaper.images.map((image:string,index:number)=><img key={index} src={image} alt={`Paper diagram ${index+1}`} className="w-full object-contain"/>)}</div>}
          {printingPaper.notes&&<div className="mt-6"><h4 className="text-xs font-bold uppercase tracking-widest text-slate-500">Additional Notes</h4><p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-800">{printingPaper.notes}</p></div>}
          <p className="mt-8 border-t border-slate-200 pt-3 text-center text-xs text-slate-400">Yerima Ahmadu Royal Academy • Discipline and academic excellence</p>
        </div>
      </div>
    </div>,document.body)}
  </div>;
}

function SketchPad({onInsert,onClose}:{onInsert:(d:string)=>void;onClose:()=>void}){
  const ref=useRef<HTMLCanvasElement|null>(null);
  const [tool,setTool]=useState<'pen'|'eraser'|'rect'|'circle'>('pen');
  const [color,setColor]=useState('#0e2240'); const [size,setSize]=useState(3);
  const drawing=useRef(false); const last=useRef<{x:number;y:number}|null>(null); const start=useRef<{x:number;y:number}|null>(null); const snapshot=useRef<ImageData|null>(null);
  useEffect(()=>{ const c=ref.current; if(!c) return; const ctx=c.getContext('2d'); if(ctx){ ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,c.width,c.height); } },[]);
  const pos=(e:any)=>{ const c=ref.current!; const r=c.getBoundingClientRect(); return {x:(e.clientX-r.left)*(c.width/r.width), y:(e.clientY-r.top)*(c.height/r.height)}; };
  const ctxOf=()=>ref.current?.getContext('2d');
  const down=(e:any)=>{ const ctx=ctxOf(); if(!ctx) return; drawing.current=true; const p=pos(e); last.current=p; start.current=p; snapshot.current=ctx.getImageData(0,0,ref.current!.width,ref.current!.height); (e.target as HTMLElement).setPointerCapture?.(e.pointerId); };
  const move=(e:any)=>{ if(!drawing.current) return; const ctx=ctxOf(); const c=ref.current; if(!ctx||!c) return; const p=pos(e); ctx.lineCap='round'; ctx.lineJoin='round';
    if(tool==='rect'||tool==='circle'){ if(snapshot.current) ctx.putImageData(snapshot.current,0,0); const s=start.current!; ctx.strokeStyle=color; ctx.lineWidth=size; ctx.beginPath(); if(tool==='rect') ctx.rect(s.x,s.y,p.x-s.x,p.y-s.y); else ctx.ellipse((s.x+p.x)/2,(s.y+p.y)/2,Math.abs(p.x-s.x)/2,Math.abs(p.y-s.y)/2,0,0,Math.PI*2); ctx.stroke(); return; }
    ctx.beginPath(); ctx.moveTo(last.current!.x,last.current!.y); ctx.lineTo(p.x,p.y);
    if(tool==='eraser'){ ctx.globalCompositeOperation='destination-out'; ctx.strokeStyle='#ffffff'; ctx.lineWidth=size*5; } else { ctx.globalCompositeOperation='source-over'; ctx.strokeStyle=color; ctx.lineWidth=size; }
    ctx.stroke(); last.current=p; };
  const up=()=>{ drawing.current=false; const ctx=ctxOf(); if(ctx) ctx.globalCompositeOperation='source-over'; };
  const clear=()=>{ const ctx=ctxOf(); const c=ref.current; if(ctx&&c){ ctx.globalCompositeOperation='source-over'; ctx.fillStyle='#ffffff'; ctx.fillRect(0,0,c.width,c.height); } };
  const toolBtn=(id:string,label:string)=>(<button type="button" onClick={()=>setTool(id as any)} className={`rounded-md border px-3 py-1.5 text-[13px] font-bold ${tool===id?'border-brand-600 bg-brand-50 text-brand-700':'border-slate-300 bg-white'}`}>{label}</button>);
  return <div className="no-print border-x border-slate-300 bg-white px-4 py-3">
    <div className="flex flex-wrap items-center gap-2">
      <p className="font-bold">✎ Sketch / Diagram pad</p>
      {toolBtn('pen','Pen')}{toolBtn('eraser','Eraser')}{toolBtn('rect','Rectangle')}{toolBtn('circle','Circle')}
      <label className="flex items-center gap-1 text-xs font-semibold text-slate-500">Colour<input type="color" value={color} onChange={e=>setColor(e.target.value)} className="h-7 w-9 rounded border border-slate-300 bg-white p-0.5"/></label>
      <label className="flex items-center gap-1 text-xs font-semibold text-slate-500">Brush<input type="range" min="1" max="12" value={size} onChange={e=>setSize(Number(e.target.value))} className="w-24 accent-[#2f6f6e]"/></label>
      <span className="ml-auto flex gap-2"><button type="button" onClick={clear} className="rounded-md border border-slate-300 px-3 py-1.5 text-[13px] font-bold">Clear</button><button type="button" onClick={()=>{ const c=ref.current; if(c) onInsert(c.toDataURL('image/png')); }} className="rounded-md bg-brand-600 px-3 py-1.5 text-[13px] font-bold text-white">Insert sketch into paper</button><button type="button" onClick={onClose} className="rounded-md border border-slate-300 px-3 py-1.5 text-[13px] font-bold">Close</button></span>
    </div>
    <canvas ref={ref} width={900} height={340} className="mt-2 h-[240px] w-full touch-none cursor-crosshair rounded border border-slate-300 bg-white" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} aria-label="Sketch canvas — draw a diagram here"/>
    <p className="mt-1 text-xs text-slate-400">Draw freely with the mouse or finger, then “Insert sketch into paper” to add it to the document under Photos, Sketches &amp; Diagrams.</p>
  </div>;
}
function Schedules({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const tabs=[['all','All Entries'],['term','Term Calendar'],['lesson','Teaching Timetable'],['exam','Exam Timetable'],['ca','C.A. Timetable']] as const;
  const [tab,setTab]=useState<string>('all'); const [sess,setSess]=useState('All sessions'); const [editing,setEditing]=useState<any>(null); const [show,setShow]=useState(false);
  const blank={kind:'lesson',title:'',term:'First Term',session:'2025/2026',date:'',endDate:'',weekday:'Monday',start:'',end:'',location:'',className:'Primary 4'};
  const [f,setF]=useState<any>(blank);
  const set=(k:string,v:any)=>setF((s:any)=>({...s,[k]:v}));
  const list=(db.schedule||[]).filter((s:any)=>(tab==='all'||s.kind===tab)&&(sess==='All sessions'||s.session===sess));
  const save=(e:any)=>{ e.preventDefault(); if(!f.title.trim())return; mutate((d:any)=>{ if(editing){ const i=d.schedule.findIndex((x:any)=>x.id===editing.id); if(i>-1)d.schedule[i]={...editing,...f}; } else d.schedule=[{id:uid('sch'),...f,teacherId:user.id},...(d.schedule||[])]; }); setEditing(null); setShow(false); setF(blank); };
  const fmtD=(s:string)=>s?new Date(s+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'';
  return <div className="animate-fadeUp">
    <ToolHeader icon={<CalendarDays size={22}/>} title="Schedules and Timetables" desc="Plan the term calendar, teaching periods, exams and continuous assessments."/>
    <button onClick={()=>{setEditing(null); setF(blank); setShow(v=>!v);}} className="mt-5 inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> Add Schedule Entry</button>
    {show && <form onSubmit={save} className="animate-pop mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h3 className="font-display text-xl font-semibold">{editing?'Edit entry':'Add schedule entry'}</h3><div className="mt-4 grid gap-4 sm:grid-cols-3">
      <Field label="Type"><select value={f.kind} onChange={e=>set('kind',e.target.value)} className={inp}><option value="term">Term Calendar</option><option value="lesson">Teaching</option><option value="exam">Exam</option><option value="ca">C.A.</option></select></Field>
      <div className="sm:col-span-2"><Field label="Title"><input value={f.title} onChange={e=>set('title',e.target.value)} placeholder="e.g. First Mathematics C.A." className={inp}/></Field></div>
      <Field label="Term"><select value={f.term} onChange={e=>set('term',e.target.value)} className={inp}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Session"><select value={f.session} onChange={e=>set('session',e.target.value)} className={inp}>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Class (if applicable)"><select value={f.className} onChange={e=>set('className',e.target.value)} className={inp}><option value="">All classes</option>{CLASSES.map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Date"><input type="date" value={f.date} onChange={e=>set('date',e.target.value)} className={inp}/></Field>
      <Field label="End date"><input type="date" value={f.endDate} onChange={e=>set('endDate',e.target.value)} className={inp}/></Field>
      <Field label="Weekday (teaching)"><select value={f.weekday} onChange={e=>set('weekday',e.target.value)} className={inp}>{['','Monday','Tuesday','Wednesday','Thursday','Friday'].map(c=><option key={c}>{c}</option>)}</select></Field>
      <Field label="Start"><input type="time" value={f.start} onChange={e=>set('start',e.target.value)} className={inp}/></Field>
      <Field label="End"><input type="time" value={f.end} onChange={e=>set('end',e.target.value)} className={inp}/></Field>
      <Field label="Location"><input value={f.location} onChange={e=>set('location',e.target.value)} placeholder="e.g. Classroom 4" className={inp}/></Field>
    </div><button className="mt-5 rounded-md bg-navy-900 px-5 py-3 font-bold text-white">{editing?'Save changes':'Add entry'}</button></form>}
    <div className="mt-6 flex flex-wrap items-center gap-2">{tabs.map(([id,label])=>(<button key={id} onClick={()=>setTab(id)} className={`rounded-full px-4 py-2 text-sm font-bold ${tab===id?'bg-navy-900 text-white':'bg-white ring-1 ring-slate-300 hover:ring-brand-600'}`}>{label}</button>))}<select value={sess} onChange={e=>setSess(e.target.value)} className={inp+' ml-auto w-44'}><option>All sessions</option>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></div>
    <div className="mt-4 space-y-3">{list.map((s:any)=>(<div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 shadow-sm"><div><p className="font-bold">{s.title}</p><p className="text-sm text-slate-500">{[s.date?fmtD(s.date)+(s.endDate?' – '+fmtD(s.endDate):''):s.weekday,s.start&&s.end?`${s.start}–${s.end}`:'',s.className||'All classes',`${s.term} ${s.session}`,s.location].filter(Boolean).join(' • ')}</p></div><div className="flex gap-2"><button onClick={()=>{setEditing(s); setF(s); setShow(true);}} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-bold"><Pencil size={14}/> Edit</button><button onClick={()=>mutate((d:any)=>{d.schedule=d.schedule.filter((x:any)=>x.id!==s.id);})} className="rounded-md border border-red-200 px-2.5 py-2 text-red-600"><Trash2 size={15}/></button></div></div>))}{list.length===0&&<p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No schedule entries in this view.</p>}</div>
  </div>;
}

function Admissions({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const [q,setQ]=useState(''); const [filter,setFilter]=useState('All'); const [registerClass,setRegisterClass]=useState('All'); const [msg,setMsg]=useState(''); const [slip,setSlip]=useState<any>(null);
  const [busy,setBusy]=useState(false);
  const canRegister=user.role==='admin'||user.role==='admission-officer';
  const [showReg,setShowReg]=useState(false);
  const [showBulk,setShowBulk]=useState(false);
  const [reg,setReg]=useState({name:'',gender:'Female',className:'Primary 1',dob:'',parent:'',phone:'',previousSchool:''});
  const rset=(k:string,v:string)=>setReg(s=>({...s,[k]:v}));
  const nextAdmNo=(roster:any[])=>{ const yr=new Date().getFullYear(); const nums=(roster||[]).map((r:any)=>{ const m=String(r.admissionNo||'').match(/(\d+)\s*$/); return m?parseInt(m[1],10):0; }); const next=Math.max(0,...nums)+1; return `YARA/${yr}/${String(next).padStart(3,'0')}`; };
  const registerStudent=async(e:any)=>{ e.preventDefault(); if(!canRegister||busy) return; if(!reg.name.trim()){ setMsg('Enter the student’s full name to register them.'); return; } const roster=db.roster||[]; const adm=nextAdmNo(roster); const classArm=assignClassArm(roster,reg.className); const assignedClass=reg.className+classArm; setBusy(true);
    try{ const profile=await createAccount({ name:reg.name.trim(), username:adm, password:adm, role:'student', admissionNo:adm });
      let slipEntry:any=null;
      mutate((d:any)=>{ const entry={id:profile.id,name:reg.name.trim(),username:adm,role:'student',classes:[assignedClass],active:true,admissionNo:adm,photo:'/assets/default-student-photo.png'}; if(!(d.accounts||[]).some((a:any)=>a.id===profile.id||a.username===adm)) d.accounts=[entry,...(d.accounts||[])];
        d.roster=[...(d.roster||[]),{admissionNo:adm,name:reg.name.trim(),className:reg.className,classArm,gender:reg.gender,status:'Approved'}];
        if(!(d.payments||[]).some((p:any)=>p.admissionNo===adm)){ d.payments=[...(d.payments||[]),{id:uid('p'),studentName:reg.name.trim(),admissionNo:adm,className:assignedClass,term:'First Term',session:'2026/2027',amountPaid:0,totalDue:0,status:'Unpaid',date:new Date().toISOString().slice(0,10),receiptNo:''}]; }
        const ref='YARA-APP-'+(((d.enrollments||[]).length||0)+1001); slipEntry={reference:ref,childName:reg.name.trim(),gender:reg.gender,dob:reg.dob,classApplying:reg.className,classAssigned:assignedClass,parentName:reg.parent,phone:reg.phone,previousSchool:reg.previousSchool,status:'Approved',admissionNo:adm,submittedAt:new Date().toISOString()};
        d.enrollments=[{id:uid('e'),...slipEntry},...(d.enrollments||[])]; });
      setMsg(`Registered ${reg.name.trim()} in ${assignedClass} and added them to the Finance Desk. Sign-in username and initial password: ${adm}.`); setSlip(slipEntry); setReg({name:'',gender:'Female',className:'Primary 1',dob:'',parent:'',phone:'',previousSchool:''}); setShowReg(false);
    }catch(err:any){ setMsg(err instanceof Error?err.message:String(err)); }
    finally{ setBusy(false); }
  };
  const list=(db.enrollments||[]).filter((e:any)=>(filter==='All'||e.status===filter)&&(!q||(e.childName+' '+(e.reference||'')+' '+e.parentName+' '+e.classApplying).toLowerCase().includes(q.toLowerCase())));
  const registerList=(db.roster||[]).filter((r:any)=>{
    if(registerClass==='All') return true;
    return classMatchesStudent(r,registerClass);
  });
  const setStatus=async(id:string,status:string)=>{
    const target=(db.enrollments||[]).find((x:any)=>x.id===id); if(!target) return;
    if(status!=='Approved'){
      mutate((d:any)=>{ const e=(d.enrollments||[]).find((x:any)=>x.id===id); if(e) e.status=status; });
      setMsg('Application marked '+status+'.');
      return;
    }
    if(busy) return;
    const students=db.roster||[];
    const existing=students.find((r:any)=>r.name.toLowerCase()===target.childName.toLowerCase()&&getBaseClassName(r.className||'')===getBaseClassName(target.classApplying));
    const adm=existing?.admissionNo||nextAdmNo(students);
    const classArm=existing?.classArm||assignClassArm(students,getBaseClassName(target.classApplying));
    const needsAccount=!(db.accounts||[]).some((a:any)=>a.admissionNo===adm);
    setBusy(true);
    try{
      let accountId='';
      if(needsAccount){ const profile=await createAccount({ name:target.childName, username:adm, password:adm, role:'student', admissionNo:adm }); accountId=profile.id; }
      let slipEntry:any=null;
      mutate((d:any)=>{
        const e=(d.enrollments||[]).find((x:any)=>x.id===id); if(!e) return;
        e.status='Approved';
        let stu=(d.roster||[]).find((r:any)=>r.admissionNo===adm);
        if(!stu){ stu={admissionNo:adm,name:e.childName,className:getBaseClassName(e.classApplying),classArm,gender:e.gender,status:'Approved',photo:e.photo||undefined}; d.roster=[...(d.roster||[]),stu]; }
        else { stu.status='Approved'; if(!stu.classArm) stu.classArm=assignClassArm((d.roster||[]).filter((r:any)=>r.admissionNo!==stu.admissionNo),getBaseClassName(stu.className||e.classApplying)); if(e.photo&&!stu.photo) stu.photo=e.photo; }
        const assignedClass=getClassLabel(stu);
        e.classAssigned=assignedClass; e.admissionNo=adm;
        if(!(d.payments||[]).some((p:any)=>p.admissionNo===adm)){ d.payments=[...(d.payments||[]),{id:uid('p'),studentName:e.childName,admissionNo:adm,className:assignedClass,term:'First Term',session:'2026/2027',amountPaid:0,totalDue:0,status:'Unpaid',date:new Date().toISOString().slice(0,10),receiptNo:''}]; }
        const account=(d.accounts||[]).find((a:any)=>a.admissionNo===adm);
        if(account){ account.classes=[assignedClass]; }
        else if(accountId){ d.accounts=[...(d.accounts||[]),{id:accountId,name:e.childName,username:adm,role:'student',classes:[assignedClass],active:true,admissionNo:adm,photo:e.photo||'/assets/default-student-photo.png'}]; }
        slipEntry={...e};
      });
      setSlip(slipEntry);
      setMsg(`Application approved, assigned to ${slipEntry?.classAssigned||getBaseClassName(target.classApplying)}, and added to the Finance Desk. ${needsAccount?`Admission number ${adm} is now the student username and password. `:''}`);
    }catch(err:any){ setMsg(err instanceof Error?err.message:String(err)); }
    finally{ setBusy(false); }
  };
  const photoFor=(adm:string)=>(db.accounts||[]).find((a:any)=>a.admissionNo===adm)?.photo||DEFAULT_STUDENT_PHOTO;
  return <div className="animate-fadeUp">
    <ToolHeader icon={<UserPlus size={22}/>} title="Admissions Desk" desc="Review applications, register new students as approved students, and manage the student register. Admission numbers are generated automatically and used as each student’s username and password."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    {canRegister && <div className="mt-5"><div className="flex flex-wrap gap-2"><button onClick={()=>{ setShowReg(v=>!v); setShowBulk(false); }} className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> Register a new student</button><button onClick={()=>{ setShowBulk(v=>!v); setShowReg(false); }} className="inline-flex items-center gap-2 rounded-md border border-navy-900 px-4 py-2.5 text-sm font-bold text-navy-900 hover:bg-navy-900 hover:text-white"><Upload size={16}/> Bulk register students</button></div>
    {showBulk && <BulkStudents db={db} mutate={mutate} onMsg={setMsg}/>}
    {showReg && <form onSubmit={registerStudent} className="animate-pop mt-4 rounded-lg border border-brand-600/25 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="font-display text-xl font-semibold">Register Student as Approved</h3>
      <p className="mt-1 text-sm text-slate-500">The admission number is generated automatically on registration and becomes the student’s <b>username and initial password</b> for Student Login.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Field label="Student Full Name"><input value={reg.name} onChange={e=>rset('name',e.target.value)} placeholder="e.g. Maryam Abdullahi" className={inp}/></Field>
        <Field label="Gender"><select value={reg.gender} onChange={e=>rset('gender',e.target.value)} className={inp}><option>Male</option><option>Female</option></select></Field>
        <Field label="Class"><select value={reg.className} onChange={e=>rset('className',e.target.value)} className={inp}>{CLASSES.map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="Date of Birth"><input type="date" value={reg.dob} onChange={e=>rset('dob',e.target.value)} className={inp}/></Field>
        <Field label="Parent / Guardian"><input value={reg.parent} onChange={e=>rset('parent',e.target.value)} placeholder="Parent / guardian name" className={inp}/></Field>
        <Field label="Phone Number"><input value={reg.phone} onChange={e=>rset('phone',e.target.value)} placeholder="e.g. 08031234567" className={inp}/></Field>
        <div className="sm:col-span-3"><Field label="Previous School (if any)"><input value={reg.previousSchool} onChange={e=>rset('previousSchool',e.target.value)} placeholder="Name of previous school" className={inp}/></Field></div>
      </div>
      <button disabled={busy} className="mt-5 rounded-md bg-brand-600 px-5 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60">{busy?'Registering…':'Register as approved student'}</button>
    </form>}</div>}
    <div className="mt-5 flex flex-wrap items-center gap-2"><label className="relative min-w-[220px] flex-1 sm:max-w-xs"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search applications…" className={inp+' pl-9'}/></label>{['All','Pending','Approved','Rejected'].map(s=>(<button key={s} onClick={()=>setFilter(s)} className={`rounded-full px-4 py-2 text-sm font-bold ${filter===s?'bg-navy-900 text-white':'bg-white ring-1 ring-slate-300'}`}>{s} {s!=='All'&&`(${(db.enrollments||[]).filter((e:any)=>e.status===s).length})`}</button>))}</div>
    <div className="mt-4 space-y-3">{list.map((e:any)=>(<div key={e.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex items-center gap-3">{e.photo?<img src={e.photo} alt={"Passport photo of "+e.childName} className="aspect-[4/5] w-12 shrink-0 rounded object-cover ring-1 ring-slate-200"/>:<span className="grid aspect-[4/5] w-12 shrink-0 place-items-center rounded bg-slate-100 text-center text-[9px] font-bold text-slate-400">NO PHOTO</span>}<div><p className="font-bold">{e.childName} <span className="font-normal text-slate-400">• {e.gender}</span></p><p className="text-sm capitalize text-slate-500">{e.classAssigned||e.classApplying} • {e.reference||''} • Submitted {new Date(e.submittedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</p></div></div><StatusPill status={e.status}/></div><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-4"><Info2 k="Parent / Guardian" v={e.parentName}/><Info2 k="Phone" v={e.phone}/><Info2 k="Previous school" v={e.previousSchool||'—'}/><Info2 k="Home address" v={e.address||'—'}/></dl><div className="mt-4 flex flex-wrap gap-2">{e.status!=='Approved'&&<button onClick={()=>setStatus(e.id,'Approved')} disabled={busy} className="rounded-md bg-brand-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">Approve &amp; add to register</button>}{e.status==='Approved'&&<button onClick={()=>setSlip(e)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold"><Printer size={15}/> Admission slip</button>}{e.status!=='Pending'&&<button onClick={()=>setStatus(e.id,'Pending')} className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-bold">Mark Pending</button>}{e.status!=='Rejected'&&<button onClick={()=>setStatus(e.id,'Rejected')} className="rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700">Reject</button>}<button onClick={()=>mutate((d:any)=>{d.enrollments=d.enrollments.filter((x:any)=>x.id!==e.id);})} className="ml-auto text-red-500" aria-label="Delete application"><Trash2 size={17}/></button></div></div>))}{list.length===0&&<p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No applications in this view.</p>}</div>
    <div className="mt-9 flex flex-wrap items-end justify-between gap-3">
      <h3 className="font-display text-2xl font-semibold">Student Register ({registerList.length}{registerClass==='All'?` of ${(db.roster||[]).length}`:''})</h3>
      <Field label="Filter by class">
        <select value={registerClass} onChange={e=>setRegisterClass(e.target.value)} className={inp+' min-w-[210px]'}>
          <option>All</option>
          {getClassOptions(db.roster||[]).map((c:string)=><option key={c}>{c}</option>)}
        </select>
      </Field>
    </div>
    <div className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm scrollbar-thin"><table className="w-full min-w-[620px] text-sm"><thead><tr className="bg-navy-900 text-left text-white">{['Passport','Admission No','Name','Class','Gender','Login Username (= Admission No)','Status'].map(h=><th key={h} className="px-4 py-3">{h}</th>)}</tr></thead><tbody>{registerList.map((r:any)=>(<tr key={r.admissionNo} className="border-b border-slate-100"><td className="px-4 py-2.5"><img src={photoFor(r.admissionNo)} alt="" className="aspect-[4/5] w-9 rounded object-cover ring-1 ring-slate-200"/></td><td className="px-4 py-2.5">{r.admissionNo}</td><td className="px-4 py-2.5 font-semibold">{r.name}</td><td className="px-4 py-2.5">{getClassLabel(r)}</td><td className="px-4 py-2.5">{r.gender}</td><td className="px-4 py-2.5 font-mono text-[13px]">{r.admissionNo}</td><td className="px-4 py-2.5">{r.status||'Active'}</td></tr>))}{registerList.length===0&&<tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">No students found in {registerClass}.</td></tr>}</tbody></table></div>
    {slip && <div className="fixed inset-0 z-[75] overflow-auto bg-navy-950/70 p-3 sm:p-6" onClick={()=>setSlip(null)}>
      <div className="mx-auto max-w-2xl">
        <div className="no-print mb-3 flex justify-end gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-md bg-gold-400 px-4 py-2.5 text-sm font-bold text-navy-900"><Printer size={16}/> Print admission slip</button><button onClick={()=>setSlip(null)} className="rounded-md bg-white px-4 py-2.5 text-sm font-bold"><X size={15} className="inline"/> Close</button></div>
        <div id="print-report" className="overflow-hidden rounded-lg bg-white shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="bg-navy-900 px-6 py-5 text-center text-white"><img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 rounded-md bg-white object-cover p-1"/><h2 className="mt-3 font-display text-2xl font-semibold">Yerima Ahmadu Royal Academy</h2><p className="mt-1 text-xs text-gold-300" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p><p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">Admission Slip</p></div>
          <div className="p-6"><div className="flex items-start gap-5"><div className="min-w-0 flex-1 space-y-3 text-sm"><Info2 k="Student name" v={slip.childName}/><Info2 k="Admission No." v={slip.admissionNo||'Generated on approval'}/><Info2 k="Class / Section" v={slip.classAssigned||slip.classApplying}/><Info2 k="Gender" v={slip.gender}/><Info2 k="Application reference" v={slip.reference}/><Info2 k="Parent / Guardian" v={slip.parentName}/><Info2 k="Phone" v={slip.phone||'—'}/></div>{slip.photo&&<img src={slip.photo} alt="Approved student passport" className="aspect-[4/5] w-32 rounded-lg border border-slate-200 object-cover"/>}</div><div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">Approved for admission • Student account and Finance Desk record created</div><p className="mt-5 text-xs leading-relaxed text-slate-500">Present this slip at the school office for confirmation and fee arrangements. Baba Ya’u, Jalingo • +234 803 426 4769 • Mon–Fri, 7:00 am–4:00 pm</p></div>
        </div>
      </div>
    </div>}
  </div>;
}
function Info2({k,v}:{k:string;v:any}){ return <div className="rounded-md bg-slate-50 px-3 py-2"><dt className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>; }

function nextFeePeriod(){
  const month=new Date().getMonth();
  const [currentStart]=CURRENT_SESSION.split('/').map(Number);
  if(month>=8) return {term:'Second Term',session:CURRENT_SESSION};
  if(month<4) return {term:'Third Term',session:CURRENT_SESSION};
  const nextStart=currentStart+1;
  return {term:'First Term',session:`${nextStart}/${nextStart+1}`};
}

function Finance({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const canUpdate=user.role==='admin'||user.role==='finance-officer';
  const upcomingFeePeriod=nextFeePeriod();
  const [fee,setFee]=useState({className:'Primary 4',...upcomingFeePeriod,amount:''}); const [msg,setMsg]=useState(''); const [paying,setPaying]=useState<any>(null); const [amount,setAmount]=useState('');
  const [paymentMethod,setPaymentMethod]=useState('Cash');
  const [paymentError,setPaymentError]=useState('');
  const [classFilter,setClassFilter]=useState('All');
  const [statusFilter,setStatusFilter]=useState('All');
  const [termFilter,setTermFilter]=useState('All');
  const [sessionFilter,setSessionFilter]=useState('All');
  const [sortBy,setSortBy]=useState('student');
  const [search,setSearch]=useState('');
  const [printList,setPrintList]=useState(false);
  const payments=db.payments||[]; const due=payments.reduce((a:number,p:any)=>a+(p.totalDue||0),0), paid=payments.reduce((a:number,p:any)=>a+(p.amountPaid||0),0);
  const applyFee=()=>{ if(!canUpdate) return; const amt=Number(fee.amount); if(!Number.isFinite(amt)||amt<=0){setMsg('Enter a fee amount greater than zero.'); return;} mutate((d:any)=>{ const students=(d.roster||[]).filter((r:any)=>classMatchesStudent(r,fee.className)); students.forEach((stu:any)=>{ const ex=(d.payments||[]).find((p:any)=>p.admissionNo===stu.admissionNo&&p.term===fee.term&&p.session===fee.session); if(ex){ ex.totalDue=amt; ex.status=ex.amountPaid>=amt?'Paid':ex.amountPaid>0?'Partial':'Unpaid'; } else d.payments=[...(d.payments||[]),{id:uid('p'),studentName:stu.name,admissionNo:stu.admissionNo,className:getClassLabel(stu),term:fee.term,session:fee.session,amountPaid:0,totalDue:amt,status:'Unpaid',date:new Date().toISOString().slice(0,10),receiptNo:'RCT-'+Math.floor(1000+Math.random()*9000)}]; }); }); setMsg(`Term fee of ${fmt(amt)} applied to ${fee.className} (${fee.term}, ${fee.session}).`); };
  const confirmPay=()=>{ if(!canUpdate||!paying) return; setPaymentError('');
    const balance=Math.max(0,(Number(paying.totalDue)||0)-(Number(paying.amountPaid)||0));
    const amt=Number(amount);
    if(!(Number.isFinite(amt))||amt<=0){ setPaymentError('Enter an amount greater than zero.'); return; }
    if(balance<=0){ setPaymentError('This student has no outstanding balance.'); return; }
    if(amt>balance){ setPaymentError(`Amount cannot exceed the balance of ${fmt(balance)}.`); return; }
    const receipt={id:uid('r'),receiptNo:'RCT-'+Math.floor(2000+Math.random()*7000),studentName:paying.studentName,admissionNo:paying.admissionNo,className:paying.className,term:paying.term,session:paying.session,amount:amt,totalDue:paying.totalDue,date:new Date().toISOString().slice(0,10),method:`${paymentMethod} — Recorded by ${user.name}`,balance:Math.max(0,balance-amt)};
    mutate((d:any)=>{ const p=(d.payments||[]).find((x:any)=>x.id===paying.id); if(p){p.amountPaid=(Number(p.amountPaid)||0)+amt; p.status=p.amountPaid>=p.totalDue?'Paid':'Partial'; p.date=receipt.date; p.receiptNo=receipt.receiptNo;} d.receipts=[receipt,...(d.receipts||[])]; });
    setMsg(`Recorded ${fmt(amt)} ${paymentMethod.toLowerCase()} payment for ${paying.studentName} — receipt ${receipt.receiptNo}.`);
    setPaying(null); setAmount(''); setPaymentError('');
  };
  const filtered=useMemo(()=>{
    const q=search.trim().toLowerCase();
    const list=(payments||[]).filter((p:any)=>{
      const classMatch=classFilter==='All'||p.className===classFilter||classMatchesStudent({className:p.className},classFilter);
      const statusMatch=statusFilter==='All'||p.status===statusFilter;
      const termMatch=termFilter==='All'||p.term===termFilter;
      const sessionMatch=sessionFilter==='All'||p.session===sessionFilter;
      const searchMatch=!q||(p.studentName+' '+p.admissionNo+' '+p.className+' '+p.term+' '+p.session).toLowerCase().includes(q);
      return classMatch&&statusMatch&&termMatch&&sessionMatch&&searchMatch;
    });
    return [...list].sort((a:any,b:any)=>{
      if(sortBy==='student') return (a.studentName||'').localeCompare(b.studentName||'');
      if(sortBy==='student-desc') return (b.studentName||'').localeCompare(a.studentName||'');
      if(sortBy==='class') return (a.className||'').localeCompare(b.className||'')||(a.studentName||'').localeCompare(b.studentName||'');
      if(sortBy==='term-session') return (a.session||'').localeCompare(b.session||'')||(TERMS.indexOf(a.term)-TERMS.indexOf(b.term))||(a.studentName||'').localeCompare(b.studentName||'');
      if(sortBy==='session-desc') return (b.session||'').localeCompare(a.session||'')||(TERMS.indexOf(b.term)-TERMS.indexOf(a.term));
      if(sortBy==='due-desc') return (b.totalDue||0)-(a.totalDue||0);
      if(sortBy==='paid-desc') return (b.amountPaid||0)-(a.amountPaid||0);
      if(sortBy==='balance-desc') return ((b.totalDue||0)-(b.amountPaid||0))-((a.totalDue||0)-(a.amountPaid||0));
      return 0;
    });
  },[payments,classFilter,statusFilter,termFilter,sessionFilter,search,sortBy]);
  const filteredDue=filtered.reduce((sum:number,p:any)=>sum+(Number(p.totalDue)||0),0);
  const filteredPaid=filtered.reduce((sum:number,p:any)=>sum+(Number(p.amountPaid)||0),0);
  return <div>
    <ToolHeader icon={<Wallet size={22}/>} title="Finance Desk" desc="Only Finance Officers and Administrators can access and update school fee payment records. Assign term fees and record payments against each balance."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    <div className="mt-5 grid gap-3 sm:grid-cols-3"><Stat label="Total due" v={fmt(due)}/><Stat label="Total paid" v={fmt(paid)}/><Stat label="Outstanding" v={fmt(due-paid)}/></div>
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-display text-xl font-semibold">Next-Term School Fees</h3><p className="mt-1 text-sm text-slate-500">Finance Officers and Administrators can set or update fees by class. Confirm the term and session below; applying a fee updates every student’s balance in that class while keeping payments already credited.</p><div className="mt-3 grid gap-3 sm:grid-cols-4"><Field label="Class / Section"><select value={fee.className} onChange={e=>setFee({...fee,className:e.target.value})} className={inp}>{getClassOptions(db.roster).map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Term"><select value={fee.term} onChange={e=>setFee({...fee,term:e.target.value})} className={inp}>{TERMS.map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Session"><select value={fee.session} onChange={e=>setFee({...fee,session:e.target.value})} className={inp}>{SESSIONS.map(c=><option key={c}>{c}</option>)}</select></Field><Field label="Fee amount (₦)"><input type="number" min="1" value={fee.amount} onChange={e=>setFee({...fee,amount:e.target.value})} placeholder="e.g. 69000" className={inp}/></Field></div><button onClick={applyFee} disabled={!canUpdate} className="mt-4 rounded-md bg-navy-900 px-5 py-3 font-bold text-white disabled:opacity-40">Save fee for class</button></div>
    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4"><h3 className="font-display text-xl font-semibold">Term balances — Inbuilt Spreadsheet</h3><button onClick={()=>setPrintList(true)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3.5 py-2 text-sm font-bold hover:border-brand-600"><Printer size={15}/> Print filtered list</button></div>
      <div className="grid gap-3 px-5 pt-4 md:grid-cols-3 lg:grid-cols-6">
        <Field label="Class / Section"><select value={classFilter} onChange={e=>setClassFilter(e.target.value)} className={inp}><option>All</option>{getClassOptions(db.roster).map(c=><option key={c}>{c}</option>)}</select></Field>
        <Field label="Payment status"><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className={inp}>{['All','Paid','Partial','Unpaid'].map(s=><option key={s}>{s}</option>)}</select></Field>
        <Field label="Term"><select value={termFilter} onChange={e=>setTermFilter(e.target.value)} className={inp}><option>All</option>{TERMS.map(t=><option key={t}>{t}</option>)}</select></Field>
        <Field label="Session"><select value={sessionFilter} onChange={e=>setSessionFilter(e.target.value)} className={inp}><option>All</option>{SESSIONS.map(s=><option key={s}>{s}</option>)}</select></Field>
        <Field label="Sort by"><select value={sortBy} onChange={e=>setSortBy(e.target.value)} className={inp}><option value="student">Student name A–Z</option><option value="student-desc">Student name Z–A</option><option value="class">Class / section</option><option value="term-session">Session / term</option><option value="session-desc">Newest session first</option><option value="due-desc">Highest due</option><option value="paid-desc">Highest paid</option><option value="balance-desc">Highest balance</option></select></Field>
        <label className="relative self-end mb-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search student…" className={inp+' pl-9'}/></label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 px-5 text-xs font-semibold text-slate-500"><span className="rounded-full bg-slate-100 px-3 py-1.5">{filtered.length} result(s)</span><span className="rounded-full bg-slate-100 px-3 py-1.5">Due: {fmt(filteredDue)}</span><span className="rounded-full bg-slate-100 px-3 py-1.5">Paid: {fmt(filteredPaid)}</span><span className="rounded-full bg-slate-100 px-3 py-1.5">Balance: {fmt(filteredDue-filteredPaid)}</span></div>
      <div className="overflow-x-auto scrollbar-thin px-2 pb-2 pt-3"><table className="w-full min-w-[760px] text-sm"><thead><tr className="bg-navy-900 text-left text-white">{['Student Name','Class','Admission No','Term / Session','Due','Paid','Balance','Status','Action'].map(h=><th key={h} className="px-3 py-2.5">{h}</th>)}</tr></thead><tbody>{filtered.map((p:any)=>(<tr key={p.id} className="border-b border-slate-100"><td className="px-3 py-3 font-semibold">{p.studentName}</td><td className="px-3 py-3">{p.className}</td><td className="px-3 py-3">{p.admissionNo}</td><td className="px-3 py-3">{p.term} — {p.session}</td><td className="px-3 py-3 font-bold">{fmt(p.totalDue)}</td><td className="px-3 py-3 font-bold">{fmt(p.amountPaid)}</td><td className="px-3 py-3 font-bold">{fmt((p.totalDue||0)-(p.amountPaid||0))}</td><td className="px-3 py-3"><StatusPill status={p.status}/></td><td className="px-3 py-3">{p.status==='Paid'?<span className="font-bold text-emerald-700">✓ Paid</span>:canUpdate?<button onClick={()=>{setPaying(p); setAmount(String((p.totalDue||0)-(p.amountPaid||0)));}} className="rounded-md border border-slate-300 px-3.5 py-2 text-[13px] font-bold hover:border-brand-600">Record Payment</button>:<span className="text-[13px] font-semibold text-slate-400">View only</span>}</td></tr>))}</tbody></table>{filtered.length===0&&<p className="py-8 text-center text-slate-500">No payment records match the selected filters.</p>}</div><p className="border-t border-amber-100 bg-amber-50 px-5 py-2.5 text-[13px] text-amber-800">Finance Officer records fees per student — filtered totals update automatically.</p></div>
    <div className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"><h3 className="font-display text-xl font-semibold">Payment Receipts</h3>{(db.receipts||[]).length===0?<p className="mt-2 text-sm text-slate-500">No payment receipts yet.</p>:<div className="mt-2 divide-y divide-slate-100">{db.receipts.map((r:any)=>(<p key={r.id} className="py-2.5 text-sm"><b>{r.receiptNo}</b> • {r.studentName} • {fmt(r.amount)} • {r.date} <span className="text-slate-400">({r.method})</span></p>))}</div>}</div>
    {printList && <div className="fixed inset-0 z-[75] overflow-auto bg-navy-950/70 p-3 sm:p-6" onClick={()=>setPrintList(false)}>
      <div className="mx-auto max-w-5xl">
        <div className="no-print mb-3 flex justify-end gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-md bg-gold-400 px-4 py-2.5 text-sm font-bold text-navy-900"><Printer size={16}/> Print list</button><button onClick={()=>setPrintList(false)} className="rounded-md bg-white px-4 py-2.5 text-sm font-bold"><X size={15} className="inline"/> Close</button></div>
        <div id="print-report" className="rounded-lg bg-white p-6 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <h2 className="font-display text-2xl font-semibold">Yerima Ahmadu Royal Academy</h2>
          <p className="mt-1 text-sm text-slate-500">Filtered term balance list • Class: {classFilter} • Term: {termFilter} • Session: {sessionFilter} • Status: {statusFilter} • {filtered.length} record(s)</p>
          <table className="mt-5 w-full border-collapse text-xs"><thead><tr className="border-y border-slate-300 bg-slate-100 text-left"><th className="p-2">Student</th><th className="p-2">Class</th><th className="p-2">Admission No.</th><th className="p-2">Term / Session</th><th className="p-2 text-right">Due</th><th className="p-2 text-right">Paid</th><th className="p-2 text-right">Balance</th><th className="p-2">Status</th></tr></thead><tbody>{filtered.map((p:any)=>(<tr key={p.id} className="border-b border-slate-200"><td className="p-2 font-semibold">{p.studentName}</td><td className="p-2">{p.className}</td><td className="p-2">{p.admissionNo}</td><td className="p-2">{p.term} / {p.session}</td><td className="p-2 text-right">{fmt(p.totalDue)}</td><td className="p-2 text-right">{fmt(p.amountPaid)}</td><td className="p-2 text-right font-semibold">{fmt((p.totalDue||0)-(p.amountPaid||0))}</td><td className="p-2">{p.status}</td></tr>))}</tbody></table>
          {filtered.length===0&&<p className="mt-6 text-center text-slate-500">No payment records match the selected filters.</p>}
          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-300 pt-4 text-sm"><b>Due: {fmt(filteredDue)}</b><b>Paid: {fmt(filteredPaid)}</b><b>Balance: {fmt(filteredDue-filteredPaid)}</b></div>
        </div>
      </div>
    </div>}
    {canUpdate && paying && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-navy-950/60 p-3 sm:items-center" onClick={()=>{setPaying(null); setPaymentError('');}}><div className="w-full max-w-md animate-pop rounded-xl bg-white p-6 shadow-2xl" onClick={e=>e.stopPropagation()}><h3 className="font-display text-2xl font-semibold">Record payment</h3><p className="mt-1 text-sm text-slate-600">{paying.studentName} • Balance {fmt(Math.max(0,(paying.totalDue||0)-(paying.amountPaid||0)))}</p><div className="mt-4 space-y-4"><Field label="Amount (₦)"><input type="number" min="1" max={Math.max(0,(paying.totalDue||0)-(paying.amountPaid||0))} value={amount} onChange={e=>{setAmount(e.target.value); setPaymentError('');}} className={inp}/></Field><Field label="Payment method"><select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)} className={inp}><option>Cash</option><option>Bank Transfer</option><option>POS</option><option>Cheque</option></select></Field>{paymentError&&<p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{paymentError}</p>}</div><div className="mt-5 flex gap-2"><button onClick={confirmPay} className="flex-1 rounded-md bg-navy-900 py-3 font-bold text-white">Record payment</button><button onClick={()=>{setPaying(null); setPaymentError(''); setAmount('');}} className="rounded-md border border-slate-300 px-4 py-3 font-bold">Cancel</button></div></div></div>}
  </div>;
}
function Stat({label,v}:{label:string;v:string}){ return <div className="rounded-lg border border-slate-200 bg-white px-4 py-3.5 shadow-sm"><p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</p><p className="mt-1 font-display text-2xl font-semibold">{v}</p></div>; }

const SALARY_MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
function StaffSalaryPayments({db,user}:{db:any;user:SessionUser}){
  const [printing,setPrinting]=useState<any>(null);
  const payments=(db.salaryVouchers||[])
    .filter((v:any)=>v.staffId===user.id)
    .sort((a:any,b:any)=>(b.year-a.year)||(b.month-a.month)||(b.createdAt||'').localeCompare(a.createdAt||''));
  const totalPaid=payments.filter((v:any)=>v.status==='Paid').reduce((sum:number,v:any)=>sum+(Number(v.net)||0),0);

  return <div className="animate-fadeUp">
    <ToolHeader icon={<Banknote size={22}/>} title="My Salary Payments" desc="View and print salary payment records issued to you."/>
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
      <Stat label="Payment records" v={String(payments.length)}/>
      <Stat label="Paid vouchers" v={String(payments.filter((v:any)=>v.status==='Paid').length)}/>
      <Stat label="Total net paid" v={fmt(totalPaid)}/>
    </div>
    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto scrollbar-thin">
        <table className="w-full min-w-[760px] text-sm">
          <thead><tr className="bg-navy-900 text-left text-white">{['Voucher No.','Month','Gross','Deductions','Net Paid','Method','Status','Action'].map(h=><th key={h} className="px-3 py-2.5">{h}</th>)}</tr></thead>
          <tbody>
            {payments.map((v:any)=><tr key={v.id} className="border-b border-slate-100">
              <td className="px-3 py-3 font-mono text-[13px] font-bold">{v.voucherNo}</td>
              <td className="px-3 py-3">{SALARY_MONTHS[v.month]} {v.year}</td>
              <td className="px-3 py-3">{fmt(v.gross)}</td>
              <td className="px-3 py-3">{fmt(v.deduction)}</td>
              <td className="px-3 py-3 font-bold">{fmt(v.net)}</td>
              <td className="px-3 py-3">{v.method}</td>
              <td className="px-3 py-3"><StatusPill status={v.status}/></td>
              <td className="px-3 py-3"><button onClick={()=>setPrinting(v)} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-[13px] font-bold hover:border-brand-600"><Printer size={14}/> Print</button></td>
            </tr>)}
            {payments.length===0&&<tr><td colSpan={8} className="px-3 py-10 text-center text-slate-500">No salary payment records have been issued to you.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
    {printing&&createPortal(<div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm" onClick={()=>setPrinting(null)}>
      <div className="w-full max-w-lg animate-pop">
        <div className="no-print mb-3 flex items-center justify-between gap-2"><p className="text-sm text-white/80">Salary payment record</p><div className="flex gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-sm font-bold text-navy-900"><Printer size={16}/> Print</button><button onClick={()=>setPrinting(null)} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900"><X size={16}/> Close</button></div></div>
        <div id="print-report" className="salary-voucher overflow-hidden rounded-xl bg-white shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="bg-navy-900 px-6 py-5 text-center text-white"><img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 rounded-md bg-white object-cover p-0.5"/><h3 className="mt-3 font-display text-2xl font-semibold">Yerima Ahmadu <span className="hero-italic text-gold-300">Royal Academy</span></h3><p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">Staff Salary Payment Record</p></div>
          <div className="space-y-2.5 px-6 py-5 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Voucher No.</span><b className="font-mono">{printing.voucherNo}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Month</span><b>{SALARY_MONTHS[printing.month]} {printing.year}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Staff Name</span><b>{printing.staffName}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Role</span><b className="capitalize">{ROLE_META[printing.role as keyof typeof ROLE_META]?.label||printing.role}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Payment Method</span><b>{printing.method}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Status</span><b>{printing.status}</b></div>
            <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-4">
              <div className="flex justify-between"><span className="text-slate-500">Gross Salary</span><b>{fmt(printing.gross)}</b></div>
              <div className="flex justify-between"><span className="text-slate-500">Deductions</span><b>({fmt(printing.deduction)})</b></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base"><span className="font-bold">Net Paid</span><b>{fmt(printing.net)}</b></div>
            </div>
            <p className="pt-2 text-xs text-slate-400">Prepared by {printing.preparedBy||'School Finance'}</p>
            <div className="grid grid-cols-3 gap-5 pt-8 text-center text-xs">
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Staff Signature</p></div>
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Finance Officer</p></div>
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Administrator</p></div>
            </div>
            <p className="text-center text-[11px] text-slate-400">Discipline and academic excellence • Yerima Ahmadu Royal Academy, Baba Ya’u, Jalingo</p>
          </div>
        </div>
      </div>
    </div>,document.body)}
  </div>;
}
function defaultSalary(role:string,salaryOnly=false){ return salaryOnly?0:role==='admin'?250000:role==='teacher'?150000:180000; }
function SalaryVouchers({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const canUse=user.role==='admin'||user.role==='finance-officer';
  const accountStaff=(db.accounts||[]).filter((a:any)=>a.role!=='student'&&a.active!==false);
  const salaryOnlyStaff=(db.salaryStaff||[]).filter((staffMember:any)=>staffMember.active!==false).map((staffMember:any)=>({...staffMember,role:staffMember.role||'Non-teaching Staff',salaryOnly:true}));
  const staff=[...accountStaff,...salaryOnlyStaff];
  const [month,setMonth]=useState(11); const [year,setYear]=useState(2026); const [method,setMethod]=useState('Bank Transfer');
  const [amounts,setAmounts]=useState<Record<string,{gross:string;deduction:string}>>({});
  const [msg,setMsg]=useState(''); const [printing,setPrinting]=useState<any>(null); const [printAll,setPrintAll]=useState(false);
  const [newStaffName,setNewStaffName]=useState(''); const [newStaffRole,setNewStaffRole]=useState('');
  const vouchers=(db.salaryVouchers||[]).filter((v:any)=>v.month===month&&v.year===year);
  const totGross=vouchers.reduce((a:number,v:any)=>a+(v.gross||0),0), totDed=vouchers.reduce((a:number,v:any)=>a+(v.deduction||0),0), totNet=vouchers.reduce((a:number,v:any)=>a+(v.net||0),0);
  const amtFor=(id:string,role:string)=>amounts[id]||{gross:'',deduction:''};
  const setAmt=(id:string,k:string,v:string)=>setAmounts(s=>({...s,[id]:{...(s[id]||{gross:'',deduction:''}),[k]:v}}));
  const addSalaryStaff=(event:any)=>{
    event.preventDefault();
    if(!canUse) return;
    const name=newStaffName.trim();
    const role=newStaffRole.trim();
    if(!name||!role){setMsg('Enter the non-teaching staff member’s name and role.');return;}
    const normalizedName=name.toLowerCase();
    if(staff.some((staffMember:any)=>String(staffMember.name||'').trim().toLowerCase()===normalizedName)){
      setMsg('That staff member is already included in the salary list.');
      return;
    }
    let duplicate=false;
    const salaryStaffMember={id:uid('salary-staff'),name,role,active:true,createdAt:new Date().toISOString()};
    mutate((draft:any)=>{
      if((draft.accounts||[]).some((account:any)=>account.role!=='student'&&account.active!==false&&String(account.name||'').trim().toLowerCase()===normalizedName)){
        duplicate=true;
        return;
      }
      draft.salaryStaff=[salaryStaffMember,...(draft.salaryStaff||[])];
    });
    if(duplicate){setMsg('That staff member already has a staff account and appears in the salary list.');return;}
    setNewStaffName('');
    setNewStaffRole('');
    setMsg(`${name} (${role}) added to the salary list. No portal account was created.`);
  };
  const removeSalaryStaff=(id:string)=>{
    mutate((draft:any)=>{
      const staffMember=(draft.salaryStaff||[]).find((item:any)=>item.id===id);
      if(staffMember) staffMember.active=false;
    });
    setMsg('Staff member removed from future voucher runs. Existing vouchers are kept.');
  };
  const generate=()=>{
    if(!canUse) return;
    const missingSalary=staff.filter((staffMember:any)=>staffMember.salaryOnly&&!amounts[staffMember.id]?.gross?.trim());
    if(missingSalary.length){
      setMsg(`Enter a gross salary for ${missingSalary.map((staffMember:any)=>staffMember.name).join(', ')} before generating vouchers.`);
      return;
    }
    let created=0,updated=0;
    mutate((draft:any)=>{
      if(!Array.isArray(draft.salaryVouchers)) draft.salaryVouchers=[];
      staff.forEach((staffMember:any)=>{
        const amount=amounts[staffMember.id];
        const gross=Number(amount?.gross!==''&&amount?.gross!==undefined?amount.gross:defaultSalary(staffMember.role,staffMember.salaryOnly))||0;
        const deduction=Math.min(gross,Number(amount?.deduction)||0);
        const net=gross-deduction;
        const existing=draft.salaryVouchers.find((voucher:any)=>voucher.staffId===staffMember.id&&voucher.month===month&&voucher.year===year);
        if(existing){
          existing.gross=gross;
          existing.deduction=deduction;
          existing.net=net;
          existing.method=method;
          existing.preparedBy=user.name;
          updated++;
        }else{
          const sequence=draft.salaryVouchers.filter((voucher:any)=>voucher.month===month&&voucher.year===year).length+1;
          draft.salaryVouchers=[{id:uid('sal'),voucherNo:`SAL-${year}-${String(month+1).padStart(2,'0')}-${String(sequence).padStart(3,'0')}`,staffId:staffMember.id,staffName:staffMember.name,role:staffMember.role,month,year,gross,deduction,net,method,status:'Draft',preparedBy:user.name,createdAt:new Date().toISOString()},...draft.salaryVouchers];
          created++;
        }
      });
    });
    setMsg(`${created} voucher(s) created${updated?`, ${updated} updated`:''} for ${SALARY_MONTHS[month]} ${year} — for all ${staff.length} teachers and staff.`);
  };
  const setStatus=(id:string,status:string)=>mutate((d:any)=>{ const v=(d.salaryVouchers||[]).find((x:any)=>x.id===id); if(v)v.status=status; });
  if(!canUse) return <div className="rounded-lg border border-slate-200 bg-white p-6 text-slate-600 shadow-sm">Salary vouchers can be made only by Finance Officers and Administrators.</div>;
  return <div className="animate-fadeUp">
    <ToolHeader icon={<Banknote size={22}/>} title="Monthly Salary Vouchers" desc="Finance Officers and Administrators only — make monthly salary payment vouchers for all teachers and staff, then print each voucher."/>
    {msg && <p className="mt-4 flex items-center gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16}/>{msg}</p>}
    <form onSubmit={addSalaryStaff} className="mt-5 flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid min-w-[240px] flex-1 gap-3 sm:grid-cols-2"><Field label="Non-teaching staff name"><input value={newStaffName} onChange={event=>setNewStaffName(event.target.value)} placeholder="Staff member’s full name" className={inp}/></Field><Field label="Role / Job title"><input value={newStaffRole} onChange={event=>setNewStaffRole(event.target.value)} placeholder="e.g. Cleaner, Security" className={inp}/></Field></div>
      <button className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-bold text-white"><Plus size={16}/> Add to salary list</button>
    </form>
    <div className="mt-5 grid gap-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4">
      <Field label="Month"><select value={month} onChange={e=>setMonth(Number(e.target.value))} className={inp}>{SALARY_MONTHS.map((m,i)=><option key={m} value={i}>{m}</option>)}</select></Field>
      <Field label="Year"><select value={year} onChange={e=>setYear(Number(e.target.value))} className={inp}>{[2025,2026,2027,2028].map(y=><option key={y}>{y}</option>)}</select></Field>
      <Field label="Payment Method"><select value={method} onChange={e=>setMethod(e.target.value)} className={inp}><option>Bank Transfer</option><option>Cash</option><option>Cheque</option></select></Field>
      <div className="flex items-end"><button onClick={generate} className="w-full rounded-md bg-navy-900 px-4 py-2.5 font-bold text-white">Generate vouchers for all staff</button></div>
    </div>
    <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="px-5 pt-4"><h3 className="font-display text-xl font-semibold">Teachers &amp; Staff — {SALARY_MONTHS[month]} {year}</h3><p className="text-sm text-slate-500">Enter a gross salary and any deductions, then generate vouchers above. Set the salary for each salary-only non-teaching staff member; no portal account or default salary is assumed.</p></div>
      <div className="overflow-x-auto scrollbar-thin px-2 pb-2 pt-3"><table className="w-full min-w-[840px] text-sm"><thead><tr className="bg-navy-900 text-left text-white"><th className="px-3 py-2.5">Staff Name</th><th className="px-3 py-2.5">Role</th><th className="px-3 py-2.5">Gross Salary (₦)</th><th className="px-3 py-2.5">Deductions (₦)</th><th className="px-3 py-2.5">Net Payable (₦)</th><th className="px-3 py-2.5">Action</th></tr></thead><tbody>
      {staff.map((s:any)=>{ const a=amtFor(s.id,s.role); const gross=Number(a.gross!==''?a.gross:defaultSalary(s.role,s.salaryOnly))||0; const ded=Number(a.deduction)||0; return <tr key={s.id} className="border-b border-slate-100"><td className="px-3 py-2.5 font-semibold">{s.name}</td><td className="px-3 py-2.5">{s.salaryOnly?s.role:ROLE_META[s.role as keyof typeof ROLE_META]?.label||s.role}</td><td className="px-3 py-2.5"><input type="number" min="0" value={a.gross} onChange={e=>setAmt(s.id,'gross',e.target.value)} placeholder={defaultSalary(s.role,s.salaryOnly)?defaultSalary(s.role,s.salaryOnly).toLocaleString():'Enter amount'} className="w-36 rounded-md border border-slate-300 px-2.5 py-1.5" aria-label={`${s.name} gross salary`}/></td><td className="px-3 py-2.5"><input type="number" min="0" value={a.deduction} onChange={e=>setAmt(s.id,'deduction',e.target.value)} placeholder="0" className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5" aria-label={`${s.name} deductions`}/></td><td className="px-3 py-2.5 font-bold">{fmt(Math.max(0,gross-Math.min(gross,ded)))}</td><td className="px-3 py-2.5">{s.salaryOnly&&<button onClick={()=>removeSalaryStaff(s.id)} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-bold text-red-700">Remove</button>}</td></tr>; })}
      {staff.length===0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">No teacher/staff accounts or salary-only staff have been added.</td></tr>}
      </tbody></table></div>
    </div>
    <div className="mt-4 grid gap-3 sm:grid-cols-4"><Stat label="Vouchers this month" v={String(vouchers.length)}/><Stat label="Total gross" v={fmt(totGross)}/><Stat label="Total deductions" v={fmt(totDed)}/><Stat label="Net payable" v={fmt(totNet)}/></div>
    <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
      <h3 className="font-display text-2xl font-semibold">Payment Vouchers — {SALARY_MONTHS[month]} {year}</h3>
      <button onClick={()=>setPrintAll(true)} disabled={vouchers.length===0} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold hover:border-brand-600 disabled:cursor-not-allowed disabled:opacity-40"><Printer size={16}/> Print all staff list</button>
    </div>
    <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto scrollbar-thin"><table className="w-full min-w-[860px] text-sm"><thead><tr className="bg-navy-900 text-left text-white"><th className="px-3 py-2.5">Voucher No.</th><th className="px-3 py-2.5">Staff</th><th className="px-3 py-2.5">Gross</th><th className="px-3 py-2.5">Deductions</th><th className="px-3 py-2.5">Net Payable</th><th className="px-3 py-2.5">Method</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Action</th></tr></thead><tbody>
      {vouchers.map((v:any)=>(<tr key={v.id} className="border-b border-slate-100"><td className="px-3 py-2.5 font-mono text-[13px] font-bold">{v.voucherNo}</td><td className="px-3 py-2.5"><b>{v.staffName}</b><p className="text-xs capitalize text-slate-400">{ROLE_META[v.role as keyof typeof ROLE_META]?.label||v.role}</p></td><td className="px-3 py-2.5">{fmt(v.gross)}</td><td className="px-3 py-2.5">{fmt(v.deduction)}</td><td className="px-3 py-2.5 font-bold">{fmt(v.net)}</td><td className="px-3 py-2.5">{v.method}</td><td className="px-3 py-2.5"><StatusPill status={v.status}/></td><td className="px-3 py-2.5"><div className="flex flex-wrap gap-1.5"><button onClick={()=>setPrinting(v)} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold hover:border-brand-600"><Printer size={13}/> Print voucher</button>{v.status!=='Paid'?<button onClick={()=>setStatus(v.id,'Paid')} className="rounded-md bg-brand-600 px-2.5 py-1.5 text-xs font-bold text-white">Mark Paid</button>:<button onClick={()=>setStatus(v.id,'Draft')} className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-bold">To Draft</button>}<button onClick={()=>mutate((d:any)=>{d.salaryVouchers=d.salaryVouchers.filter((x:any)=>x.id!==v.id);})} className="rounded-md border border-red-200 px-2 py-1.5 text-red-600" aria-label="Delete voucher"><Trash2 size={13}/></button></div></td></tr>))}
      {vouchers.length===0 && <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-500">No vouchers for {SALARY_MONTHS[month]} {year} yet — set salaries above and choose “Generate vouchers for all staff”.</td></tr>}
    </tbody></table></div></div>
    {printAll && <div className="fixed inset-0 z-[75] overflow-auto bg-navy-950/70 p-3 sm:p-6" onClick={()=>setPrintAll(false)}>
      <div className="mx-auto max-w-5xl">
        <div className="no-print mb-3 flex justify-end gap-2">
          <button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-md bg-gold-400 px-4 py-2.5 text-sm font-bold text-navy-900"><Printer size={16}/> Print A4 staff list</button>
          <button onClick={()=>setPrintAll(false)} className="rounded-md bg-white px-4 py-2.5 text-sm font-bold"><X size={15} className="inline"/> Close</button>
        </div>
        <div id="print-report" className="staff-voucher-list bg-white p-8 shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="text-center">
            <img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 object-contain"/>
            <h2 className="mt-2 font-display text-2xl font-semibold">Yerima Ahmadu Royal Academy</h2>
            <p className="mt-1 text-xs" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p>
            <p className="mt-2 text-sm font-bold uppercase tracking-[0.2em] text-slate-600">Monthly Staff Payment Voucher List</p>
            <p className="mt-1 text-sm">{SALARY_MONTHS[month]} {year}</p>
          </div>
          <table className="mt-6 w-full border-collapse text-xs">
            <thead>
              <tr className="border border-slate-400 bg-slate-100 text-left">
                <th className="border border-slate-400 p-2">S/N</th>
                <th className="border border-slate-400 p-2">Staff Name</th>
                <th className="border border-slate-400 p-2">Role</th>
                <th className="border border-slate-400 p-2 text-right">Gross (₦)</th>
                <th className="border border-slate-400 p-2 text-right">Deductions (₦)</th>
                <th className="border border-slate-400 p-2 text-right">Net Pay (₦)</th>
                <th className="border border-slate-400 p-2">Staff Signature</th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v:any,index:number)=><tr key={v.id} className="border border-slate-400">
                <td className="border border-slate-400 p-2">{index+1}</td>
                <td className="border border-slate-400 p-2 font-semibold">{v.staffName}</td>
                <td className="border border-slate-400 p-2">{ROLE_META[v.role as keyof typeof ROLE_META]?.label||v.role}</td>
                <td className="border border-slate-400 p-2 text-right">{Number(v.gross||0).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                <td className="border border-slate-400 p-2 text-right">{Number(v.deduction||0).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                <td className="border border-slate-400 p-2 text-right font-bold">{Number(v.net||0).toLocaleString('en-NG',{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
                <td className="h-12 border border-slate-400 p-2"/>
              </tr>)}
            </tbody>
          </table>
          <div className="mt-5 grid grid-cols-3 gap-5 text-center text-xs">
            <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Prepared By / Finance Officer</p></div>
            <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Administrator</p></div>
            <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Date</p></div>
          </div>
        </div>
      </div>
    </div>}
    {printing && createPortal(<div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto bg-navy-950/70 p-4 backdrop-blur-sm" onClick={()=>setPrinting(null)}>
      <div className="w-full max-w-lg animate-pop">
        <div className="no-print mb-3 flex items-center justify-between gap-2"><p className="text-sm text-white/80">Salary payment voucher</p><div className="flex gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-sm font-bold text-navy-900"><Printer size={16}/> Print voucher</button><button onClick={()=>setPrinting(null)} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900"><X size={16}/> Close</button></div></div>
        <div id="print-report" className="salary-voucher overflow-hidden rounded-xl bg-white shadow-2xl" onClick={e=>e.stopPropagation()}>
          <div className="bg-navy-900 px-6 py-5 text-center text-white"><img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 rounded-md bg-white object-cover p-0.5"/><h3 className="mt-3 font-display text-2xl font-semibold">Yerima Ahmadu <span className="hero-italic text-gold-300">Royal Academy</span></h3><p className="text-xs text-white/70" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p><p className="mt-1 text-[11px] text-white/60">Baba Ya’u, Jalingo, Taraba State • yerimaahmaduroyalacademy@gmail.com</p><p className="mt-2 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">Monthly Salary Payment Voucher</p></div>
          <div className="space-y-2.5 px-6 py-5 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Voucher No.</span><b className="font-mono">{printing.voucherNo}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Month</span><b>{SALARY_MONTHS[printing.month]} {printing.year}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Staff Name</span><b>{printing.staffName}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Role</span><b className="capitalize">{ROLE_META[printing.role as keyof typeof ROLE_META]?.label||printing.role}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Payment Method</span><b>{printing.method}</b></div>
            <div className="flex justify-between"><span className="text-slate-500">Status</span><b>{printing.status}</b></div>
            <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-4">
              <div className="flex justify-between"><span className="text-slate-500">Gross Salary</span><b>{fmt(printing.gross)}</b></div>
              <div className="flex justify-between"><span className="text-slate-500">Deductions</span><b>({fmt(printing.deduction)})</b></div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base"><span className="font-bold">Net Payable</span><b>{fmt(printing.net)}</b></div>
            </div>
            <p className="text-xs text-slate-400">Prepared by {printing.preparedBy||user.name} • {printing.createdAt?new Date(printing.createdAt).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):''}</p>
            <div className="grid grid-cols-3 gap-5 pt-8 text-center text-xs">
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Staff Signature</p></div>
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Finance Officer</p></div>
              <div><div className="h-12 border-b border-slate-400"/><p className="mt-1.5 font-bold uppercase tracking-widest text-slate-500">Administrator</p></div>
            </div>
            <p className="text-center text-[11px] text-slate-400">Discipline and academic excellence • Yerima Ahmadu Royal Academy, Baba Ya’u, Jalingo</p>
          </div>
        </div>
      </div>
    </div>, document.body)}
  </div>;
}
function TermDates({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const saved=db.termDates||{};
  const [currentEnds,setCurrentEnds]=useState(saved.currentEnds||db.results?.[0]?.termEnds||'2025-12-12');
  const [nextBegins,setNextBegins]=useState(saved.nextBegins||db.results?.[0]?.nextTermBegins||'2026-01-12');
  const [nextEnds,setNextEnds]=useState(saved.nextEnds||'2026-04-10');
  const [msg,setMsg]=useState('');
  const fmtD=(s:string)=>s?new Date(s+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'2-digit',month:'short',year:'numeric'}):'—';
  const apply=(e:any)=>{ e.preventDefault(); if(!currentEnds||!nextBegins||!nextEnds){ setMsg('Please set all three dates before applying.'); return; } const count=(db.results||[]).length; mutate((d:any)=>{ (d.results||[]).forEach((r:any)=>{ r.termEnds=currentEnds; r.nextTermBegins=nextBegins; r.nextTermEnds=nextEnds; }); d.termDates={currentEnds,nextBegins,nextEnds,updatedBy:user.name,updatedAt:new Date().toISOString()}; const upsert=(title:string,date:string)=>{ const ex=(d.schedule||[]).find((s:any)=>s.kind==='term'&&s.title===title); if(ex) ex.date=date; else d.schedule=[{id:uid('sch'),kind:'term',title,term:'Next Term',session:'2025/2026',date,endDate:'',weekday:'',start:'',end:'',location:'',className:'',teacherId:''},...(d.schedule||[])]; }; upsert('Current term ends',currentEnds); upsert('Next term begins',nextBegins); upsert('Next term ends',nextEnds); }); setMsg(`Dates applied to all ${count} student result(s): term ends ${fmtD(currentEnds)}, next term begins ${fmtD(nextBegins)} and ends ${fmtD(nextEnds)}. Every report card now shows these dates.`); };
  return <div className="animate-fadeUp">
    <ToolHeader icon={<CalendarDays size={22}/>} title="Term Dates" desc="Set the current term end date and the next term’s start and end dates — they are automatically added to all students’ results and report cards."/>
    {msg && <p className="mt-4 flex items-start gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16} className="mt-0.5 shrink-0"/>{msg}</p>}
    <form onSubmit={apply} className="mt-6 max-w-2xl rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Current Term Ends"><input type="date" value={currentEnds} onChange={e=>setCurrentEnds(e.target.value)} className={inp}/></Field>
        <Field label="Next Term Begins"><input type="date" value={nextBegins} onChange={e=>setNextBegins(e.target.value)} className={inp}/></Field>
        <Field label="Next Term Ends"><input type="date" value={nextEnds} onChange={e=>setNextEnds(e.target.value)} className={inp}/></Field>
      </div>
      <div className="mt-4 rounded-md bg-slate-50 px-4 py-3 text-sm text-slate-600">Preview — on every report card: <b>Term ends:</b> {fmtD(currentEnds)} • <b>Next term begins:</b> {fmtD(nextBegins)} • <b>Next term ends:</b> {fmtD(nextEnds)}</div>
      <button className="mt-5 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700">Apply dates to all students’ results</button>
      <p className="mt-3 text-sm text-slate-500">This updates {(db.results||[]).length} saved result(s) in this browser right away{saved.updatedBy?` • Last set by ${saved.updatedBy}`:''}.</p>
    </form>
  </div>;
}
function Messages({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const isAdmin=user.role==='admin';
  const isSender=user.role==='exam-officer'||isAdmin;
  const teachers=(db.accounts||[]).filter((a:any)=>a.role==='teacher'&&a.active!==false);
  const staff=(db.accounts||[]).filter((a:any)=>a.role!=='student'&&a.active!==false);
  const recipients=isAdmin?staff.filter((a:any)=>a.id!==user.id):teachers;
  const [to,setTo]=useState(user.role==='admin'?'all-staff':'all-teachers'); const [subject,setSubject]=useState(''); const [body,setBody]=useState(''); const [msg,setMsg]=useState('');
  const all=(db.messages||[]);
  const sent=all.filter((m:any)=>m.fromId===user.id).sort((a:any,b:any)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const inbox=all.filter((m:any)=>((m.to==='all-staff'&&user.role!=='student')||(m.to==='all-teachers'&&user.role==='teacher')||m.to===user.id)&&m.fromId!==user.id).sort((a:any,b:any)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const unread=inbox.filter((m:any)=>!(m.readBy||[]).includes(user.id)).length;
  const send=(e:any)=>{ e.preventDefault(); if(!subject.trim()||!body.trim()){ setMsg('Add a subject and message before sending.'); return; } const toName=to==='all-staff'?'All Staff':to==='all-teachers'?'All Teachers':(recipients.find((recipient:any)=>recipient.id===to)?.name||'Staff member'); mutate((d:any)=>{ d.messages=[{id:uid('msg'),fromId:user.id,fromName:user.name,fromRole:user.role,to,toName,subject:subject.trim(),body:body.trim(),createdAt:new Date().toISOString(),readBy:[user.id]},...(d.messages||[])]; }); setMsg(`Message sent to ${toName}.`); setSubject(''); setBody(''); };
  const markRead=(id:string)=>mutate((d:any)=>{ const m=(d.messages||[]).find((x:any)=>x.id===id); if(m){ m.readBy=m.readBy||[]; if(!m.readBy.includes(user.id))m.readBy=[...m.readBy,user.id]; } });
  const card=(m:any,mode:string)=>(<div key={m.id} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-bold">{m.subject}</p><p className="text-xs text-slate-400">{mode==='sent'?`To ${m.toName}`:`From ${m.fromName} (${ROLE_META[m.fromRole as keyof typeof ROLE_META]?.label||m.fromRole})`} • {new Date(m.createdAt).toLocaleString('en-GB')}</p></div>{mode==='inbox'&&!(m.readBy||[]).includes(user.id)&&<span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600 ring-1 ring-red-200">Unread</span>}</div>
    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-slate-600">{m.body}</p>
    <div className="mt-3 flex flex-wrap items-center gap-2">{mode==='inbox'&&!(m.readBy||[]).includes(user.id)&&<button onClick={()=>markRead(m.id)} className="rounded-md bg-brand-600 px-3.5 py-2 text-sm font-bold text-white">Mark as read</button>}{mode==='sent'&&<span className="text-xs text-slate-400">Read by {Math.max(0,(m.readBy||[]).length-1)} recipient(s)</span>}{mode==='sent'&&<button onClick={()=>mutate((d:any)=>{d.messages=d.messages.filter((x:any)=>x.id!==m.id);})} className="ml-auto inline-flex items-center gap-1 text-sm font-bold text-red-500"><Trash2 size={14}/> Delete</button>}</div>
  </div>);
  return <div className="animate-fadeUp">
    <ToolHeader icon={<MessageSquare size={22}/>} title={isSender?'Messages & Alerts':'Messages'} desc={isAdmin?'Send messages to all staff or an individual staff member, and read your inbox.':user.role==='exam-officer'?'Send alerts to teachers and read staff messages.':'Read messages and alerts sent to staff.'}/>
    {msg && <p className="mt-4 flex items-center gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16}/>{msg}</p>}
    {isSender && <form onSubmit={send} className="mt-6 max-w-2xl rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="flex items-center gap-2 font-display text-xl font-semibold"><Send size={18}/> {isAdmin?'Send message to staff':'Send alert / message to teachers'}</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2"><Field label="Send To"><select value={to} onChange={e=>setTo(e.target.value)} className={inp}>{isAdmin?<option value="all-staff">All Staff</option>:<option value="all-teachers">All Teachers</option>}{recipients.map((recipient:any)=><option key={recipient.id} value={recipient.id}>{recipient.name}</option>)}</select></Field><Field label="Subject"><input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="e.g. Staff meeting — Friday 9am" className={inp}/></Field></div>
      <div className="mt-4"><Field label="Message"><textarea value={body} onChange={e=>setBody(e.target.value)} rows={4} placeholder={isAdmin?'Type your message to staff…':'Type your message to teachers…'} className={inp}/></Field></div>
      <button className="mt-4 inline-flex items-center gap-2 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700"><Send size={16}/> Send message</button>
    </form>}
    {unread>0 && <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700">You have {unread} unread staff message(s).</p>}
    {isSender && <><h3 className="mt-8 font-display text-2xl font-semibold">Sent Messages ({sent.length})</h3><div className="mt-3 space-y-3">{sent.map((m:any)=>card(m,'sent'))}{sent.length===0&&<p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No messages sent yet.</p>}</div></>}
    <><h3 className="mt-8 font-display text-2xl font-semibold">Inbox ({inbox.length})</h3><div className="mt-3 space-y-3">{inbox.map((m:any)=>card(m,'inbox'))}{inbox.length===0&&<p className="rounded-lg border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-slate-500">No staff messages yet.</p>}</div></>
  </div>;
}
function Signatures({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const [principal,setPrincipal]=useState(''); const [exam,setExam]=useState(''); const [msg,setMsg]=useState('');
  const canPrincipal=user.role==='admin'; const canExam=user.role==='admin'||user.role==='exam-officer';
  const read=(file:File,cb:(s:string)=>void)=>{ const r=new FileReader(); r.onload=()=>cb(String(r.result)); r.readAsDataURL(file); };
  const save=(kind:string)=>{ mutate((d:any)=>{ if(!d.signatures)d.signatures={principal:'',examOfficer:''}; if(kind==='principal'&&principal)d.signatures.principal=principal; if(kind==='exam'&&exam)d.signatures.examOfficer=exam; }); setMsg((kind==='principal'?'Principal':'Exam Officer')+' signature saved for future releases.'); };
  const clear=(kind:string)=>mutate((d:any)=>{ if(kind==='principal'){d.signatures.principal=''; setPrincipal('');} else {d.signatures.examOfficer=''; setExam('');} });
  const Card=({title,current,temp,setTemp,can,onSave,onClear,fallback}:{title:string;current:string;temp:string;setTemp:(s:string)=>void;can:boolean;onSave:()=>void;onClear:()=>void;fallback:string})=>(<div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400">{title}</h3>
    <div className="mt-3 flex h-24 items-center justify-center rounded-lg bg-slate-50 px-4">{(temp||current)?<img src={temp||current} alt={title+' signature'} className="max-h-20 object-contain"/>:<span className="font-hand text-3xl text-navy-800">{fallback}</span>}</div>
    <p className="mt-2 text-sm text-slate-500">{current?'Signature file saved — it will appear on newly released reports.':'No signature file'}</p>
    <label className="mt-4 block"><span className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-500">{title} Signature File</span><input type="file" accept="image/*" disabled={!can} onChange={e=>{const f=e.target.files?.[0]; if(f)read(f,setTemp);}} className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white disabled:opacity-50"/></label>
    {!can && <p className="mt-2 text-xs font-semibold text-amber-700">Your role cannot set this signature.</p>}
    <div className="mt-4 flex gap-2"><button disabled={!can||!temp} onClick={onSave} className="inline-flex items-center gap-1.5 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"><Upload size={15}/> Save {title} Signature</button>{current&&<button onClick={onClear} className="rounded-md border border-red-200 px-3.5 py-2.5 text-sm font-bold text-red-600">Clear</button>}</div>
  </div>);
  return <div className="animate-fadeUp">
    <ToolHeader icon={<PenLine size={22}/>} title="Report Signatures" desc="Keep the Exam Officer and Principal sign-offs separate."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600">Only upload a signature you are authorised to use. Exam Officer verification captures that signature; Administrator release captures the Principal signature. Previously released reports keep their original sign-offs.</p>
    <div className="mt-5 grid gap-4 md:grid-cols-2">
      <Card title="Principal" current={db.signatures?.principal||''} temp={principal} setTemp={setPrincipal} can={canPrincipal} onSave={()=>save('principal')} onClear={()=>clear('principal')} fallback="Principal, YARA"/>
      <Card title="Exam Officer" current={db.signatures?.examOfficer||''} temp={exam} setTemp={setExam} can={canExam} onSave={()=>save('exam')} onClear={()=>clear('exam')} fallback="Exam Officer"/>
    </div>
    <p className="mt-3 text-sm text-slate-500">Save only if the signature owner has authorised its use.</p>
  </div>;
}

function Administration({db,mutate,user}:{db:any;mutate:any;user:SessionUser}){
  const [tab,setTab]=useState<'accounts'|'settings'>('accounts'); const [msg,setMsg]=useState('');
  const [busy,setBusy]=useState(false);
  const [f,setF]=useState({name:'',role:'teacher',username:'',password:'',classes:[] as string[],subjects:[] as string[]});
  const [editingId,setEditingId]=useState<string|null>(null);
  const [accountQuery,setAccountQuery]=useState('');
  const [accountType,setAccountType]=useState('All');
  const [roleFilter,setRoleFilter]=useState('All');
  const [statusFilter,setStatusFilter]=useState('All');
  const [accountSort,setAccountSort]=useState('name');
  const [settings,setSettings]=useState({phone:db.settings?.phone||'',email:db.settings?.email||'yerimaahmaduroyalacademy@gmail.com',address:db.settings?.address||'',hours:db.settings?.hours||'',motto:db.settings?.motto||'',noticeTitle:db.settings?.noticeTitle||'',noticeMessage:db.settings?.noticeMessage||'',facebook:db.settings?.facebook||'',instagram:db.settings?.instagram||'',tiktok:db.settings?.tiktok||'',youtube:db.settings?.youtube||'',whatsapp:db.settings?.whatsapp||''});
  const availableSubjects=useMemo(()=>[...new Set(f.classes.flatMap(c=>sectionFor(c).subjects))],[f.classes]);
  const toggleClass=(c:string)=>setF(s=>{ const classes=s.classes.includes(c)?s.classes.filter(x=>x!==c):[...s.classes,c]; const subjects=[...new Set(classes.flatMap(cls=>sectionFor(cls).subjects))]; return {...s,classes,subjects:s.subjects.filter(subject=>subjects.includes(subject))}; });
  const toggleSubject=(subject:string)=>setF(s=>({...s,subjects:s.subjects.includes(subject)?s.subjects.filter(x=>x!==subject):[...s.subjects,subject]}));
  const emptyAccount=()=>({name:'',role:'teacher',username:'',password:'',classes:[] as string[],subjects:[] as string[]});
  const create=async(e:any)=>{
    e.preventDefault(); if(busy) return;
    if(!f.name.trim()||!f.username.trim()){setMsg('Add a staff name and username.'); return;}
    if(f.role==='teacher'&&(!f.classes.length||!f.subjects.length)){setMsg('Assign at least one class and one subject to the teacher.'); return;}
    if(!editingId){
      if(!f.password.trim()){setMsg('Set a password for the staff account.'); return;}
      if(f.password.length<6){setMsg('Choose a password with at least 6 characters.'); return;}
    }
    setBusy(true);
    try{
      if(editingId){
        const profile=await updateAccount({ id:editingId, name:f.name.trim(), username:f.username.trim(), role:f.role as any });
        mutate((d:any)=>{ const a=(d.accounts||[]).find((x:any)=>x.id===editingId); if(a){ a.name=profile.name; a.role=profile.role; a.username=profile.username; a.classes=f.classes; if(f.role==='teacher') a.subjects=f.subjects; else delete a.subjects; } });
        if(user.id===editingId){ setF({...emptyAccount(),name:profile.name,role:profile.role,username:profile.username,classes:f.classes,subjects:f.role==='teacher'?f.subjects:[]}); }
        setMsg('Account updated.');
      } else {
        const profile=await createAccount({ name:f.name.trim(), username:f.username.trim(), password:f.password, role:f.role as any });
        const subjects=f.subjects;
        const account={id:profile.id,name:profile.name,username:profile.username,role:profile.role,classes:f.classes,...(f.role==='teacher'?{subjects}:{}),active:true};
        mutate((d:any)=>{ d.accounts=[account,...(d.accounts||[]).filter((x:any)=>x.id!==profile.id)]; });
        setMsg('Staff account created — they can sign in with the username and password you set.');
      }
      setEditingId(null); setF(emptyAccount());
    }catch(err:any){ setMsg(err instanceof Error?err.message:String(err)); }
    finally{ setBusy(false); }
  };
  const edit=(a:any)=>{ setEditingId(a.id); setF({name:a.name,role:a.role,username:a.username,password:'',classes:a.classes||[],subjects:a.subjects||[]}); window.scrollTo({top:0,behavior:'smooth'}); };
  const resetStudentPassword=async(a:any)=>{
    if(busy) return;
    const resetTo=a.admissionNo||a.username;
    setBusy(true);
    try{ await setAccountPassword(a.id, resetTo); setMsg(`Password reset for ${a.name}. Ask the student to sign in with username ${resetTo} and password ${resetTo}, then change their password.`); }
    catch(err:any){ setMsg(err instanceof Error?err.message:String(err)); }
    finally{ setBusy(false); }
  };
  const toggleActive=async(a:any)=>{
    if(busy) return;
    const nextActive=a.active===false;
    setBusy(true);
    try{
      await setAccountActive(a.id, nextActive);
      mutate((d:any)=>{ const x=(d.accounts||[]).find((y:any)=>y.id===a.id); if(x) x.active=nextActive; });
      setMsg(nextActive?`${a.name}’s account has been enabled.`:`${a.name}’s account has been disabled — they can no longer sign in.`);
    }catch(err:any){ setMsg(err instanceof Error?err.message:String(err)); }
    finally{ setBusy(false); }
  };
  const saveSettings=(e:any)=>{ e.preventDefault(); const noticeTitle=settings.noticeTitle.trim(); const noticeMessage=settings.noticeMessage.trim(); if(Boolean(noticeTitle)!==Boolean(noticeMessage)){setMsg('Enter both the alert title and message, or clear both to remove the alert.'); return;} const socialLinks=['facebook','instagram','tiktok','youtube','whatsapp'] as const; for(const key of socialLinks){ const value=settings[key].trim(); if(!value) continue; try{ const url=new URL(value); if(url.protocol!=='https:'&&url.protocol!=='http:') throw new Error(); }catch{ setMsg(`Enter a valid http:// or https:// URL for ${key.charAt(0).toUpperCase()+key.slice(1)}, or leave it blank.`); return; } } mutate((d:any)=>{ d.settings={...settings,noticeTitle,noticeMessage}; }); setMsg(noticeTitle?'Website settings and social media links saved; the alert is posted.':'Website settings and social media links saved; the public alert was removed.'); };
  const filteredAccounts=useMemo(()=>{
    const query=accountQuery.trim().toLowerCase();
    const list=(db.accounts||[]).filter((a:any)=>{
      const typeMatch=accountType==='All'||(accountType==='Staff'&&a.role!=='student')||(accountType==='Students'&&a.role==='student');
      const roleMatch=roleFilter==='All'||a.role===roleFilter;
      const statusMatch=statusFilter==='All'||(statusFilter==='Active'&&a.active!==false)||(statusFilter==='Disabled'&&a.active===false);
      const searchText=[a.name,a.username,a.admissionNo,a.role,ROLE_META[a.role as keyof typeof ROLE_META]?.label,(a.classes||[]).join(' '),(a.subjects||[]).join(' ')].filter(Boolean).join(' ').toLowerCase();
      return typeMatch&&roleMatch&&statusMatch&&(!query||searchText.includes(query));
    });
    return [...list].sort((a:any,b:any)=>{
      if(accountSort==='name-desc') return (b.name||'').localeCompare(a.name||'');
      if(accountSort==='username') return (a.username||'').localeCompare(b.username||'');
      if(accountSort==='role') return (a.role||'').localeCompare(b.role||'')||(a.name||'').localeCompare(b.name||'');
      if(accountSort==='role-desc') return (b.role||'').localeCompare(a.role||'')||(a.name||'').localeCompare(b.name||'');
      if(accountSort==='status') return (a.active===false?1:0)-(b.active===false?1:0)||(a.name||'').localeCompare(b.name||'');
      return (a.name||'').localeCompare(b.name||'');
    });
  },[db.accounts,accountQuery,accountType,roleFilter,statusFilter,accountSort]);
  return <div className="animate-fadeUp">
    <ToolHeader icon={<Settings size={22}/>} title="Administration" desc="Manage portal accounts, class assignments and public website details."/>
    {msg && <p className="mt-4 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{msg}</p>}
    <div className="mt-5 flex gap-2">{(['accounts','settings'] as const).map(t=>(<button key={t} onClick={()=>setTab(t)} className={`rounded-full px-4 py-2 text-sm font-bold capitalize ${tab===t?'bg-navy-900 text-white':'bg-white ring-1 ring-slate-300'}`}>{t==='accounts'?'Accounts':'Website Settings'}</button>))}</div>
    {tab==='accounts' ? <>
      <form onSubmit={create} className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><h3 className="font-display text-xl font-semibold">{editingId?'Edit account':'Create a Staff Account'}</h3><div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Staff Name"><input value={f.name} onChange={e=>setF({...f,name:e.target.value})} placeholder="Full name" className={inp}/></Field>
        <Field label="Role"><select value={f.role} onChange={e=>setF({...f,role:e.target.value})} className={inp}>{Object.entries(ROLE_META).map(([k,v])=><option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Field label="Username"><input value={f.username} onChange={e=>setF({...f,username:e.target.value})} placeholder="e.g. teacher" className={inp}/></Field>
        {editingId ? <Field label="Password"><p className="rounded-md bg-slate-50 px-3 py-2.5 text-sm text-slate-500">Passwords are not shown. Use Reset Password to give a student a new password.</p></Field> : <Field label="Password"><input type="password" value={f.password} onChange={e=>setF({...f,password:e.target.value})} placeholder="At least 6 characters" className={inp} autoComplete="new-password"/></Field>}
      </div><p className="mb-1.5 mt-4 text-[11px] font-bold uppercase tracking-widest text-slate-500">Assigned Classes</p><div className="flex flex-wrap gap-1.5">{CLASSES.map(c=>(<button type="button" key={c} onClick={()=>toggleClass(c)} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${f.classes.includes(c)?'bg-brand-600 text-white':'bg-slate-100 text-slate-600 hover:bg-brand-100'}`}>{c}</button>))}</div>
      {f.role==='teacher'&&<div className="mt-5"><p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-slate-500">Subjects this teacher can access</p>{availableSubjects.length? <div className="flex flex-wrap gap-1.5">{availableSubjects.map(subject=><button type="button" key={subject} onClick={()=>toggleSubject(subject)} className={`rounded-full px-3 py-1.5 text-[13px] font-bold ${f.subjects.includes(subject)?'bg-brand-600 text-white':'bg-slate-100 text-slate-600 hover:bg-brand-100'}`}>{subject}</button>)}</div>:<p className="rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-500">Select assigned class(es) to choose this teacher’s subjects.</p>}<p className="mt-2 text-xs text-slate-500">The teacher will only be able to enter marks for selected subjects in their assigned classes.</p></div>}
      <div className="mt-5 flex gap-2"><button disabled={busy} className="rounded-md bg-navy-900 px-5 py-3 font-bold text-white disabled:opacity-60">{busy?'Saving…':editingId?'Save changes':'Create Staff Account'}</button>{editingId&&<button type="button" onClick={()=>{setEditingId(null); setF(emptyAccount());}} className="rounded-md border border-slate-300 px-4 py-3 font-bold">Cancel edit</button>}</div></form>
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-semibold">Accounts ({filteredAccounts.length})</h3>
        <span className="text-sm text-slate-500">{db.accounts?.length||0} total accounts</span>
      </div>
      <div className="mt-3 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-2 lg:grid-cols-5">
        <label className="relative lg:col-span-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/><input value={accountQuery} onChange={e=>setAccountQuery(e.target.value)} placeholder="Search name, username, admission no…" className={inp+' pl-9'}/></label>
        <Field label="Account type"><select value={accountType} onChange={e=>setAccountType(e.target.value)} className={inp}><option>All</option><option>Staff</option><option>Students</option></select></Field>
        <Field label="Role"><select value={roleFilter} onChange={e=>setRoleFilter(e.target.value)} className={inp}><option>All</option>{Object.entries(ROLE_META).map(([key,meta])=><option key={key} value={key}>{meta.label}</option>)}</select></Field>
        <Field label="Status"><select value={statusFilter} onChange={e=>setStatusFilter(e.target.value)} className={inp}><option>All</option><option>Active</option><option>Disabled</option></select></Field>
        <Field label="Sort by"><select value={accountSort} onChange={e=>setAccountSort(e.target.value)} className={inp}><option value="name">Name A–Z</option><option value="name-desc">Name Z–A</option><option value="username">Username A–Z</option><option value="role">Role A–Z</option><option value="role-desc">Role Z–A</option><option value="status">Active first</option></select></Field>
      </div>
      <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">{filteredAccounts.map((a:any)=>(<div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"><div className="flex items-center gap-2.5"><Avatar name={a.name} photo={a.photo} size={34} role={a.role}/><div><p className="font-bold">{a.name}</p><p className="text-sm text-slate-500">{ROLE_META[a.role as keyof typeof ROLE_META]?.label||a.role} / {a.username}{a.classes?.length?` • Classes: ${a.classes.join(', ')}`:''}{a.role==='teacher'&&a.subjects?.length?` • Subjects: ${a.subjects.join(', ')}`:''}{a.admissionNo?` • ${a.admissionNo}`:''}</p></div></div><div className="flex items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${a.active===false?'bg-red-50 text-red-700 ring-red-200':'bg-emerald-50 text-emerald-700 ring-emerald-200'}`}>{a.active===false?'Disabled':'Active'}</span><button onClick={()=>edit(a)} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold">Edit</button>{a.role==='student' && <button disabled={busy} onClick={()=>resetStudentPassword(a)} className="rounded-md border border-brand-600/40 bg-brand-50 px-3 py-1.5 text-sm font-bold text-brand-700 hover:bg-brand-100 disabled:opacity-60">Reset Password</button>}{a.id!==user.id&&<button disabled={busy} onClick={()=>toggleActive(a)} className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-bold disabled:opacity-60">{a.active===false?'Enable':'Disable'}</button>}</div></div>))}{filteredAccounts.length===0&&<p className="px-5 py-10 text-center text-slate-500">No accounts match the selected search and filters.</p>}</div>
    </> : <form onSubmit={saveSettings} className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="font-display text-xl font-semibold">Public website details</h3>
      <p className="mt-1 text-sm text-slate-500">These appear in the top bar, contact section and footer of the public site.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Phone"><input value={settings.phone} onChange={e=>setSettings({...settings,phone:e.target.value})} className={inp}/></Field>
        <Field label="School Email"><input type="email" value={settings.email} onChange={e=>setSettings({...settings,email:e.target.value})} className={inp}/></Field>
        <Field label="School hours"><input value={settings.hours} onChange={e=>setSettings({...settings,hours:e.target.value})} className={inp}/></Field>
        <div className="sm:col-span-2"><Field label="Address"><input value={settings.address} onChange={e=>setSettings({...settings,address:e.target.value})} className={inp}/></Field></div>
        <div className="sm:col-span-2"><Field label="Motto"><input value={settings.motto} onChange={e=>setSettings({...settings,motto:e.target.value})} className={inp}/></Field></div>
        <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <h4 className="font-bold text-navy-900">School social media accounts</h4>
          <p className="mt-1 text-sm text-slate-600">Add each full public profile link to display it on the school website. Leave unused accounts blank.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Facebook URL"><input type="url" value={settings.facebook} onChange={e=>setSettings({...settings,facebook:e.target.value})} placeholder="https://facebook.com/your-school" className={inp}/></Field>
            <Field label="Instagram URL"><input type="url" value={settings.instagram} onChange={e=>setSettings({...settings,instagram:e.target.value})} placeholder="https://instagram.com/your-school" className={inp}/></Field>
            <Field label="TikTok URL"><input type="url" value={settings.tiktok} onChange={e=>setSettings({...settings,tiktok:e.target.value})} placeholder="https://tiktok.com/@your-school" className={inp}/></Field>
            <Field label="YouTube URL"><input type="url" value={settings.youtube} onChange={e=>setSettings({...settings,youtube:e.target.value})} placeholder="https://youtube.com/@your-school" className={inp}/></Field>
            <Field label="WhatsApp URL"><input type="url" value={settings.whatsapp} onChange={e=>setSettings({...settings,whatsapp:e.target.value})} placeholder="https://wa.me/234..." className={inp}/></Field>
          </div>
        </div>
        <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
          <h4 className="font-bold text-navy-900">Website alert</h4>
          <p className="mt-1 text-sm text-slate-600">Post an announcement on the public homepage. Clear both fields and save to remove it.</p>
          <div className="mt-3 space-y-3">
            <Field label="Alert title"><input value={settings.noticeTitle} onChange={e=>setSettings({...settings,noticeTitle:e.target.value})} placeholder="e.g. Second Term Begins Monday" className={inp}/></Field>
            <Field label="Alert message"><textarea value={settings.noticeMessage} onChange={e=>setSettings({...settings,noticeMessage:e.target.value})} rows={3} placeholder="Write the announcement for families and visitors…" className={inp}/></Field>
          </div>
        </div>
      </div>
      <button className="mt-5 rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Save details &amp; post alert</button>
    </form>}
  </div>;
}
