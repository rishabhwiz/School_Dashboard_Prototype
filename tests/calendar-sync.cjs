const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const button={},slot={id:'s1',studentIds:[42],status:'Draft'};
let click,message,pending=false,requests=0,status=200;
const context={
  location:{origin:'https://rishabhwiz.github.io'},window:{addEventListener(){}},
  document:{addEventListener(type,fn){if(type==='click')click=fn},querySelector(sel){return sel==='[data-calendar-connect]'?button:null}},
  sessionStorage:{getItem:key=>key==='suhi-calendar-session'?'session':null,removeItem(){}},
  localStorage:{getItem:key=>pending&&key==='suhi-cloud-calendar-v1'},
  admin:()=>true,calendarIsPreview:()=>false,calendarDemo:true,scRoster:null,
  calendarPopulatedDraft:{complete:true},calendarPopulatedEditing:false,
  schoolSetup:{calendarConfigured:true,classes:[]},scSlots:[slot],scEvents:[],
  calendarKey:k=>k,scStoreCalendar(){},assignDemoSections(){},persist(){},
  toast:m=>message=m,render(){},setTimeout(){},clearTimeout(){},
  fetch:async()=>{requests++;return {status,ok:status===200,json:async()=>({
    classes:[{name:'5',sections:'A'}],sessions:[{id:'s1',date:'2026-12-18',time:'10:00 – 11:00',category:'Published'}]
  })}}
};
vm.runInNewContext(fs.readFileSync('dist/calendar-sync.js','utf8'),context);
const refresh=()=>click({target:{closest:()=>button}});
(async()=>{
  const result=refresh();
  assert.equal(button.disabled,true);
  await result;
  assert.equal(button.disabled,false);
  assert.match(message,/refreshed/);
  assert.equal(context.schoolSetup.classes[0].name,'5');
  assert.deepEqual(slot,{id:'s1',studentIds:[42],status:'Published',date:'2026-12-18',start:'10:00',end:'11:00'});
  const panel={isConnected:true};
  const originalFetch=context.fetch;
  context.document.querySelector=sel=>sel==='#cloud-session-details'?panel:button;
  context.modal=()=>{};context.esc=String;context.dateLabel=String;
  context.window.cloudCalendarRows=()=>[{id:'remote',title:'Screening 1',time:'09:45',date:'2026-12-18',category:'Published'}];
  context.fetch=async url=>{
    assert.match(url,/sessionId=remote/);
    return {ok:true,json:async()=>({screening:1,kiosk:'K01',children:[{name:'Alex',batch:1,attendance:'Unmarked',grade:'6',section:'A'}]})};
  };
  await click({target:{closest:()=>({dataset:{cloudSession:'remote'}})}});
  assert.match(panel.innerHTML,/Alex · Batch 1/);
  context.fetch=originalFetch;
  pending=true;
  await refresh();
  assert.equal(requests,1);
  assert.match(message,/syncing/);
  pending=false;status=401;
  await refresh();
  assert.match(message,/Reconnect/);
})().catch(err=>{console.error(err);process.exitCode=1});
