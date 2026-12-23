import * as T from 'three';
import {orientSky,satinMap,satinGLSL} from './metal.js';
import {engraving, proportions} from './engraving.js';

// Body, recessed lacquer, raised metal, diamond cut, cabochon and its light.
// Specify these in sRGB. All mixing and the specular lobe are in linear space.
const palette={
  imperial:[0xe0962e,0x170f0e,0xffb434,0xffecb0,0xb42c12,0xffb32b],
  eclipse: [0x32264e,0x100c22,0xd6a471,0xe4ddff,0x7135c6,0xb564ff],
  aurora:  [0x80bad8,0x14314b,0x659cc0,0xeeffff,0x1e93be,0x60f6ff],
  thunder: [0x2153a3,0x0b1736,0xf1ad49,0xe3f4ff,0x156ad4,0x3acfff]
};
// Preserve the engraved fifth-tier pattern. Higher tiers keep that crest,
// but exchange the entire substrate, accent metal, cabochons and enamel.
const grades={
  imperial:[
    [0xaa111c,0x300b15,0xc83724,0xffcf76,0xff5125,0xffb137],
    [0xfff3da,0x882118,0xffb224,0xfff5b5,0xe51912,0xff5822]],
  solar:[
    [0x181a2b,0x2d0c18,0xe45523,0xffbf56,0xff420c,0xff7e16],
    [0xffe2aa,0x541411,0xff940d,0xfff2c8,0xfe4411,0xffcf55]],
  eclipse:[
    [0x231333,0x10092c,0x9c3bff,0xe67cff,0x6900ef,0xff33ee],
    [0x9a75df,0x180d37,0xdac5ff,0xffdfbc,0x8929ff,0xff78de]],
  aurora:[
    [0x381392,0x130c48,0x9846ff,0xeacfff,0xf533ff,0x66eeff],
    [0x19cabd,0x163674,0xa8fff5,0xfff4db,0xd92eff,0x43ffff]],
  thunder:[
    [0x13202c,0x181225,0xff9027,0xffdf84,0xffa117,0x36cfff],
    [0xd7eaff,0x132869,0x2286ff,0xffea81,0x145aff,0x68faff]]
};
const orbit={
  ak:[.584,.180,.029], cfv_deagle:[.353,.176,.045], knife:[.153,.268,.048]
};
const header=`
  varying vec3 vLivery;
  uniform sampler2D stamp;
  ${satinGLSL}
  varying vec3 vMill;
  uniform vec3 body, lacquer, gold, cut, gem, plasma, medallion;
  uniform float forgeRank;
  uniform vec3 setting;
  uniform vec2 scaleYZ, tide;
  uniform float chronos, laurel;

  #ifdef SCENE_GLASS
    uniform sampler2D crystalFrame;
    uniform vec2 crystalSize;
  #endif
  float fillet(float d,float w){
    float a=max(.0004,.65*fwidth(d));
    return 1.-smoothstep(w-a,w+a,abs(d));
  }`;

