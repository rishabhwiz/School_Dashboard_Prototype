const fs=require('fs'),vm=require('vm');
const cache=new Map(),nodes=new Map();const node=()=>({innerHTML:'',value:'',style:{},classList:{add(){},remove(){}},focus(){},reportValidity(){return true},setSelectionRange(){}});
let now=Date.parse('2026-12-15T10:00:00+05:30');
class CalendarDate extends Date {static now(){return now}}
const context={console,Date:CalendarDate,Math,Set,Map,URLSearchParams,setTimeout:()=>{},clearTimeout(){},setInterval:()=>{},clearInterval(){},sessionStorage:{getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)},location:{origin:'https://rishabhwiz.github.io',search:'',pathname:'/'},history:{pushState(){},replaceState(){}},window:{addEventListener(){},scrollTo(){}},document:{activeElement:node(),body:node(),querySelector(sel){if(!nodes.has(sel))nodes.set(sel,node());return nodes.get(sel)},querySelectorAll(){return []},addEventListener(){}}};
vm.createContext(context);for(const f of ['entry','app','calendar-onboarding','scheduler'])vm.runInContext(fs.readFileSync(`dist/${f}.js`,'utf8'),context);
vm.runInContext(`
let tested=0;function check(ok,msg){tested++;if(!ok)throw Error(msg)}
entry.verified=true;entry.complete=true;state.page='calendar';state.role='School admin';
check(sc.anchor==='2026-12-15','Opens on the current school date');
globalThis.cloudCalendarRows=()=>[{date:'2026-12-15',category:'Published',title:'Saved session',sections:'5A',time:'13:00'}];
const week=scCalendarPage();
check(week.includes('15 Dec 2026 – 21 Dec 2026')&&week.includes('Saved session')&&!week.includes('data-sc-date="2026-12-14"'),'Rolling week starts today and includes saved sessions');
const oldClasses=schoolSetup.classes;
schoolSetup.classes=[{name:'5',sections:'A, B'},{name:'6',sections:'A'}];
state.grades=['6'];
check(!scCalendarPage().includes('Saved session')&&scRemoteVisible({sections:''}),'Class filter keeps school-wide events and excludes unrelated Notion rows');
state.grades=['5'];
sc.calendarQuery='saved SESSION';
check(scCalendarPage().includes('data-calendar-jump="2026-12-15"')&&scCalendarPage().includes('data-calendar-classes'),'Search across dates and classes shortcut');
sc.calendarQuery='no match here';
check(!scCalendarPage().includes('Saved session'),'Search filters calendar cards');
sc.calendarQuery='';state.grades=[];schoolSetup.classes=oldClasses;
delete globalThis.cloudCalendarRows;
const ready=db.find(s=>s.done===0&&s.registered&&s.consented);
const initial=scDraftDefaults([ready]);
check(initial.date==='2026-12-15'&&initial.start==='10:05'&&initial.end==='10:30','Future start fits before break');
Date.now=()=>Date.parse('2026-12-18T16:00:00+05:30');
check(scDraftDefaults([ready]).date==='2026-12-21','After closing on Friday, advance to Monday');

Date.now=()=>Date.parse('2026-11-30T12:00:00+05:30');
sc.anchor=scToday();
const original=JSON.stringify({db,scSlots,scEvents,schoolSetup});
function clean(){const o=JSON.parse(original);db=o.db;scSlots=[];scEvents=[];schoolSetup=o.schoolSetup;scReceipts=[];scDeferred=[];sc.selection.clear();}
check(calendarOnboardingState().classes.length===0,'No demo classes in new setup');
schoolSetup.calendarConfigured=true;
schoolSetup.classes=[{name:'Grade 5',sections:'A, b'}];

const savedCard=calendarPreview();
check(savedCard.includes('data-calendar-connect')&&savedCard.includes('data-cal-demo="start"')&&savedCard.indexOf('data-calendar-connect')<savedCard.indexOf('Calendar setup saved'),'Calendar actions appear above saved setup on first render');
const configured=scEligibleRows('Due');
check(configured.length>0&&configured.every(s=>s.grade===5&&['A','B'].includes(s.section)),'Only configured classes and sections are eligible');
schoolSetup.classes=[];
check(!scEligibleRows('Due').length,'Empty class list cannot expose other grades');
clean();
function fixture(ids,date='2026-12-01'){return {id:scId(),date,start:'09:20',end:'10:30',kiosk:'K01',location:'Wellness room',screening:scStudent(ids[0]).done+1,studentIds:ids,backup:'',batch:5,status:'Draft',level:'Named children',reason:'School approved planning exception.',history:[],exceptions:[],results:{}}}
clean();const child=db.find(s=>s.status==='Due'&&s.done===1),s=fixture([child.id]);
check(!scRules(s).hard.length,'Valid eligible slot');
check(scRules({...s,screening:3}).hard.some(x=>x.includes('order')),'Enforce screening order');
const prev=child.prev;child.prev='2026-11-20';check(scRules(s).hard.some(x=>x.includes('earliest')),'Minimum gap blocked');child.prev=prev;
const priorConsent=child.consented;child.consented=null;check(scRules(s).hard.some(x=>x.includes('consent')),'Consent gate');child.consented=priorConsent;
const reg=child.registered;child.registered=null;check(scRules(s).hard.some(x=>x.includes('Session 0')),'Registration gate');child.registered=reg;
scSlots.push({...s,id:'other'});check(scRules(s).hard.some(x=>x.includes('one screening')),'One screening per day');scSlots=[];
check(scRules({...s,backup:'2026-11-30'}).hard.some(x=>x.includes('Backup')),'Backup must follow main date');
const s1=db.find(s=>s.done===0&&s.consented&&s.registered);s1.prev=TODAY;s1.registered=TODAY;check(!scRules(fixture([s1.id])).hard.length,'S1 immediately after registration, without prior screening gap');
schoolSetup.holidays.push({date:'2026-12-25',end:'2026-12-25',title:'Test closure',type:'Holiday'});
check(scRules({...s,date:'2026-12-25'}).soft.some(x=>x.includes('Holiday')),'Holiday soft warning');
schoolSetup.calendarConfigured=true;schoolSetup.holidays.push({date:'2026-12-15',end:'2026-12-15',title:'Exam',type:'Exam'});
check(scRules({...s,date:'2026-12-15'}).soft.some(x=>x.includes('Exam')),'Exam soft warning');
check(scRules({...s,start:'09:00'}).soft.some(x=>x.includes('avoided')),'Avoided period warning');
check(scRules({...s,batch:9}).soft.some(x=>x.includes('Batch size')),'Batch size warning');
check(scRules({...s,location:'New room'}).soft.some(x=>x.includes('location')),'Location change warning');
check(scRules({...s,date:'2027-03-01'}).soft.some(x=>x.includes('Booked far out')),'Far-out warning');
check(scAvailable({...s,start:'09:00',end:'15:30'})===325,'Capacity subtracts breaks and avoided periods once');
scEvents.push({id:'block',date:s.date,start:'13:00',end:'14:00',kiosk:'K01',blocks:true,status:'Published'});check(scAvailable({...s,start:'09:00',end:'15:30'})===265,'Blocking event reduces capacity');scEvents=[];
const many=db.filter(x=>x.done===1&&x.status==='Due').slice(0,12).map(x=>x.id);check(scRules(fixture(many)).soft.some(x=>x.includes('capacity')),'Capacity soft warning');check(scRules(fixture(many)).soft.some(x=>x.includes('section')),'Mixed sections soft warning');
const dueBefore=countStage('Due','',true);scSlots.push(s);check(countStage('Due','',true)===dueBefore,'Draft preserves Due count');s.reason='';s.batch=9;check(scPublish([s.id]).length>0,'Publish blocks unexplained soft warnings');s.reason='Agreed late catch-up session.';check(scPublish([s.id]).length===0,'Publish allowed with reason');check(child.status==='Scheduled'&&countStage('Due','',true)===dueBefore-1,'Publishing updates shared Due count');check(schedulerUpcoming().some(x=>x.id===s.id),'Published appears on landing');
state.role='School user';let blocked=false;try{scPublish([s.id])}catch{blocked=true}check(blocked,'Role protection on publish');scSlots.push({...s,id:'private-draft',status:'Draft'});check(!scFilteredSlots().some(x=>x.status==='Draft'),'User cannot see drafts');sc.tab='plan';check(!schedulerPage().includes('Start with who'),'Restricted tab falls back');state.role='School admin';scSlots=scSlots.filter(x=>x.id!=='private-draft');
scCancel(s.id,true);check(['Due','Overdue'].includes(child.status),'Cancellation returns child to eligible pool');
clean();const c=db.find(x=>x.status==='Due'&&x.done===1);const booked=fixture([c.id]);booked.status='Published';scSlots=[booked];const beforeDate=booked.date;schoolSetup.holidays.push({date:booked.date,end:booked.date,title:'New closure',type:'Holiday'});scFlagPublished();check(booked.date===beforeDate&&booked.review.some(x=>x.includes('closure')),'Setup flags without moving');
clean();const c2=db.find(x=>x.status==='Due'&&x.done===1);const draft=fixture([c2.id]);scSlots=[draft];const suggestion=scSuggest([db.find(x=>x.status==='Due'&&x.done===0).id],1);check(suggestion.length===1&&!scRules(suggestion[0]).hard.length,'Assisted proposal obeys hard rules');
clean();const childIds=db.filter(x=>x.status==='Due').slice(0,12).map(x=>x.id);scAutoDraft(childIds);check(scSlots.length===0,'Manual mode prevents auto drafting');
clean();const offline=db.filter(x=>x.status==='Awaiting kiosk data'&&x.done===0).slice(0,3);const past={...fixture(offline.map(x=>x.id),'2026-11-27'),status:'Published',backup:'2026-12-03',start:'13:00',end:'14:30'};scSlots=[past];const resultSet=Object.fromEntries(offline.map((x,i)=>[x.id,{status:i===0?'Completed':i===1?'Incomplete':'Absent',date:'2026-11-27'}]));const beforeMessages=scReceipts.length;scReconcile(past.id,resultSet,'2026-11-27T08:00:00+05:30');check(offline.every(x=>x.status==='Awaiting kiosk data')&&scReceipts.length===beforeMessages,'No false absence or message before sync');const result=scReconcile(past.id,resultSet,'2026-11-30T16:00:00+05:30');check(result.completed===1&&result.backup===2,'Verified sync completes and moves missed children');check(offline[0].prev==='2026-11-27'&&offline[0].done===1,'Clock starts on completion');check(scSlots.find(x=>x.parentSlot===past.id).remainingIds.includes(offline[1].id),'Incomplete gets remaining tasks only');const receiptCount=scReceipts.length;scReconcile(past.id,resultSet,'2026-11-30T16:00:00+05:30');check(scReceipts.length===receiptCount,'Reconciliation idempotent');
clean();const late=db.find(x=>x.status==='Awaiting kiosk data'&&x.done===0);const lateSlot={...fixture([late.id],'2026-11-27'),status:'Published',backup:TODAY};scSlots=[lateSlot];const lateResult=scReconcile(lateSlot.id,{[late.id]:{status:'Absent',date:lateSlot.date}},'2026-11-30T16:00:00+05:30');check(lateResult.reallot===1&&late.status==='To re-allot','Expired backup goes to re-allot');
clean();const bad=db.find(x=>x.status==='Awaiting kiosk data'&&x.done===1);const badSlot={...fixture([bad.id],'2026-11-27'),status:'Published'};bad.prev='2026-11-20';scSlots=[badSlot];const held=scReconcile(badSlot.id,{[bad.id]:{status:'Completed',date:badSlot.date}},'2026-11-30T16:00:00+05:30');check(held.held===1&&bad.done===1&&scDeferred.length===1,'Early result held and not counted');
clean();const o=JSON.parse(original);scSlots=o.scSlots;scEvents=o.scEvents;for(const tab of ['plan','calendar','day','after','messages','setup']){sc.tab=tab;for(const view of tab==='calendar'?['Month','Week','Day']:['Month']){sc.view=view;const html=schedulerPage();check(html.length>100,'Render '+tab+' '+view)}}
check(scMessagesPage().includes('not a sent-message inbox'),'Messages static guide');
clean();const moveKids=db.filter(x=>x.status==='Due'&&x.done===1).slice(0,2);const sa=fixture([moveKids[0].id],'2026-12-01'),sb=fixture([moveKids[1].id],'2026-12-02');scSlots=[sa,sb];check(scSwap(sa.id,sb.id,'Section timing agreed by school.').length===0&&sa.date==='2026-12-02'&&sb.date==='2026-12-01','Section swap validates both rosters');const shifted=scShiftDay('2026-12-02','2026-12-03','School timetable adjustment.');check(shifted.moved.length===1&&sa.date==='2026-12-03','Whole-day shift moves valid slots');const blockedShift=scShiftDay('2026-12-03','2026-11-29','Cannot travel back in time.');check(!blockedShift.moved.length&&sa.date==='2026-12-03','Invalid day shift leaves slots unchanged');
clean();const reminderChild=db.find(x=>!x.consented&&!x.reminded);const reminderSection=db.find(x=>x.grade===reminderChild.grade&&x.section===reminderChild.section&&x.registered);const reminderSlot=fixture([reminderSection.id]);const reminders=scConsentReminders([reminderSlot]);check(reminders.sent>0,'Publication can simulate consent reminders for affected sections');const repeat=scConsentReminders([reminderSlot]);check(repeat.sent===0&&repeat.skipped>0,'Shared cooldown prevents repeat reminder sends');
clean();const dupChild=db.find(x=>x.status==='Due');check(scRules(fixture([dupChild.id,dupChild.id])).hard.some(x=>x.includes('twice')),'Duplicate roster ID blocked');

clean();
const sample=['SUHI ID,Student Full Name,Class,Section,Parent Consent,Status,Admission Number',...Array.from({length:7},(_,i)=>[i+1,'Example '+i,5,'A',i===6?'PENDING':'APPROVED','REGISTERED',i].join(','))];
scRoster=scParseRoster(sample.join('\\n'));
schoolSetup.calendarConfigured=true;
const eligible=scEligibleRows('Due');
check(eligible.length===6,'CSV roster excludes unapproved consent and sample students');
scSlots=[{...fixture(eligible.map(x=>x.id),scToday()),batch:5,status:'Published'}];
check((scDayPage().match(/data-roster-student/g)||[]).length===5,'First batch has five clickable names');
sc.batches[scSlots[0].id]=1;
check((scDayPage().match(/data-roster-student/g)||[]).length===1,'Remaining student appears in final batch');
scRoster=null;clean();
console.log('PASS: '+tested+' scheduler assertions covering rules, capacity, draft/publish, roles, setup, suggestions, backups, sync reconciliation and all six views.');
`,context);

