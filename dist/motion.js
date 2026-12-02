/* Animate navigation, not every data refresh. No motion is required to use the app. */
(()=>{
 const app=document.querySelector('#app');
 if(!app||typeof MutationObserver==='undefined')return;
 let previous='';
 function enhance(){
  const gated=typeof entryGate==='function'&&entryGate();
  const route=gated?`entry:${entry.verified?'setup-'+entry.step:entry.screen}`:`workspace:${typeof ftueActive==='function'&&ftueActive()?'empty':'populated'}:${state.page}`;
  if(route===previous)return;
  previous=route;
  const container=app.querySelector('.content,.orientation-content,.auth-card');
  if(container)container.classList.add('motion-enter');
 }
 new MutationObserver(enhance).observe(app,{childList:true});
 enhance();
})();
