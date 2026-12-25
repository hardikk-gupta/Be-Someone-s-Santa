// North Star — glass-encased winter fortune. Original engraved artwork and
// independent physical laminations; no copied invite artwork or branding.
const W = 1.65, H = 2.56, R = .069;
const CW = 1040, CH = 1616;
const TAU = Math.PI * 2;
const PALETTE = { night: '#061b2c', blue: '#0c304a', teal:'#124958', rich:'#132d3c', foil:'#edc995', ink:'#eaf1ef', pale:'#e8e9dc', wine:'#783b4c', ice:'#a6d9dc' };
function canvas(w=CW,h=CH){ const c=document.createElement('canvas');c.width=w;c.height=h;return c }
function pathRound(ctx,x,y,w,h,r=20){
  ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath()
}
function line(ctx,x1,y1,x2,y2){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function txt(ctx,s,x,y,font,fill='#f2eee4',align='center'){
  ctx.save();ctx.font=font;ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=fill;ctx.fillText(s,x,y);ctx.restore();
}
function spaced(ctx,s,x,y,sz,space=3,fill='#e5c99c',align='center',weight=600){
  ctx.save();ctx.font=weight+' '+sz+'px Arial, Helvetica, sans-serif';ctx.fillStyle=fill;ctx.textAlign='left';ctx.textBaseline='middle';
  const letters=[...String(s)];const ww=letters.reduce((sum,k)=>sum+ctx.measureText(k).width,0)+Math.max(0,letters.length-1)*space;
  let p=align==='left'?x:align==='right'?x-ww:x-ww/2;for(const k of letters){ctx.fillText(k,p,y);p+=ctx.measureText(k).width+space}ctx.restore()
}
function wrap(ctx,str,max,font){
 ctx.font=font;let result=[],l='';
 for(const word of String(str||'').trim().split(/\s+/)){
  if(!word)continue;
  if(ctx.measureText(word).width>max){if(l){result.push(l);l=''}let chunk='';for(const c of word){if(chunk&&ctx.measureText(chunk+c).width>max){result.push(chunk);chunk=c}else chunk+=c}l=chunk;continue}
  const next=l?l+' '+word:word;if(l&&ctx.measureText(next).width>max){result.push(l);l=word}else l=next
 }
 if(l)result.push(l);return result;
}
function fitLine(ctx,s,max,sz=44,min=24,weight=600){
  while(sz>min){ctx.font=weight+' '+sz+'px Arial, Helvetica, sans-serif';if(ctx.measureText(s).width<=max)break;sz--}
  return weight+' '+sz+'px Arial, Helvetica, sans-serif'
}
function fitParagraph(ctx,value,space,available,max=63,min=37){
 let size=max,lines=[],font='',lineH=0;
 for(;size>=min;size--){
  font=size+'px Georgia, "Times New Roman", serif';lines=wrap(ctx,value,space,font);lineH=Math.round(size*1.24);
  if(lines.length*lineH<=available)break
 }
 return {font,lines,lineH,height:lines.length*lineH}
}
function snow(ctx,x,y,r,angle=0){
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.lineCap='round';ctx.lineJoin='round';
 for(let i=0;i<6;i++){ctx.save();ctx.rotate(i*TAU/6);line(ctx,0,0,0,-r);for(let n=1;n<3;n++){let d=r*(.48+.18*n);ctx.beginPath();ctx.moveTo(-r*.14,-d+r*.13);ctx.lineTo(0,-d);ctx.lineTo(r*.14,-d+r*.13);ctx.stroke()}ctx.restore()}
 ctx.beginPath();ctx.arc(0,0,r*.12,0,TAU);ctx.stroke();ctx.restore();
}
function star(ctx,x,y,r,r2=r*.35,n=8){
 ctx.beginPath();for(let i=0;i<n*2;i++){let a=-Math.PI/2+i*Math.PI/n,v=i%2?r2:r;let xx=x+Math.cos(a)*v,yy=y+Math.sin(a)*v;i?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy)}ctx.closePath()
}
function diamond(ctx,x,y,w,h=w){ctx.beginPath();ctx.moveTo(x,y-h/2);ctx.lineTo(x+w/2,y);ctx.lineTo(x,y+h/2);ctx.lineTo(x-w/2,y);ctx.closePath();ctx.stroke()}
function wave(ctx,xc,yc,rx,ry,amp,num,phase=0){
 ctx.beginPath();for(let i=0;i<=420;i++){let a=i/420*TAU;let k=1+amp*Math.sin(a*num+phase);let x=xc+rx*k*Math.cos(a),y=yc+ry*k*Math.sin(a);i?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.stroke();
}
function panelEngraving(ctx,back=false){
  const g=ctx.createLinearGradient(0,0,CW,CH);g.addColorStop(0,'#071d2b');g.addColorStop(.36,back?'#0c3443':'#174557');g.addColorStop(.67,'#0b283d');g.addColorStop(1,'#081726');
  ctx.fillStyle=g;ctx.fillRect(0,0,CW,CH);
  let seed=25126;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<18500;i++){let x=random()*CW,y=random()*CH,a=random();ctx.fillStyle=a<.5?'rgba(173,212,223,.036)':'rgba(0,4,11,.055)';ctx.fillRect(x,y,1+random()*3,1+random()*2)}
  ctx.save();ctx.beginPath();ctx.rect(22,22,CW-44,CH-44);ctx.clip();
  // Dense optical engraving, intentionally low-contrast beneath the letterpress.
  ctx.strokeStyle='rgba(154,215,223,.105)';ctx.lineWidth=1.15;
  for(let i=0;i<112;i++){let x=i*11-105;ctx.beginPath();for(let k=0;k<=80;k++){let y=k*20.5;let xx=x+21*Math.sin(y*.013+i*.32)+7*Math.sin(y*.031+i*.08);k?ctx.lineTo(xx,y):ctx.moveTo(xx,y)}ctx.stroke()}
  ctx.strokeStyle='rgba(222,192,143,.12)';for(let i=0;i<18;i++){wave(ctx,520,810,490+i*1.7,700+i*1.7,.038,23,i*.27)}
  ctx.restore();
  // The rim stays textured even between the physical foils.
  ctx.fillStyle='rgba(1,11,24,.5)';pathRound(ctx,20,20,CW-40,CH-40,34);ctx.lineWidth=9;ctx.strokeStyle='#5b7786';ctx.stroke();
  ctx.lineWidth=2.1;ctx.strokeStyle='#c3b09a';pathRound(ctx,35,35,CW-70,CH-70,28);ctx.stroke();
}
function mountainFine(ctx,y=442,back=false){
 ctx.save();ctx.beginPath();ctx.roundRect(92,y,856,194,12);ctx.clip();
 let gg=ctx.createLinearGradient(0,y,0,y+194);gg.addColorStop(0,'#092538');gg.addColorStop(1,'#31596b');ctx.fillStyle=gg;ctx.fillRect(92,y,856,194);
 const peaks=[[90,172],[159,116],[223,139],[338,45],[394,111],[476,68],[540,122],[654,26],[750,111],[805,87],[950,178]];
 for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(85,y+194);for(const [x,z] of peaks){ctx.lineTo(x+(i?Math.sin(x)*14*i:0),y+z+i*14)}ctx.lineTo(950,y+194);ctx.closePath();ctx.fillStyle=['#183747','#2e5664','#123342'][i];ctx.fill()}
 ctx.lineCap='round';ctx.strokeStyle='rgba(222,235,229,.5)';ctx.lineWidth=1.45;
 peaks.slice(1,-1).forEach(([x,z],i)=>{for(let m=0;m<4;m++){const d=(m+1)*8;ctx.beginPath();ctx.moveTo(x+d*.5,y+z+d);ctx.lineTo(x+d*1.7,y+z+d*1.45);ctx.lineTo(x+d*2.9,y+z+d*2.4);ctx.stroke()}})
 function tree(x,y,sz){ctx.strokeStyle='#b0d0d3';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-sz);ctx.stroke();for(let j=1;j<=6;j++){let h=sz*j/7;ctx.beginPath();ctx.moveTo(x-h*.28,y-sz+h*.96);ctx.lineTo(x,y-sz+h*.48);ctx.lineTo(x+h*.28,y-sz+h*.96);ctx.stroke()}}
 for(let i=0;i<27;i++){let x=108+i*32,sz=27+Math.abs(Math.sin(i*2.2))*48;tree(x,y+191,sz)}
 const sx=back?332:520,sy=y+58;ctx.strokeStyle='#efd499';ctx.lineWidth=2.7;star(ctx,sx,sy,25,9,8);ctx.stroke();ctx.fillStyle='#f1e5b8';ctx.fill();ctx.restore();
}
function compassDrawing(ctx,xc,yc,r,full=true){
 ctx.save();ctx.translate(xc,yc);ctx.lineWidth=1.9;
 for(let j=0;j<3;j++){ctx.beginPath();ctx.arc(0,0,r-j*13,0,TAU);ctx.stroke()}
 for(let i=0;i<64;i++){let a=i*TAU/64,ra=i%8===0?r-24:r-10;line(ctx,Math.cos(a)*ra,Math.sin(a)*ra,Math.cos(a)*r,Math.sin(a)*r)}
 for(let i=0;i<8;i++)wave(ctx,0,0,r*.78,r*.78,.09,12,i*TAU/8);
 if(full){
  for(let i=0;i<8;i++){let a=i*TAU/8;ctx.save();ctx.rotate(a);ctx.beginPath();ctx.moveTo(0,-r*.71);ctx.lineTo(-r*.115,-r*.18);ctx.lineTo(0,-r*.055);ctx.lineTo(r*.115,-r*.18);ctx.closePath();ctx.stroke();ctx.restore()}
  star(ctx,0,0,r*.68,r*.25,8);ctx.stroke();star(ctx,0,0,r*.75,r*.29,4);ctx.stroke()
 }
 snow(ctx,0,0,r*.24,Math.PI/6);ctx.restore();
}
function engraving(ctx,back=false,mask=false){
 const color=mask?'#ffffff':'rgba(223,193,147,.74)';
 ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;ctx.lineCap='round';
 for(const inset of [52,63,78]){
  pathRound(ctx,inset,inset,CW-inset*2,CH-inset*2,Math.max(5,26-inset/6));ctx.stroke();
 }
 for(let c of [[99,96,1,1],[941,96,-1,1],[99,1520,1,-1],[941,1520,-1,-1]]){
  const [x,y,dx,dy]=c;
  ctx.save();ctx.translate(x,y);ctx.scale(dx,dy);
  for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(0,i*7+2);ctx.bezierCurveTo(48,2+i*7,44+i*7,56,65+i*5,68+i*5);ctx.stroke()}
  snow(ctx,21,22,23);ctx.restore();
 }
 // Ornamental guilloche band/graduations on both sides; actual foil geometry sits over it.
 for(let y=220;y<1398;y+=43){for(let x of [53,987]){ctx.beginPath();ctx.arc(x,y,2.9,0,TAU);ctx.fill()}}
 let top=back?294:256,bottom=back?1330:1380;
 for(let j=0;j<4;j++){let y=top+j*12;for(let i=0;i<3;i++){ctx.beginPath();for(let x=101;x<=939;x+=4){let yy=y+3.5*Math.sin(x*.075+i*TAU/3)*Math.sin((x-101)/838*Math.PI);x===101?ctx.moveTo(x,yy):ctx.lineTo(x,yy)}ctx.stroke()}}
 line(ctx,101,bottom,939,bottom);line(ctx,101,bottom+12,939,bottom+12);
 for(let x=115;x<=925;x+=40){ctx.beginPath();ctx.arc(x,bottom+6,2.1,0,TAU);ctx.fill()}
 for(let x of [117,923]){snow(ctx,x,top+97,20);snow(ctx,x,bottom-78,18)}
 if(back){
  ctx.globalAlpha=mask?1:.83;compassDrawing(ctx,520,715,216,true);
  for(let i=0;i<3;i++){wave(ctx,520,715,312+i*6,286+i*6,.036,31,i*.68)}
  for(let i=0;i<24;i++){let a=i*TAU/24;diamond(ctx,520+Math.cos(a)*266,715+Math.sin(a)*268,7,12)}
  ctx.globalAlpha=1;
 } else {
  // Fine crest framing a winter panorama. Preserve the clear message window.
  ctx.lineWidth=2;for(let j=0;j<3;j++){pathRound(ctx,94+j*6,347+j*6,852-j*12,299-j*12,14);ctx.stroke()}
  ctx.lineWidth=1.8;for(let j=0;j<20;j++){let x=130+j*41;line(ctx,x,365,x,376);line(ctx,x,615,x,628)}
  for(let x of [121,919])diamond(ctx,x,498,13,28);
  for(let i=0;i<7;i++){let x=127+i*131;diamond(ctx,x,1363,9,12)}
 }
}
function faceLabel(ctx,gift,back){
 const rg=ctx.createLinearGradient(96,84,939,241);rg.addColorStop(0,'#e5e8dd');rg.addColorStop(.48,'#f3e9d4');rg.addColorStop(1,'#c4d4d3');
 ctx.fillStyle='#071826';pathRound(ctx,88,84,864,177,14);ctx.fill();
 ctx.fillStyle=rg;pathRound(ctx,95,91,850,163,10);ctx.fill();
 ctx.strokeStyle='#a57a4b';ctx.lineWidth=2;pathRound(ctx,106,102,828,141,6);ctx.stroke();
 const ink='#193a41';
 spaced(ctx,back?'S Q U I N T I V E   L A B S':'NORTH STAR / WINTER EDITION',123,130,23,1.9,ink,'left',700);
 spaced(ctx,'25 · XII · 26',916,130,22,1.2,'#6b5b52','right',600);
 lineWithStyle(ctx,123,153,917,153,'rgba(20,58,65,.24)',1.5);
 const name=back?('FROM '+(gift?.anonymous?'YOUR SECRET SANTA':gift?.sender||'YOUR SANTA')).toUpperCase():gift?.name?'FOR '+String(gift.name).toUpperCase():'TO SOMEONE VERY SPECIAL';
 txt(ctx,name,124,199,fitLine(ctx,name,775,43,23,700),ink,'left');
}
function lineWithStyle(ctx,x1,y1,x2,y2,c,w){ctx.save();ctx.strokeStyle=c;ctx.lineWidth=w;line(ctx,x1,y1,x2,y2);ctx.restore()}

