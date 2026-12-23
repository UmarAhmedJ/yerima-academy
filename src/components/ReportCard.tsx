import { createPortal } from 'react-dom';
import { X, Printer, ShieldCheck } from 'lucide-react';
import { CLASSES, SECTIONS, getBaseClassName } from '../lib/store';

const SUBJECT_ARABIC:Record<string,string>={
  'English':'اللغة الإنجليزية',
  'Mathematics':'الرياضيات',
  'Basic Science':'العلوم الأساسية',
  'Hand Writing':'الخط اليدوي',
  'Handwriting':'الخط اليدوي',
  'Social Norms':'القيم الاجتماعية',
  'Social Studies':'الدراسات الاجتماعية',
  'Civic Education':'التربية المدنية',
  'P.H.E.':'التربية البدنية والصحية',
  'Verbal Reasoning':'الاستدلال اللفظي',
  'Quantitative Reasoning':'الاستدلال الكمي',
  'Computer Studies':'علوم الحاسوب',
  'Islamic Studies':'الدراسات الإسلامية',
  'Hadith / Azkar':'الحديث والأذكار',
  'Al-Qur’an':'القرآن الكريم',
  'Arabic':'اللغة العربية',
  'Arabic / Huruf':'العربية والحروف',
  'Huruf':'الحروف',
  'Azkar':'الأذكار',
  'Khattu':'الخط',
  'Kattu':'الخط',
  'Islamiyyat':'الإسلامية',
  'National Value':'القيم الوطنية',
  'Pre-vocational Studies':'الدراسات ما قبل المهنية',
  'Pre-Vocational Studies':'الدراسات ما قبل المهنية',
  'Business Studies':'الدراسات التجارية',
  'Hadith':'الحديث',
  'Biology':'علم الأحياء',
  'Chemistry':'الكيمياء',
  'Physics':'الفيزياء',
  'Geography':'الجغرافيا',
  'Agriculture':'الزراعة',
  'Marketing':'التسويق',
};

