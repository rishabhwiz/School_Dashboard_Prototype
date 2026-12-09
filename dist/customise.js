/* Personal dashboard layout; saved locally in this browser. */
const dashboardBlocks=[
 ['welcome','Welcome & kiosk sync','School greeting and latest kiosk sync status.'],
 ['filters','Programme filters','Time period, grade, section and gender filters.'],
 ['journey','Understand the journey','Registration and the stages of your screening programme.'],
 ['enrolled','Enrolled','Children enrolled and allotted school seats.'],
 ['consented','Consented','Parent consent progress for enrolled children.'],
 ['registered','Registered','Registration progress across your school.'],
 ['calendar','Calendar','Upcoming screenings and school events.'],
 ['screening','Screening progress','Status across each screening stage.'],
 ['readiness','Class readiness','Readiness by class and section.'],
 ['licences','Licence utilization','School-wide licence usage.'],
 ['attention','Attention needed','Follow-up tasks requiring action.'],
 ['learning','Learning corner','Guides and resources for your team.'],
 ['faq','Frequently asked questions','Answers for common school tasks.'],
 ['wellbeing','Wellbeing banner','A reminder of your programme goals.'],
 ['activity','Recent activity','Latest changes across your workspace.'],
 ['notices','School notices','Important updates from your school.']
];
const defaultDashboardLayout=()=>dashboardBlocks.map(([id])=>({id,visible:true}));
let dashboardLayout=defaultDashboardLayout();
try{const stored=JSON.parse(localStorage.getItem('suhi-dashboard-layout-v2'));if(Array.isArray(stored)){const ids=new Set();dashboardLayout=stored.filter(x=>dashboardBlocks.some(b=>b[0]===x.id)&&!ids.has(x.id)&&ids.add(x.id)).map(x=>({id:x.id,visible:x.visible!==false}));dashboardBlocks.forEach(([id])=>{if(!ids.has(id))dashboardLayout.push({id,visible:true})})}}catch{}
let layoutDraft=null,layoutDrag=null;
function customiseRows(){return layoutDraft.map(({id,visible},index)=>{const [,title,description]=dashboardBlocks.find(b=>b[0]===id);return `<article class="layout-choice" draggable="true" data-layout-id="${id}"><div><input type="checkbox" data-layout-toggle="${id}" aria-label="Show ${title}" ${visible?'checked':''}><span aria-hidden="true">✧</span><button class="layout-grip" data-layout-move="${id}" aria-label="Move ${title} ${index?'up':'down'}" title="Drag to reorder, or click to move ${index?'up':'down'}">⠿</button></div><strong>${title}</strong><small>${description}</small></article>`}).join('')}
function updateLayoutCount(){const count=layoutDraft.filter(x=>x.visible).length;document.querySelector('#layout-count').textContent=`${count} of ${dashboardBlocks.length} selected`;const all=document.querySelector('#layout-all');all.checked=count===dashboardBlocks.length;all.indeterminate=count>0&&count<dashboardBlocks.length}
function openDashboardCustomise(){layoutDraft=dashboardLayout.map(x=>({...x}));modal('Customise this page',`<div class="layout-body"><p>Drag the blocks into the order you want. Your dashboard changes as you arrange them.</p><label class="layout-all"><input id="layout-all" type="checkbox"><strong>All sections</strong><span id="layout-count"></span></label><div class="layout-hint"><span>Tick a block to show it on your dashboard.</span><button data-layout-action="reset">Reset layout</button></div><div class="layout-choices">${customiseRows()}</div><p class="layout-sr" role="status" id="layout-status"></p></div>`,`<button class="btn" data-layout-action="cancel">Cancel</button><button class="btn primary" data-layout-action="save">Save layout</button>`,true);document.querySelector('.modal').classList.add('layout-modal');updateLayoutCount()}
const dashboardOriginalChildren=new WeakMap();
function applyDashboardLayout(layout=layoutDraft||dashboardLayout){
 if(entryGate()||state.page!=='overview')return;
 const content=document.querySelector('.content');if(!content)return;
 const headings=[...content.querySelectorAll('section.panel')];
 const byHeading=text=>headings.find(n=>n.querySelector('h2')?.textContent.includes(text));
 const cards=[...content.querySelectorAll('.metrics>.metric-card')];
 const nodes={welcome:content.querySelector('.dashboard-welcome'),filters:content.querySelector('.filters'),journey:content.querySelector('.journey-overview'),enrolled:cards.find(n=>n.dataset.dashboardBlock==='enrolled')||cards[0],consented:cards.find(n=>n.dataset.dashboardBlock==='consented')||cards[1],registered:cards.find(n=>n.dataset.dashboardBlock==='registered')||cards[2],calendar:content.querySelector('.calendar-priority'),screening:byHeading('Screening progress'),readiness:byHeading('readiness'),licences:byHeading('Licence utilization'),attention:content.querySelector('.attention-panel'),learning:content.querySelector('.learning-corner'),wellbeing:content.querySelector('.wellbeing-banner')};
 const parents=new Set();
 for(const [id,node]of Object.entries(nodes)){if(!node)continue;node.dataset.dashboardBlock=id;parents.add(node.parentElement);node.hidden=layout.find(x=>x.id===id)?.visible===false}
 // Keep the original column wrappers, widths, headings and uncustomised content.
 // Reorder only the existing block slots inside each original container.
 for(const parent of parents){
  if(!dashboardOriginalChildren.has(parent))dashboardOriginalChildren.set(parent,[...parent.children]);
  const original=dashboardOriginalChildren.get(parent);
  const siblings=layout.map(x=>nodes[x.id]).filter(n=>n&&n.parentElement===parent);
  const reordered=layout.map(x=>x.id).join(',')!==dashboardBlocks.map(x=>x[0]).join(',');
  let index=0;
  const desired=reordered?original.map(n=>n.dataset.dashboardBlock?siblings[index++]:n):original;
  desired.forEach((node,i)=>{if(parent.children[i]!==node)parent.insertBefore(node,parent.children[i]||null)});
 }
}
let sidebarCompact=false;
try{sidebarCompact=localStorage.getItem('suhi-sidebar-compact')==='true'}catch{}
function installSidebarToggle(){const sidebar=document.querySelector('.sidebar');if(!sidebar)return;sidebar.id='workspace-sidebar';document.body.classList.toggle('sidebar-compact',sidebarCompact);sidebar.querySelectorAll('.navitem').forEach(button=>{const label=[...button.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim();if(label){button.setAttribute('aria-label',label);button.title=label;[...button.childNodes].filter(n=>n.nodeType===3&&n.textContent.trim()).forEach(n=>{const span=document.createElement('span');span.className='navitem-label';span.textContent=n.textContent;n.replaceWith(span)})}});const support=sidebar.querySelector('[data-action="support"]');if(support){support.title='Contact Wellwiz';support.setAttribute('aria-label','Contact Wellwiz')}const profile=sidebar.querySelector('.profile');if(profile){profile.title='Profile and preferences';profile.setAttribute('aria-label','Profile and preferences')}const toggle=document.createElement('button');toggle.className='sidebar-toggle';toggle.dataset.sidebarToggle='true';const brand=sidebar.querySelector('.brand-official');const header=document.createElement('div');header.className='sidebar-brand-row';brand.before(header);header.append(brand,toggle);updateSidebarToggle();}
function updateSidebarToggle(){const button=document.querySelector('.sidebar-toggle');if(!button)return;const mobile=window.matchMedia('(max-width:760px)').matches;const label=mobile?'Close navigation':sidebarCompact?'Expand sidebar':'Collapse sidebar';button.setAttribute('aria-label',label);button.title=label;button.setAttribute('aria-expanded',String(mobile||!sidebarCompact));button.setAttribute('aria-controls','workspace-sidebar');button.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m${sidebarCompact&&!mobile?'4  -11 3 3-3 3':'7 -11-3 3 3 3'}"/></svg><span>${label}</span>`;}
document.addEventListener('click',e=>{if(!e.target.closest('[data-sidebar-toggle]'))return;if(window.matchMedia('(max-width:760px)').matches){document.querySelector('.sidebar').classList.remove('open');document.querySelector('.mobile-menu')?.focus();return}sidebarCompact=!sidebarCompact;try{localStorage.setItem('suhi-sidebar-compact',String(sidebarCompact))}catch{}document.body.classList.toggle('sidebar-compact',sidebarCompact);updateSidebarToggle()});
window.addEventListener('resize',updateSidebarToggle);
function installDashboardNavigation(){if(entryGate())return;installSidebarToggle();const top=document.querySelector('.topbar');if(!top)return;top.classList.add('workspace-topbar');top.querySelector('.school-header-brand').innerHTML=`<span class="workspace-school-name">${esc(schoolProfile().name)}</span>`;top.querySelector('.top-actions').innerHTML=`${typeof ftueActive==='function'&&ftueActive()?'<button class="btn soft" data-ftue="exit">Exit FTUE</button>':btn('Preview FTUE','preview-ftue','soft')}${restartPrototypeButton()}<button class="btn workspace-language" data-layout-action="language" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 6.5c4 2 10 2 14 0M5 17.5c4-2 10-2 14 0"/></svg> English ${icon('down')}</button><button class="iconbutton" data-action="notifications" aria-label="View notifications">${icon('bell')}</button>${state.page==='overview'?'<button class="btn soft" data-layout-action="open">'+icon('settings')+'Customise this page</button>':''}`;applyDashboardLayout()}
const dashboardBaseRender=render;
render=function(){dashboardBaseRender();installDashboardNavigation()};
const dashboardBaseCloseModal=closeModal;
closeModal=function(){if(layoutDraft){layoutDraft=null;applyDashboardLayout(dashboardLayout)}dashboardBaseCloseModal()};
function refreshLayoutDraft(){document.querySelector('.layout-choices').innerHTML=customiseRows();updateLayoutCount();applyDashboardLayout();document.querySelector('#layout-status').textContent='Dashboard preview updated.'}
document.addEventListener('click',e=>{const action=e.target.closest('[data-layout-action]')?.dataset.layoutAction;if(action==='open')openDashboardCustomise();if(action==='cancel')closeModal();if(action==='reset'){layoutDraft=defaultDashboardLayout();refreshLayoutDraft()}if(action==='save'){try{localStorage.setItem('suhi-dashboard-layout-v2',JSON.stringify(layoutDraft));dashboardLayout=layoutDraft.map(x=>({...x}));layoutDraft=null;closeModal();toast('Dashboard layout saved.')}catch{toast('Your browser could not save the layout. Please try again.')}}if(action==='language')modal('Display language','<p>English is the available display language for this workspace.</p>',btn('Done','close','primary'));const move=e.target.closest('[data-layout-move]');if(move&&layoutDraft){const i=layoutDraft.findIndex(x=>x.id===move.dataset.layoutMove),to=i?i-1:1;[layoutDraft[i],layoutDraft[to]]=[layoutDraft[to],layoutDraft[i]];refreshLayoutDraft();document.querySelector(`[data-layout-move="${move.dataset.layoutMove}"]`)?.focus()}});
document.addEventListener('change',e=>{if(!layoutDraft)return;if(e.target.id==='layout-all')layoutDraft.forEach(x=>x.visible=e.target.checked);else if(e.target.dataset.layoutToggle)layoutDraft.find(x=>x.id===e.target.dataset.layoutToggle).visible=e.target.checked;else return;updateLayoutCount();document.querySelectorAll('[data-layout-toggle]').forEach(n=>n.checked=layoutDraft.find(x=>x.id===n.dataset.layoutToggle).visible);applyDashboardLayout()});
document.addEventListener('dragstart',e=>{const tile=e.target.closest('[data-layout-id]');if(!tile)return;layoutDrag=tile.dataset.layoutId;e.dataTransfer.setData('text/plain',layoutDrag);e.dataTransfer.effectAllowed='move'});
document.addEventListener('dragover',e=>{if(layoutDrag&&e.target.closest('[data-layout-id]')){e.preventDefault();e.dataTransfer.dropEffect='move'}});
document.addEventListener('drop',e=>{const tile=e.target.closest('[data-layout-id]');if(!tile||!layoutDrag||!layoutDraft)return;e.preventDefault();const from=layoutDraft.findIndex(x=>x.id===layoutDrag),to=layoutDraft.findIndex(x=>x.id===tile.dataset.layoutId);layoutDraft.splice(to,0,layoutDraft.splice(from,1)[0]);layoutDrag=null;refreshLayoutDraft()});
document.addEventListener('dragend',()=>layoutDrag=null);
installDashboardNavigation();
