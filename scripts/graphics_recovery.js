const ONCE='cf.graphicsRecoveryOnce',REPORT='cf.lastGraphicsFailure';
export function consumeGraphicsRecovery(storage) {
  try {const active=storage.getItem(ONCE)==='1';if(active)storage.removeItem(ONCE);return active;}catch{return false;}
}
// A lost native GL context invalidates raw timer queries as well as framebuffers.
// Stop all GPU work and offer a controlled reload instead of reusing stale handles.
export function installGraphicsRecovery({canvas,onLost,diagnostics,storage,reload=()=>location.reload()}) {
  let lost=false,restored=false,losses=0,panel;
  const save=()=>{try{storage.setItem(REPORT,JSON.stringify({time:new Date().toISOString(),lost,restored,losses,...diagnostics()}));}catch{/* Storage can be disabled. */}};
  function show() {
    if(!panel){
      panel=document.createElement('section');panel.id='graphicsRecovery';panel.className='graphics-recovery';
      panel.setAttribute('role','alertdialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','graphicsRecoveryTitle');
      panel.innerHTML='<div><span>图形恢复</span><h2 id="graphicsRecoveryTitle">图形设备连接已中断</h2><p role="status"></p><button type="button">以兼容画质重新载入</button><small>本次降低渲染分辨率并关闭光追。你的背包与常规画质偏好会保留。</small></div>';
      panel.addEventListener('keydown',event=>{event.stopPropagation();if(event.code==='Tab'){event.preventDefault();panel.querySelector('button').focus();}});
      panel.querySelector('button').onclick=()=>{try{storage.setItem(ONCE,'1');}catch{}reload();};
      document.body.appendChild(panel);
    }
    panel.querySelector('p').textContent=restored?'图形设备已恢复。重新载入以安全重建地图和渲染资源。':'游戏已暂停。请等待图形设备恢复，或重新载入游戏。';
    panel.querySelector('button').focus();
  }
  function onLoss(event) {event.preventDefault();if(lost)return;lost=true;losses++;save();try{onLost();}finally{show();}}
  function onRestore() {if(!lost)return;restored=true;save();show();}
  canvas.addEventListener('webglcontextlost',onLoss,false);
  canvas.addEventListener('webglcontextrestored',onRestore,false);
  return {blocked:()=>lost,status:()=>({lost,restored,losses}),dispose:()=>{canvas.removeEventListener('webglcontextlost',onLoss);canvas.removeEventListener('webglcontextrestored',onRestore);panel?.remove();}};
}
