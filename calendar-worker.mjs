// Cloudflare Worker. Configure NOTION_TOKEN and CALENDAR_PASSWORD as secrets.
const sources = ['4378d0a6-fa2b-8104-96af-000bcb1cf1c6','4378d0a6-fa2b-8116-8458-000baf1c60e5','4378d0a6-fa2b-8169-b34e-000bd38ba92e'];
const studentsSource='43a8d0a6-fa2b-810b-a64d-000b6e9b1949';
const assignmentsSource='43a8d0a6-fa2b-818a-8a90-000b2819d523';
const origin = 'https://rishabhwiz.github.io';
const title = s => ({title:[{text:{content:s}}]});
const relation = ids => ({relation:ids.map(id=>({id}))});
const tags = names => ({multi_select:names.map(name=>({name}))});
const date = start => ({date:{start}});
const string = p => (p.title || p.rich_text).map(t=>t.plain_text).join('');
const names = p => p.multi_select.map(x=>x.name);
const local = t => new Date(Date.parse(t)+330*60000).toISOString().slice(0,16);
function requireValid(ok){ if(!ok) throw new Error('invalid') }

// A signed browser session keeps the calendar password out of browser storage.
async function sessionSignature(env,nonce){
  const bytes=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',bytes.encode(env.NOTION_TOKEN+'|'+env.CALENDAR_PASSWORD),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=await crypto.subtle.sign('HMAC',key,bytes.encode('calendar:'+nonce));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}
async function issueSession(env){
  const nonce=crypto.randomUUID();
  return nonce+'.'+await sessionSignature(env,nonce);
}
async function calendar(env,input,reset=false,detailId=null){
  async function api(path,body,method='POST'){
    const r=await fetch('https://api.notion.com/v1/'+path,{
      method,headers:{Authorization:'Bearer '+env.NOTION_TOKEN,'Notion-Version':'2026-03-11','Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if(!r.ok) throw Error('Notion '+r.status);
    return r.json();
  }
  async function read(id,filter){
    let cursor, out=[];
    do {
      const page=await api('data_sources/'+id+'/query',{start_cursor:cursor,filter});
      out.push(...page.results);
      cursor=page.next_cursor;
    } while(cursor);
    return out;
  }
  if(detailId){
    const matches=(await read(sources[2],{property:'Session ID',rich_text:{equals:detailId}}))
      .filter(r=>string(r.properties['Session ID'])===detailId);
    requireValid(matches.length===1);
    const {id,properties:p}=matches[0];
    const linked=(await read(assignmentsSource,{property:'Calendar Session',relation:{contains:id}}))
      .filter(r=>r.properties['Calendar Session'].relation.some(x=>x.id===id)&&r.properties.Status.select?.name!=='Removed');
    const people=new Map();
    if(linked.length)for(const row of await read(studentsSource))people.set(row.id,row.properties);
    const children=linked.map(({properties:a})=>{
      const child=people.get(a.Student.relation[0]?.id);
      return {name:child?string(child['Student Name']):'Student unavailable',
        suhi:child?string(child['SuHi ID']):'',grade:string(a.Class),section:string(a.Section),
        batch:a.Batch.number,attendance:a.Attendance?.select?.name||'Unmarked'};
    }).sort((a,b)=>a.batch-b.batch||a.name.localeCompare(b.name));
    return {kiosk:string(p.Kiosk),screening:p.Screening.number,children};
  }
  const [years,classes,sessions]=await Promise.all(sources.map(id=>read(id)));
  if(reset){
    // Archive dependent rows first. Limit each request to stay within Worker limits.
    const records=[...await read(assignmentsSource),...sessions,...classes,...years];
    for(const row of records.slice(0,20)){
      await new Promise(resolve=>setTimeout(resolve,380));
      await api('pages/'+row.id,{in_trash:true},'PATCH');
    }
    return {remaining:Math.max(0,records.length-20)};
  }
  if(!input){
    const year=years.filter(r=>r.properties['School Start'].date && r.properties['School End'].date)
      .sort((a,b)=>b.properties['School Start'].date.start.localeCompare(a.properties['School Start'].date.start))[0];
    if(!year)return null;
    const start=year.properties['School Start'].date.start,end=year.properties['School End'].date.start;
    const groups=classes.filter(r=>r.properties['Academic Year'].relation.some(x=>x.id===year.id));
    return {academicYear:string(year.properties['Academic Year']),yearStart:start,yearEnd:end,
      classes:groups.map(({properties:p})=>{
        const a=p['Class Start'].date?.start||start,b=p['Class End'].date?.start||end;
        return {name:string(p.Class),sections:names(p.Sections).join(', '),custom:a!==start||b!==end,start:a,end:b};
      }),
      sessions:sessions.flatMap(({properties:p})=>{
        const when=p.Schedule.date;
        if(!when?.end || !['Draft','Published'].includes(p.Status.select?.name))return [];
        const a=local(when.start),day=a.slice(0,10);
        if(day<start||day>end)return [];
        return [{id:string(p['Session ID']),title:string(p.Session),date:day,time:a.slice(11)+' – '+local(when.end).slice(11),
          sections:names(p.Sections).join(', '),category:p.Status.select.name}];
      })};
  }
  const {year,start,end,classes:groups,sessions:slots}=input;
  const valid=s=>typeof s==='string'&&s.trim()&&s.length<=200;
  const day=s=>/^\d{4}-\d\d-\d\d$/.test(s);
  requireValid(valid(year)&&day(start)&&day(end)&&start<=end&&Array.isArray(groups)&&groups.length&&Array.isArray(slots));
  requireValid(new Set(groups.map(c=>c.name)).size===groups.length&&new Set(slots.map(s=>s.id)).size===slots.length);
  for(const c of groups)requireValid(valid(c.name)&&day(c.start)&&day(c.end)&&c.start<=c.end&&c.sections.every(valid));
  for(const s of slots)requireValid(valid(s.id)&&valid(s.title)&&day(s.date)&&[s.start,s.end].every(t=>/^\d\d:\d\d$/.test(t))&&s.start<s.end&&s.sections.every(valid)&&s.classes.every(n=>groups.some(c=>c.name===n))&&['Draft','Published','Completed','Cancelled'].includes(s.status));
  const hasRoster=slots.some(s=>s.assignments!==undefined);
  const roster=new Map(),assignments=hasRoster?await read(assignmentsSource):[];
  if(hasRoster){
    for(const row of await read(studentsSource)){
      const key=string(row.properties['SuHi ID']).trim();
      if(key)roster.set(key,roster.has(key)?null:row.id);
    }
    for(const s of slots)if(s.assignments!==undefined){
      requireValid(Array.isArray(s.assignments)&&s.screening&&new Set(s.assignments.map(a=>a.suhi)).size===s.assignments.length);
      for(const a of s.assignments){
        requireValid((a.attendance===undefined||['Absent','Present','Unmarked'].includes(a.attendance))&&valid(a.suhi)&&valid(a.grade)&&valid(a.section)&&Number.isInteger(a.batch)&&a.batch>0);
        if(!roster.get(a.suhi))throw Error('roster mismatch');
      }
    }
  }
  let writes=0;
  async function save(i,rows,match,props){
    const hits=rows.filter(r=>match(r.properties));
    if(hits.length>1)throw Error('Duplicate key');
    const old=hits[0];
    if(old){
      for(const [key,v] of Object.entries(props)){
        const p=old.properties[key];
        if(!p)continue;
        const kind=p.type;
        const normalize=x=>JSON.stringify(x.map(x=>kind==='relation'?x.id:x.name).sort());
        const same=kind==='title'||kind==='rich_text'?string(p)===v[kind][0].text.content:
          kind==='relation'||kind==='multi_select'?normalize(p[kind])===normalize(v[kind]):
          kind==='date'?['start','end'].every(k=>p.date?.[k]===v.date[k]||(!p.date?.[k]&&!v.date[k])||Date.parse(p.date?.[k])===Date.parse(v.date[k])):
          kind==='select'?p.select?.name===v.select.name:p[kind]===v[kind];
        if(same)delete props[key];
      }
      if(!Object.keys(props).length)return old.id;
    }
    if(++writes>18)throw Error('continue sync');
    await new Promise(resolve=>setTimeout(resolve,360));
    const row=old?await api('pages/'+old.id,{properties:props},'PATCH'):
      await api('pages',{parent:{type:'data_source_id',data_source_id:i===3?assignmentsSource:sources[i]},properties:props});
    return row.id;
  }
  const id=await save(0,years,p=>string(p['Academic Year'])===year,{
    'Academic Year':title(year),'School Start':date(start),'School End':date(end),Mode:{select:{name:'Manual'}}});
  const ids=new Map();
  for(const c of groups)ids.set(c.name,await save(1,classes,p=>string(p.Class)===c.name&&p['Academic Year'].relation.some(x=>x.id===id),{
    Class:title(c.name),'Academic Year':relation([id]),Sections:tags(c.sections),'Class Start':date(c.start),'Class End':date(c.end)}));
  for(const s of slots){
    const stamp=t=>s.date+'T'+t+':00+05:30';
    const sessionId=await save(2,sessions,p=>string(p['Session ID'])===s.id,{
      'Session ID':{rich_text:[{text:{content:s.id}}]},Session:title(s.title),Classes:relation(s.classes.map(n=>ids.get(n))),
      Sections:tags(s.sections),Schedule:{date:{start:stamp(s.start),end:stamp(s.end)}},Screening:{number:s.screening},
      Kiosk:{rich_text:[{text:{content:s.kiosk}}]},Status:{select:{name:s.status}}});
    if(!s.assignments)continue;
    const linked=assignments.filter(r=>r.properties['Calendar Session'].relation.some(x=>x.id===sessionId));
    const assigned=new Set();
    const rich=value=>({rich_text:[{text:{content:value}}]});
    for(const a of s.assignments){
      const studentId=roster.get(a.suhi);
      assigned.add(studentId);
      await save(3,linked,p=>p.Student.relation.some(x=>x.id===studentId),{
        Assignment:title('S'+s.screening+' · Batch '+a.batch+' · '+a.suhi),
        ...(a.attendance?{Attendance:{select:{name:a.attendance}}}:{}),
        Student:relation([studentId]),'Calendar Session':relation([sessionId]),
        Schedule:{date:{start:stamp(s.start),end:stamp(s.end)}},
        Screening:{number:s.screening},Batch:{number:a.batch},Class:rich(a.grade),
        Section:rich(a.section),Kiosk:rich(s.kiosk),Status:{select:{name:s.status}}
      });
    }
    for(const row of linked){
      if(row.properties.Student.relation.some(x=>assigned.has(x.id)))continue;
      await save(3,[row],()=>true,{Status:{select:{name:'Removed'}}});
    }
  }
}
export default {
  async fetch(req,env){
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Authorization, Content-Type',
      'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store'};
    const reply=(status,data)=>new Response(data===undefined?null:JSON.stringify(data),{status,headers});
    const path=new URL(req.url).pathname;
    if(!['/api/calendar','/api/calendar/login','/api/calendar/reset'].includes(path))return reply(404);
    if(req.headers.get('Origin')!==origin)return reply(403);
    if(req.method==='OPTIONS')return reply(204);
    if(!env.NOTION_TOKEN||!env.CALENDAR_PASSWORD||env.CALENDAR_PASSWORD.length<20)return reply(503);
    const auth=req.headers.get('Authorization')||'';
    const direct=auth==='Bearer '+env.CALENDAR_PASSWORD;
    try{
      if(path!=='/api/calendar'){
        if(req.method!=='POST')return reply(405);
        if(!direct)return reply(401);
        if(path.endsWith('/reset')){
          if((await req.json()).confirm!=='reset-all-calendar-records')return reply(400);
          const result=await calendar(env,null,true);
          if(result.remaining)return reply(202,result);
        }else await calendar(env,null);
        return reply(200,{session:await issueSession(env)});
      }
      if(!direct){
        const nonce=auth.match(/^Session ([a-f0-9-]{36})\./)?.[1];
        if(!nonce||auth!=='Session '+nonce+'.'+await sessionSignature(env,nonce))return reply(401);
      }
      if(req.method==='GET')return reply(200,await calendar(env,null,false,new URL(req.url).searchParams.get('sessionId')));
      if(req.method!=='POST')return reply(405);
      const raw=await req.text();
      if(raw.length>2000000)return reply(413);
      const data=JSON.parse(raw);
      requireValid(data);
      await calendar(env,data);
      if(data.sessions.some(s=>s.assignments!==undefined))return reply(200,{assignmentsSaved:true});
      return reply(204);
    }catch(e){
      if(e.message==='continue sync')return reply(202,{pending:true});
      if(e.message==='roster mismatch')return reply(409,{error:'Student ID missing or duplicated in Students'});
      return reply(e.message==='invalid'||e instanceof SyntaxError?400:502)}
  }
};
