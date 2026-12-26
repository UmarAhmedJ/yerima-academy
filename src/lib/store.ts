import { useCallback, useEffect, useRef, useState } from 'react';
import { SEED } from './seed';
import { fetchPortalCollections, fetchStudentPortalData, fetchPublicSiteSettings, isMissingRpcError, upsertPortalCollections, deletePortalCollections, type PortalDB } from './sync';
import { getCurrentProfile, onAuthSignedOut, sessionFromProfile, signOutAuth } from './auth';

export type Role = 'admin'|'teacher'|'exam-officer'|'admission-officer'|'finance-officer'|'student';
export interface Account { id:string; name:string; username:string; role:Role; classes:string[]; subjects?:string[]; active?:boolean; admissionNo?:string; photo?:string; phone?:string; email?:string; qualification?:string; }
export interface SessionUser { id:string; name:string; username:string; role:Role; classes:string[]; subjects?:string[]; admissionNo?:string; }

export const CLASSES = ['Pre Nursery','Nursery 1','Nursery 2','Primary 1','Primary 2','Primary 3','Primary 4','Primary 5','JSS 1','JSS 2','JSS 3','SSS 1','SSS 2','SSS 3'];
export const CLASS_SECTION_CAPACITY = 50;
export function getBaseClassName(className:string){
  return CLASSES.find(c=>className===c||className.startsWith(c+' ')||className.startsWith(c+'-')||className.startsWith(c)) || className;
}
export function getClassLabel(studentOrClass:any){
  if(typeof studentOrClass==='string') return studentOrClass;
  const base=getBaseClassName(studentOrClass.className||studentOrClass.name||'');
  if(studentOrClass.classArm) return base+studentOrClass.classArm;
  const className=studentOrClass.className||studentOrClass.name||'';
  return className!==base&&className.startsWith(base) ? className : base;
}
export function assignClassArm(roster:any[],baseClass:string){
  const count=(roster||[]).filter(r=>r.status!=='Rejected'&&getBaseClassName(r.className||'')===baseClass).length;
  const armIndex=Math.floor(count/CLASS_SECTION_CAPACITY);
  let arm='';
  let n=armIndex;
  do{ arm=String.fromCharCode(65+(n%26))+arm; n=Math.floor(n/26)-1; }while(n>=0);
  return arm;
}
export function classMatchesStudent(student:any,className:string){
  const base=getBaseClassName(className);
  const selectedArm=className.slice(base.length).trim();
  if(selectedArm) return getClassLabel(student)===base+selectedArm;
  return getClassLabel(student)===base;
}
export function getClassOptions(roster:any[]=[]){
  const labels=new Set(roster.map(r=>getClassLabel(r)).filter(Boolean));
  const sectionLabels=[...labels].sort((a,b)=>CLASSES.indexOf(getBaseClassName(a))-CLASSES.indexOf(getBaseClassName(b))||a.localeCompare(b));
  return [...CLASSES,...sectionLabels.filter(label=>!CLASSES.includes(label))];
}
export function ordinal(n:number){
  const suffix=['th','st','nd','rd'];
  const v=n%100;
  return n+(suffix[(v-20)%10]||suffix[v]||suffix[0]);
}
export function recalculateSectionRankings(draft:any,term:string,session:string){
  const roster=draft.roster||[];
  const sections=new Map<string,any[]>();
  roster.forEach((student:any)=>{
    if(student.status==='Rejected') return;
    const label=getClassLabel(student);
    if(!sections.has(label)) sections.set(label,[]);
    sections.get(label)!.push(student);
  });
  sections.forEach((students:any[],label:string)=>{
    const ranked=(draft.results||[])
      .filter((result:any)=>result.term===term&&result.session===session&&classMatchesStudent({className:result.className,classArm:result.classArm},label))
      .sort((a:any,b:any)=>Number(b.average??b.totalScore??0)-Number(a.average??a.totalScore??0));
    ranked.forEach((result:any,index:number)=>{
      result.position=ordinal(index+1);
      result.className=getBaseClassName(label);
      result.classArm=label.slice(result.className.length);
      result.classSize=students.length;
    });
  });
}
export const TERMS = ['First Term','Second Term','Third Term'];
const now = new Date();
const currentSessionStart = now.getFullYear() - (now.getMonth() < 8 ? 1 : 0);
export const CURRENT_SESSION = `${currentSessionStart}/${currentSessionStart+1}`;
export const SESSIONS = Array.from({length: 13},(_,index)=>{
  const startYear=currentSessionStart-2+index;
  return `${startYear}/${startYear+1}`;
});
export const SECTIONS: Record<string,{label:string;range:string;title:string;desc:string;classes:string[];subjects:string[];subjectGroups?:{label:string;classes:string[];subjects:string[]}[]}> = {
  nursery:{label:'Nursery Section',range:'Pre Nursery to Nursery 2',title:'A joyful first step.',desc:'The early years are a time to discover, ask questions and make friends — through play, stories, songs, Qur’an memorisation and hands, hearts and voices learning together.',classes:['Pre Nursery','Nursery 1','Nursery 2'],subjects:['English','Mathematics','Basic Science','Hand Writing','Social Norms','Arabic','Al-Qur’an','Azkar','Huruf','Kattu']},
  primary:{label:'Primary Section',range:'Primary 1 to Primary 5',title:'Building strong foundations.',desc:'Reading, writing and number work grow day by day, alongside Basic Science, Social Studies, Civic Education and a strong Islamic Studies grounding.',classes:['Primary 1','Primary 2','Primary 3','Primary 4','Primary 5'],subjects:[],subjectGroups:[
    {label:'Primary 1',classes:['Primary 1'],subjects:['English','Mathematics','Basic Science','Handwriting','Social Studies','Civic Education','P.H.E.','Verbal Reasoning','Quantitative Reasoning','Islamic Studies','Hadith / Azkar','Al-Qur’an','Arabic / Huruf','Khattu','Islamiyyat']},
    {label:'Primary 2–5',classes:['Primary 2','Primary 3','Primary 4','Primary 5'],subjects:['English','Mathematics','Basic Science','Handwriting','Social Studies','Civic Education','P.H.E.','Verbal Reasoning','Quantitative Reasoning','Computer Studies','Islamic Studies','Hadith / Azkar','Al-Qur’an','Arabic / Huruf','Khattu','Islamiyyat']},
  ]},
  secondary:{label:'Secondary Section',range:'JSS 1 to SSS 3',title:'Ready for what comes next.',desc:'Junior and senior secondary classes deepen subject knowledge and exam readiness. JSS and SSS students follow their own subject programmes, with continuous assessment, terminal examinations and careful reporting to parents.',classes:['JSS 1','JSS 2','JSS 3','SSS 1','SSS 2','SSS 3'],subjects:[],subjectGroups:[
    {label:'Junior Secondary (JSS 1–3)',classes:['JSS 1','JSS 2','JSS 3'],subjects:['English','Mathematics','Basic Science','National Value','Computer Studies','Pre-vocational Studies','Business Studies','Islamic Studies','Al-Qur’an','Arabic','Hadith','Islamiyyat']},
    {label:'Senior Secondary (SSS 1–3)',classes:['SSS 1','SSS 2','SSS 3'],subjects:['English','Mathematics','Biology','Chemistry','Physics','Geography','Civic Education','Agriculture','Computer Studies','Marketing','Islamic Studies','Arabic','Al-Qur’an']},
  ]},
};
export const ROLE_META: Record<Role,{label:string;short:string;desc:string;tools:{id:string;label:string;icon:string;desc:string}[]}> = {
  admin:{label:'Administrator',short:'Admin',desc:'Manage accounts, website settings and every school workspace.',tools:[
    {id:'marks',label:'Student Marks',icon:'GraduationCap',desc:'Record assessments and verify or release terminal reports.'},
    {id:'teacher-enrollment',label:'Teacher Enrollment',icon:'UserPlus',desc:'Review teacher applications and approve accounts.'},
    {id:'spreadsheet',label:'Marks Spreadsheet',icon:'Table',desc:'Administrator spreadsheet — C.A & Exam marks by student and subject.'},
    {id:'attendance',label:'Attendance',icon:'ClipboardCheck',desc:'Record daily attendance for your assigned classes.'},
    {id:'papers',label:'Exam Papers',icon:'FileText',desc:'Write, review and publish class assessments.'},
    {id:'messages',label:'Messages & Alerts',icon:'MessageSquare',desc:'Send messages to all staff or an individual staff member.'},
    {id:'schedules',label:'Schedules',icon:'CalendarDays',desc:'View the term calendar and teaching, exam and C.A. timetables.'},
    {id:'admissions',label:'Admissions Desk',icon:'UserPlus',desc:'Review applications and manage the student register.'},
    {id:'finance',label:'Finance Desk',icon:'Wallet',desc:'Set term fees and review payments.'},
    {id:'salary',label:'Salary Vouchers',icon:'Banknote',desc:'Make monthly salary payment vouchers for all teachers and staff.'},
    {id:'salary-record',label:'My Salary Payments',icon:'Banknote',desc:'View and print your own salary payment records.'},
    {id:'signatures',label:'Report Signatures',icon:'PenLine',desc:'Set signature files for report verification and release.'},
    {id:'administration',label:'Administration',icon:'Settings',desc:'Manage portal accounts and website content.'},
  ]},
  teacher:{label:'Teacher',short:'Teacher',desc:'Record each student’s 1st C.A., 2nd C.A. and Exam scores for a subject, mark attendance, type exam questions in the Word-style editor, and update your passport photo.',tools:[
    {id:'profile-photo',label:'My Profile Photo',icon:'Camera',desc:'Upload or update your own passport photo at any time.'},
    {id:'marks',label:'Student Marks',icon:'GraduationCap',desc:'Record 1st C.A., 2nd C.A. and Exam scores per student and subject.'},
    {id:'attendance',label:'Attendance',icon:'ClipboardCheck',desc:'Record daily attendance for your assigned classes.'},
    {id:'papers',label:'Exam Papers',icon:'FileText',desc:'Write, review and publish class assessments.'},
    {id:'schedules',label:'Schedules',icon:'CalendarDays',desc:'View the term calendar and teaching, exam and C.A. timetables.'},
    {id:'salary-record',label:'My Salary Payments',icon:'Banknote',desc:'View and print your own salary payment records.'},
    {id:'messages',label:'Messages',icon:'MessageSquare',desc:'Read alerts and messages from the Exam Officer.'},
  ]},
  'exam-officer':{label:'Exam Officer',short:'Exam Officer',desc:'Review papers, publish assessments, set term dates on all results, send alerts to teachers and plan schedules.',tools:[
    {id:'term-dates',label:'Term Dates',icon:'CalendarDays',desc:'Set the next term’s start and end dates for all students’ results.'},
    {id:'messages',label:'Messages & Alerts',icon:'MessageSquare',desc:'Send alerts and messages to teachers.'},
    {id:'papers',label:'Exam Papers',icon:'FileText',desc:'Write, review and publish class assessments.'},
    {id:'schedules',label:'Schedules',icon:'CalendarDays',desc:'View the term calendar and teaching, exam and C.A. timetables.'},
    {id:'signatures',label:'Report Signatures',icon:'PenLine',desc:'Set signature files for report verification and release.'},
    {id:'salary-record',label:'My Salary Payments',icon:'Banknote',desc:'View and print your own salary payment records.'},
  ]},
  'admission-officer':{label:'Admission Officer',short:'Admission Officer',desc:'Review applications and manage student enrollment and status.',tools:[
    {id:'admissions',label:'Admissions Desk',icon:'UserPlus',desc:'Review applications and manage the student register.'},
    {id:'salary-record',label:'My Salary Payments',icon:'Banknote',desc:'View and print your own salary payment records.'},
    {id:'messages',label:'Messages',icon:'MessageSquare',desc:'Read messages from the Administrator and Exam Officer.'},
  ]},
  'finance-officer':{label:'Finance Officer',short:'Finance Officer',desc:'Upload student results, set student fees, record payments and make monthly salary vouchers.',tools:[
    {id:'marks',label:'Student Marks',icon:'GraduationCap',desc:'Upload results and verify or release terminal reports.'},
    {id:'teacher-enrollment',label:'Teacher Enrollment',icon:'UserPlus',desc:'Enter teacher applications and track their approval.'},
    {id:'finance',label:'Finance Desk',icon:'Wallet',desc:'Set term fees and record fee payments.'},
    {id:'salary',label:'Salary Vouchers',icon:'Banknote',desc:'Make monthly salary payment vouchers for all teachers and staff.'},
    {id:'salary-record',label:'My Salary Payments',icon:'Banknote',desc:'View and print your own salary payment records.'},
    {id:'messages',label:'Messages',icon:'MessageSquare',desc:'Read messages from the Administrator and Exam Officer.'},
  ]},
  student:{label:'Student',short:'Student',desc:'Check your uploaded results and fee payment history, change your password, and update your passport photo.',tools:[
    {id:'profile-photo',label:'My Profile Photo',icon:'Camera',desc:'Upload or update your own passport photo at any time.'},
    {id:'results',label:'My Results',icon:'GraduationCap',desc:'View and print your released report cards.'},
    {id:'fees',label:'My School Fees',icon:'Wallet',desc:'Check your fees and payment history.'},
    {id:'change-password',label:'Change Password',icon:'KeyRound',desc:'Change your login password.'},
  ]},
};
export const TOOL_HASH: Record<string,string> = { marks:'staff-results', 'teacher-enrollment':'staff-teacher-enrollment', spreadsheet:'staff-spreadsheet', attendance:'staff-attendance', papers:'staff-questions', schedules:'staff-schedule', admissions:'staff-enrollments', finance:'staff-finance', salary:'staff-salary', 'salary-record':'staff-salary-record', signatures:'staff-signatures', administration:'staff-admin', 'term-dates':'staff-term-dates', messages:'staff-messages', results:'results', fees:'fees', 'change-password':'change-password', 'profile-photo':'profile-photo' };
export const HASH_TOOL: Record<string,string> = Object.fromEntries(Object.entries(TOOL_HASH).map(([k,v])=>[v,k]));

