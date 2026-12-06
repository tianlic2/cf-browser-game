// Reserved browser accelerators (notably Ctrl+W) need Keyboard Lock in API fullscreen.
// Escape is deliberately excluded so the browser's exit route remains available.
export const LOCKED_GAME_CODES=['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','KeyG','KeyB','KeyQ','KeyV','KeyX','KeyC','KeyZ',
  'Digit0','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Tab','Space'];
export function createFullscreenKeyboardGuard(doc,nav) {
  const supported=typeof nav.keyboard?.lock==='function';
  const applicable=/Windows/i.test(nav.userAgent||'')&&/(?:Edg|Chrome)\//.test(nav.userAgent||'');
  let active=false,reason='',pending=null,requested=false,generation=0,detail='';
  function release(){generation++;try{nav.keyboard?.unlock();}catch{}active=false;}
  async function run() {
    requested=true;const ticket=generation;
    try{
      if(!doc.fullscreenElement){
        if(!doc.fullscreenEnabled || !nav.userActivation?.isActive){reason=reason||'windowed';return false;}
        await doc.documentElement.requestFullscreen();
      }
      if(ticket!==generation)return false;
      await nav.keyboard.lock(LOCKED_GAME_CODES);
      if(ticket!==generation||!doc.fullscreenElement){release();return false;}
      active=true;reason='';detail='';return true;
    }catch(error){reason='denied';detail=String(error?.message||error);release();return false;}
  }
  function prepare() {
    if(!applicable||!supported)return null;
    if(active&&doc.fullscreenElement)return null;
    if(!pending)pending=run().finally(()=>{pending=null;});
    return pending;
  }
  const changed=()=>{if(!doc.fullscreenElement)release();};
  doc.addEventListener('fullscreenchange',changed);
  return {prepare,release,status:()=>({supported,applicable,active,reason,requested,detail}),dispose:()=>{release();doc.removeEventListener('fullscreenchange',changed);}};
}