const base=`
  // Keep the original bevels, recesses and machining, without recolouring
  // skin, gloves or the original lettering. Derivatives use physical units.
  vec3 bare=diffuseColor.rgb;
  float patina=clamp(dot(sqrt(max(diffuseColor.rgb,vec3(0.))),vec3(.26,.61,.13)),0.,1.);
  vec3 coord=vLivery*vec3(1.,scaleYZ);
  vec3 face=abs(cross(dFdx(coord),dFdy(coord)));
  face/=max(length(face),1.e-14);
  float side=smoothstep(.34,.78,face.z);
  vec4 mask=texture2D(stamp,clamp(vLivery.xy,vec2(.0002),vec2(.9998)));
  float x=vLivery.x, z=abs(vLivery.z);
  float across=coord.y+coord.z*.66;
  vec3 brushed=brushing(vMill);
  float grain=brushed.r,hairline=brushed.g;
  // UV bands are authored per part in original_forging. The rubber grip,
  // blackened recesses and the coated objective must survive the repaint.
  float atlasY=vMapUv.y;
  float grip=smoothstep(.51,.538,atlasY)*(1.-smoothstep(.78,.804,atlasY));
  float lens=smoothstep(.977,.983,atlasY);
  #ifdef CARBINE
    // Keep the carbine’s ribbed foregrip matte below the metal clamp.
    grip=max(grip,(1.-smoothstep(15.,17.,abs(vMill.z+286.)))*(1.-smoothstep(34.,36.,vMill.y))*step(-55.,vMill.y));
  #endif
  float hard=1.-smoothstep(.301,.319,atlasY);
  float cutout=hard*(1.-smoothstep(.061,.184,patina));
  float backing=clamp(grip+lens+.92*cutout,0.,1.);

  // The exposed top rib has its own inlaid double track with centre spine.
  // Wrap barrel bands around the cylindrical surfaces. Stop end grain streaks.
  float rib=face.y*(1.-side);
  float lineA=fillet(z-.245,.012);
  float lineB=fillet(z-.185,.022);
  float track=fillet(z-.086,.009);
  float spine=fillet(z,.049);
  float reveal=mix(.42,1.,1.-smoothstep(.002,.014,fwidth(x)));
  float wrap=mix(.12+.38*face.y,1.,side);
  #ifdef TELESCOPE
    float optical=step(.515,x)*(1.-step(.19,vLivery.y));
    float turret=step(.649,x)*(1.-step(.681,x));
    float angle=atan(coord.z-.0003,.027-coord.y);
    float tube=optical*(1.-turret);
    wrap=mix(wrap,1.,optical);rib*=1.-optical;
  #endif
  vec3 channels=mask.rgb;
  float plate=clamp(channels.r+channels.b,0.,1.);
  float jewel=smoothstep(.02,.39,channels.g);
  float arc=smoothstep(.45,.91,channels.g);
  vec3 paint=mix(lacquer,gold*mix(.25,1.,smoothstep(.46,.94,channels.r)),smoothstep(.0,.46,channels.r));
  paint=mix(paint,cut,channels.b);
  paint=mix(paint,gem*mix(.46,1.55,smoothstep(.37,.72,channels.g)),jewel);
  paint=mix(paint,plasma,arc);
  float applied=wrap*mask.a;
  vec3 finish=mix(body,paint,applied);
  finish=mix(finish,lacquer,rib*.83*(1.-spine));
  finish=mix(finish,gold,rib*lineB);
  finish=mix(finish,cut,rib*lineA);
  float energy=max(arc*applied,track*rib*.78);
  float gleam=max(plate*applied,rib*max(lineA,lineB));
  float flow=chronos*.49;
  float wave=.5+.5*sin(17.*x-5.*flow+vLivery.y*1.6);
  float surge=tide.y*(1.-smoothstep(0.,.155,abs(x-(1.16-1.3*tide.x))));
  vec3 inlayLight=plasma*energy*(1.45+1.78*wave+6.*surge+2.5*laurel);
  inlayLight+=plasma*jewel*applied*(.12+.24*wave);
  #ifdef ORRERY
    vec2 p=(coord.xy-medallion.xy*vec2(1.,scaleYZ.x))/medallion.z;
    float dist=length(p),azimuth=atan(p.y,p.x+.00001);
    float ray=cos(azimuth*2.+chronos*2.7+dist*5.);
    float eventRim=exp(-23.*abs(dist-.62));
    float disc=exp(-5.2*abs(dist-.68))*smoothstep(.28,.56,dist);
    float corona=pow(.5+.5*cos(3.*azimuth-chronos*3.+dist*4.),6.);
    float shadowCore=1.-.98*(1.-smoothstep(.38,.59,dist))*side;
    finish*=shadowCore;inlayLight*=shadowCore;
    inlayLight+=vec3(.37,.11,.76)*corona*exp(-7.*abs(dist-.87))*side;
    inlayLight+=side*(eventRim*vec3(1.6,1.,2.3)+plasma*disc*(1.22+.83*ray))*(1.+tide.y);
    inlayLight+=plasma*energy*pow(wave,6.)*2.;
  #endif
  #ifdef STORM
    inlayLight+=vec3(.52,.72,1.)*energy*pow(.5+.5*sin(62.*x-22.*chronos),8.)*3.;
  #endif
  #ifdef ZEUS_RAIL
    // Finish the actual forged teeth, vent webs and barrel. Use the
    // tooth's own local distance before taking derivatives at its ends.
    float station=-vMill.z;
    float heightMm=vMill.y;
    float guard=step(174.5,station)*step(station,345.5);
    float upper=guard*step(104.,heightMm);
    float lower=guard*step(52.,heightMm)*step(heightMm,66.);
    float blade=guard*step(66.,heightMm)*step(heightMm,92.)*side;
    float rail=guard*step(66.,heightMm)*step(heightMm,105.);
    float tooth=mod(station-176.,14.)-7.;
    float web=smoothstep(26.5,28.,abs(vMill.x));
    float lathe=abs(vMill.x);
    float bar=smoothstep(4.,6.,abs(tooth));
    float nick=abs(heightMm-81.2+tooth*.91);
    float stroke=fillet(nick,1.32)*blade;
    float border=fillet(nick-4.4,.8)*blade;
    float lipLine=rail*(fillet(heightMm-101.5,1.38)+fillet(heightMm-69.,1.3));
    float highSpot=fillet(lathe-9.,1.13)*upper;
    float shaft=step(405.,station)*step(station,591.4);
    float fitting=step(352.,station)*step(station,405.)*step(94.,heightMm);
    float trim=shaft*(fillet(station-415.,2.2)+fillet(station-466.,1.2)+fillet(station-530.,1.12)+
      fillet(station-539.,3.3)+fillet(station-552.,1.1)+fillet(station-585.,1.9));
    float lead=shaft*side*(fillet(abs(heightMm-85.)-6.1,.58)+.27*fillet(heightMm-85.,1.15));
    float sightEdge=fitting*(fillet(heightMm-101.,1.4)+fillet(heightMm-145.,1.3)+fillet(heightMm-150.,.85));
    float sleeve=step(151.,station)*step(station,175.)+step(345.,station)*step(station,358.);
    float joint=sleeve*(fillet(station-160.,1.5)+fillet(station-171.,.8)+fillet(station-352.,2.1));
    float landing=max(max(guard,shaft),max(sleeve,fitting));
    vec3 blued=mix(lacquer,gem,.13+.32*smoothstep(.08,.44,patina));
    vec3 sleevePaint=mix(blued,cut,clamp(.31+.42*face.y+.31*lipLine,0.,1.));
    finish=mix(finish,blued,landing);
    finish=mix(finish,sleevePaint,max(max(upper,lower),fitting));
    finish=mix(finish,cut,web*blade*(1.-bar)*.87);
    finish=mix(finish,gem,blade*web*(1.-smoothstep(.6,4.,nick)));
    finish=mix(finish,cut,.68*shaft*step(554.,station));
    float goldBands=clamp(trim+border+lipLine+highSpot+sightEdge+joint,0.,1.);
    finish=mix(finish,gold,goldBands);
    float sweepMm=.5+.5*cos((station-181.)*.032-chronos*4.);
    float railPulse=sweepMm*sweepMm*sweepMm*sweepMm;
    float spark=stroke+.42*highSpot+lead;
    gleam=mix(gleam,.25+.59*goldBands+.14*web,landing);
    energy=mix(energy,spark,landing);
    inlayLight=mix(inlayLight,plasma*spark*(.38+1.9*railPulse+1.85*tide.y),landing);

    // The closest visible face in the grip camera is the rear of the
    // sight. Ice-blued steel inside, warm gold index at the outside.
    float heel=step(-55.,station)*step(station,153.)*step(108.,heightMm);
    float comb=step(138.,heightMm)*step(-28.,station)*step(station,145.);
    float ringRadius=length(vec2(vMill.x,vMill.y-149.));
    float disk=step(-43.,station)*step(station,-24.)*step(136.,heightMm);
    float rims=clamp(heel*(fillet(lathe-12.,1.)*comb+fillet(heightMm-113.,1.1))+
      disk*fillet(ringRadius-8.5,.82),0.,1.);
    finish=mix(finish,mix(blued,cut,.58*face.y+.07),heel);
    finish=mix(finish,gold,rims);
    inlayLight=mix(inlayLight,plasma*comb*fillet(lathe-7.9,.59)*face.y*(.37+.68*railPulse),heel);
    float stock=step(station,-54.)*step(50.,heightMm);
    float combEdge=stock*(fillet(lathe-12.6,.76)+fillet(lathe-7.,.28))*face.y;
    finish=mix(finish,mix(blued,body,.42),stock);
    finish=mix(finish,gold,combEdge);
    inlayLight=mix(inlayLight,plasma*combEdge*.11,stock);
    // No stamping over the chamber's mechanical hardware.
    float lock=step(-36.,station)*step(station,154.)*step(5.,heightMm)*step(heightMm,107.);
    float latch=lock*(fillet(heightMm-11.,1.43)+fillet(heightMm-77.,1.));
    finish=mix(finish,mix(blued,cut,.39*step(.21,patina)+.21*face.y),lock);
    finish=mix(finish,gold,latch);
    inlayLight*=1.-lock;
    gleam=max(gleam,max(rims,latch));
  #endif
  #ifdef GENESIS_RAIL
    // Work in rest-pose millimetres. Keep all eight vents open and the
    // original cross section, including the port of the flash suppressor.
    float axial=-vMill.z;
    float guard=step(174.,axial)*step(axial,345.);
    float barrel=step(406.,axial)*step(axial,587.);
    float panel=guard*step(68.,vMill.y)*step(vMill.y,89.)*side;
    float along=clamp((axial-175.)/170.,0.,1.);
    float lane=vMill.y-80.;
    float ledge=guard*side*(fillet(vMill.y-102.,1.)+fillet(vMill.y-69.,.9));
    float sweep=sin(along*6.2831853)*5.;
    float flute=abs(lane-sweep);
    float cutLine=panel*fillet(flute-3.7,.68);
    float hair=barrel*fillet(vMill.y-85.,.91)*side;
    float mount=barrel*(fillet(axial-536.,1.65)+fillet(axial-553.,1.2));
    float shineBand=.5+.5*cos(axial*.043-chronos*3.1);
    vec3 fireOpal=mix(vec3(.025,.66,.99),vec3(.51,.12,.93),shineBand);
    float seam=panel*fillet(flute,1.25)+hair;
    float facet=smoothstep(.28,.65,abs(fract((axial-176.)/28.)-.5)*2.);
    finish=mix(finish,mix(lacquer,gem,.25+.37*facet),panel);
    finish=mix(finish,mix(lacquer,body,.41),barrel);
    finish=mix(finish,cut,clamp(cutLine+ledge,0.,1.));
    finish=mix(finish,gold,mount);
    energy=mix(energy,seam,max(panel,barrel));
    inlayLight=mix(inlayLight,fireOpal*(seam*(.66+1.54*pow(shineBand,6.)+2.*surge)
      +.20*cutLine),max(panel,barrel));
  #endif
  float polished=clamp(.58+.4*gleam-.47*jewel*applied-.24*applied*(1.-plate),.06,1.);
  float relief=(plate+.34*channels.b-.45*jewel)*applied+rib*(lineB+spine)+patina*.24;
  float tooling=grain*.21+hairline*.29+brushed.b*.065;
  float alloy=hard*(1.-backing);
  float reliefEdge=smoothstep(.025,.23,abs(dFdx(relief))+abs(dFdy(relief)))*reveal;
  float brightCut=clamp(gleam*.63+reliefEdge*.33+hairline*.45,0.,1.);
  float shadowSeat=mix(.66,1.,smoothstep(.09,.34,patina));
  // Fade contact under the raised centrepiece into the surrounding enamel.
  // The parts share the authored grip frame, even during reload.
  float seat=length(vec2(-vMill.z,vMill.y)-setting.xy);
  shadowSeat*=1.-.47*(1.-smoothstep(setting.z-2.,setting.z+6.,seat))*side;
  finish=mix(finish,mix(finish,vec3(.89,.88,.84),.4),alloy*max(0.,hairline)*.66);
  vec3 plated=finish*(.40+1.34*patina+tooling)*diffuse;
  // Colour the checked grips by the recessed lacquer, keeping the grooves
  // dark and the raised rubber diffuse. Preserve the black optic baffles.
  float check=clamp(1.+2.2*(sampledDiffuseColor.r-.875),.38,1.18);
  vec3 rubber=(bare*.74+lacquer*.23+.012*gold)*check;
  diffuseColor.rgb=mix(plated,mix(bare,rubber,grip),backing);
  #ifdef ZEUS_RAIL
    // Satin collars above and below ribbed blue rubber. Do not fill the
    // valleys of the moulding or cover the clamp pin.
    float forwardGrip=step(266.,station)*step(station,306.)*step(-56.,vMill.y)*step(vMill.y,46.);
    float handle=step(-75.,station)*step(station,42.)*step(vMill.y,0.)*step(-118.,vMill.y);
    float rubberBand=fillet(vMill.y-32.,2.15)+fillet(vMill.y+46.,1.42);
    float ribs=.5+.5*cos((vMill.y+13.)*1.232);
    vec3 padding=mix(vec3(.004,.009,.025),vec3(.026,.057,.117),.5*patina+.5*ribs);
    diffuseColor.rgb=mix(diffuseColor.rgb,padding,max(forwardGrip,handle)*.89);
    diffuseColor.rgb=mix(diffuseColor.rgb,gold,rubberBand*forwardGrip);
    float ringBand=clamp(rubberBand*forwardGrip,0.,1.);
    float gripTrace=forwardGrip*fillet(vMill.y-24.,.87);
    grip*=1.-ringBand;
    backing*=1.-max(ringBand,gripTrace);
    alloy=max(alloy,ringBand);
    inlayLight+=forwardGrip*(plasma*gripTrace*(.33+.23*wave)+gold*ringBand*.18);
    // Gold heel ferrule and checkered indigo rubber follow the actual
    // handle; nothing is added between the hand and its contact surface.
    float heelBand=handle*fillet(heightMm+51.-station*.104,1.2);
    float rake=station-heightMm*.236;
    float knurl=fillet(mod(rake+heightMm,5.)-2.5,.52)*fillet(mod(rake-heightMm,5.)-2.5,.58);
    float gripEdge=handle*fillet(rake+17.4,.9);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.008,.019,.064),vec3(.027,.052,.104),knurl),handle*side*.67);
    diffuseColor.rgb=mix(diffuseColor.rgb,gold,clamp(heelBand+gripEdge,0.,1.));
  #elif defined(GENESIS_RAIL)
    // Dye the existing fluted front grip, leaving the clamp hardware clear.
    float pad=step(266.,axial)*step(axial,306.)*step(-55.,vMill.y)*step(vMill.y,45.);
    float ridges=.5+.5*cos(1.232*(vMill.y+13.));
    vec3 flutes=mix(vec3(.046,.035,.12),vec3(.13,.19,.34),.48*patina+.52*ridges);
    float cap=fillet(vMill.y-32.,2.8)+fillet(vMill.y+46.,2.1);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(flutes,cut,cap),pad*.91);
    inlayLight+=pad*fireOpal*fillet(vMill.y-26.,1.15)*(.23+.24*wave);
  #endif
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.016,.023),lens);
`;
const emboss=`
  // Height gradients in screen space stay attached to the skinned surface.
  vec2 slope=vec2(dFdx(relief),dFdy(relief));
  vec2 brushDir=vec2(dFdx(vMill.y+.64*vMill.x),dFdy(vMill.y+.64*vMill.x));
  slope+=brushDir/max(.01,length(brushDir))*(.21*grain+.19*hairline)*alloy;
  normal=normalize(normal-vec3(slope,0.)*(.31*reveal*(1.-backing)));`;
