import { useState } from 'react';
import { Camera, Trash2, Check, User, AlertCircle } from 'lucide-react';
import { ROLE_META, type SessionUser } from '../lib/store';
import { setOwnPhoto } from '../lib/auth';
import { ToolHeader } from './Portal';

export const DEFAULT_STUDENT_PHOTO = '/assets/default-student-photo.png';

function readPassport(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file. Try another image.'));
    reader.onload = () => {
      const original = String(reader.result);
      const img = new Image();
      img.onload = () => {
        try {
          const scale = Math.min(1, 900 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(original); return; }
          ctx.fillStyle = '#fff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const out = canvas.toDataURL('image/jpeg', 0.85);
          resolve(out.startsWith('data:image/') ? out : original);
        } catch { resolve(original); }
      };
      img.onerror = () => resolve(original);
      img.src = original;
    };
    reader.readAsDataURL(file);
  });
}

export function Avatar({ name, photo, size = 36, role }: { name: string; photo?: string; size?: number; role?: string }) {
  if (photo) return <img src={photo} alt={name} style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white object-cover ring-1 ring-slate-200" />;
  if (role === 'student') return <img src={DEFAULT_STUDENT_PHOTO} alt={name} style={{ width: size, height: size }} className="shrink-0 rounded-full bg-white object-cover ring-1 ring-slate-200" />;
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';
  return <span style={{ width: size, height: size, fontSize: Math.max(10, size * 0.36) }} className="grid shrink-0 place-items-center rounded-full bg-brand-600 font-bold text-white ring-1 ring-brand-600/30" aria-label={name}>{initials}</span>;
}

export default function ProfilePhoto({ db, mutate, user }: { db: any; mutate: (fn: (d: any) => any) => void; user: SessionUser }) {
  const account = (db.accounts || []).find((a: any) => a.id === user.id);
  const photo: string | undefined = account?.photo;
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const onFile = async (file: File | null | undefined) => {
    if (!file || busy) return;
    setBusy(true); setMsg(''); setErr('');
    try {
      const data = await readPassport(file);
      await setOwnPhoto(data);
      mutate((d: any) => { const a = (d.accounts || []).find((x: any) => x.id === user.id); if (a) a.photo = data; });
      setMsg('Passport photo updated. It now appears on your portal profile.');
    } catch (e: any) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };
  const remove = async () => {
    if (busy) return;
    setBusy(true); setMsg(''); setErr('');
    try {
      await setOwnPhoto('');
      mutate((d: any) => { const a = (d.accounts || []).find((x: any) => x.id === user.id); if (a) delete a.photo; });
      setMsg(user.role === 'student' ? 'Your photo has been removed — the default student photo is now shown. You can upload a new one at any time.' : 'Passport photo removed. You can upload a new one at any time.');
    } catch (e: any) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };
  const isStudent = user.role === 'student';
  const isDefault = isStudent && (!photo || photo === DEFAULT_STUDENT_PHOTO);
  const displayPhoto = photo || (isStudent ? DEFAULT_STUDENT_PHOTO : undefined);
  return <div className="animate-fadeUp">
    <ToolHeader icon={<Camera size={22} />} title="My Passport Photo" desc="Add or update your own passport photo at any time. It appears on your portal profile." />
    {msg && <p className="mt-4 flex max-w-xl items-center gap-2 rounded-md bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700"><Check size={16} />{msg}</p>}
    {err && <p className="mt-4 flex max-w-xl items-start gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" />{err}</p>}
    <div className="mt-6 max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start gap-5">
        {displayPhoto ? (
          <div className="relative shrink-0"><img src={displayPhoto} alt={`Passport photo of ${user.name}`} className="aspect-[4/5] w-40 rounded-lg border border-slate-200 bg-white object-cover shadow-sm" />{isDefault && <span className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-navy-950/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-white">Default photo</span>}</div>
        ) : (
          <div className="grid aspect-[4/5] w-40 place-items-center rounded-lg border-2 border-dashed border-slate-300 bg-slate-50 text-center text-slate-400">
            <div><User size={34} className="mx-auto" /><p className="mt-2 px-3 text-xs font-semibold">No passport photo yet</p></div>
          </div>
        )}
        <div className="min-w-[220px] flex-1 text-sm">
          <p className="font-display text-xl font-semibold">{user.name}</p>
          <p className="mt-1 text-slate-500">{ROLE_META[user.role].label}{user.admissionNo ? ` • Admission No. ${user.admissionNo}` : ''}{user.classes?.length ? ` • ${user.classes.join(', ')}` : ''}</p>
          <p className="mt-1 text-slate-400">Username: <span className="font-mono">{user.username}</span></p>
          <div className="mt-4 flex flex-wrap gap-2">
            <label className={`inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-navy-700 ${busy ? 'cursor-wait opacity-60' : 'cursor-pointer'}`}>
              <Camera size={16} /> {busy ? 'Saving…' : displayPhoto ? 'Update photo' : 'Upload passport photo'}
              <input type="file" accept="image/*" className="hidden" disabled={busy} aria-label="Upload passport photo" onChange={e => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            {photo && <button onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-bold text-red-700 disabled:opacity-60"><Trash2 size={15} /> Remove photo</button>}
          </div>
          <p className="mt-3 leading-relaxed text-slate-500">Use a clear, front-facing passport-style photo. You can update or remove it at any time — only your own photo can be changed here.{isStudent ? ' Until you upload your own photo, the default student photo is shown.' : ''}</p>
        </div>
      </div>
    </div>
  </div>;
}
