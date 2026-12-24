// Touch-only presentation. Input remains in CSS pixels even during resolution changes.
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const icons={
  menu:'M5 7h22M5 16h22M5 25h22',
  bag:'M12 7V4h8v3M7 28V12q0-5 5-5h8q5 0 5 5v16zM7 16h18M11 20h10M4 17v8m24-8v8',
  fire:'M5 23l13-13q5-5 10-5-1 6-5 10L10 28zM16 12l5 5M8 20l5 5M4 15l7-7m6 20 7-7',
  aim:'M5 16a11 11 0 1 0 22 0 11 11 0 1 0-22 0M2 16h8m12 0h8M16 2v8m0 12v8M15 16h2',
  jump:'M16 6a2.4 2.4 0 1 0 4.8 0 2.4 2.4 0 1 0-4.8 0M25 3l-3 7-7 2-3 7 9-1 3 7M14 12l-6-1-4 5m8 3-2 6-6 3',
  duck:'M17 6a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0M15 11l-6 8 10 2 3 7h5m-12-17 4 5 9-3M12 22l-3 5H3',
  reload:'M6 18A11 11 0 0 1 25 9l1 3m-1-7 1 7-7-1M26 16a11 11 0 0 1-19 7l-1-3m1 7-1-7 7 1M14 18l2-8h3l-2 9z',
  drop:'M6 20v7h20v-7M16 4v16m-6-6 6 6 6-6',
  flight:'M16 3 3 25l13-6 13 6zM16 19v9',
  cover:'M5 8l11-5 11 5v9q0 6-11 12Q5 23 5 17zM16 4v24',
  cage:'M4 9l12-6 12 6v14l-12 6-12-6zM4 9l12 6 12-6M16 15v14M10 12v14m12-14v14',
  primary:'M2 13h8l2-2h12l1 2h6v2h-7l-1 2h-5l2 5h-3l-3-5h-2l-2 5H8l1-6-7 3zM14 10V8h5v2',
  secondary:'M4 10h24v5H13l-3 8H5l3-9H4zM13 18h5l1-3',
  knife:'M4 22 19 7l10-3-3 8-15 15M6 16l10 10M4 27l6-6',
  nade:'M12 11V6h8v5M13 4h9l6 8M8 19a8 9 0 1 0 16 0 8 9 0 1 0-16 0M8 19h16m-8-8v16',
  use:'M10 17V8a2 2 0 1 1 4 0v7-9a2 2 0 1 1 4 0v9-6a2 2 0 1 1 4 0v8-4a2 2 0 1 1 4 0v8l-4 7H12L4 18q0-5 6 0Z',
  next:'M6 6v20l15-10zM25 6v20',score:'M5 14v12m7-20v20m7-15v15m7-18v18',
  stick:'M8 16l8-7 8 7m-16 7 8-7 8 7'
};
const svg=name=>'<svg aria-hidden="true" viewBox="0 0 32 32"><path d="'+icons[name]+'"/></svg>';
// x/y are the centre of each pad in the safe area. Size is at 768 logical pixels.
const tablet={
  stick:['移动',.145,.739,152],left:['左侧开火',.102,.451,79],fire:['开火并转向',.855,.65,98],
  jump:['跳跃',.953,.658,70],duck:['蹲下',.923,.803,70],reload:['换弹',.82,.815,70],
  aim:['瞄准',.921,.484,79],menu:['暂停菜单',.967,.054,50],bag:['背包',.907,.054,50],
  drop:['丢弃武器',.848,.054,48],score:['按住查看战绩',.264,.062,48],
  primary:['主武器',.402,.93,62],secondary:['副武器',.467,.93,62],
  knife:['近战',.532,.93,62],nade:['切换投掷物',.597,.93,62],
  cover:['按住预览掩体',.313,.815,52],flight:['飞行',.25,.815,52],cage:['按住预览禁闭笼',.376,.815,52],
  use:['长按操作装置',.679,.644,73],next:['下一位队友',.824,.748,70]
};
// Short landscape viewports need separate thumb arcs and a wider weapon rail.
const phone=Object.fromEntries(Object.entries({
  stick:[.151,.685,102],left:[.188,.358,54],fire:[.848,.565,71],
  aim:[.919,.337,54],jump:[.948,.566,49],duck:[.918,.755,49],reload:[.795,.774,48],
  menu:[.966,.073,42],bag:[.893,.073,42],drop:[.82,.073,42],score:[.188,.076,42],
  primary:[.39,.907,48],secondary:[.463,.907,48],knife:[.536,.907,48],nade:[.609,.907,48],
  flight:[.265,.716,42],cover:[.332,.716,42],cage:[.399,.716,42],use:[.685,.63,48],next:[.825,.677,52]
}).map(([id,values])=>[id,[tablet[id][0],...values]]));
const slots=['primary','secondary','knife','nade'];
const skillButtons=['flight','cover','cage'];
const defaultSettings={look:100,ads:80,gyro:85,size:100,opacity:76,layout:{}};
function loadSettings(key){
  const prefs={...defaultSettings,layout:{}};
  try{
    const stored=JSON.parse(localStorage.getItem(key));
    for(const id of ['look','ads','gyro','size','opacity']){
      if(Number.isFinite(stored?.[id]))prefs[id]=clamp(stored[id],...ranges[id]);
    }
    for(const [id,pos] of Object.entries(stored?.layout||{})){
      if(Object.hasOwn(tablet,id)&&Array.isArray(pos)&&pos.length===2&&pos.every(Number.isFinite))prefs.layout[id]=pos;
    }
  }catch{}
  return prefs;
}
const ranges={look:[25,220],ads:[20,200],gyro:[10,220],size:[80,125],opacity:[25,100]};
export function createTouchControls(game){
  const html=document.documentElement;
  html.classList.add('is-touch');
  document.querySelector('meta[name=viewport]').content+=', viewport-fit=cover';
  const css=document.createElement('link');
  css.rel='stylesheet';
  css.href=new URL('../styles/touch.css?v=undertow-f09ab51c66c5',import.meta.url);
  document.head.append(css);
  const pad=document.createElement('div');
  pad.id='touchPad';pad.hidden=true;
  pad.innerHTML='<div id="tcBounds"></div><div id="tcEditBar" hidden><b>拖动按键调整位置</b><button id="tcDefault">默认布局</button><button id="tcUndo">取消</button><button id="tcSave">保存</button></div>';
  document.body.append(pad);
  const bounds=$('tcBounds'),buttons={},points=new Map(),centres={};
  for(const [name,[title]] of Object.entries(tablet)){
    const b=document.createElement('button');
    b.type='button';b.tabIndex=-1;b.setAttribute('aria-label',title);b.dataset.control=name;
    b.className='tc-key'+(slots.includes(name)?' tc-slot':'');
    b.innerHTML=name==='stick'?'<i></i>'+svg('stick'):svg(name==='left'?'fire':name);
    bounds.append(b);buttons[name]=b;
  }
  bounds.append(buttons.menu);
  const tip=document.createElement('div');
  tip.id='tcRotate';tip.innerHTML='<b>请横屏游玩</b><span>旋转设备后继续</span>';document.body.append(tip);
  const close=document.createElement('button');
  close.type='button';close.id='tcCloseBag';close.textContent='返回战场';close.onclick=game.closeBag;
  document.querySelector('.bp-footer span:last-child').replaceWith(close);
  document.querySelector('.game-menu-tip').textContent='点击返回游戏继续对局';
  document.querySelector('#skillSettingToggle + p').textContent='开启后，使用左侧按键飞行、部署掩体和禁闭笼。';
  document.querySelector('.ops-keys').textContent='对局菜单可调整触控布局';
  const section=document.createElement('section');
  section.id='tcSettings';
  section.innerHTML='<h3>触控操作</h3>'+
    [['look','转向灵敏度'],['ads','开镜灵敏度'],['gyro','陀螺仪'],['size','按键大小'],['opacity','按键不透明度']].map(([id,text])=>
      '<label>'+text+'<input id="touch'+id[0].toUpperCase()+id.slice(1)+'" type="range" data-setting="'+id+'" min="'+ranges[id][0]+'" max="'+ranges[id][1]+'"><output></output></label>').join('')+
    '<div><button id="tcMotion">开启陀螺仪</button><button id="tcEdit">自定义布局</button></div>'+
    '<p id="tcGuide">左侧摇杆推到底快跑，右侧滑动转向。右开火键可同时拖动瞄准，左开火键可独立点射。长按柱形图查看战绩。</p>';
  $('gameMenuSettings').prepend(section);
  $('gameMenuSettingsOpen').querySelector('span').textContent='触控、画质与准心';
  const inputs=[...section.querySelectorAll('input')];
  let prefs,key,editing=false,previous,active=false,ads=false,alive=false,gyro=false;
  let viewW,viewH,insetX,insetY,stickRadius,lookGain,fireCount=0,previousSlot='',previousFlags=-1;
  const api={frame,reset,forward:0,strafe:0,focus:false,get moving(){return !!(api.forward||api.strafe);}};
  function persist(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}
  // Never strand the pause button under another control after an edit.
  function clearMenuSpace(id,x,y){
    const menu=centres.menu;
    const radius=(centres[id].size+menu.size)*.5+5;
    return Math.hypot(menu.x-x,menu.y-y)>=radius;
  }
  function place(id,x,y){
    const centre=centres[id],b=buttons[id],edge=centre.size/2+3;
    centre.x=clamp(x,edge,viewW-edge);centre.y=clamp(y,edge,viewH-edge);
    b.style.left=centre.x+'px';b.style.top=centre.y+'px';
  }
  function layout(){
    const small=Math.min(innerWidth,innerHeight)<600;
    const nextKey=small?'undertow.touch.phone.v1':'undertow.touch.tablet.v1';
    if(key!==nextKey){
      key=nextKey;prefs=loadSettings(key);
      for(const el of inputs){
        el.value=prefs[el.dataset.setting];el.nextElementSibling.textContent=el.value+'%';
      }
    }
    const config=small?phone:tablet;
    insetX=bounds.offsetLeft;insetY=bounds.offsetTop;
    viewW=bounds.clientWidth||innerWidth;viewH=bounds.clientHeight||innerHeight;
    lookGain=3.14/Math.min(860,viewH*1.27);
    const scale=small?clamp(Math.min(viewW/805,viewH/390),.84,1.23):
      clamp(Math.min(viewW/1024,viewH/768),.8,1.2);
    pad.style.setProperty('--tc-opacity',prefs.opacity/100);
    for(const [id,[,x,y,d]] of Object.entries(config)){
      const size=Math.max(small?40:44,Math.round(d*scale*prefs.size/100));
      centres[id]={size};
      buttons[id].style.setProperty('--size',size+'px');
      const [cx,cy]=prefs.layout[id]||[x,y];
      place(id,cx*viewW,cy*viewH);
    }
    stickRadius=centres.stick.size*.42;
  }
  function toggleEdit(enabled){
    reset();
    editing=enabled;
    if(enabled)previous={...prefs.layout};
    html.classList.toggle('tc-editing',enabled);
    $('tcEditBar').hidden=!enabled;
    pad.hidden=!enabled;previousFlags=-1;
    if(enabled)layout();
  }
  $('tcEdit').onclick=()=>toggleEdit(true);
  $('tcDefault').onclick=()=>{prefs.layout={};layout();};
  $('tcUndo').onclick=()=>{prefs.layout=previous;toggleEdit(false);};
  $('tcSave').onclick=()=>{persist();toggleEdit(false);};
  for(const el of inputs)el.oninput=()=>{
    prefs[el.dataset.setting]=Number(el.value);el.nextElementSibling.textContent=el.value+'%';
    persist();
  };
  function motion(e){
    const r=e.rotationRate;
    if(!gyro||!active||!alive||!r||!Number.isFinite(r.alpha)||!Number.isFinite(r.beta)||!Number.isFinite(r.gamma))return;
    const angle=(screen.orientation?.angle??window.orientation??0)*Math.PI/180;
    const k=clamp(e.interval||16,1,45)*Math.PI/180000*prefs.gyro/100*(ads?prefs.ads/100:1);
    // Turn about gravity, tilt about screen-right. Rotation around the screen
    // normal alone would make the player roll a vertical device to aim sideways.
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const pitch=r.beta*cos+r.gamma*sin;
    const up=r.gamma*cos-r.beta*sin;
    const g=e.accelerationIncludingGravity;
    const vertical=g?Math.abs(g.y*cos-g.x*sin):1;
    const facing=Math.abs(g?.z||0);
    const magnitude=Math.hypot(vertical,facing);
    const yaw=magnitude>.1?(up*vertical+r.alpha*facing)/magnitude:up;
    if(Math.abs(yaw)+Math.abs(pitch)>.65)game.look(-yaw*k,-pitch*k);
  }
  $('tcMotion').onclick=async()=>{
    if(gyro){
      gyro=false;window.removeEventListener('devicemotion',motion);
      $('tcMotion').textContent='开启陀螺仪';return;
    }
    try{
      const sensor=window.DeviceMotionEvent;
      if(!sensor || (sensor.requestPermission && await sensor.requestPermission()!=='granted'))throw Error();
      gyro=true;window.addEventListener('devicemotion',motion);
      $('tcMotion').textContent='关闭陀螺仪';
    }catch{$('tcMotion').textContent='传感器未授权';$('tcGuide').textContent='当前无法启用陀螺仪。请使用 HTTPS 并允许动作传感器权限，滑动瞄准仍可使用。';}
  };
  function stick(dx,dy){
    const d=Math.hypot(dx,dy),r=d/stickRadius,k=Math.min(1,1/Math.max(r,.001));
    const speed=clamp((r-.1)/.9,0,1)**1.15/Math.max(d,.001);
    api.forward=-dy*speed;api.strafe=dx*speed;
    buttons.stick.firstElementChild.style.transform='translate('+dx*k+'px,'+dy*k+'px)';
    buttons.stick.classList.toggle('full',r>.94&&dy<0);
  }
  function reset(){
    for(const p of points.values())p.b?.classList.remove('down');
    points.clear();fireCount=0;api.focus=false;
    stick(0,0);buttons.stick.style.translate='';
    game.clear();
  }
  function begin(e){
    if(e.target.closest('#tcEditBar')||(!editing&&!active))return;
    e.preventDefault();
    const x=e.clientX-insetX,y=e.clientY-insetY;
    let id=e.target.closest('[data-control]')?.dataset.control;
    const floating=!id&&x<viewW*.35&&y>viewH*.48&&!editing;
    if(floating)id='stick';
    if(!id){if(editing||!alive)return;id='look';}
    for(const other of points.values())if(other.id===id)return;
    if(editing&&id==='menu')return;
    const b=buttons[id],p={id,b,x,y,action:id==='left'?'fire':id};
    if(id==='stick'&&!editing){
      const centre=centres.stick;
      if(floating)buttons.stick.style.translate=(x-centre.x)+'px '+(y-centre.y)+'px';
      else {p.x=centre.x;p.y=centre.y;stick(x-p.x,y-p.y);}
    }
    points.set(e.pointerId,p);pad.setPointerCapture(e.pointerId);b?.classList.add('down');
    if(editing||id==='stick'||id==='look')return;
    if(p.action==='fire'&&fireCount++>0)return;
    game.action(p.action,true);
  }
  function move(e){
    const p=points.get(e.pointerId);
    if(!p)return;
    const x=e.clientX-insetX,y=e.clientY-insetY;
    const dx=x-p.x,dy=y-p.y;
    if(editing){
      if(p.id==='menu'||!clearMenuSpace(p.id,x,y))return;
      place(p.id,x,y);
      prefs.layout[p.id]=[centres[p.id].x/viewW,centres[p.id].y/viewH];return;
    }
    if(p.id==='stick'){stick(dx,dy);return;}
    if(p.id==='look'||p.id==='fire'||p.id==='aim'){
      const gain=lookGain*(ads?prefs.ads:prefs.look)/100;
      game.look(dx*gain,dy*gain);
      p.x=x;p.y=y;
    }
  }
  function end(e){
    const p=points.get(e.pointerId);
    if(!p)return;
    points.delete(e.pointerId);p.b?.classList.remove('down');
    if(editing||p.id==='look')return;
    if(p.id==='stick'){stick(0,0);buttons.stick.style.translate='';return;}
    if(p.action==='fire'&&--fireCount>0)return;
    game.action(p.action,false,e.type!=='pointerup');
  }
  // Menus can replace the hit target before the browser emits a compatibility
  // click. Suppress that click over the playfield only, never over editor buttons.
  pad.addEventListener('touchstart',e=>{
    if(!e.target.closest('#tcEditBar')&&e.cancelable)e.preventDefault();
  },{passive:false});
  pad.addEventListener('pointerdown',begin);
  pad.addEventListener('pointermove',move);
  for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,end);
  pad.oncontextmenu=e=>e.preventDefault();
  function resize(){
    if(editing){prefs.layout=previous;toggleEdit(false);}
    reset();layout();
    if(innerWidth<innerHeight)game.pause();
  }
  window.addEventListener('resize',resize);
  window.addEventListener('blur',()=>{reset();game.pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){reset();game.pause();}});
  function frame(playing,dead,bomb,skills,flying,slot,scoped,crouching,reloading){
    if(editing)return;
    if(playing!==active){
      active=playing;pad.hidden=!playing;
      if(playing){layout();previousFlags=-1;}
      else reset();
    }
    if(!active)return;
    alive=!dead;ads=scoped||api.focus;
    const use=bomb&&!$('bombAction').hidden;
    const flags=dead|bomb<<1|skills<<2|flying<<3|ads<<4|crouching<<5|reloading<<6|use<<7;
    if(flags===previousFlags&&slot===previousSlot)return;
    previousFlags=flags;previousSlot=slot;
    for(const id of Object.keys(buttons)){
      const b=buttons[id];
      b.hidden=dead?id!=='menu'&&id!=='score'&&!(bomb&&id==='next'):
        id==='next'||(id==='use'&&!use)||(skillButtons.includes(id)&&!skills)||
        (id==='aim'&&slot==='nade')||(id==='reload'&&(slot==='knife'||slot==='nade'));
      b.classList.toggle('selected',id===slot||id==='aim'&&ads||id==='duck'&&crouching||
        id==='flight'&&flying||id==='reload'&&reloading);
    }
    buttons.aim.innerHTML=svg(slot==='knife'?'knife':'aim');
    buttons.aim.setAttribute('aria-label',slot==='knife'?'重击':'瞄准');
  }
  layout();
  return api;
}
