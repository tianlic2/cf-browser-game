// All parts in this workshop are authored in the player's grip frame.
// Three units are metres. Profiles in original_forging use millimetres,
// +X to the right, +Y up, -Z toward the muzzle. No imported rig or clips.
import * as T from 'three';
import {FIELD_TIMING} from './field_timing.js';
import { forge } from './original_forging.js';
import { finishWorld } from './editions/world.js';

const table = {
  ak:         {rest:[.157,-.213,-.217,.034,.082,-.035],left:[-.009,.040,-.293],muzzle:[0,.086,-.615],mag:[0,-.039,-.137],bolt:[.042,.096,-.111],select:.855,reload:2.43,fire:.185},
  cfv_m4a1:   {rest:[.148,-.214,-.248,.045,.081,-.037],left:[0,-.004,-.286],muzzle:[0,.085,-.592],mag:[0,-.048,-.108],bolt:[-.023,.115,.044],select:.96666667,reload:3.18518519,fire:.158},
  barrett:    {rest:[.178,-.274,-.273,.044,.083,-.047],left:[-.008,.033,-.39],muzzle:[0,.092,-1.08],mag:[0,-.063,-.146],bolt:[.059,.094,-.144],select:1.371429,reload:3.85,fire:1.325},
  cfv_deagle: {rest:[.141,-.176,-.326,.026,.075,-.054],left:[-.032,-.017,-.034],muzzle:[0,.072,-.211],mag:[0,-.066,.02],bolt:[0,.089,-.023],select:1.08571429,reload:2,fire:.27},
  knife:      {rest:[.252,-.238,-.358,-.84,.69,-.29],left:[-.215,-.152,-.116],muzzle:[0,.327,-.112],mag:[0,0,0],bolt:[0,0,0],select:.64},
};
for(const id of ['frag','flash','smoke'])table[id]={
  rest:[.165,-.137,-.315,-.17,.48,-.09],left:[-.164,-.115,-.074],muzzle:[0,.07,0],
  mag:[0,0,0],bolt:[-.042,.064,0],select:.46,fire:.42,prefire:.67,throwable:true,
};
export const originalWeaponIds=Object.freeze(Object.keys(table));
export function weaponAnchors(id) {
  const {left,muzzle,mag,bolt}=table[id];
  return {left:left.slice(),right:[0,0,0],muzzle:muzzle.slice(),mag:mag.slice(),bolt:bolt.slice()};
}
export function createOriginalWorld(id,skin='',splitMagazine=false) {
  const root=forge(id,false,splitMagazine);
  root.userData.originalAnchors=weaponAnchors(id);
  if(skin)finishWorld(root,id,skin,false);
  return root;
}
const common={idle_0:4,idle:4,combo_1:.4,combo_2:.4,bigshot:1};
const ease=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
const lift=(p,a,b,c,d)=>ease(a,b,p)*(1-ease(c,d,p));
export function createOriginalView(id) {
  const spec=table[id], rest=spec.rest, places=weaponAnchors(id);
  const root=new T.Group(), body=forge(id,true);
  root.name='atelier-view-'+id; root.add(body);
  const anchors={};
  for(const [key,xyz] of Object.entries(places)) {
    const node=new T.Object3D();
    node.name=id+'-anchor-'+key;
    node.position.fromArray(xyz);
    body.add(node); anchors[key]=node;
  }
  const gun=body.getObjectByName('receiver');
  const parts=body.children.filter(c=>c.isMesh);
  const magazine=body.getObjectByName('magazine'), bolt=body.getObjectByName('action');
  const pose={leftOpen:0,rightOpen:0,trigger:0,leftGrip:0,indexSafe:0,leftRack:0,rightRack:0};
  const duration=clip=>spec[clip]||common[clip]||(clip.startsWith('fire')?spec.fire:1)||1;
  const heavy=id==='barrett',ak=id==='ak',short=id==='cfv_deagle',blade=id==='knife';
  const timing=FIELD_TIMING[id], rightAction=ak||heavy;
  const lever=short?.046:ak?.084:heavy?.113:.066;
  const tool=new T.Vector3(),other=new T.Vector3(),free=new T.Vector3(),inv=new T.Quaternion();
  // Keep a private draw range for the rounds at the top of an extracted mag.
  // Vertex buffers stay shared with the stock geometry and the card renderer.
  if(magazine?.userData.emptyCount){
    const shared=magazine.geometry,local=new T.BufferGeometry();
    for(const [key,a] of Object.entries(shared.attributes))local.setAttribute(key,a);
    local.setIndex(shared.index);
    magazine.geometry=local;
  }
  const setAction=distance=>{
    bolt.position.z=distance*lever;
    anchors.bolt.position.fromArray(places.bolt).add(bolt.position);
  };
  // The hand guides the handle to the rear stop. Fingers let go *before*
  // the return stroke, so the spring cannot tow a wrist through the receiver.
  function charge(t,span,select=false,shot=false){
    const back=short&&select?.066:timing.back,close=short&&select?.131:timing.close;
    const approach=Math.min(span,heavy?.38:short?.231:ak?.242:.33);
    const depart=heavy?.353:short?.283:ak?.26:.322;
    const catchAt=back+.008,release=back+.016;
    if(t<=-approach||t>=release+depart)return;
    const foregrip=id==='cfv_m4a1';
    const travel=lift(t,-approach,-.013,catchAt,release+depart);
    const reach=foregrip?T.MathUtils.lerp(ease(.18,1,travel),travel,ease(.45,.87,travel)):travel;
    const stroke=ease(0,back,t)*(1-ease(release,close,t));
    setAction(stroke);
    const hook=lift(t,-approach*.85,-.009,catchAt,release+depart*.81);
    const grab=foregrip?hook*ease(.23,.50,travel):hook;
    const lead=lift(t,-approach,-approach*.59,-approach*.54,-.012);
    const leave=lift(t,catchAt,release+.06,release+.075,release+depart);
    const open=rightAction?.71*lift(t,-approach,-approach*.68,release+depart*.60,release+depart)* (1-grab):
      short?(.29*lead+.31*leave)*(1-grab):.51*lead+.48*leave;
    const hand=rightAction?anchors.right:anchors.left;
    tool.fromArray(places.bolt);
    tool.z+=lever*ease(0,back,t);
    hand.position.lerp(tool,reach);
    // Swing outside the receiver before curling the fingertips. The rear
    // sight, charging ears and optic have different routes around them.
    const sweep=4*reach*(1-reach);
    if(rightAction){
      hand.position.x+=.073*sweep+.035*leave;
      hand.position.y+=.006*sweep+.014*leave-(heavy?.069:.058)*sweep*(1-reach)**4;
      hand.position.z-=.026*sweep*(1-reach)+.008*leave;
    }else if(short){
      // Open above the slide. Keep the support wrist on the outside
      // until the fingertips are high enough to straddle the serrations.
      hand.position.x-=.142*sweep*(1-reach)+.016*leave;
      hand.position.y+=.086*sweep+.024*leave-.164*sweep*(1-reach)**6;
      hand.position.z-=.055*sweep*(1-reach);
    }else{
      // First slide off the grip cap, then arc back onto the charging
      // handle's original approach. Both offsets vanish at the latch.
      const hookPath=ease(.58,.86,reach),outside=ease(.38,.75,reach);
      const dip=.101*ease(0,.18,travel)*(1-reach)**2+.097*sweep*(1-reach);
      hand.position.x-=.118*sweep+.023*leave*outside+.008*(1-reach)*hookPath+.026*sweep*reach**3;
      hand.position.y+=T.MathUtils.lerp(-dip,.043*(1-reach)-.215*sweep*(1-reach)**2,hookPath);
      hand.position.z+=(.017*lead+.016*leave)*outside-.017*(1-reach)*hookPath;
    }
    hand.rotation.set(.23*sweep,(rightAction?-.21:.26)*sweep,(short?-.39:rightAction?.26:-.2)*sweep);
    if(rightAction){
      pose.rightRack=grab;pose.rightOpen=Math.max(pose.rightOpen,open);
    }else{
      pose.leftRack=grab;pose.leftOpen=(foregrip?open*ease(.23,.44,travel):open)+(1-open)*(1-grab)*pose.leftOpen;
    }
    // Rear stop, then a sharper opposite impact at battery.
    const tail=lift(t,0,back,back+.006,close+.045);
    const stop=lift(t,close-.026,close+.006,close+.009,close+.095);
    body.position.z+=(heavy?.014:short?.008:.010)*tail-.006*stop;
    body.rotation.x+=(heavy?.024:.017)*tail-.014*stop;
    if(shot)pose.indexSafe=reach;
    if(rightAction)pose.indexSafe*=1-.9*leave;
  }
  function load(p,span,empty){
    const {out,seat,rack}=timing;
    const take=ease(.008,out-.018,p),give=ease(seat+.018,seat+(rightAction?.103:.139),p);
    const path=take*(1-give);
    const carry=id==='cfv_m4a1'?T.MathUtils.lerp(ease(.20,1,path),path,ease(.46,.85,path)):path;
    const magPhase=T.MathUtils.clamp((p-out)/(seat-out),0,1);
    const incoming=magPhase>=.46;
    const transfer=ease(.28,.66,magPhase);
    const pull=incoming?(1-magPhase)/.54:magPhase/.46;
    const rock=ak?ease(0,.285,pull):0;
    const exit=ease(ak?.131:0,1,pull);
    // Withdraw along the actual well first. The AK magazine pivots at its
    // forward lug, the pistol tracks its angled channel. Only then turn.
    const depth=(short?.297:heavy?.406:ak?.362:.348)*exit;
    const clear=ease(short?.119:heavy?.092:ak?.091:.071,short?.23:.24,depth);
    const curl=ease(.03,.982,clear)*.34+.66*clear;
    const tilt=lift(p,.006,out+.035,seat-.02,seat+.167);
    const present=lift(p,.045,out+.126,seat-.056,seat+.16);
    const drop=lift(p,out-.018,out+.048,out+.052,out+.111);
    const index=lift(p,seat-.109,seat-.03,seat-.016,seat+.018);
    const lock=lift(p,seat-.026,seat+.004,seat+.006,seat+.042);
    const damp=lift(p,seat+.012,seat+.045,seat+.055,seat+.111);
    const leverPhase=lift(p,seat+.046,rack-.038,rack+timing.close/span+.011,.998);
    // Shift the working side into the eye line. A heavy sight needs more
    // clearance from the camera, and the short pistol should stay forward.
    body.position.x+=(short?.018:heavy?.009:.024)*tilt-(rightAction?.106:.017)*leverPhase;
    body.position.y+=(short?.058:heavy?.086:.062)*tilt+.012*present-.009*drop+.008*lock-.004*damp;
    body.position.z-=(short?.028:heavy?.083:.045)*tilt+.015*present;
    body.rotation.x+=(short?.207:heavy?.112:.169)*tilt+.033*present-.022*drop+.029*lock-.013*damp;
    body.rotation.y+=(short?.070:.115)*present-.026*index;
    body.rotation.z-=(short?.35:heavy?.422:.48)*tilt+.061*index-.021*lock;
    // Push slightly away from the face to reach the handle.
    body.position.z-=(heavy?.115:short?.049:ak?.041:.106)*leverPhase;
    body.position.y+=(heavy?.067:short?.027:.033)*leverPhase;
    body.rotation.y+=(rightAction?-.165:.105)*leverPhase;
    body.rotation.z+=(rightAction?.77:short?.23:.298)*leverPhase;
    body.rotation.x+=(short?.056:heavy?-.046:.031)*leverPhase;
    const px=ak?-.161:places.mag[2],py=ak?.031:places.mag[1];
    // Same mesh, hidden hand-off below the bottom frame boundary. The new
    // magazine approaches from the pouch at a different angle to the old one.
    magazine.rotation.set((ak?.29*rock:0)+curl*(.17-.44*transfer),
      (.42-.78*transfer)*curl,(.24-.43*transfer)*curl);
    tool.set(0,py,px);other.copy(tool).applyQuaternion(magazine.quaternion);
    magazine.position.subVectors(tool,other);
    magazine.position.y-=depth;
    magazine.position.x-=(.064+.086*transfer)*clear;
    magazine.position.z+=short?.30*Math.min(depth,.137):ak?-.020*exit:-.004*exit;
    magazine.position.z+=(.119-.059*transfer)*curl;
    if(magazine.userData.emptyCount)magazine.geometry.setDrawRange(0,empty&&!incoming?magazine.userData.emptyCount:Infinity);
    anchors.mag.position.fromArray(places.mag).applyQuaternion(magazine.quaternion).add(magazine.position);
    anchors.mag.quaternion.copy(magazine.quaternion);
    const loose=lift(p,.005,out*.405,out*.482,out-.011)+lift(p,seat+.01,seat+.063,seat+.069,seat+.148);
    const arc=4*carry*(1-carry);
    const shoe=short||heavy;
    anchors.left.position.lerp(anchors.mag.position,carry);
    // For a palm-up catch clear both lips vertically. On the two
    // wrap grips keep the thumb aft and the other fingers forward.
    anchors.left.position.x-=(short?.025:heavy?.003:.067)*arc*ease(0,.45,carry);
    if(id==='cfv_m4a1')anchors.left.position.y-=.106*ease(0,.23,path)*(1-carry)**2;
    if(short)anchors.left.position.x-=.136*arc*(1-carry)**6;
    anchors.left.position.y-=(short?.107:heavy?.143:.067)*arc;
    anchors.left.position.z+=((short?-.032:0)+(give?.012:-.013))*arc;
    anchors.left.quaternion.slerp(anchors.mag.quaternion,carry);
    anchors.left.rotation.z+=arc*(give?.22:-.21);
    pose.leftGrip=carry;pose.leftOpen=.68*loose*(id==='cfv_m4a1'?ease(.23,.45,path):1);
    pose.indexSafe=lift(p,0,.063,.898,1);
    // For the rear charging handle, keep the support hand off the fore-end
    // between seating and the next grab. No extra trip to the muzzle.
    const t=(p-rack)*span;
    if(!rightAction&&give>0){
      const route=lift(p,seat+.023,seat+.129,rack-.024,rack+.006);
      anchors.left.position.lerp(tool.set(-.116,.009,short?.027:-.036),route);
      pose.leftOpen+=.36*route*(1-pose.leftOpen);
    }
    charge(t,(rack-seat-.04)*span);
  }
  function draw(p,span){
    // Shoulder and wrist do not arrive simultaneously. Start low, catch
    // the inertia on the support hand, then rotate the sights into line.
    const pickup=heavy?.38:short?.288:blade?.42:spec.throwable?.56:.327;
    const dip=1-ease(-.091,pickup,p), turn=1-ease(-.061,pickup+.089,p);
    const skim=lift(p,.066,pickup-.028,pickup,pickup+.176);
    const settle=lift(p,.42,.655,.67,.96), seat=lift(p,.64,.793,.805,.976);
    // The butt meets the shoulder after the support hand has taken the
    // weight. A short counter-roll damps out before input unlocks.
    const brace=lift(p,.71,heavy?.904:.85,heavy?.91:.857,1);
    const loosen=lift(p,0,.12,.21,.323);
    body.position.y-=(short?.22:heavy?.335:blade?.416:.281)*dip-(heavy?.016:.022)*skim+.011*settle-.005*seat;
    body.position.z+=(short?.076:heavy?.047:.073)*turn-.012*skim-.018*settle+(heavy?.014:.011)*brace;
    body.position.x+=(blade?.185:short?.076:.099)*turn-(short?.039:.063)*skim;
    body.rotation.x-=(blade?.64:short?.312:heavy?.478:.386)*turn-.037*skim+.036*settle-.014*seat;
    body.rotation.z+=(blade?-.93:short?-.48:.42)*turn+(blade?.123:-.035)*settle+(short?-.022:.024)*brace;
    body.rotation.y+=(blade?-.21:short?.24:.13)*dip-(heavy?.066:.023)*skim;
    if(blade||spec.throwable)return;
    const ready=lift(p,0,timing.select-.061,timing.select+timing.close/span+.024,.985);
    body.position.z-=(heavy?.119:short?.053:ak?.035:.118)*ready;
    body.position.x-=(rightAction?.081:.006)*ready;
    body.position.y+=(heavy?.072:.035)*ready;
    body.rotation.z+=(rightAction?.709:short?.19:.256)*ready;
    body.rotation.y+=(rightAction?-.132:.115)*ready;
    pose.indexSafe=1-ease(.715,.982,p);
    // The pistol starts one-handed; its support wrist meets the slide
    // from below instead of emerging locked around the trigger hand.
    if(short){
      anchors.left.position.addScaledVector(tool.set(-.133,-.078,.045),1-ease(.03,.339,p));
      pose.leftOpen=.56*loosen;
    }
    charge((p-timing.select)*span,timing.select*span,true);
  }
  // Snapshot once when interrupted (even half-way through seating a mag).
  // The outgoing hand, bolt and magazine retain the pose that was visible.
  const lowerStart=new T.Vector3(),lowerEuler=new T.Euler();
  function beginLower(){
    lowerStart.copy(body.position);lowerEuler.copy(body.rotation);
  }
  function lower(p){
    const roll=ease(0,1.08,p),fall=ease(.05,1.04,p);
    const tuck=lift(p,0,.38,.42,1);
    // Elbow folds first. Start dropping as soon as the player switches.
    body.position.z+=.022*tuck;
    body.rotation.z+=(short?-.09:.07)*tuck;
    body.position.copy(lowerStart);body.rotation.copy(lowerEuler);
    body.position.x+=(short?.085:blade?.11:.058)*fall;
    body.position.y-=(heavy?.403:blade?.535:.372)*fall;
    body.position.z+=.088*roll;
    body.rotation.x-=(blade?.69:.62)*roll;
    body.rotation.y+=(short?-.145:.093)*roll;
    body.rotation.z+=(short?-.41:blade?-.56:.287)*roll;
  }
  function strike(clip,p){
    const reverse=clip==='combo_2',chop=clip==='bigshot';
    // Retiming does not change hit detection. Centre the forward cutting edge
    // on the middle of the game's light, reverse and overhead hit windows.
    p-=p*(1-p)*(chop?.212:reverse?.705:.258);
    const wind=lift(p,0,chop?.266:.164,chop?.294:.18,chop?.405:.379);
    const follow=lift(p,chop?.344:.226,chop?.531:reverse?.656:.557,chop?.6:.662,1);
    const arc=lift(p,chop?.265:.171,chop?.426:reverse?.465:.361,chop?.446:reverse?.486:.401,chop?.65:.702);
    if(chop){
      body.position.x+=.051*wind-.217*arc-.175*follow;
      body.position.y+=.249*wind+.071*arc-.101*follow;
      body.position.z-=.188*arc+.12*follow;
      body.rotation.x+=.93*wind-.98*follow;
      body.rotation.y+=.18*wind-.54*arc-.36*follow;
      body.rotation.z+=.37*arc;
    }else{
      body.position.x+=(reverse?-.302:.109)*wind-.161*arc+(reverse?.155:-.407)*follow;
      body.position.y+=.087*wind+(reverse?.138:.124)*arc-.036*follow;
      body.position.z+=.04*wind-.196*arc-.073*follow;
      body.rotation.x+=.24*wind-.35*follow;
      body.rotation.z+=(reverse?-1:1)*(-.71*wind+.86*follow);
      body.rotation.y+=(reverse?-.17:-.46)*wind+(reverse?-.94:.36)*follow-.35*arc;
    }
  }
  function throwRound(clip,t,p,remaining){
    const gone=clip==='fire', cock=gone?0:ease(.32,.64,t);
    const reach=gone?0:lift(t,.012,.242,.324,.65);
    const pull=gone?1:ease(.266,.469,t);
    const send=gone?1:1-ease(0,.18,remaining);
    const back=cock*(1-send),extension=send*(gone?1-ease(.19,1,p):1);
    const dip=gone?lift(p,.04,.38,.42,1):0;
    bolt.position.set(-.19*pull,.019*pull,.068*pull);
    bolt.visible=!gone&&pull<.94;
    anchors.bolt.position.fromArray(places.bolt).add(bolt.position);
    anchors.left.position.lerp(anchors.bolt.position,reach);
    pose.leftOpen=.56-.39*reach;pose.leftGrip=reach;
    pose.rightOpen=gone?1-ease(.48,1,p):send*.18;
    body.position.x+=.122*back-.077*extension;
    body.position.y+=.202*back+.085*extension-.29*dip;
    body.position.z+=.166*back-.25*extension;
    body.rotation.x+=.495*back-.89*extension;
    body.rotation.z-=.4*extension;
  }
  let thrownTemplate;
  const api={beginLower,root,body,gun,anchors,parts,pose,id,duration,clip:'idle_0',seconds:0,
    eventTime(clip,key){
      if(id==='barrett')return clip==='select'?spec.select*timing.select:.38;
      if(id==='knife')return ({select:.01,combo_1:.11,combo_2:.15,bigshot:.38})[clip];
      return undefined;
    },
    projectile:()=>(thrownTemplate??=createOriginalWorld(id)).clone(true),
    muzzle:out=>anchors.muzzle.getWorldPosition(out),
    sample(clip,seconds,extra) {
      api.clip=clip;api.seconds=seconds;
      if(clip==='lower'){
        lower(T.MathUtils.clamp(seconds,0,1));root.updateMatrixWorld(true);
        return api;
      }
      const p=T.MathUtils.clamp(seconds/duration(clip),0,1);
      body.position.fromArray(rest);body.rotation.set(rest[3],rest[4],rest[5],'YXZ');
      pose.leftOpen=blade||spec.throwable?.54:0;
      pose.rightOpen=pose.trigger=pose.leftGrip=pose.indexSafe=pose.leftRack=pose.rightRack=0;
      for(const name in anchors){
        anchors[name].position.fromArray(places[name]);
        anchors[name].quaternion.identity();
      }
      if(magazine){magazine.position.set(0,0,0);magazine.quaternion.identity();magazine.geometry.setDrawRange(0,Infinity);}
      if(bolt){bolt.position.set(0,0,0);bolt.visible=true;}
      if(clip==='select')draw(p,extra?.span||spec.select);
      else if(clip==='reload'&&magazine)load(p,extra?.span||spec.reload,extra?.empty);
      else if(blade&&['combo_1','combo_2','bigshot'].includes(clip))strike(clip,p);
      else if(spec.throwable&&(clip==='prefire'||clip==='fire'))throwRound(clip,seconds,p,extra?.releaseIn??Infinity);
      else if(clip.startsWith('fire')||clip.startsWith('shoot')){
        const t=seconds;
        const kick=lift(t,0,.018,.021,heavy?.26:short?.223:.144);
        const settle=lift(t,.077,.114,.119,heavy?.385:duration(clip));
        pose.trigger=lift(t,0,.008,.037,.146);
        body.rotation.x+=(short?.233:heavy?.092:ak?.061:.045)*kick-.012*settle;
        body.rotation.y+=(ak?.011:-.006)*kick;body.rotation.z-=.026*kick;
        body.position.z+=(heavy?.049:.024)*kick;
        body.position.y+=.009*kick;
        if(heavy){
          const hand=lift(t,.108,.366,.649,1.02);
          body.rotation.z+=.52*hand;body.position.x-=.083*hand;
          body.position.z-=.061*hand;
          charge((t-.38)*1.20,.26,false,true);
        }else if(ak||short)setAction(lift(t,0,.023,.038,.093));
      }
      if(blade||spec.throwable){
        // Free hand follows the player, not the rotated head of the axe.
        free.set(-.168,-.212,-.338).sub(body.position);
        free.applyQuaternion(inv.copy(body.quaternion).invert());
        anchors.left.position.lerp(free,1-pose.leftGrip);
        anchors.left.quaternion.slerp(inv,1-pose.leftGrip);
      }
      root.updateMatrixWorld(true);
      return api;
    },
  };
  return api.sample('idle_0',0);
}