const light=`
  vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
  vec3 direction=finishFrame*inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  float s=dot(direction,vec3(.29,.922,-.26));
  float strip=1.-smoothstep(.037,.17,abs(s-.52));
  float flash=1.-smoothstep(.006,.048,abs(s+.36));
  float edge=pow(1.-abs(clamp(dot(normal,eye),-1.,1.)),4.);
  vec3 shine=mix(finish,sqrt(finish),.32);
  // Long soft reflection and a sharper bevel highlight. Sample the dressing
  // along the surface in metres so it reads even on the flat side elevation.
  float ramp=dot(direction,vec3(.31,.55,.34))+coord.y*3.8+.44*x;
  float reflection=1.-smoothstep(.045,.29,abs(ramp-.92));
  float pin=1.-smoothstep(.004,.044,abs(ramp-.67));
  float field=dot(direction,vec3(.24,.913,-.29))+coord.y*2.74+x*.42;
  float blur=.032+roughnessFactor*roughnessFactor;
  float spec=1.-smoothstep(.017,.017+blur,abs(field-.51));
  float shade=1.-smoothstep(.025,.035+blur,abs(field-.38));
  vec3 reflectionTint=mix(shine,vec3(.97,.98,1.),.13+.37*edge);
  inlayLight+=reflectionTint*polished*(reflection*.36+pin*.37+.91*spec)*alloy;
  #ifdef TELESCOPE
    // Cylindrical gloss & circumferential lathe lines on the objective
    // and ocular. Keep the bases, flat lens and adjustment drum separate.
    float land=angle+.33*s+.11*sin(angle*2.);
    float key=pow(max(0.,cos(land*2.-1.41)),12.);
    float lip=pow(max(0.,cos(land*3.+.41)),28.);
    float bands=brushed.r;
    float maskTube=tube*(1.-smoothstep(.72,.94,face.x));
    inlayLight+=(shine+vec3(.14,.12,.1))*maskTube*(.84*key+.74*lip+.055+bands*.11);
    inlayLight+=turret*optical*vec3(.32,.19,.06)*(.5+.5*cos(x*2250.));
  #endif
  inlayLight+=reflectionTint*(strip*.39+flash*.89+edge*.29)*polished*alloy;
  inlayLight+=shine*(.054+.125*gleam+.73*surge+.26*laurel);
  inlayLight*=1.+tooling*.7;
  #ifdef PRISM
    // Long facets follow the barrel instead of a screen-space triangular grid.
    float prism=abs(fract(x*8.+coord.y*13.+coord.z*6.)-.5);
    float ridge=smoothstep(.16,.2,prism);
    vec3 glass=mix(vec3(.036,.27,.64),vec3(.7,.92,1.),ridge);
    glass+=vec3(.38,.14,.65)*pow(1.-prism,8.);
    #ifdef SCENE_GLASS
      if(crystalSize.x>0.){
        vec2 uv=gl_FragCoord.xy/crystalSize;
        vec2 offset=(normal.xy*vec2(.024,.019)+vec2(.003,-.005)*(ridge-.5));
        vec3 scene=vec3(texture2D(crystalFrame,uv+offset*.84).r,
          texture2D(crystalFrame,uv+offset).g,texture2D(crystalFrame,uv+offset*1.16).b);
        glass*=.3+1.06*scene*scene;
      }
    #endif
    if(forgeRank>5.5){
      float skyBand=.5+.5*sin(x*11.+across*21.+chronos*.66);
      vec2 stars=coord.xy*vec2(110.,140.);
      float seed=fract(sin(dot(floor(stars),vec2(46.7,17.2)))*6421.3);
      float star=step(.84,seed)*(1.-smoothstep(.026,.18,length(fract(stars)-.5)));
      vec3 nebula=mix(lacquer,body,skyBand)*(.48+ridge*.73);
      glass=mix(glass,nebula,.86)+star*vec3(2.1,1.77,2.7)+gem*pow(skyBand,8.)*.28;
    }
    float pane=clamp((1.-applied)+jewel*.58+plate*.32,.0,.83);
    #ifdef GENESIS_RAIL
      pane*=1.-.72*max(panel,barrel);
    #endif
    inlayLight=inlayLight*(1.-.67*pane)+pane*(glass*.57+vec3(.26,.7,1.)*edge);
    inlayLight+=vec3(.64,.95,1.)*pow(wave,12.)*(.21*gleam+energy);
  #endif
  inlayLight*=1.-backing;
  totalEmissiveRadiance+=inlayLight*shadowSeat;
  totalEmissiveRadiance+=lens*(vec3(.014,.047,.064)*strip+edge*vec3(.06,.21,.23));`;

