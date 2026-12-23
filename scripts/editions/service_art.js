// The artwork below is a pigment mask, not a colour texture. A single
// mipmapped plate serves both sides, the animation and all inventory views.
// Draw in millimetres: a grows towards the muzzle and h grows upwards.
import * as T from 'three';

const field={
  ak:[-292,-140,688,280,1.75],cfv_m4a1:[-248,-124,624,300,1.75],
  barrett:[-310,-104,960,336,1.25],cfv_deagle:[-64,-80,288,192,3.5]
};
const dark='#f00',light='#0f0',mid='#00f',base='#000';
const cache=new Map(),tau=Math.PI*2;
export function inlay(id,lv){
  const key=id+'-'+lv;
  if(cache.has(key))return cache.get(key);
  const [x,y,w,h,s]=field[id];
  const c=document.createElement('canvas');
  c.width=w*s;c.height=h*s;
  const g=c.getContext('2d',{alpha:false});
  g.setTransform(s,0,0,-s,-x*s,(y+h)*s);
  g.lineJoin='round';g.lineCap='round';
  const path=(ink,d,width=0)=>{
    const p=new Path2D(d);
    if(width){g.strokeStyle=ink;g.lineWidth=width;g.stroke(p)}
    else{g.fillStyle=ink;g.fill(p)}
  };
  const disc=(ink,a,b,r,width=0)=>{
    g.beginPath();g.arc(a,b,r,0,tau);
    if(width){g.strokeStyle=ink;g.lineWidth=width;g.stroke()}
    else{g.fillStyle=ink;g.fill()}
  };
  function place(a,b,scale,angle,draw){
    g.save();g.translate(a,b);g.rotate(angle);g.scale(scale,scale);draw();g.restore();
  }
  function hatch(ink,shape,pitch,width,lo,hi,bottom,top,cross=false){
    g.save();g.clip(new Path2D(shape));g.fillStyle=ink;
    for(const sign of cross?[1,-1]:[1]){
      g.save();g.transform(1,0,.64*sign,1,0,0);
      for(let x=lo;x<hi;x+=pitch)g.fillRect(x,bottom,width,top-bottom);
      g.restore();
    }
    g.restore();
  }
  function spokes(a,b,count,inner,outer,ink){
    for(let i=0;i<count;i++)place(a,b,1,tau*i/count,()=>{
      g.fillStyle=ink;g.fillRect(-.5,inner+(i%3?1:0),i%3?.7:1.2,outer-inner-(i%3?1:0));
    });
  }
  function proof(x,y,s){
    place(x,y,s,0,()=>{
      path(dark,'M-10 5L-5 10H5L10 5V-3L0 -11L-10 -3Z');
      path(light,'M-8 4L-4 8H4L8 4V-2L0 -8L-8 -2Z',1.1);
      path(light,'M-5 2L-1 6V-5L-5 -2L-3 -1V2ZM1 6L5 2L3 2V-1L5 -2L1 -5Z');
    });
  }

  function walnut(){
    // Oiled, hand-checked panels with a plain margin around the wrist,
    // a small acceptance shield and the original sling keeper left clear.
    const stock='M-226 44L-150 56Q-139 56 -152 48L-199 20Q-211 14 -221 29Z';
    const fore='M240 65Q248 75 268 75L336 74Q348 71 345 62L307 56L262 57Z';
    for(const p of [stock,fore]){
      path(dark,p,1.95);hatch(dark,p,4.2,1,-304,417,0,100,true);
    }
    path(mid,'M-219 59L-134 72L-186 62Z');
    proof(-248,56,1.14);proof(150,53,.74);
    proof(-169,-85,1);
    for(const x of [-95,-152,-202])place(x,-85,1,0,()=>{
      path(dark,'M-11 -8L-14 -4V4L-11 8H11L14 4V-4L11 -8Z',1.1);
      for(let i=0;i<8;i++)path(mid,'M'+(i*2.65-9)+' -5v'+(i%2?7:10),1.1);
    });
    const comb='M-211 -38Q-187 -21 -128 -38Q-187 -55 -211 -38Z';
    hatch(dark,comb,3.7,.84,-231,-87,-52,-20,true);path(dark,comb,1.1);
    path(dark,'M121 -21L147 -13L156 -33L132 -41Z');
    place(138,-27,.78,.31,()=>proof(0,0,1));
  }
  function fire(){
    // Carved cedar flame flowing with the comb, split into a second,
    // shorter lick below the gas tube and a folded plume on the magazine.
    for(const [x,y,k] of [[-200,-85,1],[-105,-85,.7],[-210,-38,1.13]]){
      place(x,y,k,0,()=>{
        path(dark,'M-1 -11Q10 3 42 8L34 2Q52 8 91 2Q65 2 40 -6Q26 -12 -1 -11Z');
        path(mid,'M1 -12Q27 -9 49 -1L34 -2Q59 12 90 7Q72 14 35 6Q16 2 1 -12Z');
        path(light,'M5 -9Q17 0 46 5Q12 3 5 -9ZM41 -5Q55 0 70 0Q60 -3 41 -5Z');
      });
    }
    path(dark,'M-276 -20Q-240 22 -193 26L-218 17Q-181 22 -154 42T-77 77Q-102 37 -174 7L-252 -23Z');
    path(mid,'M-275 3Q-217 30 -226 62Q-209 54 -227 34Q-184 53 -160 53Q-189 43 -196 34Q-131 41 -96 86Q-111 39 -197 21Q-222 16 -275 -16Z');
    path(light,'M-263 -1Q-220 26 -210 28Q-144 39 -130 58Q-146 34 -206 24Q-224 22 -263 -1Z');
    path(light,'M-201 43Q-184 59 -147 60Q-175 57 -201 43ZM-137 67L-117 81L-127 70Z');
    path(dark,'M-70 44Q29 56 70 80L44 60Q92 81 177 85Q134 78 114 61L206 74L224 42Z');
    path(mid,'M-43 48Q4 47 50 66Q14 41 112 61Q68 44 158 57L136 48L203 49L165 34L-38 30Z');
    path(light,'M49 44Q94 62 154 65Q128 59 49 44ZM160 65L194 72L177 66Z');
    path(mid,'M218 50Q260 54 295 78L276 58Q336 65 358 81Q345 60 282 43Z');
    path(light,'M238 52Q300 70 309 79Q298 64 238 52ZM301 60L341 68L320 61Z');
    path(mid,'M111 19Q129 -28 166 -46L148 -16Q161 -34 201 -53L226 -108L190 -122Q130 -75 111 19Z');
    path(dark,'M130 -22L217 -98L167 -129Q126 -75 130 -22Z');
    path(light,'M137 -23Q153 -58 198 -74Q166 -70 137 -23ZM163 -68L184 -88L171 -80Z');
  }
  function eclipse(){
    // Inlaid waning moon and penumbra. Rays terminate on the wood.
    for(const [x,y,k] of [[-169,-85,1],[-91,-85,.69],[-179,-38,.84]]){
      place(x,y,k,0,()=>{
        disc(dark,0,0,13);disc(light,0,0,9);disc(dark,3.5,1.8,8.74);disc(mid,0,0,12,1.1);
        for(const f of [-1,1]){
          place(0,0,1,f>0?0:Math.PI,()=>{
            path(mid,'M-13 0Q-23 5 -32 0Q-22 1 -13 -2Z');
            path(light,'M-14 3L-25 5L-16 5Z');disc(light,-31,4,1.1);
          });
        }
      });
    }
    disc(dark,-193,44,33);disc(mid,-193,44,29,1.5);
    spokes(-193,44,48,25,28,light);
    disc(light,-193,44,22);disc(dark,-186.5,49,20.8);
    for(let i=0;i<4;i++)place(-193,44,1,.21+i*.038,()=>{
      path(i%2?mid:light,'M-85 -12Q-46 -9 -29 -2M27 1Q54 15 94 18',i===2?2:.84);
    });
    for(const [a,h,s,r] of [[45,72,1,.05],[292,65,.53,.14],[170,-64,.57,-1.04]]){
      place(a,h,s,r,()=>{
        path(dark,'M-121 -26Q-57 12 -24 -7Q28 19 113 12L119 8Q52 6 3 -20Q-53 -6 -118 -33Z');
        for(let i=0;i<5;i++)place(0,i*4.3,1,0,()=>{
          path(i===2?light:mid,'M-108 -26C-35 17 -30 -41 21 -11Q58 17 116 9',i===2?2:1);
        });
        disc(dark,0,-9,11);disc(light,0,-9,8,1.8);disc(mid,0,-9,4);
      });
    }
    for(const [a,h,r] of [[140,87,2.6],[152,85,1.2],[161,84,.8],[291,108,3],[267,108,1.4],[317,108,1.4]])disc(light,a,h,r);
  }

  function titanium(){
    // A satin receiver and hard-anodised inserts. Keep the factory
    // text in the centre of the well readable on both sides.
    path(dark,'M-223 43L-136 87L-84 92L-99 74L-196 30Z');
    hatch(mid,'M-216 43L-145 80L-109 83L-196 35Z',6,2,-300,-70,18,100);
    proof(-156,64,1.3);
    path(dark,'M77 18V57H137L146 48V18ZM82 23H139V46L133 52H82Z');
    for(let i=0;i<8;i++)disc(light,91+i*5,26,1);
    path(mid,'M83 47L88 52H129L135 47L130 49H91L86 44V30L83 27Z');
    path(mid,'M138 26V47L136 45V30L131 26Z');
    path(dark,'M80 -37L149 -22L156 -63L86 -79Z');
    place(119,-51,1,.2,()=>{proof(0,0,1.3);path(mid,'M-31 0H-16M16 0H31',1.35)});
    path(dark,'M16 144L24 150L124 145L113 141Z');
    for(let i=0;i<8;i++)path(light,'M'+(25+i*7)+' '+(145-.26*i)+'l4 3',1.1);
    path(mid,'M94 144H115',1.3);
    for(const a of [183,197,323,337])path(dark,'M'+a+' 71v18',7.5);
  }
  function glacier(){
    // Individually composed ridges and snow caps, plus the long hatched
    // shadow side. The rear peak reappears on the removable magazine.
    const peak=()=>{
      path(mid,'M-80 3L-52 17L-35 11L-24 22L-5 8L17 27L39 12L54 19L80 2V-23H-80Z');
      path(dark,'M-80 -12L-44 9L-34 1L-5 29L5 18L10 20L29 1L41 8L80 -14V-49H-80Z');
      path(light,'M-34 1L-5 29L5 18L10 20L25 5L11 14L12 9L-1 20L2 11L-5 17L-7 9L-13 14L-25 1L-18 12Z');
      path(mid,'M-3 24L-7 16L-10 8L-23 -11L-11 -2L-12 -8L-2 5L-5 0L9 -10L-1 13Z');
      path(light,'M-70 -7L-44 9L-35 2L-44 5L-48 1L-48 3ZM26 1L42 9L56 1L41 5L36 2L36 4Z');
      for(let i=0;i<3;i++)place(0,-i*4.4,1,0,()=>path(mid,'M-80 -21L-42 -8L-15 -17L26 -8L58 -18L80 -14',.82));
    };
    place(-157,66,.95,0,peak);
    place(120,-60,.77,.19,peak);
    place(66,66,1.3,0,peak);
    place(254,77,1.32,0,peak);
    path(dark,'M80 28H140L150 17V6H80Z');
    path(dark,'M16 139L24 144L31 142L49 151L65 143L77 146L90 141L104 145L136 139Z');
    path(mid,'M18 139L49 148L43 141L50 143L58 139ZM63 141L77 145L73 140L78 142L84 140Z');
    path(mid,'M-32 96L-9 80L-10 90L6 88L22 95L2 92L-9 97L-20 94Z');
  }
  function pulse(){
    path(dark,'M14 144L20 151L125 145L132 140L24 141Z');
    path(light,'M24 146H36L39 149L43 143L48 149L51 145H76L80 143H119',1.25);
    for(let i=0;i<4;i++)disc(mid,82+i*6,145,1);
    // Printed instrument scales and recessed traces on individual panels.
    for(const [a,h,r] of [[-168,77,25],[114,-51,21],[61,75,22]]){
      disc(dark,a,h,r+4);disc(mid,a,h,r,1.2);
      spokes(a,h,36,r-4,r-1,mid);
      place(a,h,r/22,0,()=>{
        path(light,'M-15 0H-7L-3 6L1 -10L5 12L8 0H15',2.1);
        disc(light,0,0,13.5,.65);
      });
    }
    for(const [a,h,r] of [[-196,74,Math.PI],[-141,78,0],[85,76,0],[92,-50,Math.PI],[125,-84,-1.4],[214,79,0],[307,79,Math.PI]]){
      place(a,h,1,r,()=>{
        for(let i=0;i<3;i++)place(0,i*5,1,0,()=>{
          path(i===1?light:mid,'M0 0H8L14 6H34L39 1H46',i===1?1.8:1);
          disc(light,46,1,1.8);
        });
      });
    }
    path(mid,'M81 19H117L124 26H97L91 31H81ZM78 53H105L109 57H78Z');
    for(let i=0;i<5;i++)path(light,'M'+(94+i*4)+' 24l-2 -3',1.37);
    path(dark,'M78 18V58H100L88 48V29L96 18ZM148 18V58H119L133 47V30L121 18Z');
    for(const a of [197,211,225,295,309,323])disc(light,a,81,4);
  }

  function garrison(){
    // Stencil cutout, depot identification and a removable box marking.
    function stencil(x,y,s){
      place(x,y,s,0,()=>{
        path(dark,'M-47 16H47V-16H-47Z');
        path(light,'M-25 11H-13V-11H-19V6H-25ZM-7 11H10V-2H-1V-7H10V-11H-7V2H4V7H-7ZM17 11H23V-11H17Z');
        for(const a of [-39,30])path(mid,'M'+a+' -11v22h9v-22Z');
      });
    }
    stencil(-186,96,.9);stencil(151,-34,.81);
    const panel='M303 105L469 105L487 120H313Z';
    path(dark,panel);hatch(mid,panel,13,5,170,450,100,124);
    path(dark,'M63 21L89 54H186L205 41H229V20Z');
    for(const a of [95,107,119,131])path(light,'M'+a+' 30l8 12h6l-8 -12Z');
    place(65,180,.5,0,()=>stencil(0,0,1));
    for(const a of [287,298,309])path(light,'M'+a+' 156v21',3);
    for(let i=0;i<6;i++)path(light,'M'+(30+i*4)+' 165v'+(i%2?4:7),1.3);
  }
  function badlands(){
    // A distant butte, pale sun and three wind-cut terraces across the
    // receiver. Compose the near escarpment separately on the box.
    disc(light,-168,94,20);
    path(mid,'M-296 85L-234 104L-192 97L-149 88L-124 100L-96 105L-90 117H-58L-53 94L-12 89L33 95L60 76L112 99L193 85L247 107L273 94L328 115L407 110L470 94L522 107L560 102L617 109L639 36H-296Z');
    path(dark,'M-302 75L-269 85L-258 106L-243 105L-239 90L-222 84L-179 82L-145 93L-138 109H-126L-118 87L-69 71L-21 77L23 59L42 62L80 87L84 103H104L116 84L179 67L208 72L252 87L271 106H286L298 85L346 77L403 79L435 92L456 88L485 74L525 81L547 106L568 108L576 91L625 79V28H-298Z');
    path(light,'M-269 85L-258 106L-244 105L-255 102L-257 88ZM-161 85L-145 93L-138 109H-126L-136 105L-136 91ZM56 62L80 87L84 103H104L89 99L88 80ZM525 81L547 106L568 108L550 101L542 85Z');
    path(mid,'M74 -13L125 -8L143 6H162L175 -21L229 -29L223 -93H80Z');
    path(dark,'M69 -38L105 -34L139 -43L179 -20L216 -16L230 -90L77 -99Z');
    for(let i=0;i<4;i++)place(0,-i*5,1,0,()=>{
      path(i===0?light:mid,'M-295 69Q-245 94 -173 69T-18 71Q37 75 93 54T242 62M319 74Q352 63 401 71T493 67T627 70M80 -42Q107 -33 124 -42T185 -39T225 -30',1.3);
    });
  }
  function caldera(){
    // Fractured basalt plates with narrow hot mineral seams, cut around
    // the optic mounts and below the ventilation slots.
    function crack(d){
      path(dark,d,9);path(mid,d,5);path(light,d,1.4);
    }
    path(dark,'M-297 77L-219 85L-165 105L-121 85L-103 88L-47 83L-22 113L44 82L81 99L171 60L245 86L290 73L310 88L324 17H-295Z');
    crack('M-296 83L-236 89L-217 84L-155 102L-127 86L-77 79L-35 96L20 77L67 90L160 56L183 57L217 77L252 71L273 82L308 73');
    crack('M-217 84L-207 72L-217 58L-196 42M-35 96L-25 109L3 130M105 76L113 47L142 44L151 26');
    path(dark,'M83 -20L134 -15L164 -42L208 -9L222 -8L222 -89H84Z');
    crack('M80 -18L133 -16L167 -39L192 -22L220 -13M167 -39L156 -66L166 -80');
    for(let i=0;i<8;i++)place(325+i*39,110,1,0,()=>{
      path(mid,'M-18 7L-10 -6H10L18 7L10 3L7 -2H-7Z');
      path(light,'M-6 -4H6',1.7);
    });
    // Nested facets are cut around a dark void. Carry a smaller,
    // independently oriented cross section on the magazine.
    function core(){
      path(dark,'M-46 0L-26 19L-4 23L19 17L38 6L22 -21L-6 -25L-29 -16Z');
      path(mid,'M-39 0L-24 15L-2 20L17 15L31 4L20 -17L-6 -21L-27 -13Z');
      path(light,'M-39 0L-24 15L-11 8L-4 20L-1 6L16 14L31 4L11 0L20 -17L0 -4L-6 -21L-17 -9L-27 -13L-20 0Z');
      path(mid,'M-20 3L-7 14L9 9L21 3L13 -9L-4 -13L-16 -9Z');
      path(dark,'M-15 2L-5 10L10 6L15 0L2 -8L-9 -8Z');
      path(light,'M-11 2L-5 8L7 5L-5 5L-6 0L5 -6L-10 -5Z');
      path(mid,'M-4 4L7 2L3 -4L-2 -3Z');
    }
    place(-156,95,.92,-.14,core);
    place(155,-30,1.21,.09,core);
    place(134,49,.59,.28,core);
    path(mid,'M-298 89L-271 102L-256 98L-239 104L-252 88L-267 96ZM-206 96L-190 105L-194 93Z');
    path(dark,'M-299 98L-271 106L-253 96L-271 101ZM-114 93L-79 108L-59 102L-87 100Z');
    for(const a of [-16,224,265])place(a,175,1,0,()=>{
      path(mid,'M-8 -16L-1 -5L-5 1L5 21L2 2L6 -5Z');
      path(light,'M-5 -13L1 -5L-2 1L4 14',1.7);
    });
  }
  function silver(){
    // Alternating engine-turned crescents, left clear at both rollmarks.
    g.save();
    g.clip(new Path2D('M71 60H199V71H71ZM-44 81H47V88H-44Z'));
    for(let j=0;j<8;j++)for(let i=0;i<51;i++){
      const a=-43+i*5.1+(j%2)*2.55,h=59+j*4;
      disc(mid,a,h,3);disc(light,a-.5,h+.1,2.7);disc(base,a+.5,h+.24,2.54);
    }
    g.restore();
    path(base,'M80 63H104V71H80ZM122 63H152V71H122Z');
    for(const a of [-28,-1])path(mid,'M'+a+' -48l15 57',.72);
    disc(dark,-8,-19,10.5,1.3);disc(mid,-8,-19,9,.77);
    path(dark,'M73 77H170L164 84H77Z');
    for(let i=0;i<17;i++)disc(mid,80+i*5,80.3,1.65);
    path(dark,'M88 42H140L148 49H94Z');
    for(let i=0;i<9;i++)disc(light,98+4.8*i,46,.81);
  }
  function copper(){
    // Hand-cut leaf fronds. Two opposed fans sit between the barrel
    // stamps, with a long sweeping volute along the frame.
    function frond(){
      path(dark,'M0 0Q15 8 30 0Q15 3 0 0Z');
      for(let i=0;i<5;i++){
        const h=3.25*Math.sin(i*.68);
        place(5+5*i,h,1,.39-.19*i,()=>{
          path(light,'M0 .3Q-5 1 -5 6Q-1 5 0 .3ZM0 -.4Q-5 -2 -5 -6Q-2 -5 0 -.4Z');
          path(dark,'M-4 5L0 0L-4 -5',.45);
        });
      }
    }
    path(dark,'M72 76H172L166 85H78Z');
    place(77,79,.73,0,frond);place(168,81,.73,Math.PI,frond);
    path(light,'M101 80Q112 73 124 80T146 80Q134 86 125 81Q113 89 101 80Z',.82);
    disc(light,124,80,1.66);
    place(104,65,.66,0,frond);place(190,68,.98,Math.PI,frond);
    place(-25,-45,.85,1.18,frond);place(7,6,.83,-1.94,frond);
    place(-29,81,.84,0,frond);
    path(dark,'M73 60H201M72 73H201M-34 57H48',.89);
    path(mid,'M88 39H135Q157 45 145 52H91Z');
    path(light,'M90 50Q115 36 136 46Q143 50 137 51Q133 51 135 48M106 42Q112 54 124 49Q126 46 123 46',1.14);
    disc(light,-8,-19,10,.83);spokes(-8,-19,24,10.8,13.5,mid);
  }
  function spark(){
    function flare(a,h,s){
      place(a,h,s,.13,()=>{
        path(dark,'M-21 0L-6 3L-9 10L-3 6L0 16L3 6L9 10L6 3L21 0L6 -3L9 -10L3 -6L0 -16L-3 -6L-9 -10L-6 -3Z');
        path(light,'M-20 0L-3 2L0 14L3 2L20 0L3 -2L0 -14L-3 -2Z');
        disc(mid,0,0,2.6);disc(light,0,0,1.44);
      });
    }
    path(dark,'M-42 58L-12 61L45 76L41 56ZM66 58L174 69L205 85V57Z');
    path(mid,'M71 58L168 67L129 61ZM-24 62L37 81L7 68Z');
    path(dark,'M65 76H173L165 85L120 80L92 85Z');
    path(mid,'M83 78L120 81L156 78L114 79Z');
    flare(104,80,.46);flare(139,79,.26);
    flare(167,68,.86);flare(-8,79,.73);flare(123,46,.58);
    for(const [a,h,s] of [[104,63,.17],[110,64,.28],[155,74,.17],[190,64,.24],[16,81,.23],[-20,-38,.25],[0,0,.41]])flare(a,h,s);
    disc(dark,-8,-19,11);spokes(-8,-19,24,9,12,mid);
    for(let i=0;i<4;i++)place(-8,-19,1,Math.PI/4+i*Math.PI/2,()=>path(light,'M-1 8L0 17L1 8Z'));
  }

  const artists={ak:[walnut,fire,eclipse],cfv_m4a1:[titanium,glacier,pulse],
    barrett:[garrison,badlands,caldera],cfv_deagle:[silver,copper,spark]};
  artists[id][lv-2]();
  // Clamp beyond the designed area. In particular, a long bare barrel
  // must not stretch the last edge of the design into a painted streak.
  g.resetTransform();g.strokeStyle=base;g.lineWidth=8;g.strokeRect(0,0,c.width,c.height);
  const texture=new T.CanvasTexture(c);
  texture.anisotropy=4;texture.name='field-inlay-'+key;
  const plate={texture,bounds:new T.Vector4(x,y,1/w,1/h)};
  cache.set(key,plate);
  return plate;
}