// Simulate page reloads using the same tab storage.
context.location.replace=()=>{};
vm.runInContext("state.role='School admin'; schoolSetup.calendarConfigured=true; schoolSetup.academicYear='Original'; switchCalendarDemo(true)",context);
const originalCalendar=cache.get('suhi-scheduler-manual-v2');
context.location.origin='http://localhost:4173';
const originalRoster=cache.get('suhi-demo');
function reloadCalendar(){
  const tab=vm.createContext({...context,window:{...context.window,queueCalendarSync(){throw Error('Unexpected sync')}}});
  for(const f of ['entry','app','calendar-onboarding','scheduler','calendar-sync']){
    vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),tab);
  }
  return tab;
}
const rosterDemo=reloadCalendar();
rosterDemo.inputCSV=['Group,SUHI ID,Name,Gender,Age,Class,Section,Admission No.',
  'Group 1,S1,Alex,Female,12,6,A,001','Group 2,S2,Alex,Male,12,6,B,002'].join('\n');
vm.runInContext(`
scRoster=parseGroupRoster(inputCSV);
schoolSetup.calendarConfigured=true;
schoolSetup.classes=[{name:'6',sections:'A,B'}];
sc.csvGroup='Group 1';
if(scRoster.length!==2||scEligibleRows().length!==1||!scNameButton(scRoster[0]).includes('S1'))throw Error('Grouped roster selection failed');
`,rosterDemo);
const demo=reloadCalendar();
vm.runInContext(`
if(!calendarTools().includes('Reset demo')||calendarTools().includes('data-calendar-connect'))throw Error('Demo controls must keep sync paused');
if(!calendarDemo||schoolSetup.calendarConfigured||scSlots.length||calendarOnboardingState().classes.length)throw Error('Demo must start blank');
entry.verified=true;entry.complete=true;
calendarSetupCommit({year:'2026',start:'2026-04-01',end:'2027-03-31',classes:[{name:'Grade 1',sections:'A, B'},{name:'12',sections:'Z'}]});
if(db.length!==211||studentTableRows().length!==211||overview().includes('View all students'))throw Error('Unexpected demo roster visibility');
for(const group of ['1A','1B','12Z'])if(scEligibleRows().filter(s=>String(s.grade)+s.section===group).length<5)throw Error('Missing demo batch');
if(!scNextBatch()||sc.selection.size!==5||!scNextBatch()||sc.selection.size!==10)throw Error('Select next 5 must accumulate');
sc.selection.clear();
for(const count of [6,10,30,90]){
  const picked=scEligibleRows().slice(0,count);
  const drafts=scSplitDrafts(picked,5);
  const assigned=drafts.flatMap(d=>d.studentIds);
  if(assigned.length!==count||new Set(assigned).size!==count||drafts.some(d=>d.batch!==5||scRules(d,drafts).hard.length||scCapacity(d,drafts)<d.studentIds.length))throw Error('Invalid multi-batch drafts for '+count);
}
const group=scEligibleRows().filter(s=>s.section==='Z').slice(0,5);
const slot={...scDraftDefaults(group),id:'demo-test',studentIds:group.map(s=>s.id),screening:1,status:'Draft',batch:5,backup:'',history:[],exceptions:[],results:{},reason:''};
scSlots.push(slot);
if(scPublish([slot.id]).length||!demoSessionDetails(group[0]).includes('Batch 1'))throw Error('Demo publish failed');
if(!scToggleAbsent(slot,group[0].id)||scAttendance(slot,group[0].id)!=='Absent'||scAttendance(slot,group[1].id)!=='Unmarked')throw Error('Individual absence failed');
if(!scToggleAbsent(slot,group[0].id)||scAttendance(slot,group[0].id)!=='Unmarked')throw Error('Undo failed');
scToggleAbsent(slot,group[0].id);
studentDetail(group[0].id);
if(!document.querySelector('#overlay').innerHTML.includes('View session'))throw Error('Missing session link');
const names=db.map(s=>'Student '+s.id);
names[0]=' student  '+group[0].id;
const csv=['Student Full Name',...names].join(String.fromCharCode(10));
loadDemoNames(csv);
loadDemoNames(csv);
if(db.length!==210||!db.some(s=>s.id===group[0].id)||db.some(s=>s.id===10001))throw Error('Demo duplicate or lost booking');
if(!calendarPreview().includes('data-event="demo-test"')||overview().includes(group[0].name))throw Error('Incorrect calendar preview');
eventDetail(slot.id);
if(!document.querySelector('#overlay').innerHTML.includes('data-roster-student'))throw Error('Missing student links');
`,demo);
vm.runInContext(`
if(scAttendance(scSlots[0],scSlots[0].studentIds[0])!=='Absent')throw Error('Absence lost on reload');
if(db.length!==210)throw Error('Duplicate on reload');
if(!demoSessionDetails(scRows(scSlots[0])[0]).includes('Published'))throw Error('Student schedule lost on reload');
switchCalendarDemo(true);
`,reloadCalendar());
vm.runInContext("if(scSlots.length||schoolSetup.calendarConfigured)throw Error('Demo restart failed');switchCalendarDemo(false)",reloadCalendar());
if(cache.has('suhi-calendar-demo')||cache.get('suhi-scheduler-manual-v2')!==originalCalendar||cache.get('suhi-demo')!==originalRoster)throw Error('Saved calendar or roster changed');