class Inlay extends T.MeshStandardMaterial{
  copy(other){super.copy(other);this.print=other.print;return this}
  customProgramCacheKey(){return 'public-inlay-2'}
  onBeforeCompile(shader){
    Object.assign(shader.uniforms,this.print);
    orientSky(shader,this.print.finishFrame);
    shader.vertexShader='attribute vec3 atelierPos; varying vec3 vLivery; varying vec3 vMill;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLivery=atelierPos;vMill=position*1000.;');
    const add=(chunk,code)=>{const token='#include <'+chunk+'>';
      shader.fragmentShader=shader.fragmentShader.replace(token,token+'\n'+code)};
    shader.fragmentShader=header+'\n'+shader.fragmentShader;
    add('color_fragment',base);
    add('roughnessmap_fragment',`
      float machining=.37-.164*polished-.082*brightCut+.54*(roughnessFactor-.433)
        +grain*.089+brushed.b*.05-hairline*.147;
      roughnessFactor=mix(clamp(machining,.135,.56),roughnessFactor,backing);
      roughnessFactor=mix(roughnessFactor,.62+.11*grain,grip);
      roughnessFactor=mix(roughnessFactor,.128,lens);`);
    add('metalnessmap_fragment','metalnessFactor=mix(metalnessFactor,mix(.83,.995,polished),alloy);metalnessFactor*=1.-max(grip,lens);');
    add('normal_fragment_maps',emboss);
    add('emissivemap_fragment',light);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      outgoingLight*=mix(1.,shadowSeat*(.86+.19*patina)*(1.-.54*shade*polished),alloy);
      outgoingLight+=alloy*brightCut*reflectionTint*(.055+.35*spec+.14*edge);
      #ifdef ORRERY
        outgoingLight*=shadowCore;
      #endif
      #ifdef TELESCOPE
        outgoingLight*=mix(1.,.58+.48*key+.53*lip,maskTube);
        if(forgeRank>6.5&&lens>.001){
          vec2 uvEye=(vMill.xy-vec2(0.,175.))/24.;
          float radius=length(uvEye);
          float crescent=exp(-13.*abs(radius-.87));
          float facetBlue=pow(abs(sin(atan(uvEye.y,uvEye.x+.0001)*5.+radius*1.7)),5.);
          vec2 drift=vec2(.14*sin(chronos*.78),.085*cos(chronos*.86));
          vec2 flare=abs(uvEye-vec2(-.19,.22)-drift);
          float star=.0013/(.00072+flare.x*flare.y+.037*dot(flare,flare));
          float grainStar=atan(uvEye.x+.00001,uvEye.y)+.15*sin(chronos*.8);
          float inner=exp(-21.*abs(radius-.48-.075*sin(grainStar*6.)))*(.14+.45*facetBlue);
          vec3 glassEye=vec3(.001,.005,.046)+vec3(.018,.098,.68)*(1.35*crescent+.39*facetBlue+.19*(1.-uvEye.y))+inner*vec3(.05,.42,1.)
            +star*vec3(.17,.67,1.);
          outgoingLight=mix(outgoingLight,glassEye,lens);
        }
      #endif
      #ifdef PRISM
        outgoingLight=mix(outgoingLight,glass*.96+inlayLight*.71,pane*.46*(1.-backing));
      #endif
      // Roll off the broad enamel highlights, preserving the brighter
      // engraved lines and the brief discharge travelling along them.
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      float excess=max(0.,peak-.44);
      float shoulder=(.44+excess/(1.+1.48*excess))/max(.44,peak);
      outgoingLight*=mix(1.,shoulder,.85-.63*clamp(energy+surge,0.,1.));
      #include <opaque_fragment>`);
  }
}

