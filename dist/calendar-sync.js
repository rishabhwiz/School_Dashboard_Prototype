// The Notion token stays on the server.
(() => {
  const cloud=location.origin==='https://rishabhwiz.github.io';
  const endpoint=cloud?'https://4suhi-calendar-api.rishabh-saxena.workers.dev/api/calendar':'/api/calendar';
  const sessionKey='suhi-calendar-session';
  const pending=cloud?'suhi-cloud-calendar-v1':'suhi-calendar-export-v1';
  let session=sessionStorage.getItem(sessionKey),remote=[],busy=false,timer,warned=false;
  let resetting=cloud && !!localStorage.getItem('suhi-reset-active');
  const headers=()=>cloud?{Authorization:'Session '+session}:{};
  if(!cloud && (calendarDemo||!['localhost','127.0.0.1'].includes(location.hostname)||location.port!=='4173'))return;
  if(cloud){
    window.calendarSyncStatus=()=>!session?'Connect Notion to sync changes':warned?'Save pending · Retrying':localStorage.getItem(pending)?'Syncing to Notion…':sessionStorage.getItem('suhi-notion-saved')?'Saved to Notion':'Notion connected';
    window.cloudCalendarRows=()=>admin()&&!calendarIsPreview()&&session
      ? remote.filter(s=>![...scSlots,...scEvents].some(x=>x.id===s.id)) : [];
    window.cloudUpcoming=()=>window.cloudCalendarRows().filter(s=>s.date>=scToday());
    async function refresh(){
      if(!session||resetting||!admin()||calendarIsPreview())return;
      try{
        const response=await fetch(endpoint,{headers:headers()});
        if(response.status===401){session=null;sessionStorage.removeItem(sessionKey);render();return toast('Reconnect Notion to resume sync.')}
        if(!response.ok)throw Error();
        const data=await response.json();
        if(resetting||calendarIsPreview()||!admin())return;
        remote=data?.sessions||[];
        if(data&&!schoolSetup.calendarConfigured&&!localStorage.getItem(pending)&&!calendarPopulatedEditing&&!calendarPopulatedDraft){
          const {sessions,...setup}=data;
          Object.assign(schoolSetup,setup,{calendarConfigured:true});
          scStoreCalendar();
        }
        if(!document.querySelector('#overlay')?.firstElementChild&&!document.querySelector('#calendar-setup-form'))render();
        if(localStorage.getItem(pending))schedule(100);
      }catch{toast('Notion unavailable. Your local calendar is still here.')}
    }
    window.openCalendarAccess=reset=>{
      if(!admin()||calendarIsPreview())return;
      if(busy)return toast('Please wait for the current calendar save to finish.');
      modal(reset?'Reset calendar for demo?':'Connect Notion',`<form id="calendar-access">
        <p>${reset?'This moves every record in Calendar Sessions, Classes & Sections and Calendar Setup to Notion’s Trash, across all academic years. It also clears local calendar changes and starts a blank demo with automatic sync.':'Your calendar setup, classes, drafts and published events will sync automatically, including changes in this demo.'}</p>
        <div class="form-field"><label for="calendar-pass">Calendar password</label><input type="password" id="calendar-pass" minlength="20" required autocomplete="current-password"></div>
        <p role="alert"></p><div class="row-actions"><button type="button" class="btn secondary" data-action="close">Cancel</button><button type="submit" class="btn ${reset?'danger':'primary'}">${reset?'Clear Notion & reset':'Connect'}</button></div></form>`);
      document.querySelector('#calendar-access').onsubmit=async e=>{
        e.preventDefault();
        if(busy||!admin()||calendarIsPreview())return;
        const form=e.currentTarget,button=form.querySelector('[type=submit]'),message=form.querySelector('[role=alert]');
        const auth='Bearer '+form.querySelector('input').value;
        busy=true;
        button.disabled=true;
        message.textContent=reset?'Clearing calendar records…':'Connecting…';
        try{
          if(reset){resetting=true;clearTimeout(timer)}
          let result;
          for(;;){
            const r=await fetch(endpoint+(reset?'/reset':'/login'),{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(reset?{confirm:'reset-all-calendar-records'}:{})});
            if(!r.ok)throw Error(String(r.status));
            result=await r.json();
            if(!reset||r.status!==202)break;
            localStorage.setItem('suhi-reset-active','1');
            message.textContent=result.remaining+' records remaining…';
          }
          if(!result.session)throw Error();
          session=result.session;
          sessionStorage.setItem(sessionKey,session);
          if(reset){
            localStorage.removeItem(pending);
            localStorage.removeItem('suhi-reset-active');sessionStorage.removeItem('suhi-notion-saved');
            localStorage.setItem('suhi-calendar-reset',String(Date.now()));
            for(const key of ['suhi-scheduler-manual-v2','suhi-calendar-setup-manual-v2']){
              sessionStorage.removeItem(key);
              sessionStorage.removeItem('demo:'+key);
            }
            sessionStorage.removeItem('demo:suhi-demo');
            sessionStorage.setItem('suhi-calendar-demo','on');
            location.replace(location.pathname+'?page=overview');
            return;
          }
          closeModal();
          render();
          if(schoolSetup.calendarConfigured)window.queueCalendarSync();
          else await refresh();
          toast('Notion connected. Automatic sync is on.');
        }catch(err){
          if(reset&&!['401','404','503'].includes(err.message))localStorage.setItem('suhi-reset-active','1');
          resetting=!!localStorage.getItem('suhi-reset-active');
          message.textContent=err.message==='401'?'Incorrect calendar password.':err.message==='404'?'Update the Cloudflare Worker to enable this action.':reset?'Reset incomplete. Some records may be in Trash. Retry to finish.':'Could not connect. Check Notion access.';
          if(!form.isConnected)toast(message.textContent);
        }finally{busy=false;button.disabled=false}
      };
    };
    document.addEventListener('click',e=>{
      if(!e.target.closest('[data-calendar-connect]'))return;
      if(resetting)return window.openCalendarAccess(true);
      if(session)return refresh();
      window.openCalendarAccess(false);
    });
    window.addEventListener('storage',e=>{
      if(e.key==='suhi-calendar-reset'&&e.newValue){
        resetting=true;
        clearTimeout(timer);
        toast('Calendar reset in another tab. Close this tab and use the new demo.');
      }
    });
    window.addEventListener('pageshow',()=>{if(session&&!localStorage.getItem(pending))refresh()});
  }
  function snapshot() {
    const {academicYear:year,yearStart:start,yearEnd:end} = schoolSetup;
    const classes = schoolSetup.classes.map(c => ({
      name:c.name, sections:c.sections.split(',').map(x=>x.trim()).filter(Boolean),
      start:c.custom?c.start:start, end:c.custom?c.end:end
    }));
    const sessions = [...scSlots,...scEvents].map(s => {
      const students = s.studentIds ? scRows(s) : [];
      const grades = new Set(students.map(x=>String(x.grade)));
      return {
        id:s.id, title:s.title || 'Screening '+s.screening, screening:s.screening || null,
        date:s.date, start:s.start, end:s.end, kiosk:s.kiosk || '', status:s.status,
        classes:classes.filter(c=>grades.has(c.name.replace(/^(grade|class)\s*/i,''))).map(c=>c.name),
        sections:[...new Set(students.map(x=>String(x.grade)+x.section))]
      };
    });
    return JSON.stringify({year,start,end,classes,sessions});
  }
  function showStatus(){
    const label=document.querySelector('[data-sync-label]');
    if(cloud&&label)label.textContent=window.calendarSyncStatus();
  }
  async function send() {
    const body = localStorage.getItem(pending);
    if (resetting || (cloud && !session) || !body || busy || calendarIsPreview() || !admin()) return;
    busy = true;
    try {
      const response = await fetch(endpoint,{method:'POST',headers:{...headers(),'Content-Type':'application/json'},body});
      if(response.status===401&&cloud){session=null;sessionStorage.removeItem(sessionKey);render();toast('Reconnect Notion to resume sync.');return}
      if(response.status !== 204) throw Error();
      if(localStorage.getItem(pending) === body) localStorage.removeItem(pending);
      if(cloud)sessionStorage.setItem('suhi-notion-saved','yes');
      if(warned) toast('Calendar synced to Notion.');
      warned = false;
    } catch {
      if(!warned) toast('Saved locally. Notion sync is pending and will retry automatically.');
      warned = true;
    } finally {
      busy = false;showStatus();
      if(localStorage.getItem(pending)) schedule(warned ? 30000 : 500);
    }
  }
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(send,delay);
  }
  window.queueCalendarSync = () => {
    if(resetting || calendarIsPreview() || !admin() || !schoolSetup.calendarConfigured) return;
    try { localStorage.setItem(pending,snapshot()); showStatus();schedule(600); if(cloud&&!session)setTimeout(()=>toast("Saved locally. Connect Notion on Overview to sync."),800); }
    catch { toast('Calendar saved locally. Unable to queue Notion sync.'); }
  };
  window.addEventListener('pageshow',showStatus);
  window.addEventListener('online',send);
  window.addEventListener('pageshow',send);
  if(!cloud && !localStorage.getItem(pending)) window.queueCalendarSync();
})();
