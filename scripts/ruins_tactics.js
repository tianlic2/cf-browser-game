// Orders use walkable nodes, not XZ alone. Shared positions are snapshots of
// noise, sight or a casualty. No player transform enters this planner.
const pos=a=>a.group.position;
const distance=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z);
const near=(p,q,r)=>Math.abs(p.y-q.y)<.68&&distance(p,q)<r;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

// Branches meet in the outer court. Downstairs the treasury and upper
// gallery approach the throne from opposite sides of the great stair.
const sectors={
 hall:[[-3,1.28,-15],[3,1.28,-13],[0,1.28,-10]],
 grove:[[-24,0,-18],[-16,0,-21],[-13,0,-15]],
 east:[[19.5,0,-14],[25,0,-18],[14,0,-12]],
 high:[[19.78,3.6,-14],[9.55,3.6,-14],[4,4,-14]],
 bell:[[-20,0,9],[-15.8,0,8],[-13,0,12]],
 court:[[0,0,14],[-5,0,11],[6,0,10]],
 walk:[[19.5,.136,5],[25,0,8],[19,0,15]],
 gate:[[4.4,.48,23],[-4.4,.48,23],[0,.48,23]],
 flank:[[-12,0,26],[-8,0,27],[10,0,25],[15,0,20]],
 grotto:[[-18,-3.24,-12],[-19.4,-2.98,-15]],
 fork:[[-11.4,-6.3,-21.3]],
 gallery:[[2,-11.52,-6],[-14,-11.52,-6]],
 vault:[[-25.4,-16.2,10]],
 throne:[[2,-16.2,10],[-8,-16.2,10],[12,-16.2,18]]
};
const routes=[
 ['hall','court','gate','flank','bell'],
 ['grove','bell','flank','gate','court'],
 ['east','walk','court','gate','bell'],
 ['hall','bell','court','walk','east'],
 ['high','walk','flank','gate','court'],
 ['grove','grotto','fork','gallery','throne','vault','fork','grotto'],
 ['east','walk','gate','flank','court'],
 ['grove','hall','court','flank','walk']
];

