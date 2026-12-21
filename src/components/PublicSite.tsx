import { useEffect, useState } from 'react';
import { GraduationCap, Wallet, FileText, UserPlus, ChevronDown, ArrowRight, ArrowUpRight, Phone, Mail, MapPin, Clock, Menu, X, Maximize2, Plus, Minus, ShieldCheck, BookOpen, Heart, Sparkles, BellRing, Facebook, Instagram, Youtube, Music2, MessageCircle } from 'lucide-react';
import { SECTIONS, CLASSES, type SessionUser } from '../lib/store';

const GALLERY = [
  { src:'/assets/original/students.webp', alt:'Pupils in pale blue uniforms in a classroom', caption:'Classroom life' },
  { src:'/assets/original/campus.jpg', alt:'Yerima Ahmadu Royal Academy school gate and compound in Jalingo', caption:'The school gate, Baba Ya’u' },
  { src:'/assets/original/classroom3.jpg', alt:'Pupils learning at their desks', caption:'Learning together at desk' },
  { src:'/assets/original/students2.jpg', alt:'Pupils with backpacks walking to school', caption:'On the way to school' },
];
const FAQS = [
  { q:'Which classes can I apply for?', a:'Applications are open from Pre Nursery through to SSS 3 — Nursery (Pre Nursery, Nursery 1–2), Primary (Primary 1–5) and Secondary (JSS 1–3, SSS 1–3). Select a class in the Academics section above or start a new enrollment in the School Portal and we will guide you from there.' },
  { q:'How do I enroll my child?', a:'Use “New Enrollment” in the School Portal to preview an admission application with your child and guardian details — it takes a few minutes and gives you a reference number (saved in your browser in this preview). You can check it any time with “Application Status”. The school office then confirms class availability with you directly on the phone number you provide. You can also visit the school office, Baba Ya’u, Jalingo, Monday to Friday, 7:00 am – 4:00 pm.' },
  { q:'Where do I find the current school fees?', a:'Only the school office can confirm the current school fees. Please call or email the school office before making a payment, and keep your receipt reference.' },
];

