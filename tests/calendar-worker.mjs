import worker from '../calendar-worker.mjs';
import assert from 'node:assert/strict';
const env={NOTION_TOKEN:'test',CALENDAR_PASSWORD:'example-for-testing-only'};
const tables=new Map();
let writes=0;
globalThis.fetch=async(url,{body,method})=>{
  const {properties,parent}=JSON.parse(body);
  const source=url.split('/').at(-2);
  if(url.endsWith('/query')){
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
