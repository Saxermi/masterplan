/* Strict JSON contracts for external statistics/preparation. Imports never execute code. */
(function(root){
  const text=(v,max=20000)=>typeof v==='string'&&v.length<=max;
  const finite=v=>typeof v==='number'&&Number.isFinite(v);
  const term=v=>v==null||typeof v==='string'&&/^\d{4}[SW]$/.test(v);
  function validate(data){
    if(!data||data.schemaVersion!==1||!['masterplan-statistics','masterplan-grade-scenario','masterplan-preparation'].includes(data.kind)||!Array.isArray(data.courses)||data.courses.length>1000)throw Error('Nicht unterstützter Typ oder Version · Unsupported JSON type or version');
    const seen=new Set();
    for(const c of data.courses){
      if(!c||typeof c!=='object'||Array.isArray(c)||c.number!=null&&!text(c.number,60)||c.title!=null&&!text(c.title,250)||(!text(c.number,60)||!c.number.trim())&&(!text(c.title,250)||!c.title.trim())||!term(c.semester))throw Error('Kurskennung/Semester fehlt oder ungültig · Invalid course identity/semester');
      const key=(c.number?.replace(/\s+/g,'').toUpperCase()||c.title?.trim().toLowerCase())+'@'+(c.semester||'');if(seen.has(key)&&data.kind!=='masterplan-statistics')throw Error('Doppelter Kurseintrag · Duplicate course entry: '+key);seen.add(key);
      if(data.kind==='masterplan-statistics'){
        if(c.passRate!=null&&(!finite(c.passRate)||c.passRate<0||c.passRate>100)||c.mean!=null&&(!finite(c.mean)||c.mean<1||c.mean>6)||c.stddev!=null&&(!finite(c.stddev)||c.stddev<0||c.stddev>5)||c.sampleSize!=null&&(!Number.isInteger(c.sampleSize)||c.sampleSize<1))throw Error('Ungültige Statistikwerte · Invalid statistics');
      }else if(data.kind==='masterplan-grade-scenario'){
        if(c.gradingMode!=null&&!['numeric','pass-fail'].includes(c.gradingMode)||c.outcome!=null&&!['pending','pass','fail'].includes(c.outcome)||c.gradingMode==='pass-fail'&&c.grade!=null)throw Error('Invalid pass/fail scenario');
        if(c.grade!=null&&(!finite(c.grade)||c.grade<1||c.grade>6))throw Error('Ungültige Szenarionote · Invalid scenario grade');
      }else{
        if(!text(c.assessment)||!['low','medium','high','unknown'].includes(c.confidence)||!['prerequisites','gaps','recommendations'].every(k=>Array.isArray(c[k])&&c[k].length<=100&&c[k].every(v=>text(v,2000))))throw Error('Ungültige Vorbereitungseinschätzung · Invalid preparation assessment');
      }
      if(c.source!=null&&(!c.source||typeof c.source!=='object'||Array.isArray(c.source)||Object.values(c.source).some(v=>v!=null&&!(typeof v==='number'&&finite(v))&&!text(v,2000))))throw Error('Ungültige Quellenangabe · Invalid source');
      if(c.notes!=null&&!text(c.notes))throw Error('Ungültige Bemerkung · Invalid note');
    }
    for(const field of ['rowSelections','courseSelections'])if(data[field]!=null&&(typeof data[field]!=='object'||Array.isArray(data[field])||Object.keys(data[field]).length>1000||Object.entries(data[field]).some(([key,value])=>key.length>350||!Number.isInteger(value)||value<0||value>=data.courses.length)))throw Error('Ungültige Statistikauswahl · Invalid statistics selection');
    if(data.name!=null&&!text(data.name,150))throw Error('Ungültiger Name · Invalid name');
    return data;
  }
  function readDocument(source){
    if(typeof source!=='string'||source.length>2_000_000)throw Error('JSON zu groß · JSON too large');
    let data;
    try{data=JSON.parse(source);}catch{throw Error('Fehlerhafte JSON-Syntax · Malformed JSON');}
    if(data?.schemaVersion!==1)throw Error('Unbekannte Version · Missing or unsupported schema version');
    return data;
  }
  const planKinds=['masterplan-study-plan','masterplan-study-plans'];
  function parse(source){
    const data=readDocument(source);
    if(planKinds.includes(data.kind)){
      const error=Error('Studienplan erkannt. Bitte Studienplan-Import öffnen. · Study plan detected. Use Compare scenarios → Import / export study plans.');
      error.code='STUDY_PLAN';
      throw error;
    }
    return validate(data);
  }
  const normalizedNumber=c=>String(c.number||'').replace(/\s+/g,'').toUpperCase();
  const identity=c=>normalizedNumber(c)?'number:'+normalizedNumber(c):'title:'+String(c.title||'').trim().toLowerCase();
  const selectionKey=c=>identity(c)+'@'+(c.semester||'');
  function candidateIndexes(c,rows,indexes=rows.map((_,i)=>i)){
    let found=indexes.filter(i=>normalizedNumber(c)&&normalizedNumber(rows[i])&&identity(c)===identity(rows[i]));
    if(!found.length)found=indexes.filter(i=>!normalizedNumber(rows[i])&&String(rows[i].title||'').trim().toLowerCase()===String(c.title||'').trim().toLowerCase());
    const exact=found.filter(i=>rows[i].semester===c.semester);return exact.length?exact:found;
  }
  function match(c,rows){const indexes=candidateIndexes(c,rows);return indexes.length===1?rows[indexes[0]]:null;}
  function duplicateGroups(data){const groups=new Map();data.courses.forEach((row,i)=>{const key=selectionKey(row);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(i);});return [...groups].filter(([,indexes])=>indexes.length>1).map(([key,indexes])=>({key,indexes}));}
  function statisticsIndexes(c,data){
    const excluded=new Set();for(const g of duplicateGroups(data)){const selected=data.rowSelections?.[g.key];if(g.indexes.includes(selected))g.indexes.forEach(i=>{if(i!==selected)excluded.add(i);});}
    return candidateIndexes(c,data.courses,data.courses.map((_,i)=>i).filter(i=>!excluded.has(i)));
  }
  function matchStatistics(c,data){const indexes=statisticsIndexes(c,data),selected=data.courseSelections?.[selectionKey(c)];return indexes.includes(selected)?data.courses[selected]:indexes.length===1?data.courses[indexes[0]]:null;}
  function statisticsConflicts(data,courses){
    const duplicates=duplicateGroups(data),ambiguous=courses.map(course=>({course,key:selectionKey(course),indexes:statisticsIndexes(course,data)})).filter(g=>g.indexes.length>1&&new Set(g.indexes.map(i=>selectionKey(data.courses[i]))).size>1);
    return {duplicates,ambiguous,unresolved:duplicates.filter(g=>!g.indexes.includes(data.rowSelections?.[g.key])).length+ambiguous.filter(g=>!g.indexes.includes(data.courseSelections?.[g.key])).length};
  }
  function statisticalGrade(row,factor){if(!finite(factor)||Math.abs(factor)>10)throw Error('Ungültiger Faktor · Invalid factor');if(row.mean==null||factor!==0&&row.stddev==null)return null;return Math.min(6,Math.max(1,row.mean+factor*(row.stddev||0)));}
  function officialUrl(c){const source=c.sourceSemester||c.semester;if(c.unitId)return `https://www.vvz.ethz.ch/Vorlesungsverzeichnis/lerneinheit.view?lerneinheitId=${encodeURIComponent(c.unitId)}&semkez=${encodeURIComponent(source)}&lang=en`;return `https://www.vvz.ethz.ch/Vorlesungsverzeichnis/sucheLehrangebot.view?lerneinheitscode=${encodeURIComponent(c.number||'')}&semkez=${encodeURIComponent(c.semester)}&lang=en`;}
  function planExport(plan,courses){return {schemaVersion:1,kind:'masterplan-study-plan',plan:includeHistoryTerms(pick(plan,planFields),courses),courses:[...courses].sort((a,b)=>a.semester.localeCompare(b.semester)||String(a.title||'').localeCompare(String(b.title||''))).map(c=>({...pick(c,courseFields),category:c.role,subtype:c.subtype||null,sourceSemester:c.sourceSemester||null,historical:!!c.sourceSemester&&c.sourceSemester!==c.semester,vvzUrl:officialUrl(c)}))};}
  function csv(data){const columns=['semester','number','title','ects','category','subtype','status','sourceSemester','vvzUrl'];const cell=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[\s]*[=+@-]/,"'$&")+'"';return [columns,...data.courses.map(c=>columns.map(k=>c[k]))].map(row=>row.map(cell).join(',')).join('\r\n');}
  function prompt(kind,lang){
    const stat={schemaVersion:1,kind:'masterplan-statistics',name:'Exam statistics',courses:[{number:'401-0000-00L',title:'Course title',semester:'2026W',mean:4.5,sampleSize:120,stddev:.7,passRate:85,source:{document:'Document name',page:3,url:null},notes:null}]};
    const prep={schemaVersion:1,kind:'masterplan-preparation',courses:[{number:'401-0000-00L',title:'Course title',semester:'2026W',assessment:'Summary',confidence:'medium',prerequisites:['Required knowledge'],gaps:['Potential gap'],recommendations:['Preparation action'],source:{url:'Official VVZ URL',document:null,page:null},notes:null}]};
    const de=lang==='de';return (kind==='statistics'?(de?'Lies das beigefügte PDF mit Prüfungsstatistiken. Extrahiere für jedes Modul Kursnummer, Titel, Prüfungssemester, Durchschnittsnote, Anzahl bewerteter Studierender, Standardabweichung und die gesamte Bestehensquote des Moduls (passRate als Prozentzahl 0–100, z. B. 85 für 85 %). Verwende die Quote der Modulabschlussbewertung, nicht einer Teilprüfung. Eine ausdrücklich ausgewiesene Gesamtbestehensquote übernehmen, auch wenn sampleSize fehlt; die unbekannte Bezugsgruppe in notes kennzeichnen. Wenn nur bestandene und insgesamt bewertete Studierende angegeben sind, berechne 100 * bestanden / bewertet (einschließlich nicht bestandener Ergebnisse) und dokumentiere die Berechnung/Bezugsgruppe in notes. Bei unklarer Zuordnung zur Modulabschlussbewertung oder nur Teilprüfungsquoten ist passRate null; niemals aus Mittelwert oder Standardabweichung schätzen. Unterscheide Teilnehmerzahl von bestandenen Prüfungen. Fehlende oder unlesbare Werte sind null; nichts schätzen, keine Standardabweichung aus dem Durchschnitt ableiten. Quellen mit Dokument und Seite erhalten, unterschiedliche Prüfungssemester als getrennte Einträge führen. semester ist YYYY[S/W], z. B. 2026S für FS 2026 oder 2026W für HS 2026; wenn die Zuordnung zum Vorlesungssemester unklar ist, null. Titel nicht in Kursnummern umdeuten. Notenskala 1–6, Standardabweichung nicht mit Standardfehler verwechseln. Gib ausschließlich valides JSON nach diesem Beispiel aus:':'Read the attached PDF of exam statistics. Extract course number, title, examination semester, mean grade, number of graded students, standard deviation and the overall module pass rate (passRate as a percentage from 0 to 100, e.g. 85 for 85%). Use the final module outcome, not an individual assessment pass rate. Keep an explicitly reported overall module pass percentage even when sampleSize is missing; note the unknown denominator in notes. If only passed and total graded counts are reported, calculate 100 * passed / graded (including failed results), documenting the calculation/denominator in notes. If the final-module scope is unclear or only component rates exist, passRate is null; never estimate it from the mean or standard deviation. Distinguish student counts from passed exams. Use null for absent/illegible values; never invent values or infer deviation from the mean. Preserve document/page provenance and separate examination terms. semester uses YYYY[S/W], e.g. 2026S for spring or 2026W for autumn; use null if the lecture-term mapping is unclear. Never invent a course number from a title. Grades use the 1–6 scale; do not confuse standard error and standard deviation. Return only valid JSON following this example:'):(de?'Analysiere den angehängten MasterPlan-Studienplan chronologisch. Beurteile anhand der offiziellen VVZ-Links und beigefügten Kursinformationen, ob die vorherigen Semester die Voraussetzungen für jedes Modul abdecken. Geplant bedeutet nicht bestanden; keine Noten oder Fähigkeiten erfinden. Persönliche Notizen sind Aussagen des Studierenden, keine Belege. Quellen, Wissenslücken, konkrete Vorbereitungsvorschläge und Unsicherheit nennen. Trenne eine unverbindliche Einschätzung von offiziellen Zulassungsbedingungen. Wenn Quellen nicht zugänglich sind, kennzeichne dies. confidence ist low, medium, high oder unknown. Gib ausschließlich JSON zurück:':'Review the attached MasterPlan study plan chronologically. Use official VVZ links and supplied course information to assess whether preceding semesters cover each course prerequisite. Planned does not mean passed; never invent grades or abilities. Personal notes are student statements, not evidence. Include sources, knowledge gaps, actionable preparation and uncertainty. Separate an advisory assessment from official admission requirements. Explicitly mark unavailable sources. confidence must be low, medium, high or unknown. Return only JSON:'))+'\n'+JSON.stringify(kind==='statistics'?stat:prep,null,2);
  }
  const planFields=['id','name','specialisation','semesters','lockedSemesters','frozenHistory'];
  const courseFields=['id','number','title','semester','ects','role','subtype','status','gradingMode','unitId','sourceSemester','events','locked','usedForBSc','creditApproved','specialisation','proxy','reviewAvailable'];
  const pick=(object,fields)=>Object.fromEntries(fields.filter(k=>object[k]!==undefined).map(k=>[k,structuredClone(object[k])]));
  // Older v1 exports included locked history rows but omitted their semesters.
  function includeHistoryTerms(plan,courses){
    if(!Array.isArray(plan.semesters))return plan;
    const missing=new Set(courses.filter(c=>c.locked===true&&c.status==='completed'&&c.semester&&term(c.semester)&&!plan.semesters.includes(c.semester)).map(c=>c.semester));
    if(missing.size)plan.semesters=[...plan.semesters,...missing].sort();
    return plan;
  }
  function copyActual(state,name,courses,idFactory){
    const plan=includeHistoryTerms(pick(state.actualPlan,planFields),courses);
    plan.name=name;
    plan.frozenHistory=true;
    plan.notes=state.actualPlan.notes||'';
    plan.courses=courses.map(c=>pick(c,[...courseFields,'offerings','interestId','seasonMismatch']));
    return studyPlansImport(state,[plan],idFactory);
  }
  function validatePlan(p){
    if(p?.frozenHistory!==undefined&&typeof p.frozenHistory!=='boolean')throw Error('Invalid history flag');
    if(!p||!text(p.name,150)||!p.name.trim()||!Array.isArray(p.courses)||p.courses.length>300||!Array.isArray(p.semesters)||p.semesters.length>30||p.semesters.some(t=>!t||!term(t))||new Set(p.semesters).size!==p.semesters.length||!Array.isArray(p.lockedSemesters)||p.lockedSemesters.some(t=>!p.semesters.includes(t))||p.specialisation!=null&&!text(p.specialisation,150))throw Error('Ungültiger Studienplan · Invalid study plan');
    const ids=new Set(),roles=['core','specialisation','elective','case','project','sip','thesis','scientific','extra','requirement'];
    for(const c of p.courses){
      if(!c||!text(c.title,250)||!c.title.trim()||!text(c.id,150)||!c.id||ids.has(c.id)||!text(c.number,60)||!p.semesters.includes(c.semester)||!finite(c.ects)||c.ects<0||c.ects>40||!roles.includes(c.role)||!['planned','interested','enrolled','completed'].includes(c.status)||![undefined,null,'numeric','pass-fail'].includes(c.gradingMode)||![undefined,null,'lecture','seminar'].includes(c.subtype)||c.sourceSemester!=null&&!term(c.sourceSemester)||c.unitId!=null&&(!Number.isInteger(c.unitId)||c.unitId<1||c.unitId>1e9)||!Array.isArray(c.events)||c.events.length>100)throw Error('Ungültiges Modul im Plan · Invalid study-plan course');
      ids.add(c.id);for(const k of ['locked','usedForBSc','proxy','reviewAvailable'])if(c[k]!=null&&typeof c[k]!=='boolean')throw Error('Invalid course flag');if(c.creditApproved!=null&&typeof c.creditApproved!=='boolean'||c.specialisation!=null&&!text(c.specialisation,150))throw Error('Invalid course metadata');
      for(const e of c.events){if(!e||!Number.isInteger(e.day)||e.day<0||e.day>6||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.end)||e.start>=e.end||['building','floor','room'].some(k=>e[k]!=null&&!text(e[k],100))||['biweekly','firstHalf','secondHalf'].some(k=>e[k]!=null&&typeof e[k]!=='boolean')||e.date!=null&&(!text(e.date,10)||e.date&&(!/^\d{4}-\d{2}-\d{2}$/.test(e.date)||Number.isNaN(Date.parse(e.date))||new Date(e.date).toISOString().slice(0,10)!==e.date||Number(e.date.slice(0,4))<1)))throw Error('Ungültiger Termin · Invalid meeting');}
    }return p;
  }
  function studyPlansParse(source){
    const d=readDocument(source);
    if(!planKinds.includes(d.kind))throw Error('Studienplan-JSON erwartet · Expected study-plan JSON');
    const plans=d.kind==='masterplan-study-plan'?[{...d.plan,courses:d.courses}]:d.plans;
    if(!Array.isArray(plans)||!plans.length||plans.length>100)throw Error('Invalid plan list');
    return plans.map((p,index)=>{
      if(!p||!Array.isArray(p.courses))throw Error('Invalid study-plan courses');
      const out={...pick(p,planFields),id:p.id||'import-'+index};
      out.courses=p.courses.map((c,i)=>{
        if(!c||typeof c!=='object')throw Error('Invalid study-plan course');
        return {...pick(c,courseFields),id:c.id||'course-'+i,number:c.number??'',role:c.role??c.category,status:c.status??'planned',events:c.events??[]};
      });
      out.semesters=p.semesters??[...new Set(out.courses.map(c=>c.semester))].sort();
      out.lockedSemesters=p.lockedSemesters??[];
      return validatePlan(includeHistoryTerms(out,out.courses));
    });
  }
  function studyPlansImport(state,plans,idFactory){
    if(state.plans.length+plans.length>100)throw Error('Maximal 100 Pläne · Maximum 100 plans');
    const next=structuredClone(state),used=new Set([state.actualPlan.id,...state.plans.map(p=>p.id),...state.actualPlan.courses.map(c=>c.id),...state.plans.flatMap(p=>p.courses.map(c=>c.id)),...state.history.map(c=>c.id)]);
    const fresh=()=>{let id;for(let n=0;n<10000;n++){id=idFactory();if(typeof id==='string'&&id&&!used.has(id)){used.add(id);return id;}}throw Error('Could not allocate unique IDs');};
    const names=new Set([state.actualPlan.name,...state.plans.map(p=>p.name)]);
    const imported=plans.map(p=>{validatePlan(p);const copy=structuredClone(p);copy.id=fresh();copy.courses=copy.courses.map(c=>({...c,id:fresh()}));let name=copy.name,n=2;while(names.has(name))name=copy.name.slice(0,135)+' ('+(n++)+')';copy.name=name;names.add(name);return copy;});next.plans.push(...imported);next.activePlan=imported[0].id;return next;
  }
  function studyPlansExport(plans,coursesForPlan=p=>p.courses){return {schemaVersion:1,kind:'masterplan-study-plans',plans:plans.map(p=>{const data=planExport(p,coursesForPlan(p));return {...data.plan,courses:data.courses};})};}
  const api={copyActual,validate,parse,validatePlan,studyPlansParse,studyPlansImport,studyPlansExport,match,identity,selectionKey,statisticsIndexes,duplicateGroups,matchStatistics,statisticsConflicts,statisticalGrade,planExport,csv,prompt,officialUrl};root.MasterPlanExchange=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