export default function PublicSite({ navigate, settings, user }: { navigate:(h:string)=>void; settings:any; user:SessionUser|null }){
  const [active,setActive]=useState('home');
  const [mobile,setMobile]=useState(false);
  const [admOpen,setAdmOpen]=useState(false);
  const [loginOpen,setLoginOpen]=useState(false);
  const [section,setSection]=useState<keyof typeof SECTIONS>('nursery');
  const [faq,setFaq]=useState<number|null>(0);
  const [lightbox,setLightbox]=useState<number|null>(null);
  const phone = settings?.phone || '+234 803 426 4769';
  const phoneHref = 'tel:'+phone.replace(/[^+0-9]/g,'');
  const email = settings?.email || 'yerimaahmaduroyalacademy@gmail.com';
  const address = settings?.address || "Baba Ya'u, Jalingo, Taraba State, Nigeria";
  const addressShort = address.replace(', Nigeria','');
  const socialLinks=[
    {label:'Facebook',href:settings?.facebook,Icon:Facebook},
    {label:'Instagram',href:settings?.instagram,Icon:Instagram},
    {label:'TikTok',href:settings?.tiktok,Icon:Music2},
    {label:'YouTube',href:settings?.youtube,Icon:Youtube},
    {label:'WhatsApp',href:settings?.whatsapp,Icon:MessageCircle},
  ].filter(link=>typeof link.href==='string'&&link.href.trim());

  useEffect(()=>{
    const onScroll=()=>{ const ids=['home','about','academics','admissions','contact']; let cur='home'; for(const id of ids){ const el=document.getElementById(id); if(el && el.getBoundingClientRect().top<=140) cur=id; } setActive(cur); };
    window.addEventListener('scroll',onScroll,{passive:true}); onScroll(); return ()=>window.removeEventListener('scroll',onScroll);
  },[]);
  useEffect(()=>{ const close=()=>{setAdmOpen(false); setLoginOpen(false);}; document.addEventListener('click',close); return ()=>document.removeEventListener('click',close); },[]);

  const navLink=(id:string,label:string)=>(
    <a key={id} href={'#'+id} onClick={(e)=>{e.preventDefault(); goSection(id); setMobile(false);}} className={`relative px-1 py-2 text-[15px] font-medium transition hover:text-navy-900 ${active===id?'text-navy-900':'text-slate-600'}`}>{label}<span className={`absolute inset-x-1 -bottom-0.5 h-0.5 rounded bg-brand-600 transition ${active===id?'opacity-100':'opacity-0'}`}/></a>
  );
  const goSection=(id:string)=>{ const el=document.getElementById(id); if(el) el.scrollIntoView({behavior:'smooth'}); history.replaceState(null,'','#'+id); };
  const goPortal=(h:string)=>{ setMobile(false); setAdmOpen(false); setLoginOpen(false); navigate(h); };

  const sec = SECTIONS[section];
  return (
  <div className="min-h-screen bg-cream font-sans text-navy-900">
    {/* Top bar */}
    <div className="bg-navy-900 text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-[13px] sm:px-6">
        <a className="inline-flex items-center gap-1.5 hover:text-gold-300" href="https://www.google.com/maps?cid=1167026720333329576" target="_blank" rel="noreferrer"><MapPin size={14}/><span className="truncate">{addressShort}</span></a>
        <div className="flex items-center gap-5"><a className="inline-flex items-center gap-1.5 font-medium hover:text-gold-300" href={phoneHref}><Phone size={14}/>{phone}</a><a className="hidden items-center gap-1.5 font-medium hover:text-gold-300 md:inline-flex" href={'mailto:'+email}><Mail size={14}/>{email}</a></div>
      </div>
    </div>
    {settings?.noticeTitle?.trim()&&settings?.noticeMessage?.trim()&&<div role="status" aria-live="polite" className="border-b border-amber-300 bg-amber-100 text-amber-950"><div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-3 sm:px-6"><BellRing size={19} className="mt-0.5 shrink-0 text-amber-700"/><div><p className="font-bold">{settings.noticeTitle}</p><p className="mt-0.5 text-sm leading-relaxed">{settings.noticeMessage}</p></div></div></div>}
    {/* Header */}
    <header className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6">
        <a href="#home" onClick={e=>{e.preventDefault();goSection('home');}} className="flex min-w-0 items-center gap-3">
          <img src="/assets/original/logo.png" alt="Yerima Ahmadu Royal Academy emblem" className="h-11 w-10 shrink-0 rounded object-contain"/>
          <span className="leading-tight"><span className="block truncate font-display text-[19px] font-semibold">Yerima Ahmadu</span><span className="block text-[10px] font-bold uppercase tracking-[0.28em] text-slate-500">Royal Academy</span></span>
        </a>
        <nav className="ml-auto hidden items-center gap-5 lg:flex" aria-label="Primary">
          {navLink('home','Home')}{navLink('about','About Us')}{navLink('academics','Academics')}
          <div className="relative" onClick={e=>e.stopPropagation()}>
            <button onClick={()=>{setAdmOpen(v=>!v); setLoginOpen(false);}} className="inline-flex items-center gap-1 px-1 py-2 text-[15px] font-medium text-slate-600 hover:text-navy-900">Admissions <ChevronDown size={15} className={admOpen?'rotate-180 transition':''}/></button>
            {admOpen && <div className="animate-pop absolute right-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              <DropItem label="Apply for Admission" sub="Start a sample application" onClick={()=>goPortal('#portal/enroll')}/>
              <DropItem label="Check Application Status" sub="Track with your reference" onClick={()=>goPortal('#portal/application-status')}/>
              <DropItem label="Admissions Information" sub="Classes, fees & FAQs" onClick={()=>{setAdmOpen(false); goSection('admissions');}}/>
            </div>}
          </div>
          {navLink('contact','Contact')}
          <div className="relative ml-2" onClick={e=>e.stopPropagation()}>
            <button onClick={()=>{setLoginOpen(v=>!v); setAdmOpen(false);}} className="inline-flex items-center gap-1 px-1 py-2 text-[15px] font-semibold text-navy-900">Logins <ChevronDown size={15} className={loginOpen?'rotate-180 transition':''}/></button>
            {loginOpen && <div className="animate-pop absolute right-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
              {[['Administrator Login','admin'],['Finance Officer Login','finance-officer'],['Exam Officer Login','exam-officer'],['Admission Officer Login','admission-officer'],['Teacher Login','teacher'],['Student Login','student']].map(([l,r])=> <DropItem key={r} label={l} sub={r==='student'?'Results, fees & exams':'School workspace'} onClick={()=>goPortal(`#portal/staff-login?role=${r}`)}/>)}
            </div>}
          </div>
          <button onClick={()=>goPortal('#portal/results')} className="ml-1 inline-flex items-center gap-2 rounded-md bg-navy-900 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-navy-700"><GraduationCap size={17}/> Check Results <ArrowUpRight size={15}/></button>
        </nav>
        <button className="ml-auto rounded-md border border-slate-300 p-2 lg:hidden" onClick={()=>setMobile(v=>!v)} aria-label="Toggle menu">{mobile?<X size={20}/>:<Menu size={20}/>}</button>
      </div>
      {mobile && <div className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden">
        <div className="grid gap-1">{['home','about','academics','admissions','contact'].map(id=><button key={id} onClick={()=>{goSection(id);setMobile(false);}} className="rounded-lg px-3 py-2.5 text-left font-medium capitalize hover:bg-brand-50">{id==='home'?'Home':id==='about'?'About Us':id}</button>)}</div>
        <p className="mt-3 px-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">Admissions</p>
        <div className="mt-1 grid gap-1"><button onClick={()=>goPortal('#portal/enroll')} className="rounded-lg px-3 py-2 text-left hover:bg-brand-50">Apply for Admission</button><button onClick={()=>goPortal('#portal/application-status')} className="rounded-lg px-3 py-2 text-left hover:bg-brand-50">Check Application Status</button></div>
        <p className="mt-3 px-3 text-[11px] font-bold uppercase tracking-widest text-slate-400">Logins</p>
        <div className="mt-1 grid grid-cols-2 gap-1">{[['Administrator','admin'],['Finance Officer','finance-officer'],['Exam Officer','exam-officer'],['Admission Officer','admission-officer'],['Teacher','teacher'],['Student','student']].map(([l,r])=> <button key={r} onClick={()=>goPortal(`#portal/staff-login?role=${r}`)} className="rounded-lg px-3 py-2 text-left text-sm hover:bg-brand-50">{l} Login</button>)}</div>
        <button onClick={()=>goPortal('#portal/results')} className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-navy-900 px-4 py-3 font-bold text-white"><GraduationCap size={18}/> Check Results</button>
        {user && <p className="mt-3 px-3 text-sm text-slate-500">Signed in as {user.name} ({user.role}). <button className="font-semibold text-brand-700 underline" onClick={()=>goPortal('#portal/staff-dashboard')}>Open workspace</button></p>}
      </div>}
    </header>

    <main id="school-main">
      {/* Hero */}
      <section id="home" className="relative overflow-hidden bg-navy-900 text-white">
        <img src="/assets/original/campus.jpg" alt="" className="absolute inset-0 h-full w-full object-cover object-center opacity-90"/>
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/95 via-navy-950/75 to-navy-950/15"/>
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950/50 via-transparent to-transparent"/>
        <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:py-32">
          <div className="max-w-2xl animate-fadeUp">
            <p className="eyebrow text-gold-300">Welcome to YARA</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] font-semibold sm:text-6xl lg:text-7xl">Yerima Ahmadu<br/><span className="hero-italic text-[#bcd8d2]">Royal Academy</span></h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85">A school community in Jalingo guided by discipline and academic excellence, from Pre Nursery to Senior Secondary.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={()=>goSection('admissions')} className="inline-flex items-center gap-2 rounded-md bg-gold-300 px-5 py-3.5 font-bold text-navy-900 shadow-lg transition hover:bg-gold-400">Explore Admissions <ArrowRight size={18}/></button>
              <button onClick={()=>goPortal('#portal/home')} className="inline-flex items-center gap-2 rounded-md border border-white/40 bg-white/5 px-5 py-3.5 font-bold text-white backdrop-blur transition hover:bg-white/15"><span className="grid grid-cols-2 gap-0.5"><span className="h-1.5 w-1.5 rounded-[2px] bg-white"/><span className="h-1.5 w-1.5 rounded-[2px] bg-white"/><span className="h-1.5 w-1.5 rounded-[2px] bg-white"/><span className="h-1.5 w-1.5 rounded-[2px] bg-white"/></span> School Portal</button>
            </div>
            <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
              <span className="inline-flex items-center gap-1.5"><BookOpen size={15} className="text-gold-300"/> 14 classes, Pre Nursery – SSS 3</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck size={15} className="text-gold-300"/> Discipline & academic excellence</span>
              <span className="inline-flex items-center gap-1.5"><Clock size={15} className="text-gold-300"/> School office, Mon–Fri 7am–4pm</span>
            </div>
          </div>
        </div>
        <div className="relative border-t border-white/15 bg-navy-950/40 backdrop-blur-sm"><div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-1 px-4 py-3 text-[13px] text-white/70 sm:px-6"><span><b className="text-white">Motto:</b> {settings?.motto||'Discipline and academic excellence.'}</span><span className="hidden sm:inline">Baba Ya’u, Jalingo, Taraba State, Nigeria</span></div></div>
      </section>

      {/* Quick access */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4">
          <QuickCard icon={<GraduationCap size={20}/>} title="Check Results" sub="Term reports" onClick={()=>goPortal('#portal/results')}/>
          <QuickCard icon={<Wallet size={20}/>} title="School Fees" sub="Fees & payment status" onClick={()=>goPortal('#portal/fees')}/>
          <QuickCard icon={<FileText size={20}/>} title="Application Status" sub="Track your application" onClick={()=>goPortal('#portal/application-status')}/>
          <QuickCard icon={<UserPlus size={20}/>} title="New Enrollment" sub="Admissions information" onClick={()=>goPortal('#portal/enroll')}/>
        </div>
      </section>

      {/* About */}
      <section id="about" className="scroll-mt-28 bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="eyebrow text-brand-600">About the Academy</p>
            <h2 className="mt-4 font-display text-4xl leading-[1.08] font-semibold sm:text-5xl">Rooted in Jalingo.<br/><span className="hero-italic text-brand-600">Ready for tomorrow.</span></h2>
            <p className="mt-6 leading-relaxed text-slate-600">Yerima Ahmadu Royal Academy serves families in Baba Ya’u, Jalingo, with Nursery, Primary and Secondary education. Our motto puts discipline and academic excellence at the centre of school life.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <Value icon={<ShieldCheck size={18}/>} title="Discipline" text="Clear routines, respect and responsibility."/>
              <Value icon={<Sparkles size={18}/>} title="Excellence" text="C.A., exams and reports parents can follow."/>
              <Value icon={<Heart size={18}/>} title="Character & faith" text="Islamic Studies and Qur’an across the school."/>
            </div>
            <button onClick={()=>goSection('academics')} className="group mt-8 inline-flex items-center gap-2 border-b-2 border-navy-900 pb-1 font-bold text-navy-900">Discover our classes <ArrowRight size={17} className="transition group-hover:translate-x-1"/></button>
          </div>
          <div>
            <button onClick={()=>setLightbox(0)} className="group relative block w-full overflow-hidden rounded-xl shadow-xl ring-1 ring-black/5" aria-label="Open classroom photo gallery">
              <img src={GALLERY[0].src} alt={GALLERY[0].alt} className="aspect-[4/3] w-full object-cover object-top transition duration-500 group-hover:scale-[1.03]"/>
              <span className="absolute right-3 bottom-3 grid h-9 w-9 place-items-center rounded-md bg-navy-950/70 text-white backdrop-blur"><Maximize2 size={16}/></span>
              <span className="absolute left-3 bottom-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-navy-900 backdrop-blur">Classroom life</span>
            </button>
            <div className="mt-3 flex items-center justify-between text-[13px] text-slate-500"><span>Classroom life</span><button onClick={()=>setLightbox(0)} className="font-semibold text-brand-700 hover:underline">{GALLERY.length} photos in the gallery</button></div>
            <div className="mt-4 grid grid-cols-3 gap-3">
              {GALLERY.slice(1).map((g,i)=>(<button key={g.src} onClick={()=>setLightbox(i+1)} className="overflow-hidden rounded-lg ring-1 ring-black/5"><img src={g.src} alt={g.alt} className="aspect-[4/3] w-full object-cover transition hover:scale-105"/></button>))}
            </div>
          </div>
        </div>
      </section>

      {/* Academics */}
      <section id="academics" className="scroll-mt-28 border-t border-slate-200 bg-sand">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div><p className="eyebrow text-brand-600">Academics</p><h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">Learning at every stage<span className="text-brand-600">.</span></h2></div>
            <p className="max-w-sm text-[15px] leading-relaxed text-slate-600">Explore the three school sections and select a class to start a sample enrollment.</p>
          </div>
          <div className="mt-10 grid overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm md:grid-cols-3" role="tablist" aria-label="School sections">
            {(Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).map((k,i)=>{ const s=SECTIONS[k]; const sel=section===k; return (
              <button key={k} role="tab" aria-selected={sel} onClick={()=>setSection(k)} className={`border-b border-slate-200 p-5 text-left transition md:border-r md:border-b-0 md:last:border-r-0 ${sel?'bg-brand-50 shadow-[inset_0_3px_0_#2f6f6e]':'hover:bg-slate-50'}`}>
                <span className="text-xs font-bold text-brand-700">0{i+1}</span><span className="mt-1 block text-lg font-bold">{s.label}</span><span className="text-sm text-slate-500">{s.range}</span>
              </button>);})}
          </div>
          <div key={section} className="mt-8 grid gap-8 animate-fadeUp lg:grid-cols-[1fr_1.2fr]">
            <div><h3 className="font-display text-3xl font-semibold">{sec.title}</h3><p className="mt-3 leading-relaxed text-slate-600">{sec.desc}</p>
              {sec.subjectGroups ? <div className="mt-5 space-y-5">{sec.subjectGroups.map(group=><div key={group.label}><h4 className="text-sm font-bold text-navy-900">{group.label}</h4><div className="mt-2 flex flex-wrap gap-2">{group.subjects.map(s=><span key={s} className="rounded-full border border-brand-600/20 bg-white px-3 py-1 text-xs font-semibold text-navy-800">{s}</span>)}</div></div>)}</div> : <div className="mt-5 flex flex-wrap gap-2">{sec.subjects.map(s=><span key={s} className="rounded-full border border-brand-600/20 bg-white px-3 py-1 text-xs font-semibold text-navy-800">{s}</span>)}</div>}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {sec.classes.map(c=>(<button key={c} onClick={()=>goPortal(`#portal/enroll?class=${encodeURIComponent(c)}`)} className="group flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3.5 text-left font-semibold shadow-sm transition hover:border-brand-600 hover:shadow">{c}<span className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 opacity-0 transition group-hover:opacity-100">Enroll <ArrowUpRight size={15}/></span></button>))}
            </div>
          </div>
          <p className="mt-8 text-sm text-slate-500">All {CLASSES.length} classes: {CLASSES.join(' • ')}</p>
        </div>
      </section>

      {/* Admissions */}
      <section id="admissions" className="scroll-mt-28 bg-brand-100/70">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <p className="eyebrow text-brand-700">Admissions</p>
            <h2 className="mt-4 font-display text-4xl font-semibold leading-[1.08] sm:text-5xl">Your journey<br/>starts <span className="hero-italic text-brand-600">here.</span></h2>
            <p className="mt-5 max-w-md leading-relaxed text-slate-600">Speak with the school office about class availability and what you need to apply.</p>
            <div className="mt-8 space-y-4">
              {[['1','Start the application','Fill the short enrollment form in the portal — or pick a class above.'],['2','Get your reference','Keep the reference number you are shown and check your application status any time.'],['3','Confirm with the office','The school office will confirm availability and next steps on your phone number.']].map(([n,t,d])=>(
                <div key={n} className="flex gap-4"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy-900 font-display font-bold text-gold-300">{n}</span><div><p className="font-bold">{t}</p><p className="text-sm leading-relaxed text-slate-600">{d}</p></div></div>
              ))}
            </div>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a href={phoneHref} className="inline-flex items-center gap-2 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700"><Phone size={17}/> Contact Admissions</a>
              <button onClick={()=>goPortal('#portal/enroll')} className="group inline-flex items-center gap-2 border-b-2 border-navy-900 pb-1 font-bold">Preview enrollment <ArrowRight size={17} className="transition group-hover:translate-x-1"/></button>
            </div>
          </div>
          <div>
            <h3 className="font-display text-3xl font-semibold">Questions from families</h3>
            <div className="mt-6 divide-y divide-slate-300/60 border-y border-slate-300/60">
              {FAQS.map((f,i)=>(<div key={f.q}>
                <button onClick={()=>setFaq(faq===i?null:i)} className="flex w-full items-center justify-between gap-4 py-5 text-left" aria-expanded={faq===i}><span className="font-bold">{f.q}</span><span className="text-brand-700">{faq===i?<Minus size={18}/>:<Plus size={18}/>}</span></button>
                {faq===i && <p className="animate-fadeUp pb-5 leading-relaxed text-slate-600">{f.a}</p>}
              </div>))}
            </div>
            <div className="mt-6 rounded-xl border border-brand-600/20 bg-white/70 p-4 text-sm leading-relaxed text-slate-600"><b className="text-navy-900">School office:</b> {addressShort} • {phone} • <a href={'mailto:'+email} className="font-semibold text-brand-700 break-all hover:underline">{email}</a> • {settings?.hours||'Mon to Fri, 7:00 am to 4:00 pm'}</div>
          </div>
        </div>
      </section>

      {/* Visit */}
      <section id="contact" className="scroll-mt-28 bg-cream">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="eyebrow text-brand-600">Visit the School</p>
            <h2 className="mt-4 font-display text-4xl font-semibold sm:text-5xl">Find us in <span className="hero-italic text-brand-600">Jalingo.</span></h2>
            <ul className="mt-7 space-y-3.5 text-[15px] text-slate-700">
              <li className="flex gap-3"><MapPin size={19} className="mt-0.5 shrink-0 text-brand-600"/>{address}</li>
              <li><a href={phoneHref} className="flex gap-3 hover:text-brand-700"><Phone size={19} className="mt-0.5 shrink-0 text-brand-600"/>{phone}</a></li>
              <li><a href={'mailto:'+email} className="flex gap-3 break-all hover:text-brand-700"><Mail size={19} className="mt-0.5 shrink-0 text-brand-600"/>{email}</a></li>
              <li className="flex gap-3"><Clock size={19} className="mt-0.5 shrink-0 text-brand-600"/>{settings?.hours||'Mon to Fri, 7:00 am to 4:00 pm'}</li>
            </ul>
            <a href="https://www.google.com/maps/dir/?api=1&destination=Baba+Yau%2C+Jalingo&destination_place_id=ChIJ-1G1-JfX-BARqHTbdJ4cMhA" target="_blank" rel="noreferrer" className="mt-8 inline-flex items-center gap-2 rounded-md bg-navy-900 px-5 py-3 font-bold text-white hover:bg-navy-700">Get Directions <ArrowUpRight size={17}/></a>
          </div>
          <div className="overflow-hidden rounded-xl shadow-lg ring-1 ring-black/10">
            <iframe title="Map — Yerima Ahmadu Royal Academy, Baba Ya’u, Jalingo" src="https://www.google.com/maps?q=YERIMA+AHMADU+ROYAL+ACADEMY+BABA+YAU+JALINGO&output=embed" className="h-[360px] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade"/>
          </div>
        </div>
      </section>
    </main>

    {/* Footer */}
    <footer className="bg-navy-900 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3"><img src="/assets/original/logo.png" alt="" className="h-12 w-11 rounded bg-white object-contain p-0.5"/><span className="leading-tight"><span className="block font-display text-xl font-semibold">Yerima Ahmadu</span><span className="block text-[10px] font-bold uppercase tracking-[0.28em] text-white/60">Royal Academy</span></span></div>
          <p className="mt-4 max-w-xs text-right text-sm leading-relaxed text-white/60" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية جالنغوا ولاية ترابا</p>
          <p className="mt-3 text-sm text-white/60">{settings?.motto||'Discipline and academic excellence.'}</p>
        </div>
        <FooterCol title="Explore" links={['About Us|about','Academics|academics','Admissions|admissions','Contact|contact']} onGo={goSection}/>
        <div><p className="text-xs font-bold uppercase tracking-widest text-gold-300">School Portal</p><ul className="mt-4 space-y-2.5 text-[15px] text-white/80">
          <li><button className="hover:text-white" onClick={()=>goPortal('#portal/results')}>Check Results</button></li>
          <li><button className="hover:text-white" onClick={()=>goPortal('#portal/fees')}>School Fees</button></li>
          <li><button className="hover:text-white" onClick={()=>goPortal('#portal/application-status')}>Application Status</button></li>
          <li><button className="hover:text-white" onClick={()=>goPortal('#portal/enroll')}>New Enrollment</button></li>
          <li><button className="hover:text-white" onClick={()=>goPortal('#portal/staff-login')}>Role Logins</button></li>
          <li><button className="hover:text-white" onClick={()=>setLightbox(0)}>School photos</button></li>
        </ul></div>
        <div><p className="text-xs font-bold uppercase tracking-widest text-gold-300">Visit Us</p><ul className="mt-4 space-y-2.5 text-[15px] text-white/80">
          <li><a className="inline-flex gap-2 hover:text-white" href="https://www.google.com/maps/dir/?api=1&destination=Baba+Yau%2C+Jalingo&destination_place_id=ChIJ-1G1-JfX-BARqHTbdJ4cMhA" target="_blank" rel="noreferrer"><MapPin size={16} className="mt-0.5"/> Baba Ya’u, Jalingo</a></li>
          <li><a className="inline-flex gap-2 hover:text-white" href={phoneHref}><Phone size={16} className="mt-0.5"/> {phone}</a></li>
          <li><a className="inline-flex max-w-full items-center gap-2 break-all hover:text-white" href={'mailto:'+email}><Mail size={16} className="mt-0.5 shrink-0"/> {email}</a></li>
          <li><a className="inline-flex gap-2 hover:text-white" href="https://www.google.com/maps?cid=1167026720333329576" target="_blank" rel="noreferrer">Google listing <ArrowUpRight size={15}/></a></li>
        </ul></div>
      </div>
      {socialLinks.length>0&&<div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-widest text-gold-300">Follow the School</p>
        <div className="mt-3 flex flex-wrap gap-3">
          {socialLinks.map(({label,href,Icon})=><a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Visit our ${label} account`} className="inline-flex items-center gap-2 rounded-md border border-white/15 px-3 py-2 text-sm text-white/80 transition hover:border-gold-300 hover:text-gold-300"><Icon size={17}/>{label}<ArrowUpRight size={13}/></a>)}
        </div>
      </div>}
      <div className="border-t border-white/10"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-[13px] text-white/55 sm:px-6"><span>© 2026 Yerima Ahmadu Royal Academy.</span><span>{settings?.motto||'Discipline and academic excellence.'}</span></div></div>
    </footer>

    {lightbox!==null && (
      <div className="fixed inset-0 z-[80] flex items-center justify-center bg-navy-950/90 p-4 backdrop-blur-sm" onClick={()=>setLightbox(null)}>
        <button className="absolute top-4 right-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20" onClick={()=>setLightbox(null)} aria-label="Close gallery"><X size={22}/></button>
        <figure className="max-h-full max-w-4xl animate-pop" onClick={e=>e.stopPropagation()}>
          <img src={GALLERY[lightbox].src} alt={GALLERY[lightbox].alt} className="max-h-[78vh] w-full rounded-xl object-contain shadow-2xl"/>
          <figcaption className="mt-3 flex items-center justify-between gap-3 text-white"><span className="font-medium">{GALLERY[lightbox].caption}</span><span className="flex gap-2">{GALLERY.map((g,i)=>(<button key={g.src} onClick={()=>setLightbox(i)} className={`h-2.5 rounded-full transition ${i===lightbox?'w-7 bg-gold-400':'w-2.5 bg-white/40'}`} aria-label={'Photo '+(i+1)}/>))}</span></figcaption>
          <div className="mt-3 flex justify-between"><button disabled={lightbox===0} onClick={()=>setLightbox(lightbox-1)} className="rounded-md bg-white/10 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">← Previous</button><button disabled={lightbox===GALLERY.length-1} onClick={()=>setLightbox(lightbox+1)} className="rounded-md bg-white/10 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Next →</button></div>
        </figure>
      </div>
    )}
  </div>
  );
}
function DropItem({label,sub,onClick}:{label:string;sub:string;onClick:()=>void}){ return <button onClick={onClick} className="block w-full rounded-lg px-3 py-2.5 text-left hover:bg-brand-50"><span className="block text-sm font-bold text-navy-900">{label}</span><span className="block text-xs text-slate-500">{sub}</span></button>; }
function QuickCard({icon,title,sub,onClick}:{icon:any;title:string;sub:string;onClick:()=>void}){ return <button onClick={onClick} className="group flex items-center gap-3.5 px-5 py-5 text-left transition hover:bg-brand-50 sm:px-6"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-600/10 group-hover:bg-brand-100">{icon}</span><span className="min-w-0 flex-1"><span className="block truncate font-bold">{title}</span><span className="block truncate text-sm text-slate-500">{sub}</span></span><span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-700">›</span></button>; }
function Value({icon,title,text}:{icon:any;title:string;text:string}){ return <div className="rounded-xl border border-slate-200 bg-white p-4"><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-700">{icon}</span><p className="mt-3 font-bold">{title}</p><p className="mt-1 text-sm leading-relaxed text-slate-500">{text}</p></div>; }
function FooterCol({title,links,onGo}:{title:string;links:string[];onGo:(id:string)=>void}){ return <div><p className="text-xs font-bold uppercase tracking-widest text-gold-300">{title}</p><ul className="mt-4 space-y-2.5 text-[15px] text-white/80">{links.map(l=>{const [label,id]=l.split('|'); return <li key={id}><button className="hover:text-white" onClick={()=>onGo(id)}>{label}</button></li>;})}</ul></div>; }
