import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, UserPlus, Search, LogIn, LogOut, GraduationCap, Wallet, Banknote, FileText, ClipboardCheck, CalendarDays, PenLine, Settings, Table, LayoutGrid, Check, Copy, ShieldAlert, AlertCircle, Sparkles, KeyRound, Camera, MessageSquare, Trash2, Printer } from 'lucide-react';
import { CLASSES, ROLE_META, TOOL_HASH, fmt, uid, type Role, type SessionUser, type SyncState } from '../lib/store';
import { bootstrapAdmin, getSetupState, sessionFromProfile, signInWithUsername, signOutAuth } from '../lib/auth';
import { fetchApplicationStatus, isMissingRpcError, submitEnrollmentApplication } from '../lib/sync';
import { Avatar } from './ProfilePhoto';
import StudentTools from './StudentTools';
import StaffTools from './StaffTools';

const ICONS:any = { GraduationCap, Wallet, Banknote, FileText, ClipboardCheck, CalendarDays, PenLine, Settings, Table, UserPlus, KeyRound, Camera, MessageSquare };
export function ToolIcon({name,size=20}:{name:string;size?:number}){ const C=ICONS[name]||FileText; return <C size={size}/>; }
const ROLES: Role[] = ['admin','finance-officer','exam-officer','admission-officer','teacher','student'];

export type PortalRoute = { kind:'home'|'enroll'|'app-status'|'login-chooser'|'login'|'dashboard'|'tool'|'restricted'; role?:Role; tool?:string; presetClass?:string };

export default function Portal({ route, db, mutate, user, login, logout, navigate, goSite, sync }:{ route:PortalRoute; db:any; mutate:(fn:(d:any)=>any)=>void; user:SessionUser|null; login:(u:SessionUser)=>void; logout:()=>void; navigate:(h:string)=>void; goSite:(id?:string)=>void; sync:SyncState }){
  const [setup,setSetup]=useState<'unknown'|'needed'|'done'>(()=>((db.accounts||[]).length?'done':'unknown'));
  useEffect(()=>{
    let cancelled=false;
    getSetupState()
      .then(res=>{ if(!cancelled) setSetup(res.needsSetup?'needed':'done'); })
      .catch(()=>{ if(!cancelled) setSetup(prev=>prev==='unknown'?(((db.accounts||[]).length)?'done':'needed'):prev); });
    return ()=>{ cancelled=true; };
  },[]); // eslint-disable-line
  if(route.kind==='login-chooser' || route.kind==='login'){
    if(setup==='unknown') return <LoginShell goSite={goSite} right={<>
      <button onClick={()=>goSite('home')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15}/> Back to Website</button>
      <p className="eyebrow mt-8 text-brand-600">School Portal</p><h1 className="mt-3 font-display text-4xl font-semibold">Checking school accounts…</h1><p className="mt-2 text-slate-600">Please wait a moment while we check whether the portal has been set up.</p>
    </>}/>;
    if(setup==='needed') return <FirstAdminSetup mutate={mutate} goSite={goSite} onAlreadySetUp={()=>setSetup('done')} onCreated={(u)=>{login(u); navigate('#portal/staff-dashboard');}}/>;
    if(route.kind==='login' && route.role) return <RoleLogin role={route.role} db={db} login={(u)=>{login(u); navigate('#portal/staff-dashboard');}} navigate={navigate} goSite={goSite}/>;
    return <LoginChooser navigate={navigate} goSite={goSite}/>;
  }
  // tools requiring auth handled by App route resolution, but guard here too
  const shellProps={ db, mutate, user: user as SessionUser, logout, navigate, goSite, sync };
  if(route.kind==='tool' && user){
    return (
      <StaffShell {...shellProps} tool={route.tool!}>
        {(['results','fees','change-password','profile-photo'].includes(route.tool||'')) ? <StudentTools db={db} mutate={mutate} user={user} navigate={navigate}/> : <StaffTools tool={route.tool||''} db={db} mutate={mutate} user={user} navigate={navigate}/>} 
      </StaffShell>
    );
  }
  if(route.kind==='dashboard' && user) return <StaffShell {...shellProps} tool="dashboard"><DashboardHome db={db} user={user} navigate={navigate}/></StaffShell>;
  if(route.kind==='restricted') return <StaffShell {...shellProps} tool=""><Restricted user={user} navigate={navigate}/></StaffShell>;
  if(route.kind==='enroll') return <PublicShell {...shellProps} active="apply"><EnrollForm db={db} mutate={mutate} presetClass={route.presetClass} navigate={navigate}/></PublicShell>;
  if(route.kind==='app-status') return <PublicShell {...shellProps} active="status"><AppStatus db={db} navigate={navigate}/></PublicShell>;
  return <PublicShell {...shellProps} active="home"><PublicPortalHome navigate={navigate}/></PublicShell>;
}

