const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),G=require('../web/grade-model.js'),R=require('../web/study-rules.js'),X=require('../web/exchange.js');
const c=(number='A',gradingMode='numeric')=>({id:number,number,title:number,ects:6,role:'core',status:'planned',semester:'2026W',events:[],gradingMode});
const s=()=>({id:'s',name:'Scenario',planId:'actual',useActual:false,entries:{},sigmaFactor:0,fallbackGrade:5});
test('pass/fail has no numeric grade, fallback, sigma or fake pass mark',()=>{const p=c('PF','pass-fail'),scenario=s();let e=G.scenarioEntry(p,scenario,[]);assert.equal(G.forecast(e).passFail,true);assert.equal(G.forecast(e).projected,null);assert.equal(G.forecast(e).projectedOutcome,'pending');assert.equal(R.moduleGrade(e),null);assert.throws(()=>G.setOverride(scenario,p,5));scenario.entries[G.key(p)]={...G.baseEntry(p),assumedOutcome:'pass'};e=G.scenarioEntry(p,scenario,[]);assert.equal(G.forecast(e).projectedOutcome,'pass');assert.equal(G.forecast(e).value,null);});
test('actual pass/fail result is protected from assumed outcome',()=>{const p=c('PF','pass-fail'),scenario=s();scenario.useActual=true;scenario.entries[G.key(p)]={...G.baseEntry(p),assumedOutcome:'pass'};const real={...G.baseEntry(p),outcome:'fail'};const e=G.scenarioEntry(p,scenario,[real]);assert.equal(e.outcomeLocked,true);assert.equal(G.forecast(e).projectedOutcome,'fail');});
test('pass/fail counts towards categories and credits but not numeric weight',()=>{const categories=['core','core',...Array(4).fill('specialisation'),'elective','elective','thesis'];const entries=categories.map((category,i)=>({name:'N'+i,category,parts:[{name:'Exam',value:5,weight:100}]}));entries[6]={...entries[6],gradingMode:'pass-fail',outcome:'pass',parts:[]};let r=R.calculateFinalGrade(entries);assert.equal(r.complete,true);assert.equal(r.value,5);assert.equal(r.denominator,13);entries[6].outcome='pending';assert.equal(R.calculateFinalGrade(entries).complete,false);entries[6].outcome='fail';assert.equal(R.calculateFinalGrade(entries).complete,false);});
test('per-course sigma is independent, pinned, resettable and preserves manual grades',()=>{const a=c(),b=c('B'),scenario=s();for(const x of [a,b])scenario.entries[G.key(x)]={...G.baseEntry(x),statistics:{mean:5,stddev:.5},statisticalGrade:5};G.updateSigma(scenario,[a,b],-1,[G.key(a)],{perCourse:true});assert.equal(scenario.sigmaFactor,0);assert.equal(G.forecast(G.scenarioEntry(a,scenario,[])).projected,4.5);G.updateSigma(scenario,[a,b],1,[G.key(a),G.key(b)]);assert.equal(scenario.entries[G.key(a)].statisticalGrade,4.5);assert.equal(scenario.entries[G.key(b)].statisticalGrade,5.5);assert.equal(scenario.entries[G.key(a)].sigmaPinned,true);G.setOverride(scenario,a,5.2);G.resetOverride(scenario,a);assert.equal(scenario.entries[G.key(a)].statisticalGrade,4.5);scenario.entries[G.key(a)].sigmaPinned=false;G.updateSigma(scenario,[a,b],1,[G.key(a)]);assert.equal(scenario.entries[G.key(a)].statisticalGrade,5.5);});
test('study-plan export/import roundtrips empty semesters, locks, metadata, events and PF',()=>{const course={...c('PF','pass-fail'),sourceSemester:'2025W',unitId:111,subtype:'lecture',usedForBSc:true,locked:true,events:[{day:1,start:'16:00',end:'18:00',building:'HG',floor:'F',room:'5',source:'manual'}],grade:6};const p={id:'actual',name:'Study',specialisation:'Physics',semesters:['2026W','2027S'],lockedSemesters:['2027S'],courses:[course]};const out=X.planExport(p,p.courses),[read]=X.studyPlansParse(JSON.stringify(out));assert.deepEqual(read.semesters,p.semesters);assert.deepEqual(read.lockedSemesters,p.lockedSemesters);assert.deepEqual(read.courses[0].events,course.events);assert.equal(read.courses[0].gradingMode,'pass-fail');assert.equal(read.courses[0].usedForBSc,true);assert.equal(out.courses[0].grade,undefined);assert.match(out.courses[0].vvzUrl,/2025W/);});
test('imports add fresh plans/course IDs, avoid name collisions and leave actual/history unchanged',()=>{const plan={id:'actual',name:'Study',semesters:['2026W'],lockedSemesters:[],courses:[c()]},state={actualPlan:plan,plans:[],history:[],activePlan:'actual'};let id=0;const next=X.studyPlansImport(state,[plan,plan],()=>''+(id++));assert.equal(state.plans.length,0);assert.deepEqual(next.actualPlan,state.actualPlan);assert.deepEqual(next.history,[]);assert.equal(next.plans.length,2);assert.notEqual(next.plans[0].id,'actual');assert.notEqual(next.plans[0].courses[0].id,'A');assert.notEqual(next.plans[0].courses[0].id,next.plans[1].courses[0].id);assert.equal(new Set([plan.name,...next.plans.map(p=>p.name)]).size,3);});
for(const field of ['ects','semester','events','gradingMode'])test('invalid plan field rejected: '+field,()=>{const p={id:'p',name:'Plan',semesters:['2026W'],lockedSemesters:[],courses:[c()]};p.courses[0][field]=({ects:-1,semester:'bad',events:[{day:1,start:'18:00',end:'16:00'}],gradingMode:'bad'})[field];assert.throws(()=>X.studyPlansParse(JSON.stringify({schemaVersion:1,kind:'masterplan-study-plan',plan:p,courses:p.courses})));});
test('all three user scenario artifacts are importable and include only planned coursework',()=>{const data=fs.readFileSync('docs/examples/ods-scenarios/all-three-study-plans.json','utf8'),plans=X.studyPlansParse(data);assert.equal(plans.length,3);for(const p of plans){assert.equal(p.courses.length,22);assert.equal(p.courses.reduce((t,c)=>t+(c.role==='requirement'?0:c.ects),0),123);assert.ok(p.courses.every(c=>c.status==='planned'));assert.equal(p.courses.filter(c=>c.gradingMode==='pass-fail').length,4);assert.ok(p.courses.every(c=>X.officialUrl(c).includes('vvz.ethz.ch')));}});
test('null grade entries remain invalid without throwing',()=>{assert.equal(R.moduleGrade(null),null);assert.equal(G.forecast(null).valid,false);});
test('impossible imported dates are rejected during preview',()=>{const p={id:'p',name:'Plan',semesters:['2026W'],lockedSemesters:[],courses:[{...c(),events:[{day:1,start:'16:00',end:'18:00',date:'2026-02-31'}]}]};assert.throws(()=>X.validatePlan(p));});
test('illustrative grade files validate and do not pretend to be exam statistics',()=>{for(const f of ['ods-main','ods-alternative','ods-alternative-2']){const d=X.parse(fs.readFileSync('docs/examples/ods-scenarios/'+f+'-grade-assumptions.json','utf8'));assert.equal(d.kind,'masterplan-grade-scenario');assert.equal(d.courses.filter(c=>c.outcome==='pass').length,4);assert.ok(d.courses.every(c=>c.mean===undefined&&c.stddev===undefined));}});
test('legacy recorded numeric seminar marks remain numeric until explicitly reclassified',()=>{const p={...c('S'),role:'specialisation',subtype:'seminar'};delete p.gradingMode;const scenario=s();scenario.useActual=true;const real={...G.baseEntry(p),parts:[{name:'Exam',weight:100,value:5}]};delete real.gradingMode;assert.equal(R.gradingMode(real),'numeric');const e=G.scenarioEntry(p,scenario,[real]);assert.equal(e.gradingMode,'numeric');assert.equal(G.forecast(e).projected,5);assert.equal(e.assumptionSource,'actual');});
test('partial legacy numeric seminar results still use numeric fallback targets',()=>{const p={...c('S'),role:'specialisation',subtype:'seminar'};delete p.gradingMode;const scenario=s();scenario.useActual=true;const real={...G.baseEntry(p),parts:[{name:'Mid',weight:20,value:5},{name:'Final',weight:80,value:null}]};delete real.gradingMode;const e=G.scenarioEntry(p,scenario,[real]);assert.equal(e.gradingMode,'numeric');assert.equal(G.forecast(e).projected,5);assert.equal(e.assumptionSource,'fallback');});