function fmtDate(value?:string){
  if(!value) return '—';
  const date=new Date(value);
  if(Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
}

function subjectKey(value:string){ return value.toLowerCase().replace(/[^a-z0-9]/g,''); }

function reportSubjects(className:string, recorded:any[]){
  const baseClass=getBaseClassName(className);
  const section=Object.values(SECTIONS).find(item=>item.classes.includes(baseClass));
  const group=section?.subjectGroups?.find(item=>item.classes.includes(baseClass));
  const curriculum=group?.subjects||section?.subjects||[];
  const recordedByName=new Map(recorded.map(subject=>[subjectKey(subject.subject),subject]));
  const curriculumKeys=new Set(curriculum.map(subjectKey));
  return [
    ...curriculum.map(name=>recordedByName.get(subjectKey(name))||{subject:name}),
    ...recorded.filter(subject=>!curriculumKeys.has(subjectKey(subject.subject))),
  ];
}

function termLabel(term:string){
  return term==='First Term'?'1st Term':term==='Second Term'?'2nd Term':term==='Third Term'?'3rd Term':term||'—';
}

function remark(total:number){
  if(total>=70) return 'Excellent';
  if(total>=60) return 'Very Good';
  if(total>=50) return 'Good';
  if(total>=45) return 'Pass';
  if(total>=40) return 'Low Pass';
  return 'Fail';
}

function amount(value:number){
  return `₦${Number(value||0).toLocaleString('en-NG',{maximumFractionDigits:0})}`;
}

type ReportPageProps={result:any;signatures:any;studentPhoto?:string};
type ReportResult={id?:string;admissionNo?:string};

function ReportPage({result,signatures,studentPhoto}:ReportPageProps){
  if(!result) return null;
  const recorded=result.subjects||[];
  const subjects=reportSubjects(result.className||'',recorded);
  const hasMarks=Number(result.totalScore)>0||recorded.some((subject:any)=>[subject.ca1,subject.ca2,subject.exam,subject.total].some(value=>Number(value)>0));
  const totalScore=Number(result.totalScore??recorded.reduce((sum:number,subject:any)=>sum+(Number(subject.total)||0),0));
  const average=Number(result.average??(subjects.length?totalScore/subjects.length:0));
  const baseClass=getBaseClassName(result.className||'');
  const classArm=result.classArm?String(result.classArm):'';
  const className=CLASSES.includes(baseClass)?`${baseClass}${classArm}`:baseClass+classArm;
  const sectionDefinition=Object.values(SECTIONS).find(item=>item.classes.includes(baseClass));
  const section=sectionDefinition?.label==='Secondary Section'
    ?baseClass.startsWith('JSS')?'Junior Secondary Section':'Senior Secondary Section'
    :sectionDefinition?.label||'';
  const position=result.position||'—';
  const examSignature=signatures?.examOfficer;
  const principalSignature=signatures?.principal;
  return <div className="yara-report">
          <div className="yara-report__top-border"/>
          <div className="yara-report__page">
            <header className="yara-report__school-header">
              <img src="/assets/original/logo.png" alt="Yerima Ahmadu Royal Academy logo" className="yara-report__logo"/>
              <div className="yara-report__school-name">
                <p className="yara-report__arabic-school" dir="rtl" lang="ar">مدرسة يريما أحمد ريال الأكادمية</p>
                <h1>YERIMA AHMADU ROYAL ACADEMY JALINGO</h1>
                <p>Shago Takwas Baba Ya’u&nbsp; · &nbsp;Jalingo&nbsp; · &nbsp;Taraba State</p>
                <p className="yara-report__motto">Discipline and Academic Excellent</p>
              </div>
              <div className="yara-report__photo-frame">
                {studentPhoto?<img src={studentPhoto} alt={`${result.studentName} passport photo`} className="yara-report__photo"/>:<span>Passport<br/>photo</span>}
              </div>
            </header>

            <section className="yara-report__title">
              <p>ACADEMIC RECORD</p>
              <h2>Terminal Report Card</h2>
              <strong>{section}</strong>
            </section>

            <section className="yara-report__meta" aria-label="Student and term information">
              <Meta label="Student name" value={result.studentName||'—'} className="yara-report__meta-student"/>
              <Meta label="Gender" value={result.gender||'—'} className="yara-report__meta-gender"/>
              <Meta label="Class" value={className||'—'} className="yara-report__meta-class"/>
              <Meta label="Position" value={position} className="yara-report__meta-quarter"/>
              <Meta label="Out of" value={result.classSize||'—'} className="yara-report__meta-quarter"/>
              <Meta label="Term" value={termLabel(result.term)} className="yara-report__meta-quarter"/>
              <Meta label="Session" value={result.session||'—'} className="yara-report__meta-quarter"/>
              <Meta label="Next term fees" value={amount(result.nextTermFees)} className="yara-report__meta-fees"/>
              <Meta label="Term ends" value={fmtDate(result.termEnds)} className="yara-report__meta-date"/>
              <Meta label="Term begins" value={fmtDate(result.nextTermBegins)} className="yara-report__meta-date"/>
            </section>

            <section className="yara-report__performance">
              <div className="yara-report__section-heading"><h3>Subject performance</h3><span>Term assessment</span></div>
              <table className="yara-report__table">
                <colgroup><col className="yara-report__col-number"/><col className="yara-report__col-subject"/><col className="yara-report__col-score"/><col className="yara-report__col-score"/><col className="yara-report__col-score"/><col className="yara-report__col-total"/><col className="yara-report__col-remark"/><col className="yara-report__col-arabic"/></colgroup>
                <thead><tr><th>No.</th><th>Subject</th><th>1st CA</th><th>2nd CA</th><th>Exam</th><th>Total</th><th>Remark</th><th dir="rtl" lang="ar">المواد</th></tr></thead>
                <tbody>
                  {subjects.map((subject:any,index:number)=>{
                    const score=Number(subject.total)||0;
                    const arabic=Object.entries(SUBJECT_ARABIC).find(([name])=>subjectKey(name)===subjectKey(subject.subject))?.[1]||subject.arabic||'';
                    const assessmentValues=[subject.ca1,subject.ca2,subject.exam];
                    const assessmentBlank=assessmentValues.every(value=>value===undefined||value===null||value===''||Number(value)===0);
                    const hasSubjectMarks=[...assessmentValues,subject.total].some(value=>value!==undefined&&value!==null&&value!=='');
                    return <tr key={`${subject.subject}-${index}`}>
                      <td className="yara-report__number">{String(index+1).padStart(2,'0')}</td>
                      <td className="yara-report__subject">{subject.subject}</td>
                      <td>{assessmentBlank?'':subject.ca1??''}</td><td>{assessmentBlank?'':subject.ca2??''}</td><td>{assessmentBlank?'':subject.exam??''}</td>
                      <td className="yara-report__total">{subject.total??''}</td>
                      <td className="yara-report__remark">{hasMarks&&hasSubjectMarks?remark(score):''}</td>
                      <td className="yara-report__arabic" dir="rtl" lang="ar">{arabic}</td>
                    </tr>;
                  })}
                </tbody>
              </table>
            </section>

            <section className="yara-report__summary">
              <div><span>Overall mark</span><strong>{hasMarks?totalScore.toLocaleString('en-NG'):''}</strong></div>
              <div><span>Average</span><strong>{hasMarks?`${average.toFixed(1)}%`:''}</strong></div>
            </section>

            <section className="yara-report__comments">
              <div><h3>Form master’s comment</h3><p>{result.teacherComment||''}</p></div>
              <div><h3>General conduct</h3><p>{result.conduct||''}</p></div>
            </section>

            <section className="yara-report__grading" aria-label="Grading key">
              <strong>Grading key</strong>
              <div><span>70–100</span><b>Excellent</b></div>
              <div><span>60–69</span><b>Very Good</b></div>
              <div><span>50–59</span><b>Good</b></div>
              <div><span>45–49</span><b>Pass</b></div>
              <div><span>40–44</span><b>Low Pass</b></div>
              <div><span>0–39</span><b>Fail</b></div>
            </section>

            <footer className="yara-report__signatures">
              <div>{examSignature&&<img src={examSignature} alt="Exam Officer signature"/>}<span>Exam officer</span></div>
              <div>{principalSignature&&<img src={principalSignature} alt="Principal signature"/>}<span>Principal</span></div>
            </footer>
          </div>
        </div>;
}

function ReportPrintDialog({results,signatures,studentPhotos,onClose}:{results:ReportResult[];signatures:any;studentPhotos?:Record<string,string>;onClose:()=>void}){
  if(!results.length) return null;
  return createPortal(
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-navy-950/70 backdrop-blur-sm p-3 sm:p-6" onClick={onClose}>
      <div className="mx-auto max-w-4xl animate-pop">
        <div className="no-print mb-3 flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm text-white/80"><ShieldCheck size={16}/> Official term report{results.length===1?'':'s'} — print or save as PDF from your browser.</p>
          <div className="flex gap-2">
            <button onClick={()=>window.print()} className="inline-flex items-center gap-2 rounded-lg bg-gold-400 px-4 py-2 text-sm font-bold text-navy-900 hover:bg-gold-300"><Printer size={16}/> Print {results.length===1?'report':`${results.length} reports`}</button>
            <button onClick={onClose} className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-semibold text-navy-900"><X size={16}/> Close</button>
          </div>
        </div>

        <div id="print-report" className="bulk-report-print" onClick={event=>event.stopPropagation()}>
          {results.map((result,index)=><ReportPage key={result.id||`${result.admissionNo||'report'}-${index}`} result={result} signatures={signatures} studentPhoto={result.admissionNo?studentPhotos?.[result.admissionNo]:undefined}/>)}
        </div>
      </div>
    </div>, document.body
  );
}

export default function ReportCard({result,signatures,studentPhoto,onClose}:{result:any;signatures:any;studentPhoto?:string;onClose:()=>void}){
  return <ReportPrintDialog results={result?[result]:[]} signatures={signatures} studentPhotos={studentPhoto&&result?.admissionNo?{[result.admissionNo]:studentPhoto}:undefined} onClose={onClose}/>;
}

export function BulkReportCards({results,signatures,studentPhotos,onClose}:{results:ReportResult[];signatures:any;studentPhotos:Record<string,string>;onClose:()=>void}){
  return <ReportPrintDialog results={results} signatures={signatures} studentPhotos={studentPhotos} onClose={onClose}/>;
}

function Meta({label,value,className}:{label:string;value:any;className:string}){
  return <div className={`yara-report__meta-item ${className}`}><span>{label}</span><strong>{value}</strong></div>;
}
