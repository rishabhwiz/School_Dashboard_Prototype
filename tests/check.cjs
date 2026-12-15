const fs=require('fs'),vm=require('vm'),assert=require('assert');
const nodes=new Map();const node=()=>({innerHTML:'',style:{},classList:{add(){},remove(){}},focus(){}});
const ctx={console,Date,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem(){return null},setItem(){}},location:{search:'',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:node(),body:node(),querySelector(sel){if(!nodes.has(sel))nodes.set(sel,node());return nodes.get(sel)},addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/entry.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/school-routine.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/app.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/calendar-onboarding.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/scheduler.js','utf8'),ctx);
vm.runInContext(`
function check(ok,msg){if(!ok)throw new Error(msg)}
check(entryGate(),'New visitors must see login');check(document.querySelector('#app').innerHTML.includes('email-form'),'Email screen renders first');entry.verified=true;entry.complete=true;
check(db.length===1200,'Enrolment fixture');check(countStage('Consented')===1080,'Consent total');check(countStage('Registered')===960,'Registration total');check(countStage('Completed programme')===144,'Programme total');
const valid=['Completed','Incomplete','Awaiting kiosk data','Due','Overdue','Scheduled','To re-allot','Not yet eligible'];
for(let k=1;k<=6;k++){const counts=valid.map(v=>students().filter(s=>s.registered&&stageState(s,k)===v).length);check(counts.reduce((a,b)=>a+b,0)===960,'Exhaustive, exclusive stage states');}
check(students().filter(s=>s.registered).reduce((a,s)=>a+(s.done>=0&&s.done<=6),0)===960,'Distribution reconciles');
for(const grade of ['6','7','8','9','10']){state.grades=[grade];for(const stage of ['Awaiting consent','Awaiting registration','Due','Overdue','Scheduled','To re-allot','Incomplete','Awaiting kiosk data','Completed programme']){state.stage=stage;check(listData().length===countStage(stage),'Drill-down matches metric');}}
state.grades=[];state.period='This month';state.stage='Completed';for(let k=1;k<=6;k++){state.screening=String(k);check(listData().length===students().filter(s=>s.registered&&stageState(s,k)==='Completed'&&completionDate(s,k)>=bounds().start).length,'Activity drilldown reconciliation');}
state.period='All time';state.screening='';state.stage='All students';for(const page of ['overview','students','calendar','reports','screenings','resources','users','design']){state.page=page;render();}
state.role='School user';check(!usersPage().includes('Invite user'),'User management restricted');check(!studentsPage().includes('data-action="bulk-action"'),'View-only has no bulk actions');
state.role='School admin';state.page='overview';for(const scenario of ['Populated','Loading','Empty','Error','No permission']){state.scenario=scenario;render();}
state.scenario='Populated';state.period='Custom date range';state.start='2026-10-01';state.end='2026-10-31';check(students().length<=1200,'Historical snapshots do not grow');licences();
state.period='All time';state.grades=[];state.sections=[];state.genders=['Female'];
check(students().length>0&&students().every(s=>s.gender==='Female'),'Gender filter scopes records');
runAction('class-drill',{dataset:{grade:'6',metric:'screened'}});
check(readinessClass==='6'&&classReadiness().includes('Section details'),'Class opens section breakdown');
check(classReadiness().includes('Section A'),'Section labels render');
runAction('section-drill',{dataset:{grade:'6',section:'A',metric:'screened'}});
check(state.page==='students'&&state.stage==='Screened','Class bar navigates to screened students');
check(listData().every(s=>String(s.grade)==='6'&&s.gender==='Female'&&s.section==='A'&&s.done>=1),'Class drilldown preserves gender and stage');
runAction('reset-filters',{});check(state.genders.length===0,'Reset clears gender');
check(!latestSession()&&calendarPreview().includes('Set up calendar'),'Calendar starts empty');
scSlots.push({id:'test',status:'Published',date:'2026-11-27',start:'09:00',end:'10:00',screening:1,kiosk:'K01',studentIds:db.filter(s=>s.status==='Awaiting kiosk data').slice(0,3).map(s=>s.id),results:{}});
const testLastSlot=latestSession(),summary=sessionSummary(testLastSlot);check(testLastSlot&&summary.rows.length>0,'Latest elapsed session exists');
check(Object.values(summary.counts).reduce((a,b)=>a+b,0)===summary.rows.length,'Session status totals reconcile');
check(lastSessionCard().includes('data-nav="progress"'),'Session card opens session progress');
check(sessionProgressPage().includes('Awaiting data'),'Pending kiosk results remain explicit');
check(licences().includes('Guest licences'),'Guest allocation shown');
for(const page of ['sessions','staff','users']){state.page=page;render();}
readinessClass='';
const originalGrades=db.map(s=>s.grade);db.forEach((s,i)=>s.grade=i%12+1);
state.grades=[];state.genders=[];state.sections=[];readinessPage=0;
const firstClassPage=classReadiness();check((firstClassPage.match(/class="readiness-group"/g)||[]).length===6,'Large school chart limits to six classes');
check(firstClassPage.includes('of 10 classes'),'Class count displayed');
runAction('class-drill',{dataset:{grade:'3'}});check(classReadiness().includes('Class 3 · Section details'),'Any class opens its sections');
runAction('readiness-back',{});check(readinessClass===''&&readinessPage===0,'All classes returns to original group');
readinessPage=1;const secondClassPage=classReadiness();check(secondClassPage.includes('Class 12'),'Final class reachable');
check(!secondClassPage.includes('<strong>Class 1</strong>'),'Pages do not duplicate classes');
state.grades=['1'];classReadiness();check(readinessPage===0,'Filters clamp chart pagination');
db.forEach((s,i)=>s.grade=originalGrades[i]);state.grades=[];
let pickerMarkup='';const previousQueryAll=document.querySelectorAll;
document.querySelectorAll=()=>[];
openFilter('grades',{closest(selector){check(selector==='.filter','Picker anchors to filter wrapper');return {querySelector(){return null},insertAdjacentHTML(position,html){pickerMarkup=html}}}});
check(pickerMarkup.includes('data-filter="grades"')&&pickerMarkup.includes('apply-filters'),'Class picker exposes choices and apply action');
check(classReadiness().includes('filter readiness-class-filter'),'Chart picker has required anchor');
document.querySelectorAll=previousQueryAll;
state.stage='All students';state.screening='';state.search='SU-0001';check(listData().length===1&&listData()[0].id===1,'Search finds SuHi ID');
state.search='';state.recordStatus='Screening Done';check(listData().every(s=>s.done>0),'Record status filter');
state.recordStatus='';state.consentFilter='No';check(listData().length===120&&listData().every(s=>!s.consented),'Consent filter');
state.consentFilter='';check(studentValues(db[0]).length===studentColumns.length,'Export columns match record values');
for(const label of studentColumns)check(studentsPage().includes(label),'Student column: '+label);
state.role='School user';check(!studentsPage().includes('student-edit')&&!studentsPage().includes('student-add'),'Record mutations restricted');state.role='School admin';
teamState.search='priya';check(teamRows().length===1,'Team search matches name');teamState.search='';
teamState.role='School admin';check(teamRows().every(({u})=>u.role==='School admin'),'Team role filter');teamState.role='';
teamState.status='Active';check(teamRows().every(({u})=>teamStatus(u)==='Active'),'Team status filter');teamState.status='';
check(teamLastAdmin(0,null),'Last active admin cannot be deleted');
check(teamLastAdmin(0,{role:'Teacher',status:'Active'}),'Last admin cannot be demoted');
check(!teamLastAdmin(0,{role:'School admin',status:'Active'}),'Last admin may retain access');
teamForm(0);check(document.querySelector('#overlay').innerHTML.includes('registrationAccess')&&document.querySelector('#overlay').innerHTML.includes('staffAccess'),'User form has app and staff access');
teamAction('team-delete',{dataset:{index:'1'}});check(document.querySelector('#overlay').innerHTML.includes('team-confirm-delete'),'Deletion requires confirmation');closeModal();
console.log('PASS: 1,200 records; stage partitions, distribution, filtered drill-downs, activity counts, all screens, role restrictions and UI states.');
`,ctx);
