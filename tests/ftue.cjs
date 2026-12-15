const fs=require('fs'),vm=require('vm'),assert=require('assert');
const listeners=[];const store=new Map(),nodes=new Map();const element=()=>({innerHTML:'',value:'',style:{},classList:{add(){},remove(){}},focus(){},insertAdjacentHTML(position,html){this.innerHTML+=html}});
const ctx={console,Date,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},location:{search:'?page=students',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:element(),body:element(),querySelectorAll(){return []},querySelector(sel){if(!nodes.has(sel))nodes.set(sel,element());return nodes.get(sel)},addEventListener(type,handler){listeners.push({type,handler})}}};
vm.createContext(ctx);for(const file of ['dist/entry.js','dist/school-routine.js','dist/app.js','dist/ftue.js','dist/calendar-onboarding.js','dist/scheduler.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);

vm.runInContext(`
function check(x,m){if(!x)throw Error(m)}
entry.verified=true;entry.complete=true;entry.email='test@example.com';state.page='overview';render();
check(document.querySelector('#app').innerHTML.includes('Preview FTUE'),'FTUE CTA present');
const dataBefore=JSON.stringify(db),eventsBefore=JSON.stringify(scSlots),entryBefore=JSON.stringify(entry);
startFtue();check(ftueActive(),'FTUE activated');
check(document.querySelector('#app').innerHTML.includes('Programme at a glance'),'Welcome rendered');
check(!document.querySelector('#app').innerHTML.includes('1.2k'),'No fictional student count');for(const widget of ['Attention needed','Screening progress','Licence utilization','Student licences','Staff screening licences','Daily progress','learning corner','Understand the journey'])check(document.querySelector('#app').innerHTML.includes(widget),'Empty dashboard includes '+widget);check(!document.querySelector('#app').innerHTML.includes('1,320'),'No sample allocation in FTUE');
for(const page of ['students','calendar','reports']){navigate(page);const html=document.querySelector('#app').innerHTML;check(html.includes(page==='calendar'?'calendar-setup-form':'ftue-empty'),'Empty state for '+page);check(!html.includes('Aarav'),'No demo student data');check(!html.includes('Teacher orientation'),'No demo events')}
state.role='School user';navigate('overview');check(!document.querySelector('#app').innerHTML.includes('data-ftue="setup"'),'Read-only has no setup action');
ftueSetup();check(entry.complete,'Read-only cannot start setup');
state.role='School admin';ftueSetup();check(!entry.complete&&entry.step===0,'Setup starts at introduction');check(document.querySelector('#app').innerHTML.includes('Exit FTUE'),'Exit available during setup');
check(JSON.stringify(db)===dataBefore&&JSON.stringify(scSlots)===eventsBefore,'Demo records preserved');
`,ctx);
for(const listener of listeners.filter(x=>x.type==='click')) listener.handler({target:{closest:(selector)=>selector==='[data-ftue]'?{dataset:{ftue:'exit'}}:null,classList:{contains:()=>false}}});
vm.runInContext(`check(!ftueActive(),'Exit clears mode');check(JSON.stringify(entry)===entryBefore,'Entry restored');check(JSON.stringify(db)===dataBefore,'Student data unchanged');startFtue();resetEntry();check(!ftueActive()&&entryGate(),'Restart returns to login and clears FTUE');`,ctx);
console.log('PASS: FTUE CTA, empty module states, role restrictions, setup handoff, exit restoration, data isolation and restart.');
