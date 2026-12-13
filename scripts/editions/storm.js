import * as T from 'three';
import {facetDistances,applyThunderFinish} from './thunder_finish.js?v=2';
export class ThunderMetal extends T.MeshStandardMaterial{
  constructor(){
    super({name:'thunder-metal',metalness:.8,roughness:.26,envMapIntensity:1.48,side:T.DoubleSide});
    this.basis={value:new T.Matrix3()};
    this.current={value:new T.Vector4(0,0,0,0)};
  }
  copy(source){
    super.copy(source);this.current.value.copy(source.current.value);return this;
  }
  customProgramCacheKey(){return 'thunder-metal-v4';}
  onBeforeCompile(shader){
    shader.uniforms.storm=this.current;
    shader.vertexShader='attribute vec3 thunderRest; varying vec3 vStorm;\n'+shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vStorm=thunderRest;');
    shader.fragmentShader=`
      varying vec3 vStorm;
      uniform vec4 storm;
      float sparkNoise(float x){
        vec2 p=fract((floor(x)+vec2(0.,1.))*.1031);
        p*=p+33.33;
        return mix(fract(p.x*p.x),fract(p.y*p.y),fract(x))-.5;
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 ink=diffuseColor.rgb;
      float relief=dot(ink,vec3(.41,.46,.13));
      float z=vStorm.z;
      // Follow the changing centre of the curved blade in its rest space.
      float bend=z-.371;
      float arcCentre=.009+.022*smoothstep(.09,.318,z)-.153*(bend+sqrt(bend*bend+.003));
      float reliefY=vStorm.y-storm.z*arcCentre;
      float jag=.038*sparkNoise(z*15.)+.016*sparkNoise(z*37.)+.006*sparkNoise(z*88.);
      float path=reliefY-.009-jag;
      float fork=abs(path-.013-.069*sparkNoise(z*8.+72.))+.004*smoothstep(.05,.24,sparkNoise(z*4.));
      float d=min(abs(path),fork*1.75);
      float aa=max(.00042,min(.004,fwidth(d)));
      float seam=1.-smoothstep(.00055,.0011+aa,d);
      float corona=exp(-165.*d);
      float charge=storm.y;
      float pulse=pow(max(0.,cos(storm.x*5.-z*10.)),7.);
      float traces=smoothstep(.12,.47,ink.b-ink.r);
      vec3 flux=mix(vec3(.12,.18,1.),vec3(.025,.66,1.),.5+.5*sin(z*13.+storm.x*2.));
      float tip=1.-smoothstep(.018,.048,abs(abs(vStorm.x)-.021)+abs(reliefY-.048));

      vec3 plasma=flux*(.24*corona+.38*traces+.05*tip+seam*.6)+seam*vec3(.17,.48,.73);
      plasma*=.77+.68*pulse+charge*1.46;
      /* thunder finish */
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=plasma;
    `);
    applyThunderFinish(shader,this.basis);
  }
}
