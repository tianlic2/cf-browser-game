// Tactical choices for the two demolition squads. Walking goals stay in
// the connected component; ledges are directional excursions from it.
import {Vector3} from 'three';

const pos=a=>a.group.position;
const dist=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const gravity=21, radius=.45;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));

// Survey stations: centreline on the approach, facing, distance to the lip,
// and a sample just inside its actual load-bearing face. No new nav edges
// are added across walls or between the upper street and the tunnel.
const stations=[
  ['yard',-16.9246,-.091,-32.583,-1,0,1.128],
  ['store',5.830,1.372,-48.555,1,0,2.835],
  ['west',-21.3582,1.859,-45.1408,1,0,3.078],
  ['freight',21.846,-1.554,-32.9489,-1,0,-.091],
  ['cross',-25.9689,1.372,34.5726,0,1,2.835],
  ['lane',-26.5786,1.372,-11.5132,0,1,2.591],
  ...[-7.3456,-3.9319,-.5181,2.8956,6.3094].map((z,i)=>['sill'+i,5.7526,1.859,z,-1,0,2.469])
];

function survey(map,connected){
  const nav=map.navigation,links=new Map();
  for(const [key,x,y,z,u,v,level] of stations){
    const window=key.startsWith('sill');
    const edge={x:x+u*.51,y:level,z:z+v*.51};
    const point=(d,h)=>({x:edge.x+u*d,y:h,z:edge.z+v*d});
    const start=point(-1.18,y),on=point(window?.24:.63,level);
    const i=nav.nearest(start.x,start.z,y);
    if(i<0||connected[i]<0||!nav.clear(nav.point(i),start))continue;
    const floor=map.surfaceAt(start.x,start.z,y+.08);
    const lip=map.flatFooting(on.x,on.z,level-.015,level+.015,.07);
    if(!Number.isFinite(floor)||Math.abs(floor-y)>.06||!Number.isFinite(lip)||
       lip-floor>map.jumpProfile.rise+map.jumpProfile.tuck)continue;
    start.y=floor;on.y=lip;
    const end=window?point(2.28,0):start;
    if(window){
      end.y=map.surfaceAt(end.x,end.z,floor+.1);
      const exit=nav.nearest(end.x,end.z,end.y);
      if(!Number.isFinite(end.y)||exit<0||connected[exit]<0||floor-end.y>4)continue;
    }
    if(map.headroom(on.x,on.z,lip,radius)<1.78)continue;
    links.set(key,{key,start,on,end,edge,window,u,v});
  }
  return links;
}