function TopBar({user,logout,navigate,goSite,crumb}:{user:SessionUser|null;logout:()=>void;navigate:(h:string)=>void;goSite:(id?:string)=>void;crumb:string}){
  return <div className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
    <button onClick={()=>goSite('home')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50"><ArrowLeft size={15}/> Website</button>
    <button onClick={()=>navigate(user?'#portal/staff-dashboard':'#portal/home')} className="flex min-w-0 items-center gap-2.5 text-left">
      <img src="/assets/original/logo.png" alt="" className="h-9 w-8 shrink-0 rounded object-contain"/>
      <span className="min-w-0 leading-tight"><span className="block truncate font-display text-[16px] font-semibold">Yerima Ahmadu Royal Academy</span><span className="block text-[9px] font-bold uppercase tracking-[0.25em] text-slate-500">{crumb}</span></span>
    </button>
    <div className="ml-auto flex items-center gap-3">
      {user ? <><span className="hidden text-sm font-medium text-slate-600 sm:block">{user.name} / {ROLE_META[user.role].label}</span><button onClick={()=>{logout(); navigate('#portal/home');}} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50"><LogOut size={15}/> Sign out</button></> : <button onClick={()=>navigate('#portal/staff-login')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold hover:bg-slate-50"><LogIn size={15}/> Logins</button>}
    </div>
  </div>;
}
function PreviewBanner({sync}:{sync:SyncState}){
  if(sync.status==='synced') return <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-[13px] text-emerald-900"><Check size={16} className="mt-0.5 shrink-0"/><span><b>Connected to Supabase.</b> Changes are saved to the school database{sync.lastSyncedAt?` — last synced ${new Date(sync.lastSyncedAt).toLocaleTimeString()}`:''}.</span></div>;
  if(sync.status==='error') return <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-[13px] text-amber-900"><AlertCircle size={16} className="mt-0.5 shrink-0"/><span><b>Saved on this device only.</b> The school database is unavailable right now, so changes stay in this browser{sync.error?` (${sync.error})`:''}.</span></div>;
  return <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[13px] text-slate-600"><Sparkles size={16} className="mt-0.5 shrink-0"/><span>Connecting to the school database…</span></div>;
}

export function PublicShell({children,active,navigate,goSite,user,logout,sync}:{children:any;active:string;navigate:(h:string)=>void;goSite:(id?:string)=>void;user:SessionUser|null;logout:()=>void;sync:SyncState}){
  const item=(id:string,label:string,icon:any,hash:string)=>(<button onClick={()=>navigate(hash)} className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition ${active===id?'bg-white/10 text-white shadow-[inset_3px_0_0_#e3c878]':'text-white/75 hover:bg-white/5 hover:text-white'}`}>{icon} {label}</button>);
  return <div className="min-h-screen bg-[#f7f7f2] font-sans text-navy-900">
    <TopBar user={user} logout={logout} navigate={navigate} goSite={goSite} crumb="School Portal"/>
    <div className="flex flex-col md:min-h-[calc(100vh-57px)] md:flex-row">
      <aside className="bg-navy-900 px-3 py-4 md:w-60 md:shrink-0 md:px-4 md:py-6">
        <p className="px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">School Services</p>
        <div className="mt-3 flex gap-1 md:grid md:gap-1">{item('apply','Apply for Admission',<UserPlus size={17}/>,'#portal/enroll')}{item('status','Application Status',<Search size={17}/>,'#portal/application-status')}{item('home','Role Logins',<LogIn size={17}/>,'#portal/staff-login')}</div>
        <p className="mt-auto hidden px-3 pt-10 text-xs text-white/40 md:block">YARA / Academic Management</p>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6"><PreviewBanner sync={sync}/><div className="mt-5">{children}</div></main>
    </div>
  </div>;
}

export function StaffShell({children,tool,navigate,goSite,user,logout,db,mutate,sync}:{children:any;tool:string;navigate:(h:string)=>void;goSite:(id?:string)=>void;user:SessionUser;logout:()=>void;db:any;mutate:any;sync:SyncState}){
  const tools=ROLE_META[user.role].tools;
  const myPhoto=(db.accounts||[]).find((a:any)=>a.id===user.id)?.photo as string|undefined;
  const unreadMsgs=user.role!=='student'?(db.messages||[]).filter((m:any)=>((m.to==='all-staff'&&m.fromId!==user.id)||(m.to==='all-teachers'&&user.role==='teacher')||m.to===user.id)&&!(m.readBy||[]).includes(user.id)).length:0;
  const canEditPhoto=user.role==='teacher'||user.role==='student';
  const item=(id:string,label:string,icon:string)=>(<button key={id} onClick={()=>navigate('#portal/'+TOOL_HASH[id])} className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition ${tool===id?'bg-white/10 text-white shadow-[inset_3px_0_0_#e3c878]':'text-white/75 hover:bg-white/5 hover:text-white'}`}>{icon==='LayoutGrid'?<LayoutGrid size={17}/>:<ToolIcon name={icon} size={17}/>} {label}{id==='messages'&&unreadMsgs>0&&<span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">{unreadMsgs}</span>}</button>);
  return <div className="min-h-screen bg-[#f7f7f2] font-sans text-navy-900">
    <TopBar user={user} logout={logout} navigate={navigate} goSite={goSite} crumb="School Portal"/>
    <div className="flex flex-col md:min-h-[calc(100vh-57px)] md:flex-row">
      <aside className="bg-navy-900 px-3 py-4 md:w-60 md:shrink-0 md:px-4 md:py-6">
        <p className="px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-white/50">{ROLE_META[user.role].label}</p>
        <button onClick={canEditPhoto?()=>navigate('#portal/profile-photo'):undefined} className="mx-1 mt-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition hover:bg-white/5" title={canEditPhoto?'Update your passport photo':undefined}>
          <Avatar name={user.name} photo={myPhoto} size={38} role={user.role}/>
          <span className="min-w-0"><span className="block max-w-[150px] truncate text-sm font-bold text-white">{user.name}</span><span className="block text-[11px] text-white/60">{canEditPhoto?'Update passport photo':'Passport photo'}</span></span>
        </button>
        <div className="mt-3 flex gap-1 overflow-x-auto pb-1 md:grid md:overflow-visible md:pb-0 scrollbar-thin">
          <button onClick={()=>navigate('#portal/staff-dashboard')} className={`flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-sm font-semibold transition md:w-full ${tool==='dashboard'?'bg-white/10 text-white shadow-[inset_3px_0_0_#e3c878]':'text-white/75 hover:bg-white/5 hover:text-white'}`}><LayoutGrid size={17}/> Workspace</button>
          {tools.map(t=>item(t.id,t.label,t.icon))}
        </div>
        <p className="mt-auto hidden px-3 pt-10 text-xs text-white/40 md:block">YARA / Academic Management</p>
      </aside>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6"><PreviewBanner sync={sync}/><div className="mt-5">{children}</div></main>
    </div>
  </div>;
}

function PublicPortalHome({navigate}:{navigate:(h:string)=>void}){
  return <div><div className="relative overflow-hidden rounded-lg bg-brand-100 px-6 py-9 sm:px-10">
    <div className="dot-pattern absolute inset-0 opacity-60"/><div className="relative"><p className="eyebrow text-brand-700">YARA Digital Campus</p><h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">School Portal</h1><p className="mt-2 text-slate-600">Choose a role to sign in, or continue with admissions.</p></div>
  </div>
  <h2 className="mt-8 font-display text-2xl font-semibold">Quick access</h2>
  <div className="mt-4 grid gap-3 sm:grid-cols-2">
    <QuickAccess icon={<GraduationCap size={20}/>} title="My Results" desc="View and print your released report cards." onClick={()=>navigate('#portal/results')}/>
    <QuickAccess icon={<UserPlus size={20}/>} title="Apply for Admission" desc="Begin a new admission application." onClick={()=>navigate('#portal/enroll')}/>
    <QuickAccess icon={<Search size={20}/>} title="Application Status" desc="Check a saved application using its reference." onClick={()=>navigate('#portal/application-status')}/>
    <QuickAccess icon={<LogIn size={20}/>} title="Role Logins" desc="Choose the workspace for your school role." onClick={()=>navigate('#portal/staff-login')}/>
  </div></div>;
}
function QuickAccess({icon,title,desc,onClick}:{icon:any;title:string;desc:string;onClick:()=>void}){ return <button onClick={onClick} className="group flex items-center gap-4 rounded-lg border border-slate-200 bg-white px-5 py-4 text-left shadow-sm transition hover:border-brand-600 hover:shadow"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">{icon}</span><span className="min-w-0 flex-1"><span className="block font-bold">{title}</span><span className="block truncate text-sm text-slate-500">{desc}</span></span><ArrowRight size={18} className="text-brand-600 transition group-hover:translate-x-1"/></button>; }

function DashboardHome({db,user,navigate}:{db:any;user:SessionUser;navigate:(h:string)=>void}){
  const meta=ROLE_META[user.role];
  const stats = useMemo(()=>[
    {label:'Students on register', value:(db.roster||[]).length},
    {label:'Pending applications', value:(db.enrollments||[]).filter((e:any)=>e.status==='Pending').length},
    {label:'Fees collected', value:'₦'+(db.payments||[]).reduce((a:number,p:any)=>a+(p.amountPaid||0),0).toLocaleString()},
    {label:'Published assessments', value:(db.assessments||[]).filter((a:any)=>a.status==='Published').length},
  ],[db]);
  return <div className="animate-fadeUp">
    <div className="relative overflow-hidden rounded-lg bg-brand-100 px-6 py-9 sm:px-10"><div className="dot-pattern absolute inset-0 opacity-60"/><div className="relative"><p className="eyebrow text-brand-700">YARA Digital Campus</p><h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">{meta.label} Workspace</h1><p className="mt-2 text-slate-600">{meta.desc}</p></div></div>
    {(user.role==='admin'||user.role==='admission-officer'||user.role==='finance-officer') && <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(s=>(<div key={s.label} className="rounded-lg border border-slate-200 bg-white px-4 py-3.5 shadow-sm"><p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">{s.label}</p><p className="mt-1 font-display text-2xl font-semibold">{s.value}</p></div>))}</div>}
    <h2 className="mt-8 font-display text-2xl font-semibold">Your tools</h2>
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {meta.tools.map(t=>(<QuickAccess key={t.id} icon={<ToolIcon name={t.icon}/>} title={t.label} desc={t.desc} onClick={()=>navigate('#portal/'+TOOL_HASH[t.id])}/>))}
    </div>
  </div>;
}

function Restricted({user,navigate}:{user:SessionUser|null;navigate:(h:string)=>void}){
  return <div className="mx-auto max-w-lg rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm animate-fadeUp"><span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-amber-50 text-amber-600"><ShieldAlert size={26}/></span><h1 className="mt-4 font-display text-3xl font-semibold">Access Restricted</h1><p className="mt-2 text-slate-600">This tool is not available for your role{user?` (${ROLE_META[user.role].label})`:''}.</p><button onClick={()=>navigate('#portal/staff-dashboard')} className="mt-6 inline-flex items-center gap-2 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700">Back to Your Workspace <ArrowRight size={16}/></button></div>;
}

function LoginShell({right,goSite}:{right:any;goSite:(id?:string)=>void}){
  return <div className="min-h-screen bg-navy-900 p-4 font-sans sm:p-8">
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl overflow-hidden rounded-xl bg-white shadow-2xl md:grid-cols-2">
      <div className="relative hidden flex-col items-center justify-center bg-gradient-to-br from-navy-800 via-navy-900 to-brand-700 px-8 py-12 text-center text-white md:flex">
        <div className="absolute inset-0 opacity-20" style={{background:'radial-gradient(circle at 30% 20%, #5aa3a0 0, transparent 45%), radial-gradient(circle at 80% 90%, #2f6f6e 0, transparent 50%)'}}/>
        <div className="relative"><p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/60">Academic Management System</p>
        <img src="/assets/original/logo.png" alt="YARA emblem" className="mx-auto mt-5 h-28 w-24 rounded-md bg-white object-contain p-1 shadow-lg"/>
        <h1 className="mt-5 font-display text-4xl leading-tight font-semibold">Yerima Ahmadu<br/><span className="hero-italic text-[#bcd8d2]">Royal Academy</span></h1>
        <p className="mt-3 text-white/75" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p>
        <p className="mt-2 text-sm text-white/60">Baba Ya’u, Jalingo</p></div>
      </div>
      <div className="relative px-6 py-8 sm:px-10 sm:py-10">{right}</div>
    </div>
  </div>;
}
function LoginChooser({navigate,goSite}:{navigate:(h:string)=>void;goSite:(id?:string)=>void}){
  return <LoginShell goSite={goSite} right={<>
    <button onClick={()=>goSite('home')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15}/> Back to Website</button>
    <p className="eyebrow mt-8 text-brand-600">School Portal</p><h1 className="mt-3 font-display text-4xl font-semibold">Choose your login</h1><p className="mt-2 text-slate-600">Select the role assigned to you by the school.</p>
    <div className="mt-6 divide-y divide-slate-100 border-y border-slate-100">
      {ROLES.map(r=>(<button key={r} onClick={()=>navigate(`#portal/staff-login?role=${r}`)} className="group flex w-full items-center justify-between py-3.5 text-left"><span className="font-bold text-navy-900">{ROLE_META[r].label} Login</span><ArrowRight size={17} className="text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-600"/></button>))}
    </div>
  </>}/>;
}
function FirstAdminSetup({mutate,goSite,onCreated,onAlreadySetUp}:{mutate:(fn:(d:any)=>any)=>void;goSite:(id?:string)=>void;onCreated:(u:SessionUser)=>void;onAlreadySetUp:()=>void}){
  const [name,setName]=useState(''); const [username,setUsername]=useState(''); const [password,setPassword]=useState(''); const [confirm,setConfirm]=useState(''); const [err,setErr]=useState(''); const [busy,setBusy]=useState(false);
  const submit=async(e:any)=>{ e.preventDefault(); if(busy) return; setErr(''); const n=name.trim(); const u=username.trim(); if(!n||!u){ setErr('Enter the administrator’s full name and a username.'); return; } if(password.length<6){ setErr('Choose a password with at least 6 characters.'); return; } if(password!==confirm){ setErr('The passwords do not match.'); return; } setBusy(true); try{ const profile=await bootstrapAdmin(n,u,password); const signedIn=await signInWithUsername(u,password); const account={id:profile.id,name:profile.name,username:profile.username,role:'admin' as const,classes:[] as string[],active:true}; mutate((d:any)=>{ d.accounts=[account,...(d.accounts||[]).filter((a:any)=>a.id!==profile.id)]; }); onCreated(sessionFromProfile(signedIn,account)); }catch(e:any){ const msg=e instanceof Error?e.message:String(e); if(/setup is already complete/i.test(msg)){ onAlreadySetUp(); return; } setErr(msg); }finally{ setBusy(false); } };
  return <LoginShell goSite={goSite} right={<>
    <button onClick={()=>goSite('home')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15}/> Back to Website</button>
    <p className="eyebrow mt-8 text-brand-600">School Portal</p><h1 className="mt-3 font-display text-4xl font-semibold">Set up your administrator account</h1><p className="mt-2 text-slate-600">No accounts exist yet. Create the school Administrator account first — you can add teacher, finance and other staff accounts from Administration afterwards.</p>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <Field label="Full Name"><input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Mallam Yerima Ahmadu" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoFocus autoComplete="name"/></Field>
      <Field label="Username"><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Choose an administrator username" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoComplete="username"/></Field>
      <Field label="Password"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoComplete="new-password"/></Field>
      <Field label="Confirm Password"><input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat the password" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoComplete="new-password"/></Field>
      {err && <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{err}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-md bg-navy-900 py-3.5 font-bold text-white hover:bg-navy-700 disabled:opacity-60">{busy?'Creating account…':'Create Administrator Account'} <ArrowRight size={17}/></button>
    </form>
  </>}/>;
}
function RoleLogin({role,db,login,navigate,goSite}:{role:Role;db:any;login:(u:SessionUser)=>void;navigate:(h:string)=>void;goSite:(id?:string)=>void}){
  const meta=ROLE_META[role];
  const [username,setUsername]=useState(''); const [password,setPassword]=useState(''); const [err,setErr]=useState(''); const [busy,setBusy]=useState(false);
  const submit=async(e:any)=>{ e.preventDefault(); if(busy) return; setErr(''); const u=username.trim(); if(!u||!password){ setErr('Enter your username and password.'); return; } setBusy(true); try{ const profile=await signInWithUsername(u,password); if(profile.role!==role){ await signOutAuth(); setErr('That username belongs to a '+ROLE_META[profile.role].label+' account, not '+meta.label+'. Check the role and try again.'); return; } const acc=(db.accounts||[]).find((a:any)=>a.id===profile.id); login(sessionFromProfile(profile,acc)); }catch(e:any){ setErr(e instanceof Error?e.message:String(e)); }finally{ setBusy(false); } };
  return <LoginShell goSite={goSite} right={<>
    <button onClick={()=>goSite('home')} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:underline"><ArrowLeft size={15}/> Back to Website</button>
    <p className="eyebrow mt-8 text-brand-600">School Portal</p><h1 className="mt-3 font-display text-4xl font-semibold">{meta.label} Login</h1><p className="mt-2 text-slate-600">{meta.desc}</p>
    <form onSubmit={submit} className="mt-7 space-y-4">
      <Field label="Username"><input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Enter your username" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoFocus autoComplete="username"/></Field>
      <Field label="Password"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" className="w-full rounded-md border border-slate-300 px-3.5 py-3 text-[15px]" autoComplete="current-password"/></Field>
      {err && <p className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{err}</p>}
      <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-md bg-navy-900 py-3.5 font-bold text-white hover:bg-navy-700 disabled:opacity-60">{busy?'Signing in…':'Sign In'} <ArrowRight size={17}/></button>
    </form>
    <button onClick={()=>navigate('#portal/staff-login')} className="mt-4 block text-sm font-semibold text-slate-500 hover:text-navy-900">Choose another role</button>
  </>}/>;
}

function EnrollForm({db,mutate,presetClass,navigate}:{db:any;mutate:(fn:(d:any)=>any)=>void;presetClass?:string;navigate:(h:string)=>void}){
  const [f,setF]=useState({childName:'',gender:'Male',dob:'',classApplying:presetClass||'Pre Nursery',previousSchool:'',parentName:'',phone:'',email:'',address:''});
  const [err,setErr]=useState(''); const [saved,setSaved]=useState<any>(null); const [photo,setPhoto]=useState('');
  const [busy,setBusy]=useState(false);
  const onPhoto=(file:File|null|undefined)=>{ if(!file) return; const r=new FileReader(); r.onload=()=>setPhoto(String(r.result)); r.readAsDataURL(file); };
  const set=(k:string,v:string)=>setF(s=>({...s,[k]:v}));
  const submit=async(e:any)=>{ e.preventDefault(); if(busy) return; if(!f.childName.trim()||!f.parentName.trim()||!f.phone.trim()){ setErr('Please add the child’s full name, parent/guardian name and phone number.'); return; } if(f.phone.replace(/\D/g,'').length<7){ setErr('Please enter a valid phone number the school office can reach you on.'); return; } if(!photo){ setErr('Please upload the child’s passport photo — a passport photo is required to apply for admission.'); return; }
    setErr(''); setBusy(true);
    try{
      const entry=await submitEnrollmentApplication({...f,photo});
      setSaved(entry);
    }catch(e:any){
      if(isMissingRpcError(e)){
        // Lockdown migration not applied yet: fall back to the legacy client-side write.
        const n=((db.enrollments||[]).length||0)+1001; const reference='YARA-APP-'+n; const entry={id:uid('e'),reference,...f,photo,status:'Pending',submittedAt:new Date().toISOString()};
        mutate((d:any)=>{ d.enrollments=[entry,...(d.enrollments||[])]; }); setSaved(entry);
      } else {
        setErr(e instanceof Error && e.message ? e.message : 'Could not submit your application right now. Please try again.');
      }
    }finally{ setBusy(false); }
  };
  if(saved) return <div className="mx-auto max-w-xl animate-fadeUp rounded-xl border border-brand-600/25 bg-white p-6 text-center shadow-sm sm:p-8">
    <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand-100 text-brand-700"><Check size={26}/></span>
    <h1 className="mt-4 font-display text-3xl font-semibold">Application saved</h1>
    <p className="mt-2 text-slate-600">Thank you. Keep this reference to check your application status. The school office will confirm availability on <b>{saved.phone}</b>.</p>
    <div className="mt-5 flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-3.5 text-white"><span className="font-mono text-lg font-bold tracking-wider">{saved.reference}</span><button onClick={()=>{ try{navigator.clipboard.writeText(saved.reference);}catch{} }} className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-xs font-bold hover:bg-white/20"><Copy size={13}/> Copy</button></div>
    <p className="mt-3 text-sm text-slate-500">{saved.childName} • {saved.classApplying} • Status: <b>Pending</b></p>
    <div className="mt-6 flex flex-wrap justify-center gap-3"><button onClick={()=>navigate('#portal/application-status?ref='+saved.reference)} className="rounded-md bg-navy-900 px-5 py-3 font-bold text-white">Check application status</button><button onClick={()=>{setSaved(null); setPhoto(''); setF({childName:'',gender:'Male',dob:'',classApplying:'Pre Nursery',previousSchool:'',parentName:'',phone:'',email:'',address:''});}} className="rounded-md border border-slate-300 px-5 py-3 font-bold">New application</button></div>
  </div>;
  return <div className="animate-fadeUp">
    <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-600/10"><UserPlus size={21}/></span><div><h1 className="font-display text-3xl font-semibold sm:text-4xl">New Student Enrollment</h1><p className="text-slate-600">Complete the form below to apply for admission.</p></div></div>
    <form onSubmit={submit} className="mt-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
      <h2 className="font-display text-xl font-semibold">Child’s Information</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Child’s Full Name"><input value={f.childName} onChange={e=>set('childName',e.target.value)} placeholder="e.g. Fatima Abdullahi" className={inp}/></Field>
        <Field label="Gender"><select value={f.gender} onChange={e=>set('gender',e.target.value)} className={inp}><option>Male</option><option>Female</option></select></Field>
        <Field label="Date of Birth"><input type="date" value={f.dob} onChange={e=>set('dob',e.target.value)} className={inp}/></Field>
        <Field label="Class Applying For"><select value={f.classApplying} onChange={e=>set('classApplying',e.target.value)} className={inp}>{CLASSES.map(c=><option key={c}>{c}</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="Previous School (if any)"><input value={f.previousSchool} onChange={e=>set('previousSchool',e.target.value)} placeholder="Name of previous school" className={inp}/></Field></div>
      </div>
      <div className="mt-6 flex flex-wrap items-start gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
        {photo ? <img src={photo} alt="Applicant passport photo preview" className="aspect-[4/5] w-28 rounded-lg border border-slate-200 object-cover shadow-sm"/> : <span className="grid aspect-[4/5] w-28 place-items-center rounded-lg border-2 border-dashed border-slate-300 bg-white text-center text-slate-400"><span><Camera size={26} className="mx-auto"/><span className="mt-1 block px-2 text-[11px] font-semibold">Passport photo</span></span></span>}
        <div className="min-w-[220px] flex-1">
          <Field label="Child’s Passport Photo *Required"><span className="flex flex-wrap gap-2"><label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-700"><Camera size={16}/> {photo?'Change passport photo':'Upload passport photo'}<input type="file" accept="image/*" className="hidden" aria-label="Upload applicant passport photo" onChange={e=>{ onPhoto(e.target.files?.[0]); e.target.value=''; }}/></label>{photo && <button type="button" onClick={()=>setPhoto('')} className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-white px-3.5 py-2.5 text-sm font-bold text-red-600"><Trash2 size={15}/> Remove</button>}</span></Field>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">A clear, front-facing passport photo of the child is <b className="text-navy-900">required</b> to apply. It will appear on the application in the Admissions Desk{photo?' — preview updated ✓':''}.</p>
        </div>
      </div>
      <h2 className="mt-7 font-display text-xl font-semibold">Parent / Guardian Information</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Parent/Guardian Name"><input value={f.parentName} onChange={e=>set('parentName',e.target.value)} placeholder="Full name" className={inp}/></Field>
        <Field label="Phone Number"><input value={f.phone} onChange={e=>set('phone',e.target.value)} placeholder="e.g. 08031234567" className={inp}/></Field>
        <Field label="Email (Optional)"><input type="email" value={f.email} onChange={e=>set('email',e.target.value)} placeholder="you@example.com" className={inp}/></Field>
        <Field label="Home Address"><input value={f.address} onChange={e=>set('address',e.target.value)} placeholder="Address in Jalingo / Taraba" className={inp}/></Field>
      </div>
      {err && <p className="mt-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0"/>{err}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-4"><button disabled={busy} className="rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700 disabled:opacity-60">{busy?'Submitting application…':'Submit application'}</button><span className="text-sm text-slate-500">The school office will review your application.</span></div>
    </form>
  </div>;
}
function AppStatus({db,navigate}:{db:any;navigate:(h:string)=>void}){
  const initial=typeof window!=='undefined' ? new URLSearchParams(window.location.hash.split('?')[1]||'').get('ref')||'' : '';
  const [ref,setRef]=useState(initial); const [result,setResult]=useState<any>(null); const [searched,setSearched]=useState(false); const [printSlip,setPrintSlip]=useState(false); const [busy,setBusy]=useState(false);
  const lookup=async(value:string)=>{ const q=value.trim().toUpperCase(); if(!q||busy) return; setBusy(true); setSearched(false);
    try{ setResult(await fetchApplicationStatus(q)||null); }
    catch(e){ if(isMissingRpcError(e)){ setResult((db.enrollments||[]).find((x:any)=>(x.reference||'').toUpperCase()===q)||null); } else { setResult(null); } }
    finally{ setSearched(true); setBusy(false); }
  };
  const steps=['Submitted','Under review','Confirmed by school office'];
  const stepIdx=result?.status==='Approved'?2:result?.status==='Rejected'?1:1;
  return <div className="animate-fadeUp">
    <h1 className="font-display text-3xl font-semibold sm:text-4xl">Check Application Status</h1><p className="mt-2 text-slate-600">Use the reference shown when your application was saved.</p>
    <form onSubmit={e=>{e.preventDefault(); lookup(ref);}} className="mt-6 max-w-xl rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <Field label="Application Reference"><input value={ref} onChange={e=>setRef(e.target.value.toUpperCase())} placeholder="e.g. YARA-APP-1001" className={inp+' font-mono uppercase'}/></Field>
      <button disabled={busy} className="mt-4 rounded-md bg-navy-900 px-5 py-3 font-bold text-white disabled:opacity-60">{busy?'Checking…':'Check status'}</button>
    </form>
    {searched && !result && <p className="mt-5 max-w-xl rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">No application with that reference was found. Check the reference and try again, or start a <button className="font-bold underline" onClick={()=>navigate('#portal/enroll')}>new application</button>.</p>}
    {result && <div className="mt-5 max-w-xl rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-2xl font-semibold">{result.childName}</h2><p className="text-sm text-slate-500">{result.classApplying} • {result.gender} • Submitted {new Date(result.submittedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}</p></div><StatusPill status={result.status}/></div>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2"><Info k="Reference" v={result.reference}/><Info k="Parent / Guardian" v={result.parentName}/><Info k="Phone" v={result.phone}/><Info k="Previous school" v={result.previousSchool||'—'}/></dl>
      <div className="mt-6 flex items-center">{steps.map((s,i)=>(<div key={s} className="flex flex-1 items-center last:flex-none"><span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${i<=stepIdx && result.status!=='Rejected'?'bg-brand-600 text-white':'bg-slate-100 text-slate-400'}`}>{i<stepIdx||result.status==='Approved'?<Check size={15}/>:i+1}</span><span className="ml-2 hidden text-xs font-semibold text-slate-600 sm:block">{s}</span>{i<steps.length-1 && <span className={`mx-2 h-0.5 flex-1 ${i<stepIdx?'bg-brand-600':'bg-slate-200'}`}/>}</div>))}</div>
      {result.status==='Approved' ? <div className="mt-4"><p className="text-sm leading-relaxed text-slate-600">Your application has been approved. Download or print your admission slip and present it at the school office.</p><button onClick={()=>setPrintSlip(true)} className="mt-3 inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white"><FileText size={15}/> View admission slip</button></div> : <p className="mt-4 text-sm leading-relaxed text-slate-600">{result.status==='Rejected'?'This application was not approved. Please speak with the school office on +234 803 426 4769 about the next step.':'We have received your application. The admission office will review it and contact you on '+result.phone+'.'}</p>}
    </div>}
    {printSlip&&result?.status==='Approved'&&<div className="fixed inset-0 z-[75] overflow-auto bg-navy-950/70 p-3 sm:p-6" onClick={()=>setPrintSlip(false)}><div className="mx-auto max-w-2xl"><div className="no-print mb-3 flex justify-end gap-2"><button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-md bg-gold-400 px-4 py-2.5 text-sm font-bold text-navy-900"><Printer size={16}/> Print admission slip</button><button onClick={()=>setPrintSlip(false)} className="rounded-md bg-white px-4 py-2.5 text-sm font-bold">Close</button></div><div id="print-report" className="overflow-hidden rounded-lg bg-white shadow-2xl" onClick={e=>e.stopPropagation()}><div className="bg-navy-900 px-6 py-5 text-center text-white"><img src="/assets/original/logo.png" alt="" className="mx-auto h-16 w-14 rounded-md bg-white object-cover p-1"/><h2 className="mt-3 font-display text-2xl font-semibold">Yerima Ahmadu Royal Academy</h2><p className="mt-3 text-[11px] font-bold uppercase tracking-[0.25em] text-gold-300">Admission Slip</p></div><div className="p-6"><div className="flex gap-5">{result.photo&&<img src={result.photo} alt="Student passport" className="aspect-[4/5] w-28 rounded-lg object-cover"/>}<div className="grid flex-1 gap-2 text-sm"><Info k="Student name" v={result.childName}/><Info k="Admission No." v={result.admissionNo||'See school office'}/><Info k="Class / Section" v={result.classAssigned||result.classApplying}/><Info k="Application reference" v={result.reference}/><Info k="Parent / Guardian" v={result.parentName}/><Info k="Phone" v={result.phone}/></div></div><div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">Approved for admission</div><p className="mt-5 text-xs text-slate-500">Present this slip at Baba Ya’u, Jalingo for confirmation and fee arrangements. +234 803 426 4769</p></div></div></div></div>}
  </div>;
}
export function StatusPill({status}:{status:string}){ const c=status==='Approved'?'bg-emerald-50 text-emerald-700 ring-emerald-200':status==='Rejected'?'bg-red-50 text-red-700 ring-red-200':status==='Partial'?'bg-amber-50 text-amber-700 ring-amber-200':status==='Paid'?'bg-emerald-50 text-emerald-700 ring-emerald-200':status==='Unpaid'?'bg-slate-100 text-slate-600 ring-slate-200':'bg-amber-50 text-amber-700 ring-amber-200'; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${c}`}>{status}</span>; }
function Info({k,v}:{k:string;v:any}){ return <div className="rounded-md bg-slate-50 px-3 py-2"><dt className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{k}</dt><dd className="mt-0.5 font-semibold">{v}</dd></div>; }
export const inp='w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-[15px] bg-white';
export function Field({label,children}:{label:string;children:any}){ return <label className="block"><span className="mb-1.5 block text-[11px] font-bold uppercase tracking-widest text-slate-500">{label}</span>{children}</label>; }
export function ToolHeader({icon,title,desc}:{icon:any;title:string;desc:string}){ return <div className="flex items-start gap-3.5"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-600/10">{icon}</span><div><h1 className="font-display text-3xl font-semibold sm:text-4xl">{title}</h1><p className="mt-1 text-slate-600">{desc}</p></div></div>; }
