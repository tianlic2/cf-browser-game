// Interface only. Existing controllers own the match, inventory and loading progress.
(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const paths = {
    play: 'M3 5l9-3 9 3v7l-9 10-9-10z M8 10l4-3 4 3 M8 14l4-3 4 3',
    storage:'M3 7h18v13H3z M8 7V4h8v3 M3 12h18 M7 10v5 M17 10v5',
    manual:'M4 3h12l4 4v14H4z M15 3v5h5 M8 12h8 M8 16h6',
    arsenal:'M2 8h9l2-2h4v2h5v3h-8l2 5-3 1-2-5H8l-2 6H3l1-7H2z M6 5h4',
    rank:'M2 4l10 5 10-5v4l-10 5L2 8z M2 12l10 5 10-5v3l-10 6-10-6z',
    edit:'M5 14L17 2l4 4-12 12-5 1z M14 5l4 4 M13 21h9',
    group:'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 20v-2c0-5 16-5 16 0v2 M17 5q5 3 0 6 M19 14q4 1 3 6',
    chat:'M3 4h18v13H10l-5 4v-4H3z M7 9h10 M7 12h6',
    target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 1v6 M12 17v6 M1 12h6 M17 12h6 M11 12h2',
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v7l4 2',
    map:'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2z M9 3v16 M15 5v16',
    pack:'M5 8l3-3h8l3 3v13H5z M3 12v7 M21 12v7 M8 19v-5h8v5 M8 10h8 M10 4V2h4v2',
    arrow:'M9 5l7 7-7 7', close:'M5 5l14 14 M19 5L5 19',
    intel:'M12 2l10 10-10 10L2 12z M12 10v6 M12 7v1',
    tdm:'M3 3l4 1 13 13-3 3L4 7z M15 21l6-6 M19 19l3 3 M5 19l-3 3 M3 15l6 6 M4 17l5-5 M7 20l5-5 M13 8l4-4 4-1-1 4-4 4',
  };
  for (const node of document.querySelectorAll('[data-symbol],#lobbyTabs [data-tab]')) {
    const path = paths[node.dataset.symbol || node.dataset.tab];
    if (path) node.insertAdjacentHTML('afterbegin',
      '<svg class="ops-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>');
  }
  const menu = el('menu');
  const text = (id,value) => { if (el(id).textContent !== value) el(id).textContent = value; };
  function watch(node, fn, options = {childList:true}) {
    new MutationObserver(fn).observe(node, options);
    fn();
  }
  function syncMode() {
    text('opsPopulation',el('classicRoomPopulation').textContent);
    for (const b of el('mlDiff').children) b.setAttribute('aria-pressed',String(b.classList.contains('active')));
  }
  watch(el('classicRoomPopulation'),syncMode);
  watch(el('mlDiff'),syncMode,{subtree:true,childList:true,attributes:true,attributeFilter:['class']});
  const loading = el('mapLoadScreen');
  watch(loading,()=>{
    if(loading.classList.contains('hidden')) return;
    for (const dialog of menu.querySelectorAll('dialog[open]')) dialog.close();
    const demolition=loading.dataset.map==='quarter',canal=loading.dataset.map==='canal';
    text('opsMapKicker', demolition?'BLACK TOWN':canal?'MISTY CANALS':'FROSTFALL PALACE');
    if (loading.classList.contains('is-error')) el('mapLoadRetry').focus({preventScroll:true});
    text('opsBrief', [el('lobbyMode').textContent,el('lobbyGoal').textContent,el('lobbyTime').textContent]
      .join('　 /　 '));
    text('opsTip',demolition?(document.documentElement.classList.contains('is-touch')?'按住手形键':'按住 E')+' 安装或拆除装置。持包者阵亡后，靠近装置即可拾取。':canal?'水巷不可涉水。沿岸小巷可以转向另外两座桥，注意木桥上的脚步声。':'穿过钟楼下方的沉水石窟，在岔路口向西走，可经秘库绕到地宫侧翼。');
  },{attributes:true,attributeFilter:['class','data-map']});
  // Keep the lobby out of the tab order while another screen owns the page.
  const syncFocus = () => {
    menu.inert = !el('nicknameGate').classList.contains('hidden') ||
      !loading.classList.contains('hidden') || !!document.querySelector('#bootScreen:not(.is-complete)');
  };
  watch(loading,syncFocus,{attributes:true,attributeFilter:['class']});
  const count=()=>text('opsCount',el('nicknameInput').value.length+' / 16');
  el('nicknameInput').addEventListener('input',count);
  watch(el('nicknameGate'),()=>{
    count();
    syncFocus();
  },{attributes:true,attributeFilter:['class']});
  const roster = el('opsRoster');
  el('opsMembers').onclick=()=>roster.showModal();
  el('opsChat').onclick=()=>{roster.showModal();el('roomChatInput').focus();};
  el('opsLoadout').onclick=()=>menu.querySelector('[data-tab="storage"]').click();
  for (const dialog of [roster]) {
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('click',event=>{
      if(event.target!==dialog) return;
      const r=dialog.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
    });
    dialog.addEventListener('keydown',event=>event.stopPropagation());
  }
})();
