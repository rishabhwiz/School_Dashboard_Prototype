// The Notion token stays on the server.
(() => {
  if(calendarDemo)return;
  const cloud=location.origin==='https://rishabhwiz.github.io';
  const endpoint=cloud?'https://4suhi-calendar-api.rishabh-saxena.workers.dev/api/calendar':'/api/calendar';
  let password='', remote=[];
  const headers=()=>cloud?{Authorization:'Bearer '+password}:{};
  if (!cloud && (!['localhost','127.0.0.1'].includes(location.hostname) || location.port !== '4173')) return;
  const pending = cloud?'suhi-cloud-calendar-v1':'suhi-calendar-export-v1';
  if(cloud){
    window.calendarConnection=()=>admin()&&!calendarIsPreview()
      ? '<button class="btn soft" data-calendar-connect>'+ (password?'Refresh from Notion':'Connect Notion')+'</button>' : '';
    window.cloudCalendarRows=()=>admin()&&!calendarIsPreview()&&password
      ? remote.filter(s=>![...scSlots,...scEvents].some(x=>x.id===s.id)) : [];
    window.cloudUpcoming=()=>window.cloudCalendarRows().filter(s=>s.date>=scToday());
    document.addEventListener('click',e=>{
      if(!e.target.closest('[data-calendar-connect]')||!admin()||calendarIsPreview())return;
      if(password)return loadCalendar();
      modal('Connect Notion','<form id="calendar-access"><label>Calendar password<input type="password" required minlength="20" autocomplete="current-password"></label><p>Use your calendar password. Keep your Notion token in Cloudflare.</p><button class="btn primary">Connect</button></form>','');
    });
    document.addEventListener('submit',e=>{
      if(e.target.id!=='calendar-access')return;
      e.preventDefault();
      password=e.target.querySelector('input').value;
      closeModal();
      loadCalendar();
    });
    async function loadCalendar(){
      try{
        const response=await fetch(endpoint,{headers:headers()});
        if(!response.ok)throw Error(response.status);
        const data=await response.json();
        if(calendarIsPreview()||!admin())return;
        if(data){
          remote=data.sessions;
          if(!localStorage.getItem(pending) && !calendarPopulatedEditing){
            const {sessions,...setup}=data;
            Object.assign(schoolSetup,setup,{calendarConfigured:true});
            sc.selection.clear();
            sc.planPage=1;
            sessionStorage.removeItem('suhi-calendar-setup-manual-v2');
            calendarPopulatedDraft=null;
          }
        }
        render();
        toast('Connected to Notion.');
        if(localStorage.getItem(pending))schedule(100);
        else if(!data)window.queueCalendarSync();
      }catch(error){
        password='';
        render();
        toast(error.message==='401'?'Incorrect calendar password.':'Could not connect. Check the Worker and Notion permissions.');
      }
    }
  }
  let busy = false, timer, warned = false;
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
  async function send() {
    const body = localStorage.getItem(pending);
    if ((cloud && !password) || !body || busy || calendarIsPreview() || !admin()) return;
    busy = true;
    try {
      const response = await fetch(endpoint,{method:'POST',headers:{...headers(),'Content-Type':'application/json'},body});
      if(response.status !== 204) throw Error();
      if(localStorage.getItem(pending) === body) localStorage.removeItem(pending);
      if(warned) toast('Calendar synced to Notion.');
      warned = false;
    } catch {
      if(!warned) toast('Saved locally. Notion sync is pending and will retry automatically.');
      warned = true;
    } finally {
      busy = false;
      if(localStorage.getItem(pending)) schedule(warned ? 30000 : 500);
    }
  }
  function schedule(delay) {
    clearTimeout(timer);
    timer = setTimeout(send,delay);
  }
  window.queueCalendarSync = () => {
    if(calendarIsPreview() || !admin() || !schoolSetup.calendarConfigured) return;
    try { localStorage.setItem(pending,snapshot()); schedule(600); if(cloud&&!password)setTimeout(()=>toast("Saved locally. Connect Notion on Overview to sync."),800); }
    catch { toast('Calendar saved locally. Unable to queue Notion sync.'); }
  };
  window.addEventListener('online',send);
  window.addEventListener('pageshow',send);
  if(!cloud && !localStorage.getItem(pending)) window.queueCalendarSync();
})();
