import {gallery,bracket,horsehead,sweptEave,spandrel,silkRack} from './canal_craft.js';
import {crateHeight} from './canal_market.js';
import {shutter} from './canal_surfaces.js';
import {banks,berths} from './canal_plan.js';
const PI=Math.PI,black=['dark',0x998e83],cap=['stone',0xd7d2c5],timber=['wood',0x987157];
const swatches=[0x923832,0x395677,0xa77c5c,0x335659];

export function town(k,finish,lamps,rand){
  const {box,solid,hit,face,pipe,beam,ring,sign}=k;
  const post=(x,y,z,h,r,m)=>pipe([x,y,z],[x,y+h,z],r,m,10);
  function lamp(x,y,z){
    lamps.push([x,y,z]);
    post(x,y+.32,z,.33,.023,black);
    for(const s of [-1,1]){
      pipe([x,y+s*.21,z],[x,y+s*.34,z],.231,'lamp',8,.154);
      post(x,y+s*.36-.036,z,.072,.184,'dark');
      post(x,y+s*.31-.017,z,.034,.192,'brass');
    }
    post(x,y-.21,z,.42,.232,'lamp');
    for(let j=0;j<6;j++){
      const pos=(r,h)=>[x+r*Math.cos(j*PI/3),y+h,z+r*Math.sin(j*PI/3)];
      pipe(pos(.159,-.335),pos(.234,-.214),.009,timber,5);
      pipe(pos(.234,-.214),pos(.234,.214),.009,timber,5);
      pipe(pos(.234,.214),pos(.159,.335),.009,timber,5);
    }
    for(const offset of [-.298,.295]){
      post(x,y+offset,z,.012,.192,'dark');
      post(x,y+offset+.014,z,.009,.194,'brass');
    }
    post(x,y-.461,z,.081,.042,'brass');
    for(let i=-2;i<=2;i++){
      pipe([x,y-.447,z],[x+.019*i,y-.716+.011*Math.abs(i),z+.018*Math.sin(i*2)],.008,'red',5,.012);
    }
  }
  // A stepped, capped gable on each end and a shallow curved tiled roof.
  function roof(x,z,w,d,h,over=.68,white=true){
    const along=w>=d,run=along?w:d,depth=along?d:w;
    const at=(u,y,v)=>along?[x+u,y,z+v]:[x+v,y,z+u];
    const slab=(u,y,v,l,b,t,m)=>box(...at(u,y,v),along?l:t,b,along?t:l,m);
    const high=Math.min(2.76,depth*.29+.32),span=run/2+over,reach=depth/2+over;
    const curve=f=>h+high*(1-f)**1.48;
    for(const s of [-1,1]){
      for(let j=0;j<4;j++){
        const f=j/4,g=f+.25;
        face([at(-span,curve(f),s*reach*f),at(span,curve(f),s*reach*f),
          at(span,curve(g),s*reach*g),at(-span,curve(g),s*reach*g)],'roof');
      }
      slab(0,h-.067,s*reach,span*2,.14,.17,'roof');
      slab(0,h-.182,s*(reach-.084),span*2,.115,.17,black);
      slab(0,h-.254,s*(reach-.1),span*2,.052,.11,'wood');
      for(let j=0;j<2*span/.36;j++){
        const u=-span+j*.36;
        beam(at(u,h-.195,s*(reach-over)),at(u,h-.24,s*(reach-.03)),.094,.082,timber);
      }
      if(white){
        for(let j=-2;j<=2;j++){
          const top=h+high*(1.13-.324*Math.abs(j)),v=j*depth/5,u=s*(run*.5-.004);
          slab(u,(top+h)/2-.06,v,.24,top-h+.12,depth/5+.016,'plaster');
          slab(u,top+.068,v,.43,.138,depth/5+.21,'roof');
          slab(u,top-.09,v,.31,.07,depth/5+.06,'stone');
        }
      }
      for(const v of [-reach,reach])beam(at(s*span,h,v),at(s*span,h+high,0),.16,.17,'roof');
    }
    slab(0,h+high+.052,0,span*2+.24,.22,.33,'roof');
    for(const s of [-1,1])beam(at(s*(span-.68),h+high+.1,0),at(s*(span+.18),h+high+.4,0),.14,.17,'roof');
  }
  function house(x,z,w,d,i,side){
    const merchant=i===12||i===13,rich=merchant||i===7||i===10||i===11;
    const h=i===11?4.1:i===3?5.7:merchant?7.4:rich?7.98:5.7+(i*7%5)*.56;
    const c=hit(x,h*.5,z,w,h,d);c.walkable=false;
    box(x,.43,z,w+.03,.86,d+.03,'brick');box(x,.86,z,w+.085,.13,d+.085,'stone');
    box(x,h/2+.43,z,w-.024,h-.86,d-.024,['plaster',[0xe6e1d7,0xdbd8c6,0xf2eee8,0xc7c7c7][(i+(side>0?0:1))%4]]);
    roof(x,z,w,d,h,merchant?.82:.58);
    if(merchant)horsehead(k,x-side*(w/2-.18),z,side);
    for(let j=0;j<4;j++){
      const nx=[0,1,0,-1][j],nz=[1,0,-1,0][j],u=nx?d:w,v=nx?w:d,half=u/2;
      const at=(l,y,out=0)=>[x+nx*(v/2+out)+nz*l,y,z+nz*(v/2+out)-nx*l];
      const trim=(l,y,out,width,height,depth,m)=>box(...at(l,y,out),nx?depth:width,height,nx?width:depth,m);
      if(Math.abs(at(0,0)[0])>=47.9||Math.abs(at(0,0)[2])>=30.9)continue;
      const arcade=merchant&&nx===side;
      const bays=Math.max(1,Math.round(u/(rich?2.58:3.16))),bw=u/bays;
      const shop=arcade||rich||j===0&&z<0||j===2&&z>0;
      trim(0,h-.23,.03,u,.32,.19,black);
      if(h>5){
        trim(0,3.53,.04,u,.27,.18,'wood');
        trim(0,3.35,.08,u,.075,.23,'dark');
      }
      if(shop){
        const e=arcade?2.06:.74;
        trim(0,3.47,e/2,u+.21,.18,e,'dark');
        trim(0,3.4,e-.08,u+.21,.2,.18,'red');
        trim(0,3.32,e-.085,u+.21,.039,.2,'brass');
        if(arcade){
          for(let r=-half+.18;r<half-.1;r+=.41){
            trim(r,3.33,.96,.106,.168,2.1,'wood');
            trim(r,3.28,1.94,.118,.12,.16,'brass');
          }
          for(const r of [-half+.65,half-.66])silkRack(k,at,r,swatches,i+(r>0?1:0));
          for(let b=0;b<bays;b++){
            const mid=-half+bw*(b+.5);
            for(const [height,out] of [[3.14,1.88],[6.49,1.88]])spandrel(k,at,trim,mid,height,out,bw);
            for(let a=-2;a<=2;a++){
              const l=mid+a*bw/5;
              trim(l,3.313,1,.029,.038,1.85,'dark');
            }
          }
          hit(...at(0,3.49,1.03),2.05,.25,u);
          gallery(k,at,trim,half,e,bays);
          for(const s of [-1,1]){
            const end=(u,y,t)=>at(s*(half+t),y,.995+u);
            const cap=(u,y,t,w,h,d,m)=>trim(s*(half+t),y,.995+u,d,h,w,m);
            gallery(k,end,cap,.995,.07,1);
          }
          for(let j=0;j<=bays;j++){
            const offset=(j===0?.12:j===bays?-.12:0),l=-half+bw*j+offset;
            const [px,,pz]=at(l,0,1.88);
            post(px,0,pz,6.98,.137,'red');post(px,0,pz,.28,.205,'stone');
            post(px,.038,pz,.06,.225,cap);post(px,.224,pz,.055,.219,cap);
            pipe([px,.28,pz],[px,.358,pz],.205,'stone',12,.157);
            post(px,.358,pz,.025,.151,'brass');
            hit(px,1.69,pz,.3,3.38,.3).walkable=false;
            bracket(k,at,trim,l,3.23,1.88);
            bracket(k,at,trim,l,6.57,1.88);
            for(const s of [-1,1])beam(at(l,2.72,1.88),at(l+s*.47,3.28,1.88),.11,.12,'wood');
            beam(at(l,6.19,1.88),at(l,7.16,.42),.145,.16,'wood');
          }
          sweptEave(k,at,trim,half,h);
          for(const l of [-bw,bw]){
            trim(l,6.52,1.53,.046,.32,.048,'dark');
            lamp(...at(l,5.97,1.53));
          }
        }else{
          for(let n=0;n<Math.floor(u/.24);n++){
            const l=-half+.12+n*.24;
            pipe(at(l,3.887,.03),at(l,3.542,e+.18),.066,'roof',6);
            trim(l,3.42,e+.015,.086,.113,.184,'wood');
          }
          face([at(-half,3.86,.03),at(half,3.86,.03),at(half,3.53,e+.12),at(-half,3.53,e+.12)],'roof');
        }
      }
      const door=(i+j)%bays;
      for(let b=0;b<=bays;b++){
        const l=-half+b*bw;
        if(shop||b===0||b===bays)trim(l,h*.5,.016,.133,h,.17,'dark');
        if(b===bays)break;
        const a=l+bw*.5;
        if(!shop&&b!==door&&(b+i+j)%2===0){
          // Recessed octagonal garden light with a dark reveal in the white wall.
          const center=2.11,edge=Math.min(.64,bw*.34);
          const pt=(n,r,d)=>at(a+r*Math.cos((n+.5)*PI/4),center+r*Math.sin((n+.5)*PI/4),d);
          for(let v=0;v<8;v++){
            face([at(a,center,.016),pt(v,edge,.016),pt(v+1,edge,.016)],'dark');
            beam(pt(v,edge,.065),pt(v+1,edge,.065),.133,.097,'stone');
            beam(pt(v,edge-.105,.091),pt(v+1,edge-.105,.091),.034,.042,'wood');
          }
          for(let n=-2;n<=2;n++){
            const length=edge*(n===0?.84:Math.abs(n)===1?.81:.62);
            trim(a+n*edge*.28,center,.055,.034,length*2,.039,'wood');
            trim(a,center+n*edge*.28,.056,length*2,.032,.038,'wood');
          }
          trim(a,center-edge-.02,.089,edge*1.43,.083,.237,'stone');
        }
        if(shop||b===door){
          const isDoor=b===door||!shop,lit=arcade||rand()>.52;
          const bottom=isDoor?.13:1.04,top=3.12;
          shutter(k,...at(a,(bottom+top)/2,.063),bw-.22,top-bottom,j*PI/2,(lit?0:2)+(isDoor?0:1),lit?0xeae0d2:0xcacdd4);
          if(shop){
            trim(a,2.834,.104,bw-.24,.072,.105,'dark');
            trim(a,2.793,.153,bw-.24,.014,.019,'brass');
            for(let q=-3;q<=3;q++)trim(a+q*(bw-.25)/8,3,.106,.036,.248,.042,'wood');
            if(!isDoor){
              for(let q=-2;q<=2;q++)trim(a+q*(bw-.31)/5,.51,.099,.048,.67,.052,timber);
              for(const y of [.254,.781])trim(a,y,.119,bw-.19,.051,.061,'wood');
            }
          }
          // Deep jambs, lacquered transom and projecting rails catch the lamps.
          for(const s of [-1,1]){
            trim(a+s*(bw*.5-.127),(top+bottom)/2,.095,.077,top-bottom,.109,'wood');
            trim(a+s*(bw*.5-.18),(top+bottom)/2,.132,.02,top-bottom,.034,timber);
          }
          trim(a,bottom+(top-bottom)*(isDoor?.358:.236),.091,bw-.26,.061,.078,'wood');
          if(isDoor){
            trim(a,(top+bottom)/2,.089,.047,top-bottom,.075,'dark');
            if(merchant)for(const s of [-1,1]){
              ring(...at(a+s*bw*.083,1.36,.145),.092,.015,'brass',nx?'x':'z',12);
            }
          }else for(let n=-1;n<=1;n++)trim(a+n*(bw-.22)*.249,(top+bottom)/2,.096,.038,top-bottom,.077,'wood');
          trim(a,top+.05,.09,bw-.07,.14,.19,'wood');
          trim(a,bottom-.04,.114,bw-.095,.114,.26,isDoor?'stone':'dark');
          if(!isDoor)trim(a,.52,.024,bw-.1,.73,.105,black);
          if(h>5.8&&!(merchant&&nz&&b===(nz===side?0:1))){
            const lit=arcade?b!==1:rand()>.53;
            shutter(k,...at(a,(h+3.62)*.5,.046),bw-.23,h-4.29,j*PI/2,lit?1:3,lit?(b%2?0xffdcad:0xc0ad98):0xe3e6eb);
            for(let n=-1;n<=1;n++)trim(a+n*(bw-.23)*.249,(h+3.62)*.5,.085,.052,h-4.29,.09,'wood');
            trim(a,h-.68,.088,bw-.19,.065,.15,'wood');
            trim(a,3.91,.099,bw,.11,.23,'dark');
          }
          if(arcade||b===door&&shop&&u>=5){
            const [lx,ly,lz]=at(a,2.7,arcade?1.55:.48);
            lamp(lx,ly,lz);
            if(!arcade){
              trim(a,3.186,.337,.088,.082,.713,'wood');
              beam(at(a,2.917,.105),at(a,3.181,.403),.042,.05,'brass');
            }
          }
          if(b===door&&shop&&u>4){
            const label=merchant?(side===1?'望江楼':'锦绣坊'):['茶行','米铺','酒坊','春和','漕运','清溪'][i%6];
            trim(a,3.33,.27,1.52,.39,.08,black);
            sign(...at(a,3.33,.317),1.38,.345,label,j*PI/2,'#ffd38b');
          }
        }
      }
    }
  }
  function crate(x,z,w,d,i){
    const h=crateHeight(i),soft=i%3===0;
    hit(x,h*.5,z,w,h,d).walkable=false;
    const n=soft?2:1;
    for(let j=0;j<n;j++){
      const b=h/n,y=(j+.5)*b;
      if(soft)for(const u of [-1,1]){
        const knotX=x+u*w*.32;
        for(const v of [-1,1]){
          const knotZ=z+v*d*.32;
          ring(knotX,y+b*.5+.012,knotZ,.049,.015,'wood');
          for(const offset of [-.015,.015]){
            pipe([x-w*.5,y+b*.5,knotZ+offset],[x+w*.5,y+b*.5,knotZ+offset],.012,'bale',6);
            pipe([knotX+offset,y+b*.5,z-d*.5],[knotX+offset,y+b*.5,z+d*.5],.012,'bale',6);
          }
        }
      }
      box(x,y,z,w-.058,b-.032,d-.058,soft?['bale',j?0xe7c497:0xe6dbc2]:['wood',i%2?0xb09c83:0xd5b490]);
      for(const s of [-1,1]){
        const band=soft?.043:.104,col=soft?'dark':'wood';
        box(x+s*w*.32,y,z,band,b,d,col);
        box(x,y,z+s*d*.32,w,b,band,col);
        if(!soft){
          for(const t of [-1,1]){
            box(x,y+s*(b/2-.064),z+t*(d/2-.041),w,.128,.082,timber);
            box(x+t*(w/2-.042),y+s*(b/2-.064),z,.084,.128,d,timber);
            box(x+s*(w/2-.058),y,z+t*(d/2-.058),.12,b,.12,'dark');
            for(const v of [-1,1])box(x+s*(w/2-.06),y+v*(b/2-.09),z+t*(d/2-.048),.136,.175,.11,'brass');
          }
          for(const j of [-1,1]){
            box(x+s*(w/2-.037),y+j*(b/2-.065),z,.086,.13,d,timber);
            box(x+s*(w/2-.046),y,z+j*(d/2-.058),.116,b,.12,'dark');
          }
          for(let line=1;line<5;line++){
            box(x+s*(w/2-.025),y,z+d*(line/5-.5),.014,b-.21,.012,black);
            box(x+w*(line/5-.5),y,z+s*(d/2-.025),.012,b-.21,.014,black);
          }
          beam([x-w*.39,y-b*.37,z+s*(d*.5-.023)],[x+w*.39,y+b*.37,z+s*(d*.5-.023)],.071,.116,'wood');
          beam([x+s*(w*.5-.023),y-b*.37,z-d*.39],[x+s*(w*.5-.023),y+b*.37,z+d*.39],.071,.116,'wood');
        }
      }
    }
  }
  for(const side of [-1,1]){
    solid(27*side,-.48,0,42,.96,62,'paving');
    // Recessed canal retaining blocks.
    for(let j=-31;j<31;j+=2){
      box(6.05*side,-.55,j+1,.31,1.04,1.992,'brick');
      box(6.15*side,.014,j+1,.53,.104,1.99,'stone');
    }
    for(const [a,b] of [[-31,-23.2],[-18.8,-3.2],[3.2,18.8],[23.2,31]]){
      const n=Math.ceil((b-a)/2.45);
      // Deep canal is closed to actors only. Shots and sight pass the open air.
      for(let j=0;j<=n;j++){
        const z=a+(b-a)*j/n;
        post(side*6.14,0,z,.69,.115,'stone');post(side*6.14,.55,z,.065,.14,'dark');
        if(j){
          const end=t=>[side*6.14,.54-.104*Math.sin(t*PI),z-(b-a)/n*(1-t)];
          for(let v=0;v<5;v++)pipe(end(v/5),end((v+1)/5),.023,'bale',6);
          for(const y of [.474,.51,.55])ring(side*6.14,y,z,.139,.019,'bale','y',10);
        }
      }
    }
  }
  for(const [lo,hi] of [[-31,-23.2],[-18.8,-3.2],[3.2,18.8],[23.2,31]]){
    const river=hit(0,4.5,(lo+hi)/2,11.99,11,hi-lo);
    river.walkable=false;river.actorOnly=true;
  }
  finish('banks');
  banks((kind,x,z,w,d,i,side)=>{
    if(kind==='houses'){
      house(x,z,w,d,i,side);
      if(i===6||i===11||i===13)finish('homes-'+side+'-'+i);
    }else if(kind==='cargo')crate(x,z,w,d,i);
    else if(kind==='walls'){
      const h=i===10||i===13||i===14?1.94:1.06;
      hit(x,h*.5,z,w,h,d).walkable=false;
      box(x,h*.5,z,w-.065,h-.05,d-.065,'brick');
      box(x,h-.065,z,w,.13,d,'stone');
      box(x,.096,z,w,.19,d,'stone');
      if(i===10)box(x,h-.25,z,w+.01,.07,d+.01,['red',side>0?0x607da3:0xff844a]);
    }
    if(kind==='cargo'&&i===20)finish('market-'+side);
  });
  function arch(){
    // Actual treads and deck are the support shapes, including the top landing.
    const top=1.8;
    solid(0,top-.21,0,6.4,.42,6.4,'paving');
    for(const s of [-1,1]){
      for(let j=0;j<10;j++){
        const x=s*(8.71-.58*j),y=(j+1)*.18;
        hit(x,y/2-.06,0,.58,y+.12,6.4);
        const depth=Math.abs(x)>5.9?y+.16:.215;
        for(let n=0;n<5;n++){
          const a=n===0?-3.2:(n-2.5)*1.28+(j%2?.29:-.29);
          const b=n===4?3.2:(n-1.5)*1.28+(j%2?.29:-.29);
          box(x,y-depth/2,(a+b)/2,.58,depth,b-a-.008,['stone',(j+n)%2?0xf0f2ee:0xe1e3dc]);
        }
        box(x,y-depth/2-.013,0,.573,depth,6.4,'brick');
        box(x+s*.276,y-.028,0,.075,.055,6.38,cap);
        for(const side of [-1,1]){
          box(x,y-.075,3.176*side,.583,.246,.095,cap);
          box(x,y-.225,3.14*side,.583,.27,.122,'brick');
          // A continuous cheek to the stair outside the arch abutments.
          if(Math.abs(x)>5.8)box(x,y*.5-.27,3.155*side,.583,y+.23,.112,'stone');
        }
      }
    }
    for(let j=0;j<24;j++){
      const a=PI*j/24,b=PI*(j+1)/24;
      const pt=(t,z,r)=>[5.8*Math.cos(t)*r,1.94*Math.sin(t)*r-.69,z];
      for(const s of [-1,1]){
        const z=s*3.19;
        const outer=t=>[5.8*Math.cos(t),Math.min(1.798,(9-5.8*Math.abs(Math.cos(t)))*.31+.031),z];
        face([pt(a,z,1),pt(b,z,1),outer(b),outer(a)],'brick');
        // Keyed voussoirs project beyond the spandrel. Recess the mortar joints.
        const p=(t,r)=>pt(t,z+s*.066,r);
        const l=a+.002,r=b-.002;
        face([p(l,1),p(r,1),p(r,1.154),p(l,1.154)],['stone',j%2?0xc3c9c6:0xe3e3d8]);
        face([pt(a,z,1),pt(b,z,1),p(r,1),p(l,1)],'stone');
        for(const t of [l,r])face([p(t,1),p(t,1.154),pt(t,z,1.154),pt(t,z,1)],'brick');
        beam(p(a,1.16),p(b,1.16),.065,.06,cap);
      }
      face([pt(a,-3.19,1),pt(b,-3.19,1),pt(b,3.19,1),pt(a,3.19,1)],'brick');
    }
    for(const s of [-1,1]){
      const z=s*3.04;
      for(let j=0;j<=12;j++){
        const x=-8.84+j*17.68/12,h=Math.min(top,(9-Math.abs(x))*.31);
        box(x,h+.52,z,.34,1.31,.34,'stone');box(x,h+1.13,z,.4,.135,.4,cap);
        box(x,h+1.26,z,.285,.14,.285,'stone');
        box(x,h+.966,z,.372,.056,.371,'brick');
        pipe([x,h+1.329,z],[x,h+1.414,z],.165,cap,8,.087);
        if(!j)continue;
        const u=x-17.68/12,b=Math.min(top,(9-Math.abs(u))*.31);
        const slope=t=>[u+(x-u)*t,b+(h-b)*t-.036,z];
        beam([u,b+1.039,z],[x,h+1.039,z],.327,.051,'stone');
        beam(slope(-.015),slope(1.015),.347,.298,cap);
        for(const [off,thick,mat] of [[.49,.78,'stone'],[.94,.14,cap],[.14,.155,cap]]){
          beam([u,b+off,z],[x,h+off,z],thick===.78?.225:.32,thick,mat);
        }
        const point=(t,y,out)=>[u+(x-u)*t,b+(h-b)*t+y,z+s*out];
        for(const y of [.223,.764])beam(point(.09,y,.126),point(.91,y,.126),.039,.056,cap);
        beam(point(.11,.81,.127),point(.89,.81,.127),.041,.035,'brick');
        for(const t of [.14,.86])beam(point(t,.22,.126),point(t,.76,.126),.079,.046,cap);
        for(const side of [-1,1]){
          beam(point(.34,.49,.138*side),point(.5,.65,.138*side),.064,.036,cap);
          beam(point(.5,.65,.138*side),point(.66,.49,.138*side),.064,.036,cap);
          beam(point(.34,.49,.138*side),point(.5,.33,.138*side),.064,.036,cap);
          beam(point(.5,.33,.138*side),point(.66,.49,.138*side),.064,.036,cap);
        }
        hit((x+u)/2,(h+b)/2+.57,z,x-u,1.05,.32).walkable=false;
      }
    }
  }
  arch();finish('moon-bridge');
  for(const z of [-21,21]){
    const north=z<0;
    hit(0,-.14,z,16,.39,4.4);
    for(let j=0;j<64;j++)box(-7.875+j*.25,-.038,z,.246,.186,4.4,['wood',j%4===0?0xbfa898:0xe1c9ae]);
    for(const s of [-1,1]){
      const lane=z+s*2.04;
      box(0,-.25,lane,16,.38,.3,'dark');
      hit(0,.57,lane,16,1.14,.28).walkable=false;
      for(const h of [.41,.985])box(0,h,lane,16,.105,.144,north?'red':'wood');
      for(let j=0;j<9;j++){
        const x=j*1.96-7.84;
        post(x,0,lane,north?3.63:1.22,.135,north?'red':'wood');
        post(x,.96,lane,.094,.155,'brass');
        if(north){
          if(j%2===0)lamp(x,2.75,lane-s*.4);
          box(x,3.36,z,.184,.2,4.51,'wood');
          const at=(u,y,d)=>[x+u,y,lane+s*d];
          const trim=(u,y,d,w,h,b,mat)=>box(...at(u,y,d),w,h,b,mat);
          bracket(k,at,trim,0,3.284,0);
          if(j!==8)spandrel(k,at,trim,.98,3.19,0,1.96);
          for(const m of [-1,1])beam([x,2.76,lane],[x+.64*m,3.37,lane],.132,.118,'red');
        }else if(j%2===1)post(x,-1,lane,1.3,.18,'dark');
      }
      if(north)for(let j=0;j<65;j++)box(-7.68+.24*j,.692,lane,.049,.59,.07,'wood');
    }
    if(north){
      hit(0,3.66,z,16.8,.54,5.3).walkable=false;
      roof(0,z,16,4.38,3.72,.58,false);
      box(0,3.59,z,16,.17,4.36,'dark');
    }
    finish(north?'silk-bridge':'wharf');
  }
  // Old boats sit below the edge of the tow path.
  for(const [x,z,yaw] of berths){
    const at=(u,y,v)=>[x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw)];
    for(let j=0;j<10;j++){
      const p=(i,s,h)=>at(s*(.71-.43*((i-5)/5)**2)*(.8+h*.2),-.84+h*.65+.23*((i-5)/5)**4,i*.48-2.4);
      for(const s of [-1,1]){
        face([p(j,s,0),p(j+1,s,0),p(j+1,s,1),p(j,s,1)],'dark');
        beam(p(j,s,1),p(j+1,s,1),.069,.088,'wood');
      }
      face([p(j,1,.74),p(j+1,1,.74),p(j+1,-1,.74),p(j,-1,.74)],'wood');
      const arc=(i,v)=>at(.66*Math.cos(i*PI/10),-.08+1.19*Math.sin(i*PI/10),v);
      face([arc(j,-.7),arc(j+1,-.7),arc(j+1,1.32),arc(j,1.32)],'canopy');
      for(const v of [-.71,1.33])pipe(arc(j,v),arc(j+1,v),.033,'dark',6);
      if(j%2===0)beam(arc(j,-.71),arc(j,1.33),.036,.027,timber);
      for(const t of [-.7,.27,1.32])pipe(arc(j,t),arc(j+1,t),.022,'wood',6);
    }
    for(const side of [-1,1]){
      const p=at(.55*side,-.061,.64);
      box(...p,.12,.54,.96,'wood',yaw);
    }
    box(...at(0,-.03,-.25),.82,.52,.664,'bale',yaw);
    for(const s of [-1,1])box(...at(s*.24,-.024,-.25),.034,.538,.694,'dark',yaw);
    for(const v of [-1.65,-1.11,1.65])beam(at(-.58,-.066,v),at(.58,-.066,v),.16,.09,'wood');
    for(const dir of [-1,1]){
      face([at(-.23,-.59,dir*2.4),at(.23,-.59,dir*2.4),at(.284,.04,dir*2.4),at(-.284,.04,dir*2.4)],'dark');
      beam(at(-.29,.032,dir*2.4),at(.29,.032,dir*2.4),.086,.146,'wood');
    }
    pipe(at(0,0,2.32),[Math.sign(x)*6.14,.53,z+3],.022,'wood',6);
  }
  finish('skiffs');
  k.finish();
}