// Exercise the actual planner click listener, including the review and save actions.
const listeners=[];
const flow=vm.createContext({...context,document:{...context.document,addEventListener(type,fn){
  if(type==='click')listeners.push(fn);
}},sessionStorage:{getItem(){return null},setItem(){},removeItem(){}}});
for(const f of ['entry','app','calendar-onboarding','scheduler'])vm.runInContext(fs.readFileSync('dist/'+f+'.js','utf8'),flow);
flow.press=action=>{
  const button={dataset:{sc:action}};
  const listener=listeners.find(fn=>String(fn).includes('scAction(el.dataset.sc'));
  listener({target:{closest:()=>button}});
};
vm.runInContext(`
entry.verified=true;entry.complete=true;state.role='School admin';state.page='calendar';sc.tab='plan';
render=()=>{};scSlots=[];scEvents=[];
schoolSetup.calendarConfigured=true;
schoolSetup.classes=['6','7','8'].map(name=>({name,sections:'A,B,C,D'}));
scRoster=Array.from({length:90},(_,i)=>({id:-i-1,suhi:'TEST'+i,name:'Example '+i,grade:6+i%3,section:'ABCD'[i%4],registered:true,consented:true,done:0,days:0,status:'Due',group:'Group 1'}));
for(const count of [6,10,25,30,90]){
  scSlots=[];sc.selection=new Set(scRoster.slice(0,count).map(s=>s.id));
  press('build');
  if(!document.querySelector('#overlay').innerHTML.includes('data-sc="save-split"'))throw Error('No review for '+count);
  press('save-split');
  const ids=scSlots.flatMap(d=>d.studentIds);
  if(sc.selection.size||ids.length!==count||new Set(ids).size!==count||scSlots.some(d=>d.status!=='Draft'||d.batch!==5))throw Error('Failed to save '+count);
}
scSlots=[];
const completions=scRoster.slice(0,25).map(s=>({suhi:s.suhi,screening:1,date:'2026-12-17'}));
sc.selection=new Set(scRoster.map(s=>s.id));
scApplyHistory(completions);scApplyHistory(completions);
if(scEligibleRows('Due').length!==65||sc.selection.size!==65||scRoster.length!==90||scDueDate(scRoster[0])!=='2027-01-16')throw Error('Incorrect completion handling');
scRoster.forEach(s=>{s.done=0;s.prev=null;s.status='Due'});
scSlots=[];schoolSetup.working=[];sc.selection=new Set(scRoster.slice(0,25).map(s=>s.id));
press('build');
if(!document.querySelector('#overlay').innerHTML.includes('No available slot'))throw Error('Missing no-slot explanation');
`,flow);