export function makeFinish(id,skin,stock,uniforms=null,lv=5){
  const m=new Inlay({name:skin+'-atelier-'+id,vertexColors:stock.vertexColors,map:stock.map,side:T.DoubleSide,
    roughnessMap:stock.roughnessMap,metalnessMap:stock.metalnessMap,
    normalMap:stock.normalMap,normalScale:stock.normalScale.clone(),metalness:1,roughness:1,envMapIntensity:.86});
  if(skin==='aurora'){
    m.defines.PRISM=1;
    if(uniforms?.crystalFrame)m.defines.SCENE_GLASS=1;
  }
  if(skin==='eclipse'&&!(lv===7&&id==='ak'))m.defines.ORRERY=1;
  if(skin==='thunder')m.defines.STORM=1;
  if(skin==='thunder'&&lv===7&&id==='cfv_m4a1')m.defines.ZEUS_RAIL=1;
  if(id==='barrett')m.defines.TELESCOPE=1;
  if(id==='cfv_m4a1')m.defines.CARBINE=1;
  if(lv===7&&skin==='aurora'&&id==='cfv_m4a1')m.defines.GENESIS_RAIL=1;
  const series=skin==='imperial'&&id==='barrett'?'solar':skin;
  const colors=lv===7&&id==='ak'?[0x536478,0x0c1727,0x8092a4,0xd6efff,0x095092,0x07deff]:
    lv===7&&id==='barrett'?[0xd5e6f2,0x10244f,0xd18d32,0xffebbc,0x1451cc,0x379cff]:
    lv===7&&id==='cfv_m4a1'&&skin==='imperial'?[0x27212a,0x38090f,0xb05d20,0xffdf80,0xc5100c,0xff2d08]:
    lv===7&&(id==='cfv_m4a1'||id==='cfv_deagle')&&skin==='aurora'?[0x8095ad,0x261945,0xcca974,0xe8f9ff,0x633dbc,0x60dbff]:
    lv===7&&id==='cfv_deagle'&&skin==='thunder'?[0xb0c9de,0x102c66,0xce984b,0xe6f6ff,0x1437b4,0x3299ff]:
    lv===7&&id==='cfv_m4a1'&&skin==='thunder'?[0x54749e,0x08132c,0xf7ad48,0xd2e8ff,0x0b47b2,0x3cd5ff]:
    grades[series]?.[lv-6]||palette[skin];
  const centre=lv<6||lv===7&&(id==='ak'||id==='barrett'||id==='cfv_m4a1'&&skin==='imperial')?null:id==='cfv_deagle'?[42,66,13]:id==='ak'?[81,76,25]:
    id==='barrett'?[109,89,32]:id==='cfv_m4a1'?(lv===7?[67,76,29]:[60,78,24]):null;
  const u=m.print={setting:{value:new T.Vector3(...(centre||[0,0,-10]))},forgeRank:{value:lv},brushedAlloy:{value:satinMap()},stamp:{value:engraving(id,skin)},scaleYZ:{value:new T.Vector2(...proportions[id])},
    medallion:{value:new T.Vector3(...(orbit[id]||[0,0,1]))},chronos:{value:1.4},
    finishFrame:{value:new T.Matrix3()},tide:{value:new T.Vector2()},laurel:{value:0},...uniforms};
  ['body','lacquer','gold','cut','gem','plasma'].forEach((k,i)=>u[k]={value:new T.Color(colors[i])});
  return m;
}
