// Cloudflare Worker. Configure NOTION_TOKEN and CALENDAR_PASSWORD as secrets.
const sources = ['4378d0a6-fa2b-8104-96af-000bcb1cf1c6','4378d0a6-fa2b-8116-8458-000baf1c60e5','4378d0a6-fa2b-8169-b34e-000bd38ba92e'];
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
async function calendar(env,input,reset=false){
  async function api(path,body,method='POST'){
    const r=await fetch('https://api.notion.com/v1/'+path,{
      method,headers:{Authorization:'Bearer '+env.NOTION_TOKEN,'Notion-Version':'2026-03-11','Content-Type':'application/json'},
      body:JSON.stringify(body)
    });
    if(!r.ok) throw Error('Notion '+r.status);
    return r.json();
  }
  async function read(id){
    let cursor, out=[];
    do {
      const page=await api('data_sources/'+id+'/query',{start_cursor:cursor});
      out.push(...page.results);
      cursor=page.next_cursor;
    } while(cursor);
    return out;
  }
  const [years,classes,sessions]=await Promise.all(sources.map(read));
  if(reset){
    // Archive dependent rows first. Limit each request to stay within Worker limits.
    const records=[...sessions,...classes,...years];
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
  async function save(i,rows,match,props){
    const hits=rows.filter(r=>match(r.properties));
    if(hits.length>1)throw Error('Duplicate key');
    const old=hits[0];
    if(old){
      for(const [key,v] of Object.entries(props)){
        const p=old.properties[key],kind=p.type;
        const normalize=x=>JSON.stringify(x.map(x=>kind==='relation'?x.id:x.name).sort());
        const same=kind==='title'||kind==='rich_text'?string(p)===v[kind][0].text.content:
          kind==='relation'||kind==='multi_select'?normalize(p[kind])===normalize(v[kind]):
          kind==='date'?['start','end'].every(k=>p.date?.[k]===v.date[k]||(!p.date?.[k]&&!v.date[k])||Date.parse(p.date?.[k])===Date.parse(v.date[k])):
          kind==='select'?p.select?.name===v.select.name:p[kind]===v[kind];
        if(same)delete props[key];
      }
      if(!Object.keys(props).length)return old.id;
    }
    await new Promise(resolve=>setTimeout(resolve,360));
    const row=old?await api('pages/'+old.id,{properties:props},'PATCH'):
      await api('pages',{parent:{type:'data_source_id',data_source_id:sources[i]},properties:props});
    return row.id;
  }
  const id=await save(0,years,p=>string(p['Academic Year'])===year,{
    'Academic Year':title(year),'School Start':date(start),'School End':date(end),Mode:{select:{name:'Manual'}}});
  const ids=new Map();
  for(const c of groups)ids.set(c.name,await save(1,classes,p=>string(p.Class)===c.name&&p['Academic Year'].relation.some(x=>x.id===id),{
    Class:title(c.name),'Academic Year':relation([id]),Sections:tags(c.sections),'Class Start':date(c.start),'Class End':date(c.end)}));
  for(const s of slots){
    const stamp=t=>s.date+'T'+t+':00+05:30';
    await save(2,sessions,p=>string(p['Session ID'])===s.id,{
      'Session ID':{rich_text:[{text:{content:s.id}}]},Session:title(s.title),Classes:relation(s.classes.map(n=>ids.get(n))),
      Sections:tags(s.sections),Schedule:{date:{start:stamp(s.start),end:stamp(s.end)}},Screening:{number:s.screening},
      Kiosk:{rich_text:[{text:{content:s.kiosk}}]},Status:{select:{name:s.status}}});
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
      if(req.method==='GET')return reply(200,await calendar(env,null));
      if(req.method!=='POST')return reply(405);
      const raw=await req.text();
      if(raw.length>2000000)return reply(413);
      const data=JSON.parse(raw);
      requireValid(data);
      await calendar(env,data);
      return reply(204);
    }catch(e){return reply(e.message==='invalid'||e instanceof SyntaxError?400:502)}
  }
};