test('only locked completions repair missing terms in old single and bulk v1 files',()=>{
  const history={...c('H'),semester:'2025W',status:'completed',locked:true};
  const plan={name:'Test',semesters:['2026W'],lockedSemesters:[],courses:[c()]};
  const courses=R.allCourses(plan,[history]);
  const single=X.planExport(plan,courses),bulk=X.studyPlansExport([plan],()=>courses);
  assert.deepEqual(plan.semesters,['2026W']);
  for(const doc of [single,bulk]){
    const meta=doc.plan||doc.plans[0];
    assert.deepEqual(meta.semesters,['2025W','2026W']);
    meta.semesters=['2026W'];
    assert.deepEqual(X.studyPlansParse(JSON.stringify(doc))[0].semesters,['2025W','2026W']);
    const row=(doc.courses||meta.courses)[0];
    row.locked=false;
    assert.throws(()=>X.studyPlansParse(JSON.stringify(doc)),/Invalid study-plan course/);
    row.locked=true;
    row.status='planned';
    assert.throws(()=>X.studyPlansParse(JSON.stringify(doc)),/Invalid study-plan course/);
  }
});

test('wrong destination, broken syntax, unsupported versions and unrelated JSON differ',()=>{
  for(const parse of [X.parse,X.studyPlansParse]){
    assert.throws(()=>parse('{'),/Malformed JSON/);
    assert.throws(()=>parse('{"schemaVersion":2}'),/unsupported schema version/);
    assert.throws(()=>parse('null'),/schema version/);
  }
  for(const kind of ['masterplan-study-plan','masterplan-study-plans']){
    assert.throws(()=>X.parse(JSON.stringify({kind,schemaVersion:1})),{code:'STUDY_PLAN'});
  }
  assert.throws(()=>X.studyPlansParse('{"schemaVersion":1,"kind":"other"}'),/Expected study-plan/);
});

