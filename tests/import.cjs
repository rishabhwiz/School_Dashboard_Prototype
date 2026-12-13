const fs=require('fs'),vm=require('vm'),assert=require('assert');
const store=new Map(),nodes=new Map();const element=()=>({innerHTML:'',value:'',style:{},classList:{add(){},remove(){}},focus(){}});
const ctx={console,Date,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},location:{search:'?page=students',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:element(),body:element(),querySelector(sel){if(!nodes.has(sel))nodes.set(sel,element());return nodes.get(sel)},addEventListener(){}}};
vm.createContext(ctx);for(const file of ['dist/entry.js','dist/school-routine.js','dist/app.js','dist/import.js','dist/scheduler.js'])vm.runInContext(fs.readFileSync(file,'utf8'),ctx);
vm.runInContext(`
function check(x,m){if(!x)throw Error(m)}
entry.verified=true;entry.complete=true;state.role='School admin';
check(settingsPage().includes('Upload and review'),'Settings entry');
const before=JSON.stringify(entry);check(importState.step===2,'Import opens directly');
check(!dataImportPage().includes('Permission acknowledged'),'No import consent step');
importAction('step',{dataset:{step:'0'}});check(importState.step===0,'Templates independently accessible');
importAction('step',{dataset:{step:'2'}});check(importState.step===2&&!importState.downloaded.length,'No download gate');
check(dataImportPage().includes('import-file'),'File control');importAction('sample',{});check(importState.upload.valid&&importState.upload.total===2,'Sample validates');importAction('finish-upload',{});check(importState.step===3,'Review completes');check(dataImportPage().includes('no records have been added'),'Honest completion');check(JSON.stringify(entry)===before,'Onboarding unchanged');
const invalid=importValidateUpload('student_id,student_name,grade,section,guardian_email\\nA,One,99,A,bad\\nA,Two,7,A,a@example.com','students','bad.csv');check(!invalid.valid&&invalid.errors.length===3,'Invalid grade, email and duplicate detected');
state.role='School user';check(!settingsPage().includes('Upload and review'),'User cannot open import');check(dataImportPage().includes('School admin access required'),'Direct route restricted');importAction('reset',{});check(importState.step===3,'Actions guarded');state.role='School admin';importAction('reset',{});check(importState.step===2&&!importState.upload,'Reset clears file');
check(!importUploadStep().includes('import-kind'),'Record type dropdown removed');
check(importUploadStep().includes('import-file-students')&&importUploadStep().includes('import-file-staff'),'Distinct upload inputs');
importAction('sample',{dataset:{kind:'students'}});const studentReview=importState.upload;
importAction('sample',{dataset:{kind:'staff'}});check(importState.upload.valid&&importState.upload.total===1,'Staff sample uses staff schema');
check(importUploadStep().includes('2</strong>')&&importUploadStep().includes('1</strong>'),'Both reviews remain visible');
importSelectKind('students');check(importState.upload===studentReview,'Student review preserved');
importAction('remove-file',{dataset:{kind:'staff'}});check(!importState.upload,'Staff file removed');
importSelectKind('students');check(importState.upload===studentReview,'Removing staff preserves student file');
resetImport();importSelectKind('staff');check(!importState.upload,'Reset clears both cards');
console.log('PASS: settings import, independent template and upload entry, CSV validation, admin restrictions and onboarding isolation.');
`,ctx);
