const fs=require('fs'),vm=require('vm'),assert=require('assert');
const store=new Map(),nodes=new Map();const element=()=>({innerHTML:'',value:'',style:{},classList:{add(){},remove(){}},focus(){}});
const ctx={console,Date,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},location:{search:'?page=students',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:element(),body:element(),querySelector(sel){if(!nodes.has(sel))nodes.set(sel,element());return nodes.get(sel)},addEventListener(){}}};
vm.createContext(ctx);for(const file of ['dist/entry.js','dist/app.js','dist/import.js','dist/scheduler.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
vm.runInContext(`
function check(x,m){if(!x)throw Error(m)}
entry.verified=true;entry.complete=true;state.role='School admin';
check(settingsPage().includes('Open data import'),'Settings entry');
const before=JSON.stringify(entry);importAction('templates-next',{});check(importState.step===0,'Download gate');
importState.downloaded=['students'];importAction('templates-next',{});check(importState.step===1,'Consent step');importAction('consent-next',{});check(importState.step===1,'Consent required');importState.ack=true;importAction('consent-next',{});check(importState.step===2,'Upload unlocked');
check(dataImportPage().includes('import-file'),'File control');importAction('sample',{});check(importState.upload.valid&&importState.upload.total===2,'Sample validates');importAction('finish-upload',{});check(importState.step===3,'Review completes');check(dataImportPage().includes('no records have been imported'),'Honest completion');check(JSON.stringify(entry)===before,'Onboarding unchanged');
const invalid=importValidateUpload('student_id,student_name,grade,section,guardian_email\\nA,One,99,A,bad\\nA,Two,7,A,a@example.com','students','bad.csv');check(!invalid.valid&&invalid.errors.length===3,'Invalid grade, email and duplicate detected');
state.role='School user';check(!settingsPage().includes('Open data import'),'User cannot open import');check(dataImportPage().includes('School admin access required'),'Direct route restricted');importAction('reset',{});check(importState.step===3,'Actions guarded');state.role='School admin';importAction('reset',{});check(importState.step===0&&!importState.upload,'Reset clears file');
console.log('PASS: settings import, sequential gates, CSV validation, admin restrictions and onboarding isolation.');
`,ctx);
