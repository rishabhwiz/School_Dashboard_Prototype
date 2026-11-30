const fs=require('fs'),vm=require('vm'),assert=require('assert');
const nodes=new Map();const node=()=>({innerHTML:'',style:{},classList:{add(){},remove(){}},focus(){}});
const ctx={console,Date,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem(){return null},setItem(){}},location:{search:'',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:node(),body:node(),querySelector(sel){if(!nodes.has(sel))nodes.set(sel,node());return nodes.get(sel)},addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync('dist/entry.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/app.js','utf8'),ctx);vm.runInContext(fs.readFileSync('dist/scheduler.js','utf8'),ctx);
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
console.log('PASS: 1,200 records; stage partitions, distribution, filtered drill-downs, activity counts, all screens, role restrictions and UI states.');
`,ctx);
