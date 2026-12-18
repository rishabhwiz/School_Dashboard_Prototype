import worker from '../calendar-worker.mjs';
import assert from 'node:assert/strict';
const env={NOTION_TOKEN:'test',CALENDAR_PASSWORD:'example-for-testing-only'};
const tables=new Map();
let writes=0;
globalThis.fetch=async(url,{body,method})=>{
  const {properties,parent,in_trash}=JSON.parse(body);
  if(in_trash){
    assert.equal(method,'PATCH');
    const rows=[...tables.values()].find(list=>list.some(row=>url.endsWith('/'+row.id)));
    rows.splice(rows.findIndex(row=>url.endsWith('/'+row.id)),1);
    return Response.json({});
  }
  const source=url.split('/').at(-2);
  if(url.endsWith('/query')){
    const {filter}=JSON.parse(body);
    assert.ok(filter===undefined||typeof filter?.property==='string','Invalid Notion filter');
    if(!tables.has(source))tables.set(source,[]);
    return Response.json({results:tables.get(source)});
  }
  writes++;
  const row=method==='PATCH'?[...tables.values()].flat().find(x=>x.id===url.split('/').pop()):{id:String(writes),properties:{}};
  for(const [k,v] of Object.entries(properties)){
    const type=Object.keys(v)[0];
    if(['title','rich_text'].includes(type))v[type].forEach(x=>x.plain_text=x.text.content);
    row.properties[k]={type,...v};
  }
  if(parent)tables.get(parent.data_source_id).push(row);
  return Response.json(row);
};
const request=(data,key=env.CALENDAR_PASSWORD)=>worker.fetch(new Request('https://example.org/api/calendar',{
  method:data?'POST':'GET',headers:{Origin:'https://rishabhwiz.github.io',Authorization:'Bearer '+key},body:JSON.stringify(data)
}),env);
assert.equal((await request(undefined,'wrong')).status,401);
assert.equal(tables.size,0);
const data={year:'2026',start:'2026-04-01',end:'2027-03-31',classes:[{name:'6',sections:['A','B'],start:'2026-04-10',end:'2027-03-31'}],
 sessions:[{id:'one',title:'Screening 1',classes:['6'],sections:['6A'],date:'2026-12-17',start:'09:30',end:'10:15',screening:1,kiosk:'K01',status:'Draft'}]};
for(let i=0;i<2;i++)assert.equal((await request(data)).status,204);
assert.equal(writes,3);
data.sessions[0].status='Published';
assert.equal((await request(data)).status,204);
assert.equal(writes,4);
const result=await (await request()).json();
assert.equal(result.classes[0].custom,true);
assert.equal(result.sessions[0].time,'09:30 – 10:15');
assert.equal(result.sessions[0].category,'Published');
console.log('Calendar sync passed');
const direct='Bearer '+env.CALENDAR_PASSWORD;
const call=(path,auth,body)=>worker.fetch(new Request('https://example.org/api/calendar'+path,{
  method:'POST',headers:{Origin:'https://rishabhwiz.github.io',Authorization:auth},body:JSON.stringify(body)
}),env);
const login=await call('/login',direct,{});
assert.equal(login.status,200);
const signed='Session '+(await login.json()).session;
assert.equal((await call('',signed,data)).status,204);
assert.equal((await call('',signed+'x',data)).status,401);
const confirm={confirm:'reset-all-calendar-records'};
assert.equal((await call('/reset',signed,confirm)).status,401);
assert.equal((await call('/reset',direct,{})).status,400);
assert.equal([...tables.values()].flat().length,3);
const rosterId='43a8d0a6-fa2b-810b-a64d-000b6e9b1949';
const assignmentsId='43a8d0a6-fa2b-818a-8a90-000b2819d523';
tables.set(rosterId,[{id:'student1',properties:{'Student Name':{title:[{plain_text:'Test Student'}]},'SuHi ID':{rich_text:[{plain_text:'TEST1'}]}}}]);
data.sessions[0].assignments=[{suhi:'unknown',grade:'6',section:'A',batch:1}];
assert.equal((await request(data)).status,409);
data.sessions[0].assignments[0].suhi='TEST1';
for(let i=0;i<2;i++)assert.equal((await (await request(data)).json()).assignmentsSaved,true);
assert.equal(tables.get(assignmentsId).length,1);
const record=tables.get(assignmentsId)[0].properties;
assert.equal(record.Student.relation[0].id,'student1');
assert.equal(record['Calendar Session'].relation[0].id,'3');
assert.equal(record.Batch.number,1);
for(const attendance of ['Absent','Unmarked','Present']){
  data.sessions[0].assignments[0].attendance=attendance;
  assert.equal((await request(data)).status,200);
  assert.equal(record.Attendance.select.name,attendance);
  assert.equal(record.Status.select.name,'Published');
  assert.equal(tables.get(assignmentsId).length,1);
}
const detail=async()=>worker.fetch(new Request('https://example.org/api/calendar?sessionId=one',{headers:{Origin:'https://rishabhwiz.github.io',Authorization:signed}}),env).then(r=>r.json());
assert.equal((await detail()).children[0].name,'Test Student');
assert.equal((await detail()).children[0].attendance,'Present');
data.sessions[0].assignments=[];
assert.equal((await (await request(data)).json()).assignmentsSaved,true);
assert.equal(record.Status.select.name,'Removed');
assert.equal((await detail()).children.length,0);
delete data.sessions[0].assignments;
const reset=await call('/reset',direct,confirm);
assert.equal(reset.status,200);
assert.equal(tables.size,5);
assert.equal(tables.get(rosterId).length,1);
assert.equal([...tables.values()].flat().length,1);
assert.equal((await call('','Session '+(await reset.json()).session,data)).status,204);
console.log('Session reuse, reset confirmation and post-reset sync passed');
