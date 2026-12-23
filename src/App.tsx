import { useCallback, useEffect, useState } from 'react';
import PublicSite from './components/PublicSite';
import Portal, { type PortalRoute } from './components/Portal';
import { useYaraDB, ROLE_META, HASH_TOOL, type Role, type SessionUser } from './lib/store';

function parseRoute(hash:string, user:SessionUser|null): PortalRoute | {kind:'site'} {
  if(!hash.startsWith('#portal')) return {kind:'site'};
  const rest=hash.slice('#portal'.length); // '' or '/something?...'
  const path=rest.replace(/^\//,'');
  const [rawPath, queryStr]=path.split('?');
  const q=new URLSearchParams(queryStr||'');
  if(rawPath===''||rawPath==='home') return user?{kind:'dashboard'}:{kind:'home'};
  if(rawPath==='enroll') return user?{kind:'restricted'}:{kind:'enroll', presetClass:q.get('class')||undefined};
  if(rawPath==='application-status') return user?{kind:'restricted'}:{kind:'app-status'};
  if(rawPath==='staff-login'){
    const role=q.get('role') as Role|null;
    const valid:Role[]=['admin','teacher','exam-officer','admission-officer','finance-officer','student'];
    return role&&valid.includes(role)?{kind:'login',role}:{kind:'login-chooser'};
  }
  if(rawPath==='staff-dashboard') return user?{kind:'dashboard'}:{kind:'login-chooser'};
  if(rawPath==='take-exam'){
    // Taking exams has been removed — students only check results and school fees.
    if(!user) return {kind:'login',role:'student'};
    if(user.role==='student') return {kind:'tool',tool:'results'};
    return {kind:'restricted'};
  }
  if(rawPath==='profile-photo'){
    // Teachers and students can each update their own passport photo.
    if(!user) return {kind:'login-chooser'};
    if(user.role!=='teacher'&&user.role!=='student'&&user.role!=='admin') return {kind:'restricted'};
    return {kind:'tool',tool:'profile-photo'};
  }
  if(['results','fees','change-password'].includes(rawPath)){
    if(!user) return {kind:'login',role:'student'};
    if(user.role!=='student') return {kind:'restricted'};
    return {kind:'tool',tool:rawPath};
  }
  const tool=HASH_TOOL[rawPath];
  if(tool){
    if(!user) return {kind:'login-chooser'};
    const allowed=ROLE_META[user.role].tools.some(t=>t.id===tool)||user.role==='admin';
    return allowed?{kind:'tool',tool}:{kind:'restricted'};
  }
  return user?{kind:'dashboard'}:{kind:'home'};
}

export default function App(){
  const { db, mutate, user, login, logout, sync } = useYaraDB();
  const [hash,setHash]=useState(()=>window.location.hash||'#home');
  useEffect(()=>{ const on=()=>setHash(window.location.hash||'#home'); window.addEventListener('hashchange',on); return ()=>window.removeEventListener('hashchange',on); },[]);
  const navigate=useCallback((h:string)=>{
    if(window.location.hash===h){ setHash(h); window.scrollTo({top:0}); }
    else window.location.hash=h;
  },[]);
  const goSite=useCallback((id?:string)=>{
    const h='#'+(id||'home');
    const doScroll=()=>setTimeout(()=>{ const el=document.getElementById(id||'home'); if(el) el.scrollIntoView({behavior:'smooth'}); else window.scrollTo({top:0}); },60);
    if(window.location.hash===h){ setHash(h); doScroll(); } else { window.location.hash=h; doScroll(); }
  },[]);
  const route=parseRoute(hash,user);
  useEffect(()=>{
    if(route.kind==='site'){
      const id=hash.replace('#','');
      if(['home','about','academics','admissions','contact'].includes(id)){
        const t=setTimeout(()=>{ if(id==='home'){ window.scrollTo(0,0); } else { const el=document.getElementById(id); if(el) el.scrollIntoView(); } },80);
        return ()=>clearTimeout(t);
      }
    } else {
      window.scrollTo({top:0});
    }
  },[hash]); // eslint-disable-line
  if(route.kind==='site') return <PublicSite navigate={navigate} settings={db.settings} user={user}/>;
  return <Portal route={route} db={db} mutate={mutate} user={user} login={login} logout={logout} navigate={navigate} goSite={goSite} sync={sync}/>;
}