// Per-actor traversal. Integrate lift and gravity in small steps, carrying
// velocity across the lip. Only the legs retract on a high jump. Horizontal
// displacement uses the same solid and actor sweeps as ordinary soldiers.
class Traverse {
  constructor(link,map){
    this.link=link;this.map=map;this.stage='align';this.t=0;this.phase=0;
    this.tuck=0;this.vy=0;this.stall=0;this.done=false;
  }
  step(a,dt){
    const p=pos(a),m=a.objective,{start,on,end,edge,u,v,window}=this.link;
    const n=Math.ceil(dt*90),h=dt/n;
    let landed=false;
    a.vel.set(0,0,0);
    if(this.stage==='watch'){
      this.t+=dt;
      this.tuck=Math.max(0,this.tuck-2.8*dt);
      if(this.t<this.hold && !m.recall && !m.help && !a.reloadT && a.pressure<.38)return false;
      this.stage='down';this.t=0;this.vy=0;this.tuck=0;
    }
    for(let j=0;j<n&&!this.done;j++){
      this.t+=h;
      const along=(p.x-edge.x)*u+(p.z-edge.z)*v;
      if(this.stage==='align'){
        const d=dist(start,p);
        if(this.t>1.25||a.blindT>0||a.reloadT>0||m.recall||m.help||a.actorBlockedAt(on.x,on.z,on.y)||
           window&&a.actorBlockedAt(end.x,end.z,end.y)){
          this.done=true;break;
        }
        if(d>.055){
          const k=Math.min(1,3.65*h/d);
          a.moveBy((start.x-p.x)*k,(start.z-p.z)*k);
          p.y=a.navigation.heightAt(p.x,p.z,p.y);
          continue;
        }
        if(this.t<.13)continue;
        // Recheck the actual takeoff, including uneven ground near the mark.
        const rise=on.y-p.y,profile=this.map.jumpProfile;
        if(rise>profile.rise+profile.tuck){this.done=true;break}
        this.stage='up';this.t=0;
        this.lift=profile.liftFor(rise);
        this.vy=profile.speed(gravity);
        this.apex=this.vy/gravity;
        a.airborne=true;a.jumpCooldown=1.6;
        m.stats.launches++;
      }
      const back=this.stage==='down';
      const progress=back?-1:1;
      const pace=window?3.85:back?3.15:along<-.46?3.05:4.15;
      const travel=Math.min(pace*h,Math.max(0,back?along+1.18:window?2.28-along:.64-along));
      const x=p.x,z=p.z;
      // While stepping off an edge, use zero climb and retain support until
      // the rear of the capsule has cleared the face.
      a.airborne=true;
      a.moveBy(progress*u*travel,progress*v*travel);
      const delta=Math.hypot(p.x-x,p.z-z);
      this.stall=travel>.001&&delta<.0001?this.stall+h:0;
      const old=p.y;
      const top=this.map.flatFooting(p.x,p.z,old-.4,old+.001,.449);
      const floor=Math.max(top,this.map.surfaceAt(p.x,p.z,old+.001));
      // A live body that enters the landing area after takeoff remains
      // solid. Wait on contact rather than descending through its head.
      let actorTop=-Infinity;
      if(this.vy<=0)for(const b of a.actorBodies){
        if(b===a||b.dead)continue;
        const q=b.group?.position||b.pos;
        const head=q.y+1.78;
        if(head<=old+.001&&head>floor&&dist(p,q)<radius*2)actorTop=Math.max(actorTop,head);
      }
      const pull=this.stage==='up'?this.lift*clamp((this.t-.07)/.18,0,1):this.tuck;
      const next=old+this.vy*h-.5*gravity*h*h+pull-this.tuck;
      this.vy-=gravity*h;this.tuck=pull;
      this.phase=this.stage==='up'?Math.min(.94,this.t/(2*this.apex)):Math.min(.95,.48+this.t);
      const gap=this.map.headroom(p.x,p.z,old,radius);
      if(next>old && gap<1.78-pull+next-old){
        p.y=old+Math.max(0,gap-1.78+pull);this.vy=Math.min(0,this.vy);
      }else p.y=next;
      if(Number.isFinite(actorTop)&&p.y<=actorTop){
        p.y=actorTop;this.vy=0;
        continue;
      }
      if(this.vy<=0&&p.y<=floor+.0001){
        p.y=floor;this.vy=0;
        if(this.stage==='up' && Math.abs(floor-on.y)<.035){
          if(!window){
            if(dist(p,on)>.62 && this.stall<.42)continue;
            if(dist(p,on)>.62){this.stage='down';this.t=0;continue;}
            this.stage='watch';this.hold=1.35+Math.abs(Math.sin(a.seed))*1.75;
            m.stats.boxes++;
          }else this.stage='through';
          this.t=0;landed=true;
        }else if(this.stage==='up'||Math.abs(floor-on.y)>.08){
          if(window && (p.x-edge.x)*u+(p.z-edge.z)*v>.94)m.stats.windows++;
          this.done=true;landed=true;
        }
        a.airborne=false;
        if(this.stage==='watch')break;
        if(this.stall>.5&&this.stage!=='watch'){
          // Do not push through another character occupying the exit.
          if(this.stage==='through'){this.stage='down';this.t=0;this.stall=0}
          else if(this.stage==='down'&&this.stall>1.3){
            // Reassess the exit after a short hold instead of shoving a live
            // player or jittering into the back of a teammate.
            this.stage='watch';this.hold=.7;this.t=this.stall=0;
          }
        }
      }
    }
    if(landed)a.onFootstep?.(p.x,p.z,p.y,0,.5);
    if(this.done){
      m.crossing=null;m.post=null;m.rest=.54+Math.abs(Math.sin(a.seed))*.62;a.jumpCooldown=1.35;
      a.routeWaypoint=null;a.airborne=false;a.jumpTime=a.jumpVelocity=0;
    }
    return landed;
  }
}

