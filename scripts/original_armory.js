// All parts in this workshop are authored in the player's grip frame.
// Three units are metres. Profiles in original_forging use millimetres,
// +X to the right, +Y up, -Z toward the muzzle. No imported rig or clips.
import * as T from 'three';
import {KNIFE} from './melee.js?v=weapon-tuning-1';
import {FIELD_TIMING} from './field_timing.js';
import { forge } from './original_forging.js';
import { finishWorld } from './editions/world.js';

const table = {
  ak:         {rest:[.157,-.213,-.217,.034,.082,-.035],left:[-.009,.040,-.293],muzzle:[0,.086,-.615],mag:[0,-.039,-.137],bolt:[.042,.096,-.111],select:.855,reload:2.43,fire:.185},
  cfv_m4a1:   {rest:[.148,-.214,-.248,.045,.081,-.037],left:[0,-.004,-.286],muzzle:[0,.085,-.592],mag:[0,-.048,-.108],bolt:[-.023,.115,.044],select:.96666667,reload:3.18518519,fire:.158},
  barrett:    {rest:[.178,-.274,-.273,.044,.083,-.047],left:[-.008,.033,-.39],muzzle:[0,.092,-1.08],mag:[0,-.063,-.146],bolt:[.059,.094,-.144],select:1.371429,reload:3.85,fire:1.325},
  cfv_deagle: {rest:[.141,-.176,-.326,.026,.075,-.054],left:[-.032,-.017,-.034],muzzle:[0,.072,-.211],mag:[0,-.066,.02],bolt:[0,.089,-.023],select:1.08571429,reload:2,fire:.27},
  knife:      {rest:[.261,-.162,-.346,-.314,.68,-.61],left:[-.215,-.152,-.116],muzzle:[0,.327,-.112],mag:[0,0,0],bolt:[0,0,0],select:.64},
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
// Acceleration into contact, followed by a small damped recoil. Express
// this in seconds so the same latch feels light even on a long reload.
function impulse(t,period){
  if(t<=0||t>=period*2)return 0;
  const u=t/period;
  return Math.sin(u*Math.PI*2)*Math.exp(-2.45*u)*ease(0,.11,u)*(1-ease(1.2,2,u));
}
const lift=(p,a,b,c,d)=>ease(a,b,p)*(1-ease(c,d,p));
// +Y runs up the haft. The honed side is -Z. Construct a contact frame
// once, then pivot the head in that plane about the gripping hand.
function cutFrame(mode,shaft,leading,depth,halfSpan,swing,travel){
  const h=new T.Vector3(...shaft).normalize();
  const edge=new T.Vector3(...leading).projectOnPlane(h).normalize();
  const axis=new T.Vector3().crossVectors(h,edge);
  const q=new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(axis.clone().negate(),h,edge.clone().negate()));
  const fist=new T.Vector3().fromArray(table.knife.muzzle).applyQuaternion(q).negate();
  fist.z-=depth;
  return {axis,edge,q,fist,start:mode.hitStart/mode.interval,mid:(mode.hitStart+mode.hitEnd)*.5/mode.interval,halfSpan,swing,travel};
}
// A short catch needs a broad velocity peak, with zero speed at both ends.
function recovery(start,end,t){
  const u=T.MathUtils.clamp((t-start)/(end-start),0,1);
  return u*u*(5+u*(-10+u*(10-4*u)));
}
// Intermediate low guard. The grip stays on the left while the edge
// rolls through the bottom of the arc, ready to travel back to the right.
const lowGuard=new T.Quaternion(-.49,-.156,.616,.604).normalize();
const highGuard=new T.Quaternion(-.127,.044,-.23,.96).normalize();
const cuts={
  combo_1:cutFrame(KNIFE.light,[.104,.24,-.96],[-.79,-.55,-.23],.659,.273,1.24,.232),
  combo_2:cutFrame(KNIFE.thrust,[-.34,.31,-.89],[.891,.428,-.21],.65,.29,1.27,.23),
  bigshot:cutFrame(KNIFE.heavy,[-.14,.38,-.914],[-.21,-.94,-.38],.726,.135,1.45,.24)
};
// The cutting edge is in view space. Add the forward drive of the
// shoulder, damping extreme look angles so a rising cut still lifts.
const cutBasis=new T.Euler();
export function axeImpactDirection(clip,yaw,pitch,out){
  out.copy(cuts[clip].edge);
  out.z-=clip==='bigshot' ? .47 : .27;
  return out.applyEuler(cutBasis.set(T.MathUtils.clamp(pitch,-.52,.52)*.55,yaw,0,'YXZ')).normalize();
}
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
  const pose={cup:0,peel:0,load:0,leftOpen:0,rightOpen:0,trigger:0,leftGrip:0,indexSafe:0,leftRack:0,rightRack:0};
  const duration=clip=>spec[clip]||common[clip]||(clip.startsWith('fire')?spec.fire:1)||1;
  const heavy=id==='barrett',ak=id==='ak',short=id==='cfv_deagle',blade=id==='knife';
  const timing=FIELD_TIMING[id], rightAction=ak||heavy;
  const lever=short?.046:ak?.084:heavy?.113:.066;
  const tool=new T.Vector3(),other=new T.Vector3(),free=new T.Vector3(),inv=new T.Quaternion();
  // A thumbnail, a preview and a held rifle can show different furniture
  // or rounds simultaneously. Only draw ranges are private to each view.
  for(const part of parts){
    if(!part.userData.emptyCount&&!part.userData.flatTopCount)continue;
    const shared=part.geometry,local=new T.BufferGeometry();
    for(const [key,a] of Object.entries(shared.attributes))local.setAttribute(key,a);
    local.setIndex(shared.index);
    part.geometry=local;
  }
  const setAction=distance=>{
    bolt.position.z=distance*lever;
    anchors.bolt.position.fromArray(places.bolt).add(bolt.position);
  };
  // The hand guides the handle to the rear stop. Fingers let go *before*
  // the return stroke, so the spring cannot tow a wrist through the receiver.
  function charge(t,span,select=false,shot=false,available=Infinity){
    const back=short&&select?.066:timing.back,close=short&&select?.131:timing.close;
    const approach=Math.min(span,heavy?.405:short?.246:ak?.258:.406);
    const catchAt=back+.008,release=back+.016;
    const depart=Math.min(heavy?.393:short?.31:ak?.286:.391,Math.max(.09,available-release));
    if(t<=-approach||t>=release+depart)return;
    const foregrip=id==='cfv_m4a1';
    // Ease the long foregrip sweep through its fastest section without
    // shifting either mechanical stop or sliding the locked fingertips.
    const adjust=u=>u+(foregrip?.038:short?.021:.007)*Math.sin(u*Math.PI*2)
      -(foregrip?.017:short?.009:0)*Math.sin(u*Math.PI*4);
    const wristTime=t<-.013?-approach+adjust((t+approach)/(approach-.013))*(approach-.013):
      t>catchAt?T.MathUtils.lerp(t,catchAt+adjust((t-catchAt)/(release+depart-catchAt))*(release+depart-catchAt),
        ease(release+.035,release+.117,t)):t;
    const travel=lift(wristTime,-approach,-.013,catchAt,release+depart);
    const reach=foregrip?T.MathUtils.lerp(ease(.18,1,travel),travel,ease(.45,.87,travel)):travel;
    const stroke=ease(0,back,t)*(1-ease(release,close,t));
    setAction(stroke);
    const hook=lift(wristTime,-approach*.85,-.009,catchAt,release+depart*.81);
    const grab=foregrip?hook*ease(.23,.50,travel):hook;
    const lead=lift(wristTime,-approach,-approach*.59,-approach*.54,-.012);
    const leave=lift(wristTime,catchAt,release+.06,release+.075,release+depart);
    const open=rightAction?.71*lift(wristTime,-approach,-approach*.68,release+depart*.60,release+depart)* (1-grab):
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
      const dip=.101*ease(0,.286,travel)*(1-reach)**2+.097*sweep*(1-reach);
      hand.position.x-=.118*sweep+.023*leave*outside+.008*(1-reach)*hookPath+.026*sweep*reach**3;
      hand.position.y+=T.MathUtils.lerp(-dip,.043*(1-reach)-.215*sweep*(1-reach)**2,hookPath);
      hand.position.z+=(.017*lead+.016*leave)*outside-.017*(1-reach)*hookPath;
    }
    hand.rotation.set(.23*sweep,(rightAction?-.21:.26)*sweep,(short?-.39:rightAction?.26:-.2)*sweep);
    hand.rotation.z+=(rightAction?-.162:.147)*sweep*sweep*leave;
    hand.rotation.x+=.147*sweep*sweep*lead;
    // Add roll only during free travel. Rotate back onto the handle
    // before any of the pads move with the action.
    const orbit=sweep**3*(lead-.8*leave)*(short?.24:rightAction?1:.72);
    hand.rotation.y+=(rightAction?.28:-.27)*orbit;
    hand.rotation.z+=(short?-.21:rightAction?.24:-.19)*orbit;
    hand.position.x+=(rightAction?.012:-.012)*sweep*sweep*lead;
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
    const jolt=impulse(t-back,.119)-.74*impulse(t-close,.114);
    body.position.y+=(heavy?.009:.004)*jolt;
    body.rotation.z+=(rightAction?-.036:.029)*jolt;
    body.rotation.y+=(short?.017:-.012)*jolt;
    if(shot)pose.indexSafe=reach;
    if(rightAction)pose.indexSafe*=1-.9*leave;
  }
  function load(p,span,empty){
    const {out,seat,rack}=timing;
    const take=ease(.004,out-.026,p),give=ease(seat+.018,seat+(rightAction?.116:short?.139:.146),p);
    // Finger opposition continues after the wrist reaches the magazine.
    // Unwind from the heel after insertion; preserve a positive hold over
    // the entire extraction, offscreen handoff and alignment interval.
    pose.cup=lift(p,out*.26,out*.62,out-.046,out-.001);
    pose.peel=lift(p,seat+.007,seat+.046,seat+.055,seat+.112);
    pose.load=lift(p,out-.038,out-.002,seat+.007,seat+.055);
    const path=take*(1-give);
    const carry=id==='cfv_m4a1'?T.MathUtils.lerp(ease(.20,1,path),path,ease(.46,.85,path)):path;
    const magPhase=T.MathUtils.clamp((p-out)/(seat-out),0,1);
    const incoming=magPhase>=.46;
    const transfer=ease(.28,.66,magPhase);
    const pull=incoming?(1-magPhase)/.54:magPhase/.46;
    const rock=ak?ease(0,.285,pull):0;
    // The old magazine leaves sharply. Slow the last few centimetres of
    // insertion so the lip can align before the final positive pressure.
    const feed=pull+(incoming?-.32:.22)*pull*(1-pull);
    const exit=ease(ak?.131:0,1,feed);
    // Withdraw along the actual well first. The AK magazine pivots at its
    // forward lug, the pistol tracks its angled channel. Only then turn.
    const depth=(short?.297:heavy?.406:ak?.362:.348)*exit;
    const clear=ease(short?.119:heavy?.092:ak?.091:.071,short?.278:heavy?.327:.3,depth);
    const curl=clear*(.92+.08*clear);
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
    // The firing hand takes the lost weight, rolls the well towards the
    // incoming magazine, then yields at contact. On the long rifle the
    // shoulder supports the rear while the muzzle sags.
    const unload=lift(p,out-.016,out+.103,seat-.145,seat-.018);
    const guide=lift(p,out+.098,seat-.104,seat-.073,seat+.032);
    const elbow=lift(p,out-.082,out+.058,out+.068,seat-.055);
    const mass=heavy?1.34:short?.68:1;
    const seatKick=impulse((p-seat)*span,.148);
    body.position.x+=mass*(.018*elbow-.021*guide+.004*seatKick);
    body.position.y+=mass*(.013*unload-.012*guide+.011*seatKick);
    body.position.z+=.019*unload+.012*guide-.006*seatKick;
    body.rotation.y+=.047*elbow-.052*guide;
    body.rotation.x+=mass*((heavy?-.052:.043)*unload-.029*guide+.022*seatKick);
    body.rotation.z+=(short?.092:ak?-.105:-.071)*elbow+.062*guide+.019*seatKick;
    // Shoulder recovery overlaps the support hand returning to the rail.
    const recover=lift(p,rack-.031,rack+.067,rack+.081,.991);
    const set=lift(p,rack+.086,.916,.927,1);
    body.position.x+=mass*(.012*recover-.006*set);
    body.position.y+=mass*(-.014*recover+.004*set);
    body.position.z+=mass*(.025*recover-.009*set);
    body.rotation.x+=.039*recover-.017*set;
    body.rotation.z+=(rightAction?-.058:.047)*recover;
    // The elbow drives the load towards the chest before the wrist
    // uncocks at the lip. Recover from the latch along the bore, not
    // straight back down the withdrawal path.
    const brace=lift(p,out-.07,out-.013,out+.002,out+.069);
    const presentMag=lift(p,out+.008,out+.086,seat-.072,seat+.019);
    const push=lift(p,seat-.074,seat-.027,seat-.021,seat+.003);
    const returnKick=impulse((p-seat)*span,.176);
    body.position.x-=.024*presentMag+.011*brace-.008*push;
    body.position.y+=(short?.034:heavy?.032:.022)*presentMag-.009*brace-.012*push+.005*returnKick;
    body.position.z+=.032*presentMag-.021*push;
    body.rotation.z+=(short?-.10:heavy?.065:-.087)*presentMag+.038*brace-.041*push;
    body.rotation.y+=.042*brace-.052*presentMag+.021*returnKick;
    body.rotation.x+=.015*brace-.034*push;
    const px=ak?-.161:places.mag[2],py=ak?.031:places.mag[1];
    // Same mesh, hidden hand-off below the bottom frame boundary. The new
    // magazine approaches from the pouch at a different angle to the old one.
    magazine.rotation.set((ak?.29*rock:0)+curl*(.17-.44*transfer),
      (.51-.97*transfer)*curl,(.32-.64*transfer)*curl);
    // Supination starts only after the lip clears the well. Offset the
    // plane of the returning hand without breaking its rigid attachment.
    const wind=clear*(1-clear)*4;
    magazine.rotation.z+=(short?.19:heavy?.085:.154)*wind*(1-2*transfer);
    magazine.rotation.x-=(ak?.079:.106)*wind;
    tool.set(0,py,px);other.copy(tool).applyQuaternion(magazine.quaternion);
    magazine.position.subVectors(tool,other);
    magazine.position.y-=depth;
    magazine.position.x-=(.068+.088*transfer)*clear;
    // Translate at the pouch even when the hand is outside the frame.
    magazine.position.x-=.019*clear*(1-clear)*4;
    magazine.position.z-=.028*clear*transfer;
    magazine.position.z+=short?.30*Math.min(depth,.137):ak?-.020*exit:-.004*exit;
    magazine.position.z+=(.119-.059*transfer)*curl;
    // With the receiver canted, the curved lip would otherwise skim the
    // bottom of the view at the handoff. Follow the pouch vertically once
    // clear, rather than pulling farther along the tilted magazine well.
    if(ak||id==='cfv_m4a1'){
      const pocket=(ak?.059:.024)*ease(.31,.96,exit);
      magazine.position.add(tool.set(0,-pocket,0).applyQuaternion(inv.copy(body.quaternion).invert()));
    }
    if(magazine.userData.emptyCount)magazine.geometry.setDrawRange(0,empty&&!incoming?magazine.userData.emptyCount:Infinity);
    anchors.mag.position.fromArray(places.mag).applyQuaternion(magazine.quaternion).add(magazine.position);
    anchors.mag.quaternion.copy(magazine.quaternion);
    const loose=lift(p,.005,out*.38,out*.461,out-.022)+lift(p,seat+.023,seat+.071,seat+.079,seat+.155);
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
    const bank=arc*arc*loose*(give&&!rightAction?.29:1);
    // Rotate around the line of the metacarpals, leading on the approach
    // and trailing on release. The two loops meet at the same wrist pose.
    const roll=bank*(give?1:-1);
    anchors.left.rotation.z+=(shoe?.108:.13)*roll;
    anchors.left.rotation.y+=(shoe?.073:.111)*roll;
    anchors.left.position.x-=(shoe?.013:.019)*bank;
    anchors.left.position.z+=(shoe?.01:-.011)*roll;
    anchors.left.rotation.y+=bank*(give?.13:-.109);
    anchors.left.rotation.x-=bank*(short?.057:.077);
    pose.leftGrip=carry;pose.leftOpen=.68*loose*(id==='cfv_m4a1'?ease(.23,.45,path):1);
    // Seat the thenar web last. The palm clears the rib before the
    // four fingers peel open, avoiding simultaneous rigid-hand rotation.
    const rim=carry**4*(pose.cup+pose.peel);
    anchors.left.position.x-=(shoe?0:.002)*rim;
    anchors.left.position.y-=(shoe?.007:.002)*rim;
    pose.leftOpen+=.023*rim;
    pose.indexSafe=lift(p,0,.063,.898,1);
    // For the rear charging handle, keep the support hand off the fore-end
    // between seating and the next grab. No extra trip to the muzzle.
    const t=(p-rack)*span;
    if(!rightAction&&give>0){
      const route=lift(p,seat+.023,seat+.129,rack-.024,rack+.006);
      anchors.left.position.lerp(tool.set(-.116,.009,short?.027:-.036),route);
      pose.leftOpen+=.36*route*(1-pose.leftOpen);
    }
    charge(t,(rack-seat-.04)*span,false,false,(1-rack)*span);
  }
  function draw(p,span){
    // Shoulder and wrist do not arrive simultaneously. Start low, catch
    // the inertia on the support hand, then rotate the sights into line.
    const pickup=heavy?.438:short?.344:blade?.42:spec.throwable?.56:.365;
    const dip=1-ease(-.042,pickup,p), turn=1-ease(-.005,pickup+.109,p);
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
    if(blade||spec.throwable){
      // Travel tangentially from the belt and arrest the axe head at
      // the wrist. The free hand rises later, independently of the blade.
      const unclip=lift(p,.04,.244,.253,.563);
      const catchHead=lift(p,.336,.525,.536,.86);
      body.position.x+=(blade?-.103:-.05)*unclip+.018*catchHead;
      body.position.y+=(blade?.047:.025)*catchHead;
      body.position.z-=.055*unclip;
      body.rotation.z+=(blade?.48:-.21)*unclip-.15*catchHead;
      body.rotation.y+=(blade?-.23:.119)*catchHead;
      return;
    }
    // Draw from distinct carry positions. Bring the elbow in before
    // aligning the barrel; let the stock absorb the last bit of travel.
    const scoop=lift(p,.013,heavy?.245:.177,heavy?.254:.192,heavy?.522:.428);
    const drift=lift(p,.065,.378,.393,.77);
    const sink=lift(p,.51,.735,.756,.934);
    const land=impulse((p-(heavy?.845:.803))*span,Math.min(.121,span*(heavy?.077:.097)));
    body.position.x+=(short?-.066:heavy?.041:ak?-.039:.036)*scoop+.018*drift-.012*sink;
    body.position.y+=(short?.019:heavy?-.027:.009)*scoop-.013*drift+.008*land;
    body.position.z+=.029*scoop-.017*drift+.024*sink-.008*land;
    body.rotation.y+=(short?.164:heavy?-.093:ak?-.083:.105)*scoop+(rightAction?.049:-.047)*drift;
    body.rotation.x+=(short?.14:heavy?-.096:.062)*scoop-.042*drift+.031*sink+.015*land;
    body.rotation.z+=(short?-.31:ak?.18:heavy?.115:-.151)*scoop+.034*land;
    const catchWeight=lift(p,.28,.453,.471,.754);
    const check=lift(p,.594,.766,.785,.976);
    body.rotation.z+=(rightAction?.106:-.14)*catchWeight+(rightAction?-.074:.062)*check;
    body.rotation.y+=(short?-.093:.039)*catchWeight;
    body.position.y+=(heavy?-.011:.013)*catchWeight-.006*check;
    body.position.x+=(rightAction?-.014:.012)*check;
    const ready=lift(p,.024,timing.select-.039,timing.select+timing.close/span+.008,.985);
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
    charge((p-timing.select)*span,timing.select*span,true,false,(1-timing.select)*span);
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
    body.position.copy(lowerStart);body.rotation.copy(lowerEuler);
    body.position.x-=(short?.017:heavy?.038:.027)*tuck;
    body.position.z+=(short?.016:.027)*tuck;
    body.rotation.z+=(short?-.122:heavy?.057:.094)*tuck;
    body.rotation.y+=(short?.067:-.041)*tuck;
    body.position.x+=(short?.085:blade?.11:.058)*fall;
    body.position.y-=(heavy?.403:blade?.535:.372)*fall;
    body.position.z+=.088*roll;
    body.rotation.x-=(blade?.69:.62)*roll;
    body.rotation.y+=(short?-.145:.093)*roll;
    body.rotation.z+=(short?-.41:blade?-.56:.287)*roll;
  }
  const stroke=blade?{advance:0,flare:0,raise:0}:null;
  let brace=0,counter=0;
  function strike(clip,p,attack,rollTime,linkFrom){
    const carrying=rollTime<0&&(linkFrom==='thrust'?clip==='combo_2':clip==='combo_1');
    const {axis,edge,q,fist,start,mid,halfSpan,swing,travel}=cuts[clip];
    const back=clip==='combo_2',chop=clip==='bigshot';
    // Preview trails use the middle of the damage window. Move that sample
    // to the first live sweep while keeping continuous speed through it.
    if(attack){
      const exponent=chop?12:back?3.3:2.9;
      if(p<start)p+=(mid-start)*(p/start)**exponent;
      else{
        const tail=(p-start)/(1-start);
        p+=(mid-start)*(1-tail)**2*(1+2*tail+
          exponent*(p-start)/start*Math.exp(-tail*(chop?80:44)));
      }
      api.sweepPhase=p;
    }
    // A held stroke already arrived at the opposite guard. Do not wind
    // through the idle grip again. Rejoin the cached edge before its trail.
    if(back&&linkFrom!=='thrust'&&rollTime!==undefined&&p<.24){
      const connected=1-recovery(0,.099,rollTime-api.seconds);
      // Ease into the return at unit speed at the join.
      const join=.24,span=join/11;
      p+=(join-span+span*(p/join)**11-p)*connected;
    }
    const phase=(p-mid)/halfSpan;
    const u=T.MathUtils.clamp(phase<0?phase/(1-(chop?.76:back?.15:.32)*phase):phase,-1,1);
    const swingTime=u*(1.32-.14*Math.abs(u)-.18*u*u);
    // Protract first, roll the edge after the forearm. The fist crosses
    // below the sight line and comes back toward the chest on the exit.
    let hand=swingTime,head=swingTime,shock=0,pull=0;
    const wall=attack?.contact==='wall';
    if(attack?.contact){
      const age=Math.max(0,attack.t-KNIFE[attack.kind].hitStart);
      const bite=1-Math.exp(-age/(wall?.006:.013));
      const extract=ease(wall?.012:.027,wall?.088:chop?.207:.132,age);
      head=bite*(wall?.061:.113)+extract*(wall?-.32:.54);
      hand=bite*(wall?.109:.156)+extract*(wall?-.31:.61);
      pull=(wall?.078:.048)*lift(age,0,.073,.082,chop?.41:.198);
      shock=(wall?.104:.048)*impulse(age,wall?.071:.098);
      api.trailLimit=mid+halfSpan*(wall?.04:.076+.39*extract);
    }
    const load=lift(p,0,mid-halfSpan,mid-halfSpan*.96,mid-halfSpan*.33);
    // Stay low or high during the transition. Only an isolated swing
    // should unwind through the resting grip before the next strike.
    const finish=carrying?Math.min(p,mid+halfSpan):p;
    const through=lift(finish,mid,mid+halfSpan,mid+halfSpan+.016,1);
    const reach=lift(finish,0,mid-halfSpan*.46,mid+halfSpan*.86,1);
    const turn=ease(0,mid-halfSpan*.46,finish)*
      (1-recovery(back?.686:mid+halfSpan*.87,1,finish));
    const drive=lift(p,0,mid-halfSpan*.43,mid+.034,chop?.86:.91);
    const sink=through*(wall?.19:back?.45:1);
    // The shoulder travels on a much wider radius than the wrist. Keep
    // the cutting edge leading and carry a miss all the way past the frame.
    tool.copy(fist).addScaledVector(edge,travel*hand);
    tool.z+=.067*hand*hand+pull+(chop?.027:.039)*load;
    tool.x+=(back?-.076:chop?.062:.057)*load;
    tool.y+=(chop?.10:back?-.036:.115)*load;
    body.position.lerp(tool,reach);
    body.position.x+=(back?.103:-.059)*through;
    body.position.y-=.114*sink;
    body.position.z+=.043*sink;
    inv.setFromAxisAngle(axis,swing*head-shock).multiply(q);
    body.quaternion.slerp(inv,turn);
    body.rotateZ((back?.21:chop?.145:-.14)*load+(back?-.36:.24)*sink);
    body.rotateX(-.18*sink+shock*.5);
    // Keep the free hand tucked away on the near side of a missed cut.
    const clear=wall?.22:back?.42:1;
    brace=drive+(1-drive)*clear*lift(p,mid,mid+.14,chop?.72:.77,.985);
    if(back)brace+=(1-brace)*lift(p,0,.206,mid,.77);
    counter=(back?-1:1)*(load-.69*sink);
    stroke.advance=drive-(chop?.48:.21)*load-3*pull;
    stroke.flare=(back?-.63:1)*load+(back?.69:-.87)*sink;
    stroke.raise=(chop?1:.69)*load-.49*sink;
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
  const api={beginLower,root,body,gun,anchors,parts,pose,stroke,id,duration,clip:'idle_0',seconds:0,
    eventTime(clip,key){
      if(id==='barrett')return clip==='select'?spec.select*timing.select:.38;
      // Lead by the onset-to-peak time of each field swing sample.
      if(id==='knife')return ({select:.01,combo_1:KNIFE.light.hitStart-.07,
        combo_2:KNIFE.thrust.hitStart-.04,bigshot:KNIFE.heavy.hitStart-.19})[clip];
      return undefined;
    },
    projectile:()=>(thrownTemplate??=createOriginalWorld(id)).clone(true),
    muzzle:out=>anchors.muzzle.getWorldPosition(out),
    sample(clip,seconds,extra) {
      api.clip=clip;api.seconds=seconds;api.trailLimit=1;api.sweepPhase=undefined;
      if(clip==='lower'){
        lower(T.MathUtils.clamp(seconds,0,1));root.updateMatrixWorld(true);
        return api;
      }
      const p=T.MathUtils.clamp(seconds/duration(clip),0,1);
      body.position.fromArray(rest);body.rotation.set(rest[3],rest[4],rest[5],'YXZ');
      brace=counter=0;
      if(blade)stroke.advance=stroke.flare=stroke.raise=0;
      pose.leftOpen=blade||spec.throwable?.54:0;
      pose.cup=pose.peel=pose.load=pose.rightOpen=pose.trigger=pose.leftGrip=pose.indexSafe=pose.leftRack=pose.rightRack=0;
      for(const name in anchors){
        anchors[name].position.fromArray(places[name]);
        anchors[name].quaternion.identity();
      }
      if(magazine){magazine.position.set(0,0,0);magazine.quaternion.identity();magazine.geometry.setDrawRange(0,Infinity);}
      if(bolt){bolt.position.set(0,0,0);bolt.visible=true;}
      if(clip==='select')draw(p,extra?.span||spec.select);
      else if(clip==='reload'&&magazine)load(p,extra?.span||spec.reload,extra?.empty);
      else if(blade&&['combo_1','combo_2','bigshot'].includes(clip))strike(clip,p,extra?.attack,extra?.rollTime,extra?.linkFrom);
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
        if(blade){
          if(extra?.rollTime!==undefined){
            // Blend out even if released between the two attacks.
            // A held return cut feeds a raised right guard into the next
            // forehand. On release, unwind the same pose without a new attack.
            const high=extra.linkFrom==='thrust';
            const next=high?'combo_1':'combo_2';
            const carry=clip===next
              ?(1-recovery(0,.099,extra.rollTime-seconds))*(1-ease(0,high?.19:.24,api.sweepPhase??p))
              :recovery(high?-.119:-.151,0,extra.rollTime)*(1-recovery(0,.099,extra.rollTime));
            body.position.lerp(high?tool.set(.311,-.058,-.31):tool.set(-.134,-.256,-.294),carry);
            body.quaternion.slerp(high?highGuard:lowGuard,carry);
            brace+=((high?.39:1)-brace)*carry;
            counter+=((high?.38:-.26)-counter)*carry;
            stroke.advance+=((high?.08:.57)-stroke.advance)*carry;
            stroke.flare+=((high?.48:-.44)-stroke.flare)*carry;
            stroke.raise+=((high?.33:0)-stroke.raise)*carry;
          }
          pose.leftOpen=.58-.39*brace+.067*counter;
        }
        // Free hand follows the player, not the rotated head of the axe.
        if(blade){
          // The off hand opens at guard, folding clear before the elbow crosses.
          free.set(-.223-.102*brace+.018*counter,-.183-.132*brace-.016*counter,
            -.306+.204*brace-.012*counter);
        }else free.set(-.168,-.212,-.338);
        free.sub(body.position).applyQuaternion(inv.copy(body.quaternion).invert());
        if(clip==='select'){
          const delay=1-ease(.12,.61,p), counter=lift(p,.17,.438,.467,.885);
          free.y+=.025*counter-.174*delay;
          free.x+=.066*delay-.021*counter;
          free.z+=.06*delay-.029*counter;
          pose.leftOpen+=.22*counter-.18*delay;
        }
        anchors.left.position.lerp(free,1-pose.leftGrip);
        anchors.left.quaternion.slerp(inv,1-pose.leftGrip);
        if(blade){
          anchors.left.rotateY(-.11-.30*brace);
          anchors.left.rotateX(.46-.38*brace+.09*counter);
          anchors.left.rotateZ(-1.17+.31*brace-.13*counter);
        }
      }
      root.updateMatrixWorld(true);
      return api;
    },
  };
  return api.sample('idle_0',0);
}