export function drawGlassCardFace(gift={},back=false){
 const c=canvas(),ctx=c.getContext('2d');
 panelEngraving(ctx,back);faceLabel(ctx,gift,back);
 if(!back){
  spaced(ctx,'A  W I N T E R  F O R T U N E',520,314,32,2.5,'#e9dec8','center',600);
  // The actual engraved panorama is below the gold detailing.
  mountainFine(ctx,390);
  txt(ctx,'The good that is coming',520,692,'italic 35px Georgia','#eef0e6');
  lineWithStyle(ctx,249,724,791,724,'#bbab83',1.4);
  const fortune=gift?.fortune||'Good things are waiting to meet you.';
  const hasWish=Boolean(String(gift?.wish||'').trim());
  const top=764, bottom=hasWish?1143:1290;
  let p=fitParagraph(ctx,fortune,790,bottom-top-12,hasWish?62:72,42);
  let y=top+(bottom-top-p.height)/2+p.lineH/2;
  p.lines.forEach((l,i)=>txt(ctx,l,520,y+i*p.lineH,p.font,'#f7f2de'));
  if(hasWish){
    const note=String(gift.wish).trim();
    const f=fitParagraph(ctx,note,760,153,35,23);
    lineWithStyle(ctx,292,1158,748,1158,'#b29a76',1);
    txt(ctx,'A note just for you',520,1182,'italic 27px Georgia','#dbc49e');
    const first=1212+Math.max(0,(115-f.height)/2)+f.lineH/2;
    f.lines.forEach((l,i)=>txt(ctx,l,520,first+i*f.lineH,f.font,'#d9e5e4'));
  }
  spaced(ctx,'FOR THE DAYS AHEAD',520,1431,26,3,'#ede0c6');
  spaced(ctx,'RECEIVE · LEAVE · PASS IT ON',520,1480,19,1.45,'#b4d4d5');
 } else {
  spaced(ctx,'FROM THE NORTHERN LIGHTS',520,369,25,2.2,'#e9dec8');
  const g=ctx.createRadialGradient(520,715,50,520,715,320);g.addColorStop(0,'rgba(135,177,178,.115)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(130,330,780,790);
  txt(ctx,'May the little things',520,1101,'italic 54px Georgia','#f5e6cc');
  txt(ctx,'become big memories.',520,1170,'54px Georgia','#f5e6cc');
  spaced(ctx,'A LITTLE MAGIC WAS SENT YOUR WAY',520,1259,19,1.6,'#d4c5a5');
  spaced(ctx,'SQUINTIVE LABS',520,1416,30,4,'#ead6ac');
  spaced(ctx,'THE 2026 WINTER COLLECTION',520,1465,18,2.3,'#b9dcda');
 }
 // Faint visible base pattern supports low-GPU browsers. The actual foil mask
 // is drawn separately on a metallic material above this print plane.
 ctx.save();ctx.globalAlpha=.56;engraving(ctx,back,false);ctx.restore();
 return c;
}
function drawFoilMask(back){
 const c=canvas(),ctx=c.getContext('2d'); engraving(ctx,back,true);
 // Opaque white metallic ink only; not a uniformly metallic card face.
 if(back){spaced(ctx,'NORTH STAR',520,458,24,4,'#ffffff','center',700);}
 else{ctx.strokeStyle='#ffffff';ctx.lineWidth=1.4;diamond(ctx,520,633,26,13)}
 return c;
}
function shape(T,w,h,r){
 const s=new T.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return s
}
function ring(T,w,h,r,iw,ih,ir){
 const s=shape(T,w,h,r);
 const p=new T.Path();const points=shape(T,iw,ih,ir).getPoints(18).reverse();p.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)p.lineTo(points[i].x,points[i].y);p.closePath();s.holes.push(p);return s
}
function extr(T,s,depth,bevel=.009){
 const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bevel>0,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:16,steps:1});
 g.translate(0,0,-depth/2);g.computeVertexNormals();return g
}
function tex(T,c,renderer){
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 t.anisotropy=renderer?.capabilities?.getMaxAnisotropy?Math.min(8,renderer.capabilities.getMaxAnisotropy()):1;
 return t;
}
function plate(T,w,h,r){const g=new T.ShapeGeometry(shape(T,w,h,r),20);const p=g.getAttribute('position'),uv=g.getAttribute('uv');for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);uv.needsUpdate=true;return g;}
function makeMesh(T,root,g,m,z,name){const ob=new T.Mesh(g,m);ob.position.z=z;ob.name=name;root.add(ob);return ob}
function polyStar(T,r1,r2,n=8){
 let s=new T.Shape();for(let i=0;i<n*2;i++){const a=Math.PI/2+i*Math.PI/n,r=i%2?r2:r1;const x=Math.cos(a)*r,y=Math.sin(a)*r;i?s.lineTo(x,y):s.moveTo(x,y)}s.closePath();return s;
}
function bead(T,root,x,y,z,mat,r=.0038){
 const ob=new T.Mesh(new T.SphereGeometry(r,8,6),mat);ob.position.set(x,y,z);root.add(ob);
}
// Geometry helpers intentionally separate metal traces from physical glass and paper.
function lineGeometry(T,curves,rad=.0032){
 // Build one batched tube geometry (low draw count).
 const pos=[],idx=[];let offset=0;
 for(const points of curves){if(points.length<2)continue;const n=5;
  for(let k=0;k<points.length;k++){
   const p=points[k],prev=points[Math.max(0,k-1)],next=points[Math.min(points.length-1,k+1)];
   let dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1;const nx=-dy/len,ny=dx/len;
   for(let j=0;j<n;j++){let a=j*TAU/n;pos.push(p[0]+nx*rad*Math.cos(a),p[1]+ny*rad*Math.cos(a),p[2]+rad*Math.sin(a))}
  }
  for(let k=0;k<points.length-1;k++)for(let j=0;j<n;j++){const b=offset+k*n+j,c=offset+k*n+(j+1)%n,d=b+n,e=c+n;idx.push(b,c,d,c,e,d)}
  offset+=points.length*n
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function milledTraces(T,root,w,h,z,mat,front){
 const lines=[];
 [0.016,.029].forEach(inset=>{
   const pts=shape(T,w-inset*2,h-inset*2,.047).getPoints(26).map(v=>[v.x,v.y,z]);pts.push(pts[0]);lines.push(pts)
 });
 // Actual etched starbursts at the four corners and embossed printed-panorama rim.
 for(const sx of [-1,1])for(const sy of [-1,1]){
   const x=sx*(w/2-.121),y=sy*(h/2-.121);
   for(let i=0;i<6;i++){
     const a=i*TAU/6;let r=.034,xx=x+Math.cos(a)*r,yy=y+Math.sin(a)*r;
     lines.push([[x,y,z],[xx,yy,z]]);
     for(const side of [-1,1]){let t=a+side*.55;lines.push([[x+Math.cos(a)*r*.6,y+Math.sin(a)*r*.6,z],[xx-Math.cos(t)*r*.28,yy-Math.sin(t)*r*.28,z]])}
   }
 }
 if(!front){let rr=.34,cy=.15;for(let j=0;j<3;j++){let r=rr-j*.026,pts=[];for(let k=0;k<=72;k++){let a=k*TAU/72;pts.push([Math.cos(a)*r,cy+Math.sin(a)*r,z])}lines.push(pts)}}
 const m=new T.Mesh(lineGeometry(T,lines,.0027),mat);m.name=front?'Raised front edge filigree':'Raised back edge filigree';root.add(m)
}
export function makeGlassCard(T,parent,gift={},renderer){
 const card=new T.Group();card.name='NORTH STAR • Optical glass winter collectible';if(parent)parent.add(card);
 const chrome=new T.MeshPhysicalMaterial({color:0xece9c9,metalness:.94,roughness:.16,clearcoat:1,clearcoatRoughness:.10,envMapIntensity:1.35,iridescence:.52,iridescenceIOR:1.40,iridescenceThicknessRange:[105,330]});
 const dark=new T.MeshPhysicalMaterial({color:0x08263a,metalness:.42,roughness:.26,clearcoat:.75,envMapIntensity:.8});
 const gold=new T.MeshPhysicalMaterial({color:0xe7be7d,metalness:.90,roughness:.24,clearcoat:.72,clearcoatRoughness:.12,envMapIntensity:1.3,iridescence:.18,iridescenceIOR:1.4});
 const glassEdge=new T.MeshPhysicalMaterial({color:0xe1f6fd,metalness:0,roughness:.075,transmission:.93,thickness:.09,ior:1.48,dispersion:.025,attenuationDistance:1.15,attenuationColor:0x90d9eb,clearcoat:1,clearcoatRoughness:.04,specularIntensity:.9,envMapIntensity:1.15});
 const optical=new T.MeshPhysicalMaterial({color:0xf8ffff,metalness:0,roughness:.045,transmission:.98,thickness:.018,ior:1.41,clearcoat:.65,clearcoatRoughness:.04,specularIntensity:.52,attenuationColor:0xe0faff,attenuationDistance:3,envMapIntensity:.68});
 // 1. Internal blackened enamel slab, proud silvery edge & tinted colored seam.
 makeMesh(T,card,extr(T,shape(T,W-.031,H-.031,R-.005),.065,.008),dark,0,'01 · structural smoked enamel core');
 makeMesh(T,card,extr(T,ring(T,W-.004,H-.004,R,W-.090,H-.090,R-.018),.024,.007),chrome,0,'02 · diamond-cut optical alloy spine');
 for(let side of [-1,1]){
   makeMesh(T,card,extr(T,ring(T,W-.024,H-.024,R,W-.072,H-.072,R-.011),.014,.005),gold,side*.037,'03 · fine champagne plated gasket');
   makeMesh(T,card,extr(T,ring(T,W,H,R,W-.104,H-.104,R-.022),.023,.015),glassEdge,side*.050,'04 · curved optical-glass edge');
 }
 // 2. Faces are separately printed and physically engraved below the glass.
 for(const back of [false,true]){
   const side=back?-1:1,face=new T.Group();face.name=back?'Reverse · folio & provenance':'Obverse · personalized fortune';face.position.z=side*.0435;face.rotation.y=back?Math.PI:0;card.add(face);
   const printMat=new T.MeshPhysicalMaterial({map:tex(T,drawGlassCardFace(gift,back),renderer),roughness:.54,metalness:.04,clearcoat:.33,clearcoatRoughness:.24,envMapIntensity:.52});
   const print=makeMesh(T,face,plate(T,W-.108,H-.108,R-.03),printMat,0,'05 · engraved four-color printed substrate');
   print.userData.glassCardPrint=true;print.userData.back=back;
   const fm=new T.MeshPhysicalMaterial({color:0xf4d6a3,map:tex(T,drawFoilMask(back),renderer),roughness:.18,metalness:.94,clearcoat:.68,clearcoatRoughness:.15,iridescence:.38,iridescenceIOR:1.4,iridescenceThicknessRange:[100,350],envMapIntensity:1.24,alphaTest:.13,side:T.FrontSide});
   const foil=makeMesh(T,face,plate(T,W-.108,H-.108,R-.03),fm,.0018,'06 · angle-sensitive hot-pressed foil engraving');foil.renderOrder=1;
   milledTraces(T,face,W-.106,H-.106,.004,gold,!back);
   // A tiny physically embossed four-point north-star at each top label corner.
   const emblem=makeMesh(T,face,extr(T,polyStar(T,.039,.015,4),.003,.0025),chrome,.006,'07 · die-struck solid compass seal');emblem.position.set((W-.108)/2-.105,-(H-.108)/2+.162,.006);
   // Transparent cover over printed and milled planes; faces remain visible
   // through the actual transmission pass. Rounded glossy outer rim is thicker.
   const pane=makeMesh(T,face,extr(T,shape(T,W-.093,H-.093,R-.018),.012,.004),optical,.0215,'08 · refractive protective optical glass face');pane.renderOrder=2;
 }
 card.userData.physicalGlassCard=true;return card
}
export function updateGlassCard(T,card,gift={},renderer){
 if(!card)return;
 card.traverse(ob=>{if(ob.userData?.glassCardPrint){const old=ob.material.map;ob.material.map=tex(T,drawGlassCardFace(gift,Boolean(ob.userData.back)),renderer);ob.material.needsUpdate=true;old?.dispose()}});
}
