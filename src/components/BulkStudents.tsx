import { useState } from 'react';
import { Upload, Download, Trash2, AlertCircle, ImagePlus, Loader2, UserPlus } from 'lucide-react';
import { CLASSES, CURRENT_SESSION, assignClassArm, uid } from '../lib/store';
import { createAccount } from '../lib/auth';
import { inp } from './Portal';

interface BulkRow { key:string; name:string; gender:string; className:string; dob:string; parent:string; phone:string; previousSchool:string; photo?:string; }
type RowField = 'name'|'gender'|'className'|'dob'|'parent'|'phone'|'previousSchool';

const compact=(s:string)=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const CLASS_LOOKUP:Record<string,string>={};
CLASSES.forEach(c=>{ CLASS_LOOKUP[compact(c)]=c; });
const resolveClass=(v:string)=>CLASS_LOOKUP[compact(v||'')]||'';
function normGender(v:string){ const n=(v||'').trim().toLowerCase(); if(!n) return ''; if(['m','male','boy'].includes(n)) return 'Male'; if(['f','female','girl'].includes(n)) return 'Female'; return v.trim(); }
function normDob(v:string){ const s=(v||'').trim(); if(!s) return ''; const m=s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/); if(m) return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; return s; }

const HEADER_ALIASES:Record<string,RowField>={
  name:'name',fullname:'name',studentname:'name',studentsname:'name',childname:'name',
  gender:'gender',sex:'gender',
  class:'className',classapplying:'className',classlevel:'className',level:'className',classsection:'className',
  dob:'dob',dateofbirth:'dob',birthdate:'dob',birthday:'dob',
  parent:'parent',parentguardian:'parent',guardian:'parent',parentname:'parent',parentorguardian:'parent',
  phone:'phone',phonenumber:'phone',phoneno:'phone',telephone:'phone',contact:'phone',contactphone:'phone',
  previousschool:'previousSchool',previousschoolifany:'previousSchool',formerschool:'previousSchool',previous:'previousSchool',
};
const DEFAULT_ORDER:RowField[]=['name','gender','className','dob','parent','phone','previousSchool'];

function splitDelimited(line:string,delim:string){
  const out:string[]=[]; let cur=''; let inQuotes=false;
  for(let i=0;i<line.length;i++){
    const ch=line[i];
    if(inQuotes){ if(ch==='"'){ if(line[i+1]==='"'){ cur+='"'; i++; } else inQuotes=false; } else cur+=ch; }
    else if(ch==='"') inQuotes=true;
    else if(ch===delim){ out.push(cur); cur=''; }
    else cur+=ch;
  }
  out.push(cur);
  return out.map(x=>x.trim());
}

function parseStudentsText(text:string):{rows:Partial<Record<RowField,string>>[]; error?:string}{
  const lines=text.split(/\r?\n/).filter(l=>l.trim().length>0);
  if(!lines.length) return {rows:[], error:'Nothing to import — paste rows or upload a CSV file first.'};
  const delim=lines[0].includes('\t')?'\t':',';
  const first=splitDelimited(lines[0],delim);
  const firstKeys=first.map(compact);
  const hasHeader=firstKeys.some(k=>k==='name'||k==='studentname'||k==='fullname'||k==='studentsname');
  let fields:RowField[]=[];
  let dataLines=lines;
  if(hasHeader){
    firstKeys.forEach(k=>{ const f=HEADER_ALIASES[k]; if(f && !fields.includes(f)) fields.push(f); });
    dataLines=lines.slice(1);
  } else fields=DEFAULT_ORDER;
  const rows:Partial<Record<RowField,string>>[]=[];
  for(const line of dataLines){
    const cells=splitDelimited(line,delim);
    const rec:Partial<Record<RowField,string>>={};
    fields.forEach((f,i)=>{ rec[f]=cells[i]??''; });
    if(Object.values(rec).some(v=>(v||'').trim())) rows.push(rec);
  }
  if(!rows.length) return {rows:[], error:'No student rows were found after the header line.'};
  return {rows};
}

