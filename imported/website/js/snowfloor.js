// Interactive snowfield: one small height texture, updated by a volume-preserving brush.
// WebGL samples the height on the ground mesh; no piles of DOM nodes or physics rigid bodies.
import * as T from 'three';
export class SnowFloor {
  constructor(){
    this.n=96;this.extent=12;this.cell=2*this.extent/(this.n-1);this.base=.33;this.h=new Float32Array(this.n*this.n);this.h.fill(this.base);this.bytes=new Uint8Array(this.h.length*4);this.dirty=true;this.clock=0;
    this.tex=new T.DataTexture(this.bytes,this.n,this.n,T.RGBAFormat);this.tex.minFilter=this.tex.magFilter=T.LinearFilter;this.tex.wrapS=this.tex.wrapT=T.ClampToEdgeWrapping;this.tex.generateMipmaps=false;this.upload();
  }
  upload(){for(let i=0;i<this.h.length;i++){this.bytes[i*4]=Math.round(T.MathUtils.clamp(this.h[i],0,1)*255);this.bytes[i*4+3]=255;}this.tex.needsUpdate=true;this.dirty=false;}
  ray(ray){if(ray.direction.y>=-.025)return null;const t=-ray.origin.y/ray.direction.y;if(t<0)return null;const p=ray.at(t,new T.Vector3());return Math.abs(p.x)<this.extent-.6&&Math.abs(p.z)<this.extent-.6?p:null;}
  // Brush transfers material rather than erasing it: furrow beneath the touch, ridge immediately ahead.
  sweep(from,to){const d=to.clone().sub(from),len=Math.hypot(d.x,d.z);if(len<.025)return 0;const dx=d.x/len,dz=d.z/len,steps=Math.min(12,Math.max(1,Math.ceil(len/.22)));let moved=0;
    for(let k=1;k<=steps;k++){const x=from.x+d.x*k/steps,z=from.z+d.z*k/steps;const rad=.75,ix=Math.round((x+this.extent)/this.cell),iz=Math.round((z+this.extent)/this.cell),r=Math.ceil(rad/this.cell),removed=[];let amount=0;
      for(let j=iz-r;j<=iz+r;j++)for(let i=ix-r;i<=ix+r;i++){if(i<1||j<1||i>=this.n-1||j>=this.n-1)continue;const xx=i*this.cell-this.extent,zz=j*this.cell-this.extent,dist=Math.hypot(xx-x,zz-z);if(dist>rad)continue;const idx=j*this.n+i,f=(1-dist/rad)**1.3,a=Math.min(this.h[idx],(.055+Math.min(.1,len*.045))*f);this.h[idx]-=a;amount+=a;removed.push(idx);}
      const cx=x+dx*.66,cz=z+dz*.66,rx=Math.round((cx+this.extent)/this.cell),rz=Math.round((cz+this.extent)/this.cell),deposit=[];let sum=0;
      for(let j=rz-r;j<=rz+r;j++)for(let i=rx-r;i<=rx+r;i++){if(i<1||j<1||i>=this.n-1||j>=this.n-1)continue;const dist=Math.hypot(i*this.cell-this.extent-cx,j*this.cell-this.extent-cz);if(dist>rad)continue;const w=(1-dist/rad)**1.5;deposit.push([j*this.n+i,w]);sum+=w;}
      for(const [idx,w] of deposit)this.h[idx]=Math.min(1,this.h[idx]+amount*w/Math.max(.01,sum));moved+=amount;
    }this.dirty=true;return moved;
  }
  step(dt){this.clock+=dt;if(this.clock>.10){const t=this.clock;this.clock=0;for(let i=0;i<this.h.length;i++){// Slow snowfall accumulation; soft settling keeps ridges for the session.
      let h=this.h[i];if(h<this.base+.12){this.h[i]=Math.min(this.base+.12,h+t*.0035);if(Math.abs(h-this.h[i])>.0001)this.dirty=true;}else if(h>.80){this.h[i]=Math.max(.80,h-t*.002);this.dirty=true;}}
      if(this.dirty)this.upload();}}
  attach(material){const old=material.onBeforeCompile;material.onBeforeCompile=(s,r)=>{old?.call(material,s,r);s.uniforms.floorSnow={value:this.tex};s.uniforms.floorSpan={value:this.extent};
      const sample=`uniform sampler2D floorSnow;uniform float floorSpan;float floorH(vec2 xz){vec2 uv=xz/(floorSpan*2.)+.5;float mask=1.-smoothstep(.45,.5,max(abs(uv.x-.5),abs(uv.y-.5)));return (texture2D(floorSnow,clamp(uv,0.,1.)).r-.33)*.45*mask;}`;
      s.vertexShader=s.vertexShader.replace('#include <common>', '#include <common>\n'+sample).replace('#include <project_vertex>','transformed.y+=floorH(position.xz);\n#include <project_vertex>');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+sample).replace('#include <color_fragment>','#include <color_fragment>\nfloat snowH= floorH(gW.xz);diffuseColor.rgb*=mix(vec3(.45,.62,.82),vec3(1.),smoothstep(-.10,0.,snowH));').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nvec2 grad=vec2(floorH(gW.xz+vec2(.22,0.))-floorH(gW.xz-vec2(.22,0.)),floorH(gW.xz+vec2(0.,.22))-floorH(gW.xz-vec2(0.,.22)))/.44;vec3 snowN=normalize(mat3(viewMatrix)*vec3(-grad.x,1.,-grad.y));normal=normalize(normal+snowN*.45);');
    };material.customProgramCacheKey=()=> 'snow-floor-height-v1';}
}