export function createPalaceTactics(nav,clearRay){
  nav.update({x:0,y:0,z:-34});
  const connected=nav.distance;
  function project(x,y,z,range=1.8){
    const i=nav.nearest(x,z,y);
    if(i<0||connected[i]<0)return null;
    const q=nav.point(i);
    return Math.abs(q.y-y)<.69&&Math.hypot(x-q.x,z-q.z)<range?q:null;
  }
  // Columns, trunks and wall returns. Exclude treads and floor slabs.
  const solids=nav.colliders.filter(b=>b.h-b.y0>1.35&&Math.min(b.hx,b.hz)<2.6);
  const posts={};
  for(const [key,pts] of Object.entries(sectors))
    posts[key]=pts.map(([x,y,z])=>project(x,y,z)).filter(Boolean);
  let pending=null,cooldown=0,budget=0;
  function reset(){pending=null;cooldown=0}
  function assign(a,slot){
    a.palace={order:'deploy',goal:null,route:routes[slot%routes.length],
      index:0,cycle:0,post:null,wait:0,expiry:0,help:null,pair:null,search:null,
      retry:.12*(slot%5),exposure:0,stats:{calls:0,arrivals:0,cover:0,peeks:0}};
  }
  function order(a,name,q){
    const m=a.palace;
    if(m.goal!==q)a.routeWaypoint=null;
    m.goal=q;m.order=a.intent=name;
    return q;
  }
  function taken(q,a,all){
    return all.some(b=>b!==a&&!b.dead&&(near(q,pos(b),1.1)||
      (b.palace?.goal&&near(q,b.palace.goal,1.55))||
      (b.palace?.help&&near(q,b.palace.help.q,2.5))));
  }
  // Sample connected nodes on the same landing. A nearby point through a
  // wall or on a different floor cannot serve as the casualty's flank.
  function flank(a,centre,all,side,r){
    const p=pos(a),bearing=Math.atan2(p.z-centre.z,p.x-centre.x);
    for(const turn of [.86,1.4,.3,1.95,-.65,-1.4,0]){
      const angle=bearing+side*turn;
      const q=project(centre.x+r*Math.cos(angle),centre.y,centre.z+r*Math.sin(angle),1.25);
      if(q&&!taken(q,a,all)&&!near(q,centre,1.15)&&nav.clear(centre,q))return q;
    }
    return null;
  }
  function casualty(p){
    if(!cooldown&&!pending)pending={x:p.x,y:p.y,z:p.z};
  }
  function begin(dt,all,sight){
    budget=1;
    cooldown=Math.max(0,cooldown-dt);
    if(!pending)return;
    const centre=project(pending.x,pending.y,pending.z);
    pending=null;
    if(!centre)return;
    cooldown=2.4;
    nav.update(centre);
    const available=[];
    let assigned=0;
    for(const a of all){
      if(a.dead)continue;
      if(a.palace.help){assigned++;continue}
      if(sight.get(a)||a.airborne||a.blindT>0||a.reloadT>.7||a.pressure>.5)continue;
      const p=pos(a),i=nav.nearest(p.x,p.z,p.y);
      const steps=nav.distance[i];
      if(!(steps>=0&&steps*nav.step<112))continue;
      available.push({a,cost:steps*nav.step+(a.sniperCadence?5:0)});
    }
    available.sort((a,b)=>a.cost-b.cost);
    const limit=available.length>=4?2:1;
    for(const {a,cost} of available){
      if(assigned>=limit)break;
      const q=flank(a,centre,all,assigned?-1:1,assigned?4:2.7);
      if(!q)continue;
      const m=a.palace;
      m.help={q,delay:.28+.31*assigned+.09*Math.abs(Math.sin(a.seed)),
        ttl:clamp(5+cost*.46,6,55),hold:1.25,arrived:false};
      m.stats.calls++;assigned++;
    }
  }

  // Find an occluded shoulder and an adjacent clear firing line. Only one
  // soldier may run this bounded set of probes per simulation step.
  function coverPair(a,all){
    const p=pos(a),foe=a.awareness,dist=distance(p,foe);
    if(dist<3)return null;
    const ux=(foe.x-p.x)/dist,uz=(foe.z-p.z)/dist;
    const open=q=>clearRay(q.x,q.y+1.65,q.z,foe.x,foe.y+1.62,foe.z);
    const side=a.tacticalProfile.lane<0?-1:1;
    const at=(x,z)=>{
      const i=nav.index(x,z,p.y);
      if(i<0||connected[i]<0)return null;
      const q=nav.point(i);
      return Math.abs(q.y-p.y)<.58&&!taken(q,a,all)?q:null;
    };
    // Project the opponent's line through each nearby pillar or wall end.
    // A collider only suggests a point. Actual mesh occlusion decides.
    const candidates=[];
    for(const b of solids){
      if(b.h<p.y+1.52||b.y0>p.y+1.15||
         Math.abs(b.x-p.x)>b.hx+7||Math.abs(b.z-p.z)>b.hz+7)continue;
      const x=b.x+clamp(p.x-b.x,-Math.max(0,b.hx-.45),Math.max(0,b.hx-.45));
      const z=b.z+clamp(p.z-b.z,-Math.max(0,b.hz-.45),Math.max(0,b.hz-.45));
      const dx=x-foe.x,dz=z-foe.z,len=Math.hypot(dx,dz);
      if(len<2)continue;
      const back=Math.min((b.hx+.93)/Math.max(.01,Math.abs(dx)),(b.hz+.93)/Math.max(.01,Math.abs(dz)));
      const q=at(x+back*dx,z+back*dz);
      if(!q||distance(p,q)>7||candidates.includes(q))continue;
      candidates.push(q);
    }
    candidates.sort((a,b)=>distance(p,a)-distance(p,b));
    for(const l of [2.5,-2.5,4,-4]){
      const q=at(p.x-uz*l*side+ux*1.7,p.z+ux*l*side+uz*1.7);
      if(q)candidates.push(q);
    }
    let probes=12;
    for(const hide of candidates){
      if(!nav.clear(p,hide))continue;
      if(--probes<0)return null;
      if(open(hide))continue;
      for(const offset of [1.65,-1.65,2.65,-2.65]){
        const peek=at(hide.x-uz*offset*side,hide.z+ux*offset*side);
        if(!peek||distance(peek,hide)<1||!nav.clear(hide,peek))continue;
        if(--probes<0)return null;
        if(open(peek))
          return {hide,peek,phase:'break-contact',ttl:3.25,hold:.36+.3*Math.abs(Math.sin(a.seed))};
      }
    }
    return null;
  }

  function patrol(a,dt,all,dangers){
    const m=a.palace,p=pos(a);
    if(m.post&&(near(p,m.post,1.55)||(m.expiry-=dt)<=0)){
      m.post=null;m.wait=.23+.55*Math.abs(Math.sin(a.seed+m.index));
    }
    if((m.wait-=dt)>0)return order(a,'scan',p);
    if(!m.post){
      let best=Infinity;
      for(let j=0;j<m.route.length&&!m.post;j++){
        const sector=m.route[m.index++];
        if(m.index===m.route.length){
          m.index=0;m.cycle++;
          // Rotate the underground sweep between patrols. Even a reduced
          // squad eventually checks downstairs without tracking the player.
          m.route=routes[(a.tacticalProfile.slot+5*m.cycle)%routes.length];
        }
        const options=posts[sector];
        for(let i=0;i<options.length;i++){
          const q=options[i];
          if(near(p,q,2.4))continue;
          let score=distance(p,q)*.09+Math.sin(a.seed+2*i+m.cycle*2.3)+(taken(q,a,all)?8:0);
          for(const zone of dangers)if(Math.abs(zone.y-q.y)<2)
            score+=Math.max(0,1-distance(q,zone)/zone.radius)*zone.weight*5;
          if(score<best){best=score;m.post=q}
        }
      }
      if(!m.post)return order(a,'scan',p);
      m.expiry=clamp(6+distance(p,m.post)*.52+Math.abs(p.y-m.post.y)*1.5,9,38);
    }
    return order(a,'push',m.post);
  }

  function plan(a,dt,all,dangers){
    const p=pos(a),m=a.palace,foe=a.awareness;
    m.retry=Math.max(0,m.retry-dt);
    m.exposure=foe.visible?m.exposure+dt:Math.max(0,m.exposure-dt*.7);
    if(m.help&&(m.help.ttl-=dt)<=0)m.help=null;
    if(a.coverT>.12||a.seekCover)m.underFire=.9;
    m.underFire=Math.max(0,(m.underFire||0)-dt);
    const urgent=m.underFire>0||a.reloadT>0;
    a.coverT=0;a.seekCover=false;
    if(!m.pair&&foe.memory>0&&!a.airborne&&a.blindT<=0&&
       (urgent||m.exposure>.62+.12*(a.tacticalProfile.slot%5))&&!m.retry&&budget){
      budget--;m.retry=.94;
      m.pair=coverPair(a,all);
      if(m.pair)m.stats.cover++;
    }
    const c=m.pair;
    if(c){
      if((c.ttl-=dt)<=0||foe.memory<=0||foe.visible&&distance(p,foe)<3){
        m.pair=null;m.retry=1.6;
      }else{
        if(c.phase==='break-contact'&&near(p,c.hide,.44)){
          c.phase='shelter';c.ttl=Math.max(1.65,a.reloadT+1);
        }
        if(c.phase==='shelter'&&a.reloadT<=0&&(c.hold-=dt)<=0){
          c.phase='peek';c.ttl=1.6;m.stats.peeks++;
        }
        if(c.phase!=='peek'){
          a.coverT=.12;
          return order(a,c.phase,c.hide);
        }
        if(!near(p,c.peek,.5))return order(a,'peek',c.peek);
        m.pair=null;m.exposure=0;m.retry=2.2;
      }
    }
    if(foe.visible){
      m.search=null;
      // Close a long sightline along the sides rather than trying to run
      // directly into the intervening pillars. Commit between bursts.
      if(distance(p,foe)>Math.max(17,a.tacticalProfile.radius+5)){
        if(!m.advance||(m.advance.ttl-=dt)<=0){
          const centre=project(foe.x,foe.y,foe.z,2.5);
          const q=centre&&flank(a,centre,all,Math.sign(a.tacticalProfile.lane),
            clamp(a.tacticalProfile.radius,7,16));
          m.advance={q,ttl:2.1+.18*(a.tacticalProfile.slot%4)};
        }
        if(m.advance.q&&!near(p,m.advance.q,1.4))return order(a,'flank',m.advance.q);
      }else m.advance=null;
      return order(a,'engage',null);
    }
    m.advance=null;
    if(m.help&&(m.help.delay-=dt)<=0){
      const h=m.help;
      if(near(p,h.q,1.25)){
        if(!h.arrived){h.arrived=true;m.stats.arrivals++}
        if((h.hold-=dt)<=0)m.help=null;
      }
      return order(a,'reinforce',h.q);
    }
    if(foe.memory>0){
      if(!m.search||!near(m.search.last,foe,4.5)){
        const last={x:foe.x,y:foe.y,z:foe.z},centre=project(last.x,last.y,last.z,3);
        // Hold an approach angle instead of stacking on the last sighting.
        const lane=Math.sign(a.tacticalProfile.lane);
        const q=centre&&(flank(a,centre,all,lane,clamp(a.tacticalProfile.radius*.62,5,12))||
          flank(a,centre,all,lane,3.5)||centre);
        m.search={last,q};
      }
      if(m.search.q)return order(a,'investigate',m.search.q);
    }else m.search=null;
    return patrol(a,dt,all,dangers);
  }
  function disengage(a){
    // Keep the patrol leg across a player death. Only contact-specific
    // orders expire, so soldiers do not all backtrack to their entry lanes.
    const m=a.palace;
    m.help=m.pair=m.search=m.advance=m.goal=null;
    m.order='regroup';m.exposure=m.underFire=0;
  }
  return {plan,begin,assign,disengage,casualty,reset};
}