export function quarterTactics(map,defense,anchor,clear){
  const nav=map.navigation,connected=nav.distance;
  const links=survey(map,connected);
  const from=new Vector3(),to=new Vector3();
  // Guard posts cover different approaches; the two forward lanes lead
  // beyond the sites. Project all offsets once, never during a frame.
  const lanes=map.sites.map((s,k)=>[
    ...defense[k],
    anchor(s.x*.85,-29,s.y),anchor(s.x*.88,-14,3),
    anchor(s.x*.76,2,3),anchor(s.x*.65,17,4)
  ]);
  const middle=[anchor(-1,5,-1),anchor(-5,17,2),anchor(2,25,4),anchor(0,36,5)];
  function assign(a,round){
    const m=a.objective;
    Object.assign(m,{order:'deploy',jumpProfile:map.jumpProfile,patrol:null,next:0,rest:0,post:null,help:null,checked:false,
      round,cycle:0,scan:.15*m.slot,hide:null,retreat:0,peek:null,peekTime:0,recall:false,
      stats:{launches:0,boxes:0,windows:0,assists:0,arrivals:0,covers:0,sheltered:0,peeks:0}});
  }

  // Only the fallen teammate's last position is shared. Find a reachable
  // flank on that layer, even when the casualty was on an isolated crate.
  function flank(p,angle,r,avoid){
    let best=null,score=Infinity;
    const x=p.x+Math.cos(angle)*r,z=p.z+Math.sin(angle)*r;
    for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){
      const i=nav.index(x+dx*nav.step,z+dz*nav.step,p.y);
      if(i<0||connected[i]<0)continue;
      const q=nav.point(i);
      if(avoid&&dist(q,avoid)<3||dist(q,p)<1.3)continue;
      const v=dist(q,{x,z})+Math.abs(q.y-p.y)*2;
      if(v<score){best=q;score=v}
    }
    return best;
  }

  function casualty(p,friendly,all,carrier,runner,operator){
    const near=flank(p,0,2.6)||flank(p,Math.PI,2.6);
    if(!near)return;
    nav.update(near);
    const candidates=[];
    for(const a of all){
      const m=a.objective;
      if(a.dead||m.friendly!==friendly||a===operator||a===runner||a===carrier||
        m.target||m.help||a.blindT>.2)continue;
      const q=pos(a),i=nav.nearest(q.x,q.z,q.y);
      const approach=m.crossing?.link.start;
      const steps=nav.distance[approach?nav.nearest(approach.x,approach.z,approach.y):i];
      if(steps<0||steps*nav.step>88)continue;
      candidates.push({a,cost:steps*nav.step+(a.reloadT>0?5:0)+(m.crossing?6:0)});
    }
    candidates.sort((x,y)=>x.cost-y.cost);
    let last=null;
    const assigned=all.filter(a=>!a.dead&&a.objective.friendly===friendly&&a.objective.help).length;
    const count=Math.min(2-assigned,candidates.length>=4?2:1);
    for(let k=0;k<Math.min(count,candidates.length);k++){
      const {a,cost}=candidates[k],m=a.objective,q=pos(a);
      const angle=Math.atan2(q.z-p.z,q.x-p.x)+(k?-1.28:.44);
      const dest=flank(p,angle,k?5:2.5,last)||flank(p,angle+Math.PI,3.4,last);
      if(!dest)continue;
      m.help={dest,incident:{x:p.x,y:p.y,z:p.z},delay:.28+k*.41+.08*(m.slot%3),
        remaining:clamp(5+cost/3.4,7,20),hold:1.7+k*.7,arrived:false};
      last=dest;m.stats.assists++;
    }
  }

  function order(a,label,p){
    const m=a.objective;
    if(m.order!==label){a.routeWaypoint=null;m.order=label}
    a.intent=label;
    return p;
  }

  // A retreat must really break line of sight, and the return step must
  // expose a firing lane. Bound tests to nearby clear links, not all brushes.
  function cover(a,foe,all){
    const p=pos(a),m=a.objective;
    const d=dist(p,foe);
    if(d<4)return;
    const u=(foe.x-p.x)/d,v=(foe.z-p.z)/d;
    const side=(m.slot+m.cycle)%2?1:-1;
    from.set(foe.x,foe.y+1.49,foe.z);
    for(const n of [1.65,-1.65,3,-3,4.6,-4.6]){
      const away=Math.abs(n)*.42;
      const i=nav.index(p.x-side*v*n-u*away,p.z+side*u*n-v*away,p.y);
      if(i<0||connected[i]<0)continue;
      const q=nav.point(i);
      if(Math.abs(q.y-p.y)>.55||a.actorBlockedAt(q.x,q.z,q.y)||
          all.some(b=>!b.dead&&b!==a&&b.objective.hide===q))continue;
      if(clear(from,to.set(q.x,q.y+1.36,q.z))||!nav.clear(p,q))continue;
      m.reachedCover=false;m.hide=q;m.peek={x:p.x,y:p.y,z:p.z};
      m.retreat=Math.max(a.reloadT+.35,dist(q,p)/2.6+.78+Math.abs(Math.sin(a.seed))*.55);
      m.stats.covers++;return;
    }
  }

  function decide(a,dt,base,foe,all,attacker,priority,armed){
    const p=pos(a),m=a.objective,i=m.slot;
    m.rest=Math.max(0,m.rest-dt);m.scan-=dt;
    m.cooldown=Math.max(0,(m.cooldown||0)-dt);
    m.recall=priority||armed;
    if(m.help){
      m.help.remaining-=dt;m.help.delay-=dt;
      if(m.help.remaining<=0||priority||armed)m.help=null;
    }
    if(m.crossing){
      const c=m.crossing;
      return order(a,c.stage==='watch'?'overwatch':c.link.window?'vault':'climb',
        c.stage==='watch'?p:c.stage==='down'?c.link.start:c.link.on);
    }
    if(priority||armed){
      m.post=m.patrol=null;m.retreat=m.peekTime=0;m.hide=null;
      return order(a,'objective',base);
    }
    if(foe&&m.scan<=0&&!a.airborne&&a.blindT<=0&&m.retreat<=0&&m.peekTime<=0){
      m.scan=1.15+.19*i;
      if(a.reloadT>0||a.pressure>.12||a.health<75||a.mag<a.magSize-1)cover(a,foe,all);
    }
    if(m.retreat>0){
      m.retreat-=dt;
      if(m.hide&&dist(p,m.hide)<.88&&!m.reachedCover){
        m.reachedCover=true;m.stats.sheltered++;
      }
      if(m.retreat<=0){
        m.hide=null;m.peekTime=m.reachedCover?1.95:0;
      }else return order(a,'break-contact',m.hide);
    }
    if(m.peekTime>0){
      m.peekTime-=dt;
      if(m.peekTime>0&&dist(p,m.peek)>.85)return order(a,'peek',m.peek);
      if(m.peekTime>0)m.stats.peeks++;
      m.peekTime=0;
    }
    if(foe){
      m.search=null;
      return order(a,'engage',null);
    }
    if(m.help&&m.help.delay<=0){
      const h=m.help;
      if(dist(p,h.dest)<1.45&&Math.abs(p.y-h.dest.y)<1.1){
        if(!h.arrived){h.arrived=true;m.stats.arrivals++}
        h.hold-=dt;
        if(h.hold<=0)m.help=null;
      }
      return order(a,'reinforce',h.dest);
    }
    if(a.awareness.memory>2.8){
      if(!m.search||dist(m.search,a.awareness)>3){
        m.search=flank(a.awareness,Math.atan2(p.z-a.awareness.z,p.x-a.awareness.x),3);
      }
      if(m.search)return order(a,'investigate',m.search);
    }else m.search=null;
    if(m.rest>0)return order(a,'scan',p);

    // One scout takes a high firing position; another can drop into the
    // low street. Vary the route across rounds and keep the carrier on foot.
    if(!m.checked){
      m.checked=true;
      const bay='sill'+((m.round+i+Math.floor(a.seed*2))%5);
      const key=attacker?(i===2?bay:i===4?'cross':null):
        [null,null,m.round%2?'yard':'store','west',bay][i];
      m.post=links.get(key);m.expire=25;m.cooldown=9;
    }else if(!m.post&&!m.cooldown&&!a.airborne&&!a.reloadT&&!a.blindT){
      // Reconsider a nearby vantage when entering another sector. Reserve
      // both the landing and the run-up; no duplicate queues at a window.
      m.cooldown=1.4+.23*i;
      const destination=m.patrol||base;
      let best=Infinity;
      for(const l of links.values()){
        const cost=dist(p,l.start);
        if(cost>6.5||l.key===m.lastPost||Math.abs(l.start.y-p.y)>.58||cost>=best)continue;
        if(l.window && (dist(destination,l.end)>dist(destination,p)-1 || destination.y>l.end.y+2))continue;
        if(!l.window&&i>=2&&dist(destination,l.start)>dist(destination,p)+2)continue;
        if(all.some(b=>!b.dead&&b!==a&&b.objective.post===l)||!nav.clear(p,l.start))continue;
        best=cost;m.post=l;m.expire=4;
      }
    }
    if(m.post){
      const l=m.post;m.expire-=dt;
      if(m.expire<=0||all.some(b=>b!==a&&!b.dead&&b.objective.crossing?.link===l))m.post=null;
      else{
        if(!a.airborne&&a.jumpCooldown<=0&&a.reloadT<=0&&a.blindT<=0&&
          dist(p,l.start)<1.38&&Math.abs(p.y-l.start.y)<.3&&nav.clear(p,l.start)){
          m.crossing=new Traverse(l,map);m.cooldown=16;m.lastPost=l.key;
          a.routeWaypoint=null;
        }
        return order(a,'approach-'+l.key,l.start);
      }
    }
    if(attacker&&((!m.atSite&&dist(p,base)>1.6)||m.way<3))return order(a,'advance',base);
    if(attacker)m.atSite=true;
    // Guards patrol between cover angles. Forward roles alternate probes
    // and resets instead of remaining at one site for the entire round.
    const lane=attacker?(dist(base,map.sites[0])<dist(base,map.sites[1])?0:1):i%2;
    if(m.patrol){
      m.next-=dt;
      if(dist(p,m.patrol)<1.55&&Math.abs(p.y-m.patrol.y)<1||m.next<0){
        m.patrol=null;m.rest=.72+Math.abs(Math.cos(a.seed+m.cycle))*(i<2?2.7:1.1);
        return order(a,'scan',p);
      }
    }
    if(!m.patrol){
      const seq=i<2||attacker?[i,5,(i+2)%5,(i+3)%5]:
        (m.round+i)%2?[6,7,8,6,5,2]:[5,7,6,8,7,1];
      const n=m.cycle++;
      m.patrol=i===4&&!attacker&&n<middle.length?middle[n]:lanes[lane][seq[n%seq.length]];
      m.next=clamp(5+dist(p,m.patrol)/2.55,7,24);
    }
    return order(a,i<2?'guard-patrol':'push',m.patrol);
  }
  return {assign,casualty,decide};
}