export function grade(avg:number){ if(avg>=75) return 'A — Excellent'; if(avg>=65) return 'B — Very Good'; if(avg>=55) return 'C — Credit'; if(avg>=45) return 'D — Pass'; return 'E — Needs Support'; }
export const fmt = (n:number)=> '₦'+Number(n||0).toLocaleString('en-NG',{minimumFractionDigits:2, maximumFractionDigits:2});
export const uid = (p:string)=> p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);

const DB_KEY='yara_portal_db_v2';
const SES_KEY='yara_session_v2';
const UUID_RE=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function sanitizeAccounts(d:any){
  if(!d || !Array.isArray(d.accounts)) return d;
  let changed=false;
  const accounts=d.accounts.flatMap((a:any)=>{
    if(!a || !UUID_RE.test(String(a.id||''))){ changed=true; return []; }
    if('password' in a){ changed=true; const rest={...a}; delete rest.password; return [rest]; }
    return [a];
  });
  return changed?{...d,accounts}:d;
}
function loadDB():any{ try{ const raw=localStorage.getItem(DB_KEY); if(raw){ const d=JSON.parse(raw); if(d && d.accounts){ const cleaned=sanitizeAccounts(d); if(cleaned!==d){ try{localStorage.setItem(DB_KEY, JSON.stringify(cleaned));}catch{} } return cleaned; } } }catch{} const d=JSON.parse(JSON.stringify(SEED)); try{localStorage.setItem(DB_KEY, JSON.stringify(d));}catch{} return d; }