test('snapshot isolates allocations, history and nested values without copying grades',()=>{
  const row={...c(),events:[{day:0,start:'10:00',end:'11:00'}],offerings:{'2026W':42},grade:5};
  const actualPlan={id:'actual',name:'Actual',semesters:['2026W'],lockedSemesters:[],courses:[row]};
  const history=[{...c('H'),semester:'2025W',status:'completed'}];
  let n=0;
  const state={actualPlan,history,plans:[]};
  const next=X.copyActual(state,'Snapshot',R.allCourses(actualPlan,history),()=>String(++n));
  const snapshot=next.plans[0],copy=snapshot.courses[0];
  assert.notEqual(copy.id,row.id);
  assert.equal(copy.grade,undefined);
  copy.events[0].day=2;
  copy.offerings['2026W']=43;
  assert.equal(next.actualPlan.courses[0].events[0].day,0);
  assert.equal(next.actualPlan.courses[0].offerings['2026W'],42);
  assert.equal(row.events[0].day,0);
  assert.deepEqual(snapshot.semesters,['2025W','2026W']);
  const later=[...history,{...c(),status:'completed'},c('NEW')];
  const [restored]=X.studyPlansParse(JSON.stringify(X.planExport(snapshot,snapshot.courses)));
  assert.equal(R.allCourses(actualPlan,later).length,3);
  for(const plan of [snapshot,restored]){
    assert.equal(R.allCourses(plan,later).length,2);
    assert.equal(R.allCourses(plan,later).find(x=>x.number==='A').status,'planned');
    assert.equal(G.scenarioCourses(plan,later).length,2);
  }
});
