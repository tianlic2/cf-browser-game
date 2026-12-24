import * as THREE from 'three';

// The mesh's Y axis joins the two moving endpoints; its X scale is the
// existing world-space radius. Expand only the raster footprint in pixels.
// This keeps a distant streak from disappearing between subpixel samples.
export function createTracerMaterial(player=false) {
  return new THREE.ShaderMaterial({
    name:player?'player-tracer-optical':'enemy-tracer-optical', transparent:true, depthWrite:false,
    defines:player?{PLAYER_TRACER:1}:{},
    toneMapped:false, side:THREE.DoubleSide, forceSinglePass:true,
    uniforms:{
      viewport:{value:new THREE.Vector4()}, nearPlane:{value:.1},
      style:{value:0},electric:{value:0},intensity:{value:1},phase:{value:new THREE.Vector2(0,1)},
    },
    vertexShader:`
      uniform vec4 viewport;
      uniform float nearPlane,style;
      uniform vec2 phase;
      varying vec4 pixelEnds;
      varying vec4 profile; // world radius in pixels, reciprocal clip W
      varying vec4 span;    // longitudinal phase and eye depth at each end
      void main() {
        vec3 tail=(modelViewMatrix*vec4(0.,-.5,0.,1.)).xyz;
        vec3 head=(modelViewMatrix*vec4(0., .5,0.,1.)).xyz;
        float clipZ=-nearPlane*1.001;
        if(min(tail.z,head.z)>=clipZ){
          gl_Position=vec4(0.,0.,2.,1.);
          return;
        }
        // Clip in view space first. Projecting an endpoint behind the eye
        // otherwise flips the quad and draws a stripe across the screen.
        vec3 axis=head-tail;
        vec2 interval=vec2(0.,1.);
        if(tail.z>clipZ)interval.x=(clipZ-tail.z)/axis.z;
        if(head.z>clipZ)interval.y=(clipZ-tail.z)/axis.z;
        head=tail+axis*interval.y;
        tail+=axis*interval.x;
        vec4 a=projectionMatrix*vec4(tail,1.), b=projectionMatrix*vec4(head,1.);
        pixelEnds.xy=viewport.xy+(.5*a.xy/a.w+.5)*viewport.zw;
        pixelEnds.zw=viewport.xy+(.5*b.xy/b.w+.5)*viewport.zw;
        vec2 delta=pixelEnds.zw-pixelEnds.xy;
        float extent=length(delta);
        vec2 along=extent>1e-5?delta/extent:vec2(1.,0.);
        vec2 across=vec2(-along.y,along.x);
        float radius=length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*viewport.w*.5;
        profile=vec4(min(radius/vec2(a.w,b.w),vec2(2.45)),1./a.w,1./b.w);
        span=vec4(mix(phase.xx,phase.yy,interval),-tail.z,-head.z);
        float pad=style>0.?19.:7.+2.*mix(profile.x,profile.y,uv.x);
        vec4 pos=mix(a,b,uv.x);
        pos.xy+=pos.w*2.*pad*(along*(2.*uv.x-1.)+across*(2.*uv.y-1.))/viewport.zw;
        gl_Position=pos;
      }`,
    fragmentShader:`
      uniform float intensity,electric,style;
      #ifdef PLAYER_TRACER
      float band(float x,float width){return exp(-.5*x*x/(width*width));}
      float fork(float x){
        vec2 n=floor(x)+vec2(0.,1.);
        vec2 h=fract(sin(n*12.61+electric*7.14)*4375.15);
        return mix(h.x,h.y,fract(x))*2.-1.;
      }
      #endif
      uniform vec4 viewport;
      varying vec4 pixelEnds;
      varying vec4 profile;
      varying vec4 span;
      void main() {
        vec2 axis=pixelEnds.zw-pixelEnds.xy;
        float len2=dot(axis,axis);
        vec2 pixel=gl_FragCoord.xy-pixelEnds.xy;
        // When looking straight down the segment its tip stays a compact dot.
        float s=len2>.0001?clamp(dot(pixel,axis)/len2,0.,1.):1.;
        vec2 offset=pixel-axis*s;
        float d2=dot(offset,offset);
        float along=s*profile.w/mix(profile.z,profile.w,s);
        #ifdef PLAYER_TRACER
          float t=mix(span.x,span.y,s);
        #else
          float t=mix(span.x,span.y,along);
        #endif
        float tip=smoothstep(.34,1.,t);
        float focus=1.-smoothstep(1.,11.,sqrt(len2));
        float eye=mix(span.z,span.w,along);
        float radius=mix(profile.x,profile.y,s);
        // Keep a filtered filament even when 4 mm covers a fraction of
        // one sample. Head-on rounds get a small glint, not a fake offset.
        float footprint=clamp(viewport.w/800.,.88,1.55);
        #ifdef PLAYER_TRACER
          // Narrow, antialiased core with a faint halo. Suppress the stationary
          // glint when a distant outgoing shot projects to less than a pixel.
          float sigma=max(.43,footprint*(.34+.15*tip)+radius*.075);
          float energy=smoothstep(0.,.24,t)*(.64+.52*t);
          float coverage=1.-.96*focus;
          float halo=.22;
        #else
          float sigma=footprint*(.52+.24*tip+.33*focus)+radius*(.17+.17*tip);
          float energy=smoothstep(.0,.32,t)*(.34+.66*sqrt(max(t,0.)));
          float coverage=(1.-.33*smoothstep(20.,80.,eye))*smoothstep(.12,.6,eye);
          float halo=.40;
        #endif
        #ifdef PLAYER_TRACER
          if(style>0.){
            // Profile coordinates are in screen pixels along the projected
            // shot. The luminous core never leaves the resolved centreline.
            float len=sqrt(len2),ax=dot(pixel,axis);
            if(len<.5||ax<0.||ax>len2)discard;
            float x=dot(pixel,vec2(-axis.y,axis.x))/(len*footprint);
            float y=abs(x),u=s*len/footprint;
            float w=smoothstep(0.,9.,min(s,1.-s)*len/footprint);
            float v=u+electric*17.1;
            float core=exp(-1.38*x*x),glow=exp(-.122*x*x);
            float line=0.,spark=0.;
            vec3 tint,edge;
            if(style<1.5){
              // Frost fang: serrated ice slivers staggered along two flanks.
              float tooth=fract(v/25.+step(0.,x)*.52);
              line=band(y-w*(.74+5.25*tooth),.63)*(1.-tooth*.44);
              spark=band(y-2.*w,.64)*pow(tooth,4.);
              tint=vec3(.018,.23,1.);edge=vec3(.27,1.,1.);
            }else if(style<2.5){
              // Ember scales: overlapping gold scallops with red tips.
              float cell=fract(v/23.);
              line=band(y-w*(1.+4.36*sqrt(cell)),.72)*(1.-.53*cell);
              spark=band(y-5.3*w,.7)*smoothstep(.67,.94,cell);
              tint=vec3(1.,.034,.003);edge=vec3(1.,.57,.033);
            }else if(style<3.5){
              // Genesis: bright and dark crossings of two orbital paths.
              float wave=3.84*sin(v*.134)*w;
              line=band(x-wave,.76);spark=band(x+wave,.55);
              tint=vec3(.006,.72,.96);edge=vec3(.89,.22,1.);
            }else if(style<4.5){
              // Zeus rifle: long forked discharge.
              float arc=w*(5.6*fork(u/14.)+2.2*fork(u/5.));
              line=band(x-arc,.77);
              spark=band(x-arc+5.9*w*fract(u/36.),.64);
              tint=vec3(.006,.09,1.);edge=vec3(.31,.98,1.);
            }else if(style<5.5){
              // Star vault: a heavy spine with a train of bow shocks.
              float cell=fract(v/43.);
              line=band(y-w*(1.2+6.4*cell),.77)*(1.-.6*cell);
              spark=band(y-w*2.1,.46)+band(y,.96)*.6;
              tint=vec3(.04,.35,1.);edge=vec3(1.,.56,.09);
            }else if(style<6.5){
              // Crown: pointed gold chevrons over a ruby core.
              float facet=abs(fract(v/31.)-.5)*2.;
              line=band(y-w*(1.+4.68*facet),.54);
              spark=band(y-1.41*w,.52)*step(.45,facet);
              tint=vec3(.87,.037,.016);edge=vec3(1.,.79,.18);
            }else if(style<7.5){
              // Eclipse: broken violet lenses around a dark axial gap.
              float lens=sin(v*.101);
              line=band(y-w*(1.5+3.1*lens*lens),.68);
              spark=band(y-1.2*w,.54)*(.5+.5*cos(v*.202));
              glow*=.46;core*=.68;
              tint=vec3(.25,.007,.74);edge=vec3(.87,.41,1.);
            }else if(style<8.5){
              // Prism: separated spectral ribbons with cut crystal glints.
              line=band(x-2.2*w,.73);spark=band(x+2.2*w,.73);
              float shard=abs(fract(v/24.)-.5)*2.;
              spark+=band(y-4.8*w*shard,.56)*(.32+.68*shard);
              tint=vec3(.02,.94,1.);edge=vec3(1.,.21,.62);
            }else if(style>9.5){
              float helix=sin(v*.18)*w;
              line=band(x-helix*2.55,.94);
              spark=band(x+helix*2.55,.69)*(.46+.54*cos(v*.36));
              tint=vec3(1.,.057,.008);edge=vec3(1.,.61,.082);
            }else{
              // Zeus pistol: out-of-phase paired contacts.
              float arc=3.18*w+2.22*fork(u/6.)*w;
              line=band(x-arc,.64);spark=band(x+arc+.72*fork(u/3.)*w,.72);
              tint=vec3(.055,.21,1.);edge=vec3(.7,.89,1.);
            }
            vec3 colour=tint*(.45*glow+1.2*line)+edge*(1.08*spark+.24*line)+vec3(1.,.97,.91)*core;
            float a=(core+.37*glow+1.16*line+1.04*spark)*(.58+.51*s)*intensity*coverage;
            if(a<.006)discard;
            gl_FragColor=vec4(colour,min(a,.987));
            #include <colorspace_fragment>
            return;
          }
        #endif
        float core=exp(-.5*d2/(sigma*sigma));
        float falloff=sigma*2.45;
        float fringe=exp(-.5*d2/(falloff*falloff));
        float alpha=(core+halo*fringe)*energy*coverage*intensity;
        if(alpha<.004)discard;
        // Warm amber stays distinguishable on backlit skies and wet decks.
        vec3 copper=mix(vec3(.83,.16,.018),vec3(1.,.33,.038),tip);
        vec3 colour=mix(copper,vec3(1.,.93,.72),core*(.38+.62*tip));
        gl_FragColor=vec4(colour,min(.985,alpha));
        #include <colorspace_fragment>
      }`,
  });
}

export function bindTracer(renderer,camera,tracer,material) {
  const uniforms=material.uniforms;
  renderer.getCurrentViewport(uniforms.viewport.value);
  uniforms.nearPlane.value=camera.near;
  uniforms.style.value=tracer.style||0;
  uniforms.electric.value=tracer.seed||0;
  uniforms.intensity.value=tracer.opacity;
  uniforms.phase.value.set(tracer.tailPhase,tracer.headPhase);
  material.uniformsNeedUpdate=true;
}