function readAsDataURL(file:File){ return new Promise<string>((resolve,reject)=>{ const fr=new FileReader(); fr.onload=()=>resolve(String(fr.result)); fr.onerror=()=>reject(new Error('read failed')); fr.readAsDataURL(file); }); }
function loadImage(src:string){ return new Promise<HTMLImageElement>((resolve,reject)=>{ const img=new Image(); img.onload=()=>resolve(img); img.onerror=()=>reject(new Error('decode failed')); img.src=src; }); }
async function compressImage(file:File){
  const dataUrl=await readAsDataURL(file);
  try{
    const img=await loadImage(dataUrl);
    const scale=Math.min(1,420/img.width,525/img.height);
    const w=Math.max(1,Math.round(img.width*scale)), h=Math.max(1,Math.round(img.height*scale));
    const canvas=document.createElement('canvas'); canvas.width=w; canvas.height=h;
    const ctx=canvas.getContext('2d'); if(!ctx) return dataUrl;
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,w,h); ctx.drawImage(img,0,0,w,h);
    return canvas.toDataURL('image/jpeg',0.82);
  }catch{ return dataUrl; }
}

const cellInp='w-full min-w-[110px] rounded border border-slate-300 px-2 py-1.5 text-[13px]';

export default function BulkStudents({db,mutate,onMsg}:{db:any;mutate:(fn:(d:any)=>any)=>void;onMsg:(m:string)=>void}){
  const [rows,setRows]=useState<BulkRow[]>([]);
  const [paste,setPaste]=useState('');
  const [note,setNote]=useState('');
  const [busy,setBusy]=useState(false);
  const [progress,setProgress]=useState<{done:number;total:number}|null>(null);
  const [failures,setFailures]=useState<{name:string;reason:string}[]>([]);

  const updateRow=(key:string,patch:Partial<BulkRow>)=>setRows(rs=>rs.map(r=>r.key===key?{...r,...patch}:r));
  const rowError=(r:BulkRow)=>{ if(!r.name.trim()) return 'Enter the student’s full name.'; if(r.name.trim().length<2) return 'Name is too short.'; if(!resolveClass(r.className)) return 'Choose a class.'; return ''; };
  const valid=rows.filter(r=>!rowError(r));
  const invalid=rows.length-valid.length;

  const addParsed=(text:string)=>{
    const {rows:parsed,error}=parseStudentsText(text);
    if(error){ setNote(error); return; }
    const added:BulkRow[]=parsed.map(p=>({ key:uid('row'), name:(p.name||'').trim(), gender:normGender(p.gender||''), className:resolveClass(p.className||'')||(p.className||'').trim(), dob:normDob(p.dob||''), parent:(p.parent||'').trim(), phone:(p.phone||'').trim(), previousSchool:(p.previousSchool||'').trim() }));
    setRows(rs=>[...rs,...added]);
    setFailures([]); setProgress(null);
    setNote(`Added ${added.length} student${added.length===1?'':'s'} to the list. Check the details, attach passport photos, then register.`);
    setPaste('');
  };
  const onCsvFile=async(file:File)=>{ try{ addParsed(await file.text()); }catch{ setNote('That file could not be read. Save your spreadsheet as CSV and try again.'); } };
  const downloadTemplate=()=>{
    const csv='Name,Gender,Class,Date of Birth,Parent/Guardian,Phone,Previous School\r\nMaryam Abdullahi,Female,Primary 1,2018-05-12,Abdullahi Musa,08031234567,\r\n';
    const blob=new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='yara-bulk-students-template.csv'; a.click(); URL.revokeObjectURL(a.href);
  };

  const onPhotos=async(files:File[])=>{
    if(!files.length) return;
    setNote(`Preparing ${files.length} photo${files.length===1?'':'s'}…`);
    const next=[...rows]; let matched=0; const unmatched:string[]=[];
    for(const f of files){
      const key=compact(f.name.replace(/\.[^.]+$/,''));
      const target=next.find(r=>!r.photo && compact(r.name) && (compact(r.name)===key || (compact(r.name).length>=4 && key.includes(compact(r.name))) || (key.length>=4 && compact(r.name).includes(key))));
      if(!target){ unmatched.push(f.name); continue; }
      try{ target.photo=await compressImage(f); matched++; }catch{ unmatched.push(f.name); }
    }
    setRows(next);
    setNote(`${matched} photo${matched===1?'':'s'} matched to students.${unmatched.length?` Not matched: ${unmatched.join(', ')} — use the photo button on the student’s row.`:''}`);
  };
  const onRowPhoto=async(key:string,file:File)=>{ try{ const photo=await compressImage(file); updateRow(key,{photo}); }catch{ setNote('That image could not be read. Try a JPG or PNG photo.'); } };

  const registerAll=async()=>{
    if(busy||!valid.length) return;
    setBusy(true); setFailures([]); setProgress({done:0,total:valid.length}); setNote('');
    const workingRoster:any[]=[...(db.roster||[])];
    let maxNum=Math.max(0,...workingRoster.map((r:any)=>{ const m=String(r.admissionNo||'').match(/(\d+)\s*$/); return m?parseInt(m[1],10):0; }));
    let refSeq=(db.enrollments||[]).length+1001;
    const queue:any[]=[]; const failed:{name:string;reason:string}[]=[];
    const flush=()=>{ if(!queue.length) return; const batch=queue.splice(0); mutate((d:any)=>{ d.accounts=[...batch.map(x=>x.account),...(d.accounts||[])]; d.roster=[...(d.roster||[]),...batch.map(x=>x.roster)]; d.payments=[...(d.payments||[]),...batch.map(x=>x.payment)]; d.enrollments=[...batch.map(x=>x.enrollment),...(d.enrollments||[])]; }); };
    let done=0; const year=new Date().getFullYear(); const today=new Date().toISOString().slice(0,10);
    for(const r of valid){
      const name=r.name.trim(); const num=maxNum+1; const adm=`YARA/${year}/${String(num).padStart(3,'0')}`;
      try{
        const profile=await createAccount({ name, username:adm, password:adm, role:'student', admissionNo:adm });
        maxNum=num;
        const className=resolveClass(r.className); const classArm=assignClassArm(workingRoster,className); const assignedClass=className+classArm;
        workingRoster.push({ admissionNo:adm, name, className, classArm, gender:r.gender||'', status:'Approved' });
        queue.push({
          account:{ id:profile.id, name, username:adm, role:'student', classes:[assignedClass], active:true, admissionNo:adm, photo:r.photo||'/assets/default-student-photo.png' },
          roster:{ admissionNo:adm, name, className, classArm, gender:r.gender||'', status:'Approved' },
          payment:{ id:uid('p'), studentName:name, admissionNo:adm, className:assignedClass, term:'First Term', session:CURRENT_SESSION, amountPaid:0, totalDue:0, status:'Unpaid', date:today, receiptNo:'' },
          enrollment:{ id:uid('e'), reference:'YARA-APP-'+(refSeq++), childName:name, gender:r.gender||'', dob:normDob(r.dob||''), classApplying:className, classAssigned:assignedClass, parentName:r.parent||'', phone:r.phone||'', previousSchool:r.previousSchool||'', status:'Approved', admissionNo:adm, submittedAt:new Date().toISOString() },
        });
        if(queue.length>=10) flush();
      }catch(err:any){ failed.push({ name, reason:err instanceof Error?err.message:String(err) }); }
      done++; setProgress({done,total:valid.length});
    }
    flush();
    const failedNames=new Set(failed.map(f=>f.name));
    setRows(rs=>rs.filter(r=>rowError(r)?true:failedNames.has(r.name.trim())));
    setFailures(failed);
    setBusy(false);
    const ok=valid.length-failed.length;
    onMsg(`Bulk registration finished: ${ok} student${ok===1?'':'s'} registered${failed.length?`, ${failed.length} failed — see the list below`:''}.${ok?' Each new student signs in with their admission number as username and initial password.':''}`);
  };

  return <div className="animate-pop mt-4 rounded-lg border border-brand-600/25 bg-white p-5 shadow-sm sm:p-6">
    <h3 className="font-display text-xl font-semibold">Bulk Register Students</h3>
    <p className="mt-1 text-sm text-slate-500">Register many students at once from a spreadsheet — with their passport photo and details. Admission numbers are generated automatically (each one becomes the student’s Student Login username and initial password), students are added to the register and Finance Desk, and every student can be signed in straight away.</p>
    <div className="mt-5 grid gap-4 lg:grid-cols-2">
      <div className="rounded-md border border-slate-200 p-4">
        <p className="text-sm font-bold">1. Import the student list</p>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-500">Columns: <b>Name, Gender, Class, Date of Birth, Parent/Guardian, Phone, Previous School</b>. Download the template, fill it in Excel, then upload the CSV — or copy rows straight from Excel / Google Sheets and paste below.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3.5 py-2 text-[13px] font-bold hover:border-brand-600 hover:text-brand-700"><Download size={15}/> CSV template</button>
          <label className={`inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3.5 py-2 text-[13px] font-bold hover:border-brand-600 hover:text-brand-700 ${busy?'pointer-events-none opacity-50':''}`}><Upload size={15}/> Upload CSV<input type="file" accept=".csv,.tsv,.txt,text/csv" className="hidden" onChange={e=>{ const f=e.target.files?.[0]; e.target.value=''; if(f) void onCsvFile(f); }}/></label>
        </div>
        <textarea value={paste} onChange={e=>setPaste(e.target.value)} disabled={busy} rows={4} placeholder="Or paste rows copied from Excel here…" className="mt-3 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-[12px]"/>
        <button type="button" disabled={busy||!paste.trim()} onClick={()=>addParsed(paste)} className="mt-2 rounded-md bg-navy-900 px-4 py-2 text-[13px] font-bold text-white disabled:opacity-50">Add pasted rows</button>
      </div>
      <div className="rounded-md border border-slate-200 p-4">
        <p className="text-sm font-bold">2. Attach passport photos</p>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-500">Name each photo file after the student (e.g. <b>Maryam Abdullahi.jpg</b>) and select them all at once — they are matched to the list automatically. You can also set or change any photo individually in the table below. Photos are resized to passport size and appear on the student’s profile and report cards.</p>
        <label className={`mt-3 inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3.5 py-2 text-[13px] font-bold hover:border-brand-600 hover:text-brand-700 ${busy||!rows.length?'pointer-events-none opacity-50':''}`}><ImagePlus size={15}/> Select photos<input type="file" accept="image/*" multiple className="hidden" onChange={e=>{ const fl=Array.from(e.target.files||[]); e.target.value=''; void onPhotos(fl); }}/></label>
        <p className="mt-2 text-[12px] text-slate-400">JPG or PNG. Select several files at once from your Passport folder.</p>
      </div>
    </div>

    {note && <p className="mt-3 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700">{note}</p>}

    {rows.length>0 && <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-display text-lg font-semibold">Students to register ({rows.length})</h4>
        <button type="button" disabled={busy} onClick={()=>{ setRows([]); setNote(''); setFailures([]); setProgress(null); }} className="text-[13px] font-semibold text-red-600 disabled:opacity-50">Clear all rows</button>
      </div>
      <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 scrollbar-thin">
        <table className="w-full min-w-[1080px] text-sm">
          <thead><tr className="bg-navy-900 text-left text-white">{['#','Passport','Student Name','Gender','Class','Date of Birth','Parent / Guardian','Phone','Previous School',''].map(h=><th key={h} className="px-2.5 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r,i)=>{ const err=rowError(r); const cls=resolveClass(r.className); return <tr key={r.key} className={`border-b border-slate-100 ${err?'bg-red-50/60':''}`}>
              <td className="px-2.5 py-2 text-slate-400">{i+1}</td>
              <td className="px-2.5 py-2">
                <div className="flex items-center gap-1.5">
                  {r.photo?<img src={r.photo} alt={r.name||'Passport photo'} className="aspect-[4/5] w-9 rounded object-cover ring-1 ring-slate-200"/>:<span className="grid aspect-[4/5] w-9 place-items-center rounded bg-slate-100 text-[8px] font-bold text-slate-400">NONE</span>}
                  <label className="cursor-pointer text-brand-700 hover:text-brand-600" title="Choose passport photo"><ImagePlus size={16}/><input type="file" accept="image/*" className="hidden" disabled={busy} onChange={e=>{ const f=e.target.files?.[0]; e.target.value=''; if(f) void onRowPhoto(r.key,f); }}/></label>
                  {r.photo && <button type="button" disabled={busy} onClick={()=>updateRow(r.key,{photo:undefined})} title="Remove photo" className="text-red-500"><Trash2 size={14}/></button>}
                </div>
              </td>
              <td className="px-2.5 py-2"><input value={r.name} disabled={busy} onChange={e=>updateRow(r.key,{name:e.target.value})} placeholder="Full name" className={cellInp+' min-w-[160px]'} aria-label="Student name"/>{err && <p className="mt-1 text-[11px] font-semibold text-red-600">{err}</p>}</td>
              <td className="px-2.5 py-2"><select value={r.gender} disabled={busy} onChange={e=>updateRow(r.key,{gender:e.target.value})} className={cellInp+' min-w-[90px]'} aria-label="Gender"><option value="">—</option><option>Male</option><option>Female</option></select></td>
              <td className="px-2.5 py-2"><select value={cls} disabled={busy} onChange={e=>updateRow(r.key,{className:e.target.value})} className={cellInp+' min-w-[120px]'} aria-label="Class">{!cls && <option value="">— choose —</option>}{CLASSES.map(c=><option key={c} value={c}>{c}</option>)}</select></td>
              <td className="px-2.5 py-2"><input value={r.dob} disabled={busy} onChange={e=>updateRow(r.key,{dob:e.target.value})} placeholder="YYYY-MM-DD" className={cellInp+' min-w-[105px]'} aria-label="Date of birth"/></td>
              <td className="px-2.5 py-2"><input value={r.parent} disabled={busy} onChange={e=>updateRow(r.key,{parent:e.target.value})} placeholder="Parent / guardian" className={cellInp+' min-w-[150px]'} aria-label="Parent or guardian"/></td>
              <td className="px-2.5 py-2"><input value={r.phone} disabled={busy} onChange={e=>updateRow(r.key,{phone:e.target.value})} placeholder="0803…" className={cellInp+' min-w-[110px]'} aria-label="Phone"/></td>
              <td className="px-2.5 py-2"><input value={r.previousSchool} disabled={busy} onChange={e=>updateRow(r.key,{previousSchool:e.target.value})} placeholder="Previous school" className={cellInp+' min-w-[140px]'} aria-label="Previous school"/></td>
              <td className="px-2.5 py-2"><button type="button" disabled={busy} onClick={()=>setRows(rs=>rs.filter(x=>x.key!==r.key))} className="text-red-500" aria-label="Remove row"><Trash2 size={16}/></button></td>
            </tr>; })}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={busy||!valid.length} onClick={registerAll} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-5 py-3 font-bold text-white hover:bg-brand-700 disabled:opacity-60">{busy?<Loader2 size={16} className="animate-spin"/>:<UserPlus size={16}/>}{busy?`Registering ${progress?.done||0} of ${progress?.total||0}…`:`Register ${valid.length} student${valid.length===1?'':'s'}`}</button>
        {invalid>0 && <span className="text-[13px] font-semibold text-red-600">{invalid} row{invalid===1?'':'s'} have errors and will be skipped.</span>}
        {!busy && progress && progress.done===progress.total && failures.length===0 && <span className="text-[13px] font-semibold text-emerald-700">All {progress.total} registered.</span>}
      </div>
      {failures.length>0 && <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p className="flex items-center gap-2 font-bold"><AlertCircle size={16}/> Some students could not be registered</p>
        <ul className="mt-1 list-disc pl-5">{failures.map((f,i)=><li key={i}><b>{f.name}</b> — {f.reason}</li>)}</ul>
        <p className="mt-1 text-[13px]">Fix the details and press Register again for the remaining rows.</p>
      </div>}
    </div>}
  </div>;
}