export type SyncStatus = 'connecting'|'synced'|'error';
export interface SyncState { status:SyncStatus; lastSyncedAt?:string; error?:string }

export function useYaraDB(){
  const [db,setDb]=useState<any>(()=>loadDB());
  const [user,setUser]=useState<SessionUser|null>(()=>{ try{ const r=localStorage.getItem(SES_KEY); return r?JSON.parse(r):null; }catch{ return null; } });
  const [sync,setSync]=useState<SyncState>({status:'connecting'});
  const dbRef=useRef(db);
  const userRef=useRef(user);
  userRef.current=user;
  const pendingRef=useRef<Set<string>>(new Set());
  const markSynced=()=>setSync({status:'synced',lastSyncedAt:new Date().toISOString()});
  const markError=(e:unknown)=>setSync({status:'error',error:e instanceof Error?e.message:String(e)});
  const save=(next:any)=>{ dbRef.current=next; setDb(next); try{localStorage.setItem(DB_KEY, JSON.stringify(next));}catch{} };
  const role=user?.role;
  useEffect(()=>{
    let cancelled=false;
    pendingRef.current=new Set();
    setSync({status:'connecting'});
    (async()=>{
      try{
        if(role==='student'){
          // Students never read portal_records directly: the RPC returns only their own rows.
          let remote:PortalDB;
          try{ remote=await fetchStudentPortalData(); }
          catch(e){
            if(!isMissingRpcError(e)) throw e;
            // Lockdown migration not applied yet: keep the legacy behaviour with a client-side filter.
            const full=sanitizeAccounts(await fetchPortalCollections()||{});
            const me=userRef.current;
            const adm=String(me?.admissionNo||'').toUpperCase();
            const mine=(rows:any)=>(Array.isArray(rows)?rows:[]).filter((row:any)=>adm&&String(row?.admissionNo||'').toUpperCase()===adm);
            remote={
              accounts:(Array.isArray(full.accounts)?full.accounts:[]).filter((a:any)=>a?.id===me?.id||(adm&&String(a?.admissionNo||'').toUpperCase()===adm&&a?.role==='student')),
              results:mine(full.results).filter((r:any)=>r&&r.release),
              payments:mine(full.payments),
              receipts:mine(full.receipts),
              signatures:full.signatures||{},
            };
          }
          if(cancelled) return;
          save({ accounts: remote.accounts||[], results: remote.results||[], payments: remote.payments||[], receipts: remote.receipts||[], signatures: remote.signatures||{} });
          markSynced();
          return;
        }
        if(!role){
          // Public website: only the public contact/settings row is readable, through an RPC.
          let settings:Record<string,unknown>|null=null;
          try{ settings=await fetchPublicSiteSettings(); }
          catch(e){
            if(!isMissingRpcError(e)) throw e;
            const full=sanitizeAccounts(await fetchPortalCollections()||{});
            if(cancelled) return;
            save({...JSON.parse(JSON.stringify(SEED)),...full});
            markSynced();
            return;
          }
          if(cancelled) return;
          save({ settings: settings||{} });
          markSynced();
          return;
        }
        // Signed-in staff: full portal sync over the role-scoped RLS policies.
        const remote=await fetchPortalCollections();
        if(cancelled) return;
        const cleaned=sanitizeAccounts(remote||{});
        const local=dbRef.current||{};
        const next:any={};
        Object.keys(cleaned).forEach(key=>{ next[key]=cleaned[key]; });
        const pending=pendingRef.current;
        pending.forEach(key=>{ if(key in local) next[key]=local[key]; });
        save(next);
        const push:PortalDB={};
        pending.forEach(key=>{ if(key in next) push[key]=next[key]; });
        pending.clear();
        if(Object.keys(push).length) await upsertPortalCollections(push);
        if(!cancelled) markSynced();
      }catch(e){ if(!cancelled) markError(e); }
    })();
    return ()=>{ cancelled=true; };
  },[user?.id, role]); // eslint-disable-line
  const pushChanges=(changed:Record<string,unknown>,removed:string[])=>{
    upsertPortalCollections(changed).then(()=>deletePortalCollections(removed)).then(markSynced).catch(markError);
  };
  const mutate=(fn:(draft:any)=>any)=>{
    const prev=dbRef.current;
    const draft=JSON.parse(JSON.stringify(prev));
    const out=fn(draft);
    const next=out===undefined?draft:out;
    save(next);
    const changed:Record<string,unknown>={};
    Object.keys(next).forEach(key=>{ if(JSON.stringify(next[key])!==JSON.stringify(prev?.[key])) changed[key]=next[key]; });
    const removed=Object.keys(prev||{}).filter(key=>!(key in next));
    const currentRole=userRef.current?.role;
    if(currentRole==='student') return; // students never write to portal_records (photos go through set_own_photo)
    if(currentRole==='teacher') delete changed.accounts; // teachers edit only their own photo, saved via set_own_photo
    const keys=[...Object.keys(changed),...removed];
    if(!keys.length) return;
    keys.forEach(key=>pendingRef.current.add(key));
    pushChanges(changed,removed);
  };
  const ensureAccount=(u:SessionUser)=>{
    if(!u || (dbRef.current.accounts||[]).some((a:any)=>a.id===u.id)) return;
    const account:Account={ id:u.id, name:u.name, username:u.username, role:u.role, classes:u.classes||[], active:true, ...(u.subjects?{subjects:u.subjects}:{}), ...(u.admissionNo?{admissionNo:u.admissionNo}:{}) };
    mutate((d:any)=>{ d.accounts=[account,...(d.accounts||[]).filter((a:any)=>a.id!==u.id)]; });
  };
  const login=(u:SessionUser)=>{ setUser(u); try{localStorage.setItem(SES_KEY, JSON.stringify(u));}catch{} };
  const logout=useCallback(()=>{ setUser(null); try{localStorage.removeItem(SES_KEY);}catch{} save({ settings: dbRef.current?.settings ?? SEED.settings }); void signOutAuth(); },[]);
  const reset=()=>{
    const prev=dbRef.current;
    const fresh=JSON.parse(JSON.stringify(SEED));
    save(fresh);
    const removed=Object.keys(prev||{}).filter(key=>!(key in fresh));
    if(userRef.current?.role==='student') return;
    pushChanges(fresh,removed);
  };
  useEffect(()=>{
    let cancelled=false;
    getCurrentProfile().then(profile=>{
      if(cancelled) return;
      if(!profile){ setUser(null); try{localStorage.removeItem(SES_KEY);}catch{} return; }
      const acc=(dbRef.current.accounts||[]).find((a:any)=>a.id===profile.id);
      const next=sessionFromProfile(profile, acc);
      setUser(prev=>JSON.stringify(prev)===JSON.stringify(next)?prev:next);
      try{localStorage.setItem(SES_KEY, JSON.stringify(next));}catch{}
    }).catch(()=>{ /* database offline: keep any cached session until it can be checked */ });
    const sub = onAuthSignedOut(()=>{ setUser(null); try{localStorage.removeItem(SES_KEY);}catch{} });
    return ()=>{ cancelled=true; sub.unsubscribe(); };
  },[]); // eslint-disable-line
  useEffect(()=>{
    if(!user || sync.status!=='synced') return;
    const acc=(db.accounts||[]).find((a:any)=>a.id===user.id);
    if(!acc){ ensureAccount(user); return; }
    const classes=acc.classes||[];
    const subjects=user.role==='teacher'?acc.subjects:undefined;
    if(JSON.stringify(classes)===JSON.stringify(user.classes)&&JSON.stringify(subjects)===JSON.stringify(user.subjects)) return;
    const next={...user,classes,subjects};
    setUser(next);
    try{localStorage.setItem(SES_KEY, JSON.stringify(next));}catch{}
  },[db, sync.status]); // eslint-disable-line
  return { db, save, mutate, user, login, logout, reset, sync };
}
export function toSession(a:Account):SessionUser{ return {id:a.id,name:a.name,username:a.username,role:a.role,classes:a.classes||[],subjects:a.subjects,admissionNo:a.admissionNo}; }
