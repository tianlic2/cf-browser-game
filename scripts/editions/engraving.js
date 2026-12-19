import * as T from 'three';
import {drawInsignia} from './insignia.js';

// All paths follow the profiles of the actual five Pages meshes. X and Y are
// thousandths of the side elevation. Keep rings and line weights in real aspect.
export const proportions = {
  cfv_m4a1:[.328,.083], cfv_deagle:[.574,.125], barrett:[.272,.214],
  ak:[.297,.055], knife:[.436,.053]
};
const cache=new Map();
const black='#000000', bronze='#800000', metal='#ff0000', silver='#0000ff',
  enamel='#006500', crystal='#00b000', fire='#00ff00';
export function engraving(id,skin){
  const key=id+'-'+skin;
  if(cache.has(key))return cache.get(key);
  const canvas=document.createElement('canvas'),ratio=proportions[id][0];
  const width=id==='cfv_deagle'||id==='knife'?1280:1792;
  canvas.width=width;canvas.height=Math.round(width*ratio);
  const c=canvas.getContext('2d'),map=new DOMMatrix([1,0,0,ratio,0,0]);
  c.scale(width/1000,width/1000);c.lineJoin='round';c.lineCap='round';
  function path(d,col,w=0){
    const p=new Path2D();p.addPath(new Path2D(d),map);
    if(!w){c.fillStyle=col;c.fill(p);return}
    c.strokeStyle=col;c.lineWidth=w;c.stroke(p);
  }
  function disk(x,y,r,col,w=0){
    c.beginPath();c.arc(x,y*ratio,r,0,Math.PI*2);
    if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke()}
    else{c.fillStyle=col;c.fill()}
  }
  const imperial=skin==='imperial',night=skin==='eclipse',polar=skin==='aurora';
  const bright=imperial?metal:silver;
  const band=(x,y,b,h,col)=>{c.fillStyle=col;c.fillRect(x,y*ratio,b,h*ratio)};
  const mark=(x,y,r,wide=true)=>drawInsignia(c,skin,x,y*ratio,r,wide);
  const line=(d,w=2,col=metal)=>path(d,col,w);
  const seam=(d,w=2,col=metal)=>{
    line(d,w+3.8,black);line(d,w+1.1,bronze);line(d,w,col);
  };
  const panel=(d,col=black,trim=metal)=>{
    path(d,col);line(d,5,black);line(d,2.7,trim);
  };
  function rivet(x,y,r=4){
    disk(x,y,r+1,black);disk(x,y,r,bright);disk(x,y,r*.58,bronze);
    line('M'+(x-r*.5)+' '+(y+r*.22/ratio)+'l'+r+' '+(-r*.44/ratio),1.2,black);
  }
  function flute(x,y,h,count,pitch,slant=0){
    for(let i=0;i<count;i++){
      const u=x+i*pitch;
      line('M'+u+' '+y+'l'+slant+' '+h,pitch*.54,black);
      line('M'+(u+pitch*.24)+' '+y+'l'+slant+' '+h,1.35,bright);
    }
  }
  function collar(x,y,w,h){
    band(x,y,w,h,black);band(x+1.8,y,w-3.6,h,metal);band(x+w*.56,y,w*.28,h,bronze);
    band(x+2.6,y,1.1,h,silver);
  }
  function knurl(x,y,w,h){
    c.save();c.beginPath();c.rect(x,y*ratio,w,h*ratio);c.clip();
    band(x,y,w,h,black);
    for(let i=-h*ratio;i<w+h*ratio;i+=6){
      for(const j of [-1,1])line('M'+(x+i)+' '+y+'l'+j*h*ratio+' '+h,1,j===1?bronze:'#390000');
    }
    c.restore();
  }
  function rays(x,y,r0,r1,n,col){
    c.save();c.translate(x,y*ratio);
    for(let i=0;i<n;i++){
      c.rotate(Math.PI*2/n);c.fillStyle=col;
      c.fillRect(r0,-.55,(r1-r0)*(i%3?.6:1),1.1);
    }
    c.restore();
  }
  // Engraved stems, with small leaves cut from the bright edge.
  function laurel(x,y,count,step,dy){
    for(let i=0;i<count;i++){
      const a=x+i*step,b=y+dy*i,s=step;
      for(const j of [-1,1]){
        path(`M${a} ${b}q${s*.08} ${j*7/ratio} ${s*1.18} ${j*8/ratio+dy}q${-s*.17} ${j*-6/ratio} ${-s*1.18} ${j*-8/ratio-dy}`,i%3?metal:bright);
      }
    }
    line(`M${x} ${y}l${count*step} ${count*dy}`,1.6,metal);
  }
  // Overlapping flints with two different planes at each ridge.
  function shards(x,y,w,h,n){
    const p=w/n;
    for(let i=0;i<n;i++){
      const a=x+i*p,b=y+(i%3)*h*.06;
      path(`M${a} ${b}l${p*.64} ${h*.63}l${p*.54} ${-h*.56}l${-p*.5} ${h*.92}Z`,i%2?metal:enamel);
      path(`M${a} ${b}l${p*.64} ${h*.63}l${p*.04} ${h*.36}Z`,i%3?silver:crystal);
      line(`M${a} ${b}l${p*.68} ${h*.99}`,1.1,fire);
    }
  }
  function grip(x,y,w,h){
    knurl(x,y,w,h);
    for(const k of [0,.94])band(x,y+k*h,w,Math.max(7,.048*h),metal);
  }
  if(id==='cfv_m4a1'){
    // Flash hider, sight tower and gas block.
    band(0,0,285,520,black);
    for(const x of [13,45,161,208,260])collar(x,78,8,455);
    band(223,78,27,205,metal);band(220,83,9,35,fire);
    // Free-float sleeve and the separate fore and aft caps.
    band(277,170,240,315,bronze);
    for(const x of [280,295,468,488])collar(x,165,11,319);
    grip(639,574,185,354);
    band(780,64,222,530,black);collar(778,172,13,390);
    panel('M801 253L971 208 990 254 982 358 880 407 838 383 821 333 801 324Z',imperial?bronze:enamel);
    flute(962,200,210,4,7,-13);
    band(508,554,123,463,black);
    panel('M537 551L608 546 580 963 525 933Z',imperial?metal:enamel);
    // Carry handle and upper receiver. The actual gap stays clear.
    panel('M505 91L733 -6 743 57 747 156 727 157 708 58 528 118 524 176 507 175Z',imperial?bronze:black,bright);
    band(671,112,58,46,black);
    flute(683,66,82,5,9,0);
    collar(747,139,7,245);collar(763,162,8,251);
    line('M515 203 L735 151',3,metal);
    if(imperial){
      // Gilt acanthus handguard and a fluted lacquered magazine.
      panel('M307 254L454 228 464 246 465 393 325 424 307 394Z');
      for(const y of [279,388])line(`M316 ${y}l137 -22`,1.5);
      laurel(317,331,6,10,-1.6);laurel(453,308,6,-10,1.6);
      mark(385,319,17,false);
      band(504,215,239,364,metal);
      panel('M525 256L621 243 643 293 710 279 739 335 730 475 699 462 680 390 618 432 610 545 539 551Z',bronze);
      panel('M529 318 Q589 290 609 328L644 278 693 293 723 370 680 424 623 372 599 474 548 467Z');
      rays(661,352,17,34,36,metal);mark(661,352,22);
      mark(568,395,20,false);
      seam('M522 225L687 184 715 204 737 192',2.5);
      laurel(539,252,9,10,-2.2);
      for(let k=0;k<3;k++)seam(`M${549+20*k} 600q-5 130 -20 310`,3,bronze);
      band(520,909,80,74,bronze);band(518,920,80,12,metal);
      laurel(832,310,12,10,-2);mark(889,300,17,false);
    }else if(polar){
      panel('M302 269L450 218 469 254 451 363 312 420Z',enamel,silver);
      shards(312,273,132,114,6);
      band(504,221,240,319,metal);
      panel('M525 237L695 185 728 225 705 349 643 317 600 400 542 402Z',enamel,silver);
      shards(534,252,90,116,4);
      seam('M527 389L577 322 608 333 657 225 706 349 741 321',2.8,fire);
      mark(660,280,25);mark(568,476,20,false);
      shards(538,620,43,288,3);
      shards(849,241,99,101,5);
    }else{
      panel('M305 282L329 236 466 211 439 309 458 357 368 364 347 406 306 415Z',black);
      flute(334,249,140,7,17,-17);
      seam('M301 395L346 304 393 305 376 346 429 290 481 270',2.8,fire);
      panel('M509 215L743 157 731 311 718 322 700 410 618 370 595 521 532 541 524 398Z',black,silver);
      for(let i=0;i<4;i++)line(`M${539+i*17} 232l-14 90 19 2 13 -75`,3.7,metal);
      seam('M510 376L608 279 583 373 644 303 694 358 719 233 749 227',3,fire);
      mark(666,297,25);mark(564,437,16,false);
      for(let i=0;i<3;i++)seam(`M${558+i*16} 572l-18 164 10 -21 -19 207`,i===1?3:1.6,i===1?fire:silver);
      line('M836 310L895 245 876 326 960 268',3,fire);
    }
    for(const [x,y] of [[532,354],[611,425],[728,401],[724,94],[761,250]])rivet(x,y);
    seam('M523 191L728 142',1.6,imperial?metal:fire);
  }
  if(id==='ak'){
    // Apsidal track bed runs along the gas tube and curls down the banana mag.
    band(0,0,257,360,black);
    for(const x of [6,40,62,142,180,246])collar(x,0,8,339);
    band(257,0,198,320,bronze);
    panel('M260 89L382 55 413 134 389 239 271 277Z',black);
    flute(280,112,129,6,17,-13);
    line('M256 230Q351 157 417 175',2.5,crystal);
    panel('M425 70 L687 44 754 184 700 297 431 301Z',black);
    // Elliptic orbits seat the event horizon inside the dust cover.
    const orbit=(d,w=2,col=metal)=>line(d,w,col);
    for(let k=0;k<4;k++)orbit(`M389 ${161+k*18} Q498 ${330-k*24} 584 181T792 ${233-k*21}`,k===1?4:1.4,k===1?fire:metal);
    rays(584,180,30,49,44,enamel);
    mark(584,180,29);
    line('M463 89L670 66 710 112',2.4,silver);
    line('M456 277L694 270',2,metal);
    for(const x of [444,478,676,697])rivet(x,243,3);
    panel('M501 317Q507 594 393 785 L444 958 Q564 699 576 333Z',black);
    for(let k=0;k<4;k++)seam(`M${512+k*16} 318 Q${519+k*17} 600 ${403+k*14} ${798+k*44}`,k===1?3.6:2,k===1?fire:metal);
    line('M413 715l67 176M445 633l69 162',4,bronze);
    panel('M747 192L803 222 819 186 1001 267 981 589 818 396Z',black);
    for(let k=0;k<4;k++)line(`M757 217Q870 ${513-k*94} 986 ${306+k*51}`,1.8,k===2?crystal:metal);
    mark(881,344,23);grip(655,363,102,324);
    let seed=1384;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<196;i++){
      const x=429+rand()*566,y=65+rand()*392;
      if(Math.hypot(x-584,(y-180)*ratio)>35)disk(x,y,.35+rand()*.83,i%4?crystal:silver);
    }
  }
  if(id==='barrett'){
    // Telescope, optical locking collars, bipod and independent solar cartouche.
    band(0,0,1000,230,black);
    for(const x of [531,554,605,619,630,694,707,733,765])collar(x,0,8,226);
    for(const x of [543,549,612,726,744,750,756,761])band(x,0,1.6,172,bronze);
    for(const x of [537,561,638,714,738,772])band(x,0,1,168,silver);
    line('M563 97L604 97',1.6,metal);line('M575 92L594 92',1,metal);
    band(651,26,27,135,metal);flute(652,0,86,5,5);
    mark(666,104,9,false);
    band(0,267,324,101,bronze);flute(12,276,100,4,13,8);
    for(const x of [4,62,81,288,309])collar(x,244,9,169);
    band(380,428,60,572,black);band(402,480,11,520,metal);
    for(const y of [480,544,773,950])band(380,y,60,19,metal);
    panel('M328 251L543 219 570 255 951 246 986 273 985 387 380 393 327 353Z',bronze);
    panel('M339 274L487 253 514 298 471 367 346 348Z');
    flute(362,273,73,9,13,-9);
    panel('M509 318L545 265 928 263 968 323 930 372 552 374Z');
    for(let i=0;i<3;i++)line(`M533 ${309+i*7}Q617 ${204+35*i} 686 319 T905 ${305+i*12}`,1.4,i===2?crystal:metal);
    laurel(560,320,8,10,0);laurel(869,320,9,-11,0);
    c.save();c.beginPath();c.rect(637,262*ratio,130,112*ratio);c.clip();
    rays(704,320,18,53,36,metal);c.restore();mark(704,320,15);
    for(const x of [342,486,528,936,967])rivet(x,320,4);
    band(587,425,118,342,bronze);
    panel('M602 476L692 519 691 718 602 661Z');mark(646,589,23);
    grip(749,459,66,232);
  }
  if(id==='cfv_deagle'){
    // On the Deagle the slide ends at y=.32. Retain a clear rib, cocking
    // serrations, extractor, beavertail, grip checkering and magazine shoe.
    band(0,0,1000,62,black);band(0,57,962,18,bright);
    band(0,318,902,9,black);
    panel('M20 124L57 91 520 89 559 146 511 258 70 273 26 210Z',black,bright);
    flute(716,70,226,9,19,-33);
    band(913,60,14,266,bronze);collar(883,119,13,143);
    band(505,382,135,210,black);band(633,397,38,169,metal);
    panel('M638 430L841 384 970 835 928 953 704 955 680 865 711 713Z',black);
    panel('M677 482L815 433 919 822 886 892 739 895 750 725Z',bronze);
    knurl(743,554,100,300);mark(793,683,44,false);
    rivet(760,495,9);rivet(845,865,8);
    band(630,952,370,60,bronze);band(647,961,353,9,bright);
    if(imperial){
      for(const y of [125,231])line(`M56 ${y}L450 ${y-9}l49 20`,3);
      laurel(75,176,10,13,-.5);laurel(479,170,11,-13,.5);
      mark(267,173,43);mark(617,168,53,false);
      seam('M120 297L504 286 545 258 672 291',3);
    }else if(night){
      for(let i=0;i<5;i++)line(`M25 ${134+22*i} Q200 ${354-i*49} 352 176 T652 ${88+i*48}`,i===2?6:2,i===2?fire:metal);
      mark(353,176,45);mark(625,207,28,false);
    }else if(polar){
      shards(59,119,401,136,9);mark(296,182,36);mark(624,163,53,false);
      seam('M14 230L92 161 187 242 269 131 334 228 448 141 531 235',2.5,silver);
    }else{
      flute(89,129,105,7,37,-26);
      seam('M22 210L184 140 153 212 288 149 243 222 417 133 379 202 574 159',6,fire);
      mark(612,178,51);
    }
    seam('M563 305 L680 305 709 269',2.5,bright);
    for(const x of [40,521,678])rivet(x,178,5.5);
    band(830,0,55,24,fire);
  }
  if(id==='knife'){
    // Cheek wraps the cut-outs. A continuous honed edge follows the axe's
    // asymmetric outline, from the heel at the eye to the extended toe.
    band(0,0,511,1000,bronze);
    panel('M8 516L64 474 177 287 215 396 202 526 262 636 299 585 408 859 136 955 81 971Z',black,metal);
    panel('M70 430L146 22 209 0 198 166 254 269 228 371 177 466 99 460Z',metal);
    mark(153,268,48,false);
    for(const [x,y] of [[117,379],[167,111],[183,376],[293,360],[419,463]])rivet(x,y,11);
    panel('M228 229L298 259 505 418 481 563 287 437 224 353Z',black);
    for(const [x,y] of [[244,239],[277,266],[381,348],[402,365],[478,414]])line(`M${x} ${y}l-15 139`,8,metal);
    seam('M228 307Q282 329 360 414T515 488',3,fire);
    if(imperial){
      rays(173,430,110,214,64,metal);
      laurel(201,754,10,13,6.2);
      mark(287,763,33,false);
    }else if(night){
      for(let k=0;k<6;k++)line(`M38 612Q224 ${1120-k*53} 312 737T423 872`,k===2?5:2,k===2?fire:metal);
      mark(266,782,46,false);
    }else if(polar){
      shards(95,705,184,200,5);shards(202,605,100,163,3);mark(280,758,37,false);
    }else{
      seam('M95 459L136 590 96 573 215 825 226 694 308 830 294 683 383 841',6,fire);
      mark(273,787,45,false);
    }
    path('M0 498 L99 901 Q269 909 440 889 L447 1004 0 1003Z',silver);
    seam('M13 527L102 884Q251 904 421 879',3,imperial?metal:fire);
    band(515,372,490,245,black);
    knurl(563,402,370,208);
    for(const x of [502,524,551,916,943,962,984])collar(x,359,15,267);
    line('M565 488L916 510',5,metal);line('M565 499L916 521',1.8,crystal);
    mark(649,495,25);
  }
  const texture=new T.CanvasTexture(canvas);
  texture.name=key+'-inlay';texture.flipY=false;texture.anisotropy=4;
  cache.set(key,texture);
  return texture;
}
