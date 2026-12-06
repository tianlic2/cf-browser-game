// Ctrl is also crouch/descent: bound gameplay keys must not become browser commands.
const BOUND_CODES=new Set(['KeyW','KeyA','KeyS','KeyD','KeyR','KeyF','KeyG','KeyB','KeyQ','KeyV','KeyX','KeyC','KeyZ',
  'Digit0','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9',
  'Equal','Minus','NumpadAdd','NumpadSubtract','Tab','Space']);
export function isEditingTarget(target) {
  return !!target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
}
export function shouldBlockBrowserShortcut(event,active,typing=false) {
  return !!(active && !typing && !event.isComposing && event.ctrlKey && !event.altKey && !event.metaKey &&
    BOUND_CODES.has(event.code) && !isEditingTarget(event.target));
}
export function installBrowserShortcutGuard(target,isActive,isTyping=()=>false) {
  let prevented=0,lastCode='',controlHeld=false,closePrevented=0;
  const handle=event=>{if(event.code==='ControlLeft'||event.code==='ControlRight')controlHeld=true;if(shouldBlockBrowserShortcut(event,isActive(),isTyping())){
    event.preventDefault();prevented++;lastCode=event.code;
    // Keep propagation: the normal movement/crouch/weapon handlers still own input.
  }};
  target.addEventListener('keydown',handle,{capture:true,passive:false});
  const up=event=>{if(event.code==='ControlLeft'||event.code==='ControlRight')controlHeld=false;};
  const blur=()=>{controlHeld=false;};
  // Fallback for windowed browsers that reserve Ctrl+W before dispatching W.
  // Only guard an active Ctrl gameplay chord, not normal tab closing or navigation.
  const leave=event=>{if(controlHeld&&isActive()&&!isTyping()){
    event.preventDefault();event.returnValue='';closePrevented++;
  }};
  target.addEventListener('keyup',up,true);target.addEventListener('blur',blur);
  target.addEventListener('beforeunload',leave);
  return {stats:()=>({prevented,lastCode,closePrevented}),dispose:()=>{
    target.removeEventListener('keydown',handle,true);target.removeEventListener('keyup',up,true);
    target.removeEventListener('blur',blur);target.removeEventListener('beforeunload',leave);
  }};
}
