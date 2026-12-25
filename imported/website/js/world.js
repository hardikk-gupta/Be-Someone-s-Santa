// One renderer, one persistent winter scene. Owns the camera, the time-based sequences and all 3D input.
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Card, CH } from './card.js';
import { makeGround, makeTracks, makeTree, makeBackdrop, makeLantern, makeLog, makeOrnament, setSlip, softDot, treeR, twoSided, Gift, HAZE, groundY, springOut } from './scenery.js';
import { fontsReady } from './cardart.js';
import { tex } from './tex.js';
import { Santa } from './santa.js';
import { SnowFloor } from './snowfloor.js';
import { fetchModel, parts, group, deerSkins, deer, santaHead, dress } from './build.js';

const { lerp, clamp, smoothstep, smootherstep } = T.MathUtils, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const GIFT_AT = V(-.1, 0, 3.7), SEAT = V(1.3, 0, 3.0), LAND = V(-2.55, 0, 3.05), D = 4, BOX = .5; // BOX: gift size against its drawn size
const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3), bez = (a, b, c, d, t, o) => { const u = 1 - t; return o.set(0, 0, 0).addScaledVector(a, u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };

// Falling snow: a wrapped volume of soft points plus a pool for bursts. Moved on the CPU so touch can push it.
class Flakes {
  constructor(n, pool) {
    this.n = n; this.total = n + pool; const N = this.total; this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.life = new Float32Array(N); this.s = new Float32Array(N); this.a = new Float32Array(N); this.next = 0;
    for (let i = 0; i < n; i++) { this.p.set([(Math.random() - .5) * 20, Math.random() * 10, -8 + Math.random() * 20], i * 3); this.s[i] = .02 + Math.random() ** 4 * .075; this.a[i] = .35 + Math.random() * .5; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('s', new T.BufferAttribute(this.s, 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('a', new T.BufferAttribute(this.a, 1).setUsage(T.DynamicDrawUsage));
    this.mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 800 }, m: { value: softDot() }, windAngle:{value:.45} }, vertexShader: 'attribute float s,a;varying float o;uniform float k;void main(){vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;float z=k*s*2.6/-q.z;gl_PointSize=clamp(z*1.8,2.,46.);o=a*min(1.,z/1.6)*smoothstep(.4,1.6,-q.z);}', fragmentShader: 'varying float o;uniform sampler2D m;uniform float windAngle;void main(){vec2 p=gl_PointCoord-.5;float c=cos(windAngle),s=sin(windAngle);p=mat2(c,-s,s,c)*p;p.y*=2.6;float t=texture2D(m,p+.5).a;float streak=smoothstep(.1,.75,t)*step(abs(p.y),.5);gl_FragColor=vec4(.78,.87,1.,streak*o);}' });
    this.points = new T.Points(g, this.mat); this.points.frustumCulled = false;
  }
  burst(at, n, speed, up = 1, dir) { for (let i = 0; i < n; i++) { const k = this.n + this.next++ % (this.total - this.n), a = Math.random() * 7, r = Math.sqrt(Math.random()) * speed; this.p.set([at.x + (Math.random() - .5) * .2, at.y + Math.random() * .1, at.z + (Math.random() - .5) * .2], k * 3); this.v.set([Math.cos(a) * r + (dir?.x || 0), Math.random() * speed * up + (dir?.y || 0), Math.sin(a) * r + (dir?.z || 0)], k * 3); this.life[k] = .6 + Math.random() * .7; this.s[k] = .025 + Math.random() * .045; } }
  /** Push flakes away from a point. */
  impulse(at, rad, force) { for (let i = 0; i < this.n; i++) { const j = i * 3, x = this.p[j] - at.x, y = this.p[j + 1] - at.y, z = this.p[j + 2] - at.z, q = Math.hypot(x, y, z) + .05; if (q < rad) { const f = force * (1 - q / rad) / q; this.v[j] += x * f; this.v[j + 1] += y * f; this.v[j + 2] += z * f; } } }
  /** Push flakes near the pointer's ray along its movement. */
  stir(ray, vel) { const o = ray.origin, d = ray.direction; for (let i = 0; i < this.n; i++) { const j = i * 3, x = this.p[j] - o.x, y = this.p[j + 1] - o.y, z = this.p[j + 2] - o.z, t = x * d.x + y * d.y + z * d.z; if (t < .5) continue; const q = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t) / (t * .085); if (q < 1) { const f = (1 - q) * t * .5; this.v[j] += vel.x * f; this.v[j + 1] += vel.y * f; this.v[j + 2] += vel.z * f; } } }
  step(dt, time, c, still) {
    const { p, v, n } = this, damp = Math.exp(-1.7 * dt), wind = still ? 0 : 1.35 + .65 * Math.sin(time * .58) + .24*Math.sin(time*1.8), hx = 10, hz = 10;
    for (let i = 0; i < n; i++) { const j = i * 3; v[j] *= damp; v[j + 1] *= damp; v[j + 2] *= damp; if (!still) { p[j]+=(wind+.22*Math.sin(time*1.1+i))*dt;p[j+1]-=(.68+(i%7)*.075)*dt;p[j+2]+=.27*wind*dt; } p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
      if (p[j + 1] < 0) p[j + 1] += 10; else if (p[j + 1] > 10.2) p[j + 1] -= 10; if (p[j] > c.x + hx) p[j] -= hx * 2; else if (p[j] < c.x - hx) p[j] += hx * 2; if (p[j + 2] > c.z + hz) p[j + 2] -= hz * 2; else if (p[j + 2] < c.z - hz) p[j + 2] += hz * 2; }
    for (let i = n; i < this.total; i++) { const j = i * 3; if ((this.life[i] -= dt) <= 0) { this.a[i] = 0; continue; } this.a[i] = Math.min(.95, this.life[i] * 1.8); v[j + 1] -= 4.2 * dt; for (let k = 0; k < 3; k++) p[j + k] += v[j + k] * dt; if (p[j + 1] < .01) { p[j + 1] = .01; v[j + 1] = 0; } }
    for (const k of ['position', 's', 'a']) this.points.geometry.attributes[k].needsUpdate = true;
  }
}

function studio(renderer) { // softboxes that give foil and glass something to reflect
  const s = new T.Scene(); s.background = new T.Color('#0b0d0d');
  const b = (w, h, x, y, z, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  b(5, 3, -4, 5, 4, '#fff3df', 9); b(1.1, 7, 6, 1, 3, '#ffd9a0', 8); b(1.2, 7, -7, 0, -1, '#cfe2f2', 6); b(9, 1.1, 0, -5, 4, '#ffb46a', 1.6); b(6, 4, 0, 5, -6, '#a9c4d8', 2.2); b(.5, 5, 2.4, 2, 7, '#ffffff', 5); b(30, 30, 0, 0, -14, '#2b302e', 1);
  const t = new T.PMREMGenerator(renderer).fromScene(s, .03).texture; return t;
}

const SIZE={set:1708308,cast:1230976,santa:1052336}; // bytes, for the progress line

export class World {
  constructor(canvas, { still, on }) {
    this.canvas = canvas; this.still = still; this.on = on; this.low = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.autoClear = false;  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.dpr = Math.min(devicePixelRatio || 1, this.low ? 1.6 : 2); this.slow = 0;
    const s = this.scene = new T.Scene(), haze = new T.Color(HAZE).multiplyScalar(.62); s.background = haze; s.fog = new T.FogExp2(haze, .02); this.cam = new T.PerspectiveCamera(36, 1, .2, 260);
    const env = studio(r); s.environment = env; s.environmentIntensity = .11;
    s.add(new T.HemisphereLight('#5580bf', '#17243c', .75));
    const moon = new T.DirectionalLight('#8db6f0', .78); moon.position.set(-7.5, 10, 5.5); moon.target.position.set(0, 1.5, 1.5); moon.castShadow = true; moon.shadow.mapSize.setScalar(this.low ? 1024 : 2048); Object.assign(moon.shadow.camera, { left: -6.5, right: 6.5, top: 7.5, bottom: -5, near: 1, far: 26 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .035; moon.shadow.radius = 5; s.add(moon, moon.target);
    for (const [c, k, x, y, z, d] of [['#ff9a48', 2.6, 1.0, .62, 4.35, 7], ['#ffa050', 5, .5, 2.3, 5.0, 6], ['#ffa65a', 6, 0, 4.2, 4.1, 6], ['#ff8f3c', 11, 3.55, 1.9, -1.15, 7.5], ['#ffb070', 5, -4.6, 2.3, 6.2, 7]]) { const l = new T.PointLight(c, k, d, 1.9); l.position.set(x, y, z); s.add(l); (this.warm ??= []).push(l); }
    this.back=makeBackdrop(this.low);this.tracks=makeTracks();this.floorSnow=new SnowFloor();this.ground=makeGround(this.floorSnow);s.add(this.ground,this.back.group,this.tracks);
    Object.assign(this, makeTree(this.low)); s.add(this.tree); this.ornaments = new Map(); this.hung = new T.Group(); s.add(this.hung);
    this.gift = new Gift(); this.gift.root.position.copy(GIFT_AT); this.gift.root.rotation.y = -.32; this.gift.root.visible = false; s.add(this.gift.root);
    this.flakes = new Flakes(this.low?1000:1850,420); s.add(this.flakes.points);
    // Free branch markers, shown only while placing
    this.marks = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: softDot(), color: '#a9dcff', size: .5, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); this.marks.visible = false; s.add(this.marks);
    this.halo = new T.Mesh(new T.TorusGeometry(.2, .012, 8, 40), new T.MeshBasicMaterial({ color: '#fff0cf', toneMapped: false })); this.halo.visible = false; s.add(this.halo);

    // Second pass: whatever is held up to the visitor (card or ornament), lit on its own
    const o = this.over = new T.Scene(); o.environment = env; o.environmentIntensity = 1.05; const key = new T.DirectionalLight('#fff4e4', 1.5); this.rig = new T.Group(); key.position.set(-2, 2.6, 1); key.target.position.set(0, 0, -D); this.rig.add(key, key.target); o.add(this.rig);
    this.dim = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform float a;varying vec2 u;void main(){gl_FragColor=vec4(.028,.05,.095,a*(.86+.14*min(1.,length(u))));}' })); this.dim.frustumCulled = false; this.veil = new T.Scene(); this.veil.add(this.dim);
    this.card = new Card(r); this.rig.add(this.card.root); this.card.root.visible = false; this.held = new T.Group(); this.rig.add(this.held); this.heldAt = V();
    this.streaks = new T.InstancedMesh(new T.PlaneGeometry(.007, 1), new T.MeshBasicMaterial({ color: '#f6efe0', transparent: true, opacity: .4, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), 30); this.streaks.visible = false; this.streaks.frustumCulled = false; s.add(this.streaks);

    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: this.low ? 2 : 4 }), cp = this.comp = new EffectComposer(r, rt); cp.addPass(new RenderPass(s, this.cam)); this.bloom = new UnrealBloomPass(new T.Vector2(4, 4), .38, .8, .9); const hp = this.bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace(/vec4 texel = texture2D\( tDiffuse, vUv \);/, 'vec4 texel = texture2D( tDiffuse, vUv ); if(!(texel.r>=0.&&texel.g>=0.&&texel.b>=0.)) texel=vec4(0.); texel=min(texel,vec4(24.));'); cp.addPass(this.bloom);cp.renderToScreen=false;this.output=new OutputPass();this.output.renderToScreen=true;this.backgroundDirty=true;this.backgroundAt=-1;
    Object.assign(this, { time: 0, stage: 'arrival', seq: null, yaw: 0, pitch: 0, vy: 0, vp: 0, yawT: 0, pitchT: 0, hx: 0, hy: 0, tx: 0, ty: 0, dimT: 0, inset: [0, 0, 0, 0], insetT: [0, 0, 0, 0], pos: V(0, 3, 16), look: V(0, 2.7, 1), cut: true, orb: { az: 0, el: .1, zoom: 1, y: 3.35 }, orbT: { az: 0, el: .1, zoom: 1, y: 3.35 }, swing: [], ptrs: new Map(), ray: new T.Raycaster(), cardFit: 1, sitBlend: 0, waveAt: -9 });
    this._input(); addEventListener('resize', () => this.size()); this.size();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.dead = true; on.lost(); });
  }

  /** The place first, then the people. */
  async load(progress) {
    const fonts=fontsReady();const all=SIZE.set+SIZE.cast+SIZE.santa; let got = 0; const tick = n => progress?.(got += n, all), files = ['set', 'cast', 'santa'].map(n => fetchModel(`/models/${n}.glb`, tick)); files.forEach(f => f.catch(() => {}));
    const set=await files[0];const beforeTree=new Set(this.tree.children),beforeBack=new Set(this.back.group.children);this.grow(set);this.back.settle(set); const lan = makeLantern(set); lan.position.set(.80, 0, 3.98); lan.rotation.y = .4; const log = makeLog(set); log.position.set(SEAT.x + .10, 0, SEAT.z); log.rotation.y = -.10; this.scene.add(lan,log);const setWarm=this.warmAdded([...this.tree.children.filter(x=>!beforeTree.has(x)),...this.back.group.children.filter(x=>!beforeBack.has(x)),lan,log]);this.on.scene?.();await new Promise(r=>setTimeout(r,0));
    const cast = await files[1], body = await files[2], root = body.getObjectByName('santa');
    body.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const k = o.material.name; if (/Hair|Fur/.test(o.name) || /^(fur|hair|mane)$/.test(k)) { o.castShadow = false; if (!o.material.userData.key) { o.material = o.material.clone(); o.material.userData.key = 'hair'; o.material.emissive.set('#8a94a6'); o.material.emissiveIntensity = .13; twoSided(o.material); } } else this._surface(o.material, k); } }); body.updateMatrixWorld(true);
    const K = 1.12, rig = new T.Group(); rig.scale.setScalar(K); rig.add(group(parts(cast, 'sleigh')), group(parts(cast, 'harness'))); const sack = group(parts(cast, 'sack')); sack.position.set(0, .02, .32); sack.scale.setScalar(.88); const gifts = group(parts(cast, 'presents')); gifts.position.z = .24; rig.add(sack, gifts); this.sleigh = new T.Group(); this.sleigh.add(rig);
    const skins = deerSkins(parts(cast, 'deer')); this.deer = [[.489, 2.90], [-.491, 2.81]].map(([x, z]) => { const d = deer(skins); d.d.position.set(x, 0, z); rig.add(d.d); return d; });
    const rein = new T.MeshStandardMaterial({ color: '#5a1a16', roughness: .7 }); for (const [x, z] of [[.49, 3.42], [-.49, 3.33]]) for (const s of [-.17, .17]) this.sleigh.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([V(x * K + s, 1.18, z * K), V(x + s * .8, 1.13, 2.5), V(x * .5 + s * .6, 1.05, 1.22), V(x * .48 + s * .6, .80, 1.02)]), 28, .010, 5), rein));
    this.gift.tie(parts(cast, 'giftbow')); const { g: face, eyes } = santaHead(parts(cast, 'santahead')); root.getObjectByName('head').add(face); this.scene.add(root, this.sleigh); this.santa = new Santa(root, eyes);
    this._fly(9);this.sleigh.updateMatrixWorld(true);this.santa.plan(this.sleigh.matrixWorld.clone(),GIFT_AT,SEAT);this._prints();this.act=0;this._perform(0);const castWarm=this.warmAdded([root,this.sleigh,this.gift.root,this.prints]);await Promise.all([setWarm,castWarm,fonts]);this.ready=true;performance.mark('scene:all-ready');
  }

  /** Keep displaying the existing environment while new GPU programs compile in parallel. */
  warmAdded(objects){
    const r=this.r,prior=objects.map(o=>o.visible),target=r.getRenderTarget(),tone=r.toneMapping;
    let pending;try {r.setRenderTarget(this.comp.renderTarget1);r.toneMapping=T.ACESFilmicToneMapping;pending=r.compileAsync(this.scene,this.cam);}catch(e){pending=Promise.resolve();console.warn('Shader warmup',e);}finally{r.setRenderTarget(target);r.toneMapping=tone;objects.forEach(o=>o.visible=false);}
    return Promise.resolve(pending).catch(()=>{}).then(()=>{objects.forEach((o,i)=>o.visible=prior[i]);this.backgroundDirty=true;this.r.shadowMap.needsUpdate=true;});
  }
  prepareCard(g){
    const key=JSON.stringify([g.style,g.fortune,g.to,g.wish,g.from,g.anon]);if(this.preparedKey===key)return this.cardPrepared;this.preparedKey=key;
    const task=async()=>{await fontsReady();if(this.preparedKey!==key)return;this.card.print(g);const r=this.r,c=this.card,target=r.getRenderTarget(),tone=r.toneMapping,vis=c.root.visible,sides=c.sides.map(x=>x.visible);c.root.visible=true;c.sides.forEach(x=>x.visible=true);let pending;
      try{r.setRenderTarget(null);r.toneMapping=T.NeutralToneMapping;pending=r.compileAsync(this.over,this.cam);r.compile(this.veil,this.cam);}finally{c.root.visible=vis;c.sides.forEach((x,i)=>x.visible=sides[i]);r.setRenderTarget(target);r.toneMapping=tone;}
      // Spread texture uploads through the arrival animation; avoid the first-reveal hitch.
      for(const layers of c.sheets)for(const {mesh} of Object.values(layers)){if(this.preparedKey!==key)return;await new Promise(r=>{if(typeof requestIdleCallback==='function')requestIdleCallback(r,{timeout:85});else setTimeout(r,15)});if(mesh.material.map)r.initTexture(mesh.material.map);}
      await pending;performance.mark('card:prewarmed');};this.cardPrepared=task().catch(e=>console.warn('Card warmup',e));return this.cardPrepared;
  }
  /** Real cloth, leather and hide over the Blender materials. */
  _surface(m, k) {
    if (m.userData.done) return; m.userData.done = true; const t = { coat: ['wool', 2, 1.1], trouser: ['wool', 2, 1.1], mitten: ['wool', 3, 1.4], cushion: ['wool', 2, 1], boot: ['leather', 2, .8], belt: ['leather', 2, .6], glove: ['leather', 3, .5], strap: ['leather', 3, .6] }[k];
    if (t) { m.normalMap = tex(t[0], false, 64 * t[1]); m.normalScale.setScalar(t[2]); } if (k === 'brass') m.envMapIntensity = 5; if (k === 'hide') m.color.multiplyScalar(1.7); if (k === 'antler' || k === 'pale') m.color.multiplyScalar(1.35); if (k === 'skin') { m.emissive.set('#7a3420'); m.emissiveIntensity = .3; } if (k === 'glint') m.emissive.set('#ffffff'); if (k === 'coat') m.side = T.DoubleSide; if (k === 'wire') m.envMapIntensity = 5; if (k === 'eye') m.envMapIntensity = 2; if (k === 'lacquer') { m.side = T.DoubleSide; m.envMapIntensity = 2.4; } if (k === 'boot' || k === 'belt') m.envMapIntensity = 2;
  }

  // ---- Authored sequences: pure functions of time, so skipping simply jumps to the end ----
  play(dur, update, done) { this.seq = { t: 0, dur, update, done }; update(0); }
  finish() { const q = this.seq; if (!q) return; this.seq = null; q.update(q.dur); q.done?.(); }

  /** The sleigh: down from the right, a long glide, runners biting into the snow. */
  _fly(t) {
    const p = V(), q = V(), A = V(11, 6.6, 1.5), B1 = V(4.8, 5.2, 4.4), C = V(.9, .1, 3.9), FL = 2.0, u = clamp(t / FL, 0, 1), k = 1 - Math.pow(1 - u, 1.75);
    bez(A, B1, C, LAND, k, p); bez(A, B1, C, LAND, Math.min(1, k + .01), q); if (k < .99) this._dir = q.clone().sub(p).normalize(); const dir = k < .99 ? this._dir : (this._dir ??= V(-1, 0, -.27)), air = 1 - smoothstep(k, .8, 1);
    const sl = this.sleigh; sl.position.copy(p); sl.rotation.order = 'YXZ'; sl.rotation.y = lerp(Math.atan2(dir.x, dir.z), -1.18, smoothstep(k, .72, 1)); sl.rotation.x = -Math.asin(clamp(dir.y, -1, 1)) * .75 * air; sl.rotation.z = .16 * air * Math.sin(k * 3);
    if (t > FL && t < 3) sl.position.y += Math.max(0, Math.exp(-(t - FL) * 9) * Math.sin((t - FL) * 26) * .05);
    this.deer.forEach((d, i) => { const g = air * .9, w = t * 11 + i * 1.3; d.legs.forEach(([a, b], n) => { const s = Math.sin(w + (n < 2 ? 0 : 2.2)); a.rotation.x = s * .75 * g; b.rotation.x = (.35 - .55 * s) * g; }); d.body.position.y = 0.95 + Math.sin(w) * .06 * g; const t2 = this.time; d.head.rotation.set((.1 * Math.sin(w * .5)) * g - .05 + (1 - air) * Math.sin(t2 * .7 + i * 2) * .07, (1 - air) * Math.sin(t2 * .43 + i * 1.7) * .22, 0); });
  }
  /** Boot prints that appear as each foot comes down. */
  _prints() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'); for (const [o, col] of [[-3, '#f4f9ff80'], [3, '#1c3356b0'], [0, '#46669299']]) { x.fillStyle = col; x.beginPath(); x.ellipse(32 + o * .5, 44 + o, 19, 36, 0, 0, 7); x.ellipse(32 + o * .5, 100 + o, 15, 19, 0, 0, 7); x.fill(); }
    const f = this.santa.feet; this.steps = [...f.L, ...f.R].filter(s => s.t1 > 3).sort((a, b) => a.t1 - b.t1); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    this.prints = new T.InstancedMesh(new T.PlaneGeometry(.17, .38).rotateX(-Math.PI / 2).rotateY(Math.PI), new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: .9, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), this.steps.length); const M = new T.Matrix4();
    this.steps.forEach((s, i) => this.prints.setMatrixAt(i, M.makeRotationY(s.yaw).setPosition(s.p.x + Math.sin(s.yaw) * .05, .03, s.p.z + Math.cos(s.yaw) * .05))); this.prints.count = 0; this.prints.receiveShadow = true; this.scene.add(this.prints);
  }
  /** Runs from landing to taking his seat, whatever the visitor is doing meanwhile. */
  _perform(dt) {
    const before = this.act; if (this.act < 60) this.act += dt * (this.act < 2 ? .5 : 1); const t = this.act, S = this.santa, live = !this.still && dt > 0; if (before < 3 || t < 3 || live) this._fly(t); this.sleigh.updateMatrixWorld(true); S.time = this.still ? 0 : this.time;
    const w = this.time - this.waveAt, wv = w > 0 && w < 2.7 ? Math.min(smoothstep(w, 0, .4), 1 - smoothstep(w, 2.2, 2.7)) : 0, l = this.time - (this.joyAt ?? -9), joy = l > 0 && l < 2.6 && t > S.end ? Math.min(smoothstep(l, 0, .35), 1 - smoothstep(l, 1.9, 2.6)) : 0;
    S.pose(t, this.sleigh.matrixWorld, { look: { x: this.hx, y: this.hy }, wave: this.still ? 0 : wv, joy: this.still ? 0 : joy });
    const g = this.gift.root, own = t < 4.9; if (own || before < 4.9) { g.visible = this.stage !== 'tree' && this.stage !== 'place'; g.position.copy(S.box.p); g.position.y -= .18; g.quaternion.copy(S.box.q); g.scale.setScalar(BOX); }
    if (t >= 4.9 && before < 4.9) { g.position.copy(GIFT_AT); g.rotation.set(0, -.32, 0); }
    while (this.prints.count < this.steps.length && this.steps[this.prints.count].t1 <= t) { const s = this.steps[this.prints.count++]; if (live && t < 9) this.flakes.burst(s.p, 6, .45, .5); }
    const at = (x, f) => { if (t >= x && before < x && live) f(); };
    at(1.8, () => { this.trackT = 1; const d = this._dir; for (const x of [-.45, .45]) for (const z of [-1, 0, 1]) this.flakes.burst(V(x, .02, z).applyEuler(this.sleigh.rotation).add(this.sleigh.position).setY(.03), 16, 1.2, 1.1, d.clone().multiplyScalar(1.1)); this.flakes.impulse(this.sleigh.position, 3.5, 2.2); });
    at(2.1, () => { if (this.stage === 'arrival') this.stage = 'landing'; }); at(4.72, () => this.flakes.burst(GIFT_AT, 18, .7, .4)); at(4.86, () => this.on.offered()); at(8.0, () => this.flakes.burst(V(SEAT.x, .45, SEAT.z), 12, .5, .4)); at(8.7, () => { if (this.time - this.waveAt > 4) this.waveAt = this.time; });
  }
  arrive(done) { this.trackT = 0; this.stage = 'arrival'; this.gift.pose(0); this.card.root.visible = false; this.cardOn = false; this.dimT = 0; this.prints.count = 0; if (this.still) { this.settle(); this.cut = true; return done(); } this.act = 0; this._perform(0); }
  /** Gift waiting, Santa already seated. */
settle() { this.seq = null; this.trackT = 1; this.act = Math.max(this.act, 40); this._perform(0); this.gift.root.position.copy(GIFT_AT); this.gift.root.rotation.set(0, -.32, 0); this.gift.root.scale.setScalar(BOX); this.gift.pose(0, 1, false); this.gift.root.visible = true; this.card.root.visible = false; this.cardOn = false; this.dimT = 0; }

  unwrap(pull, done) {
    if (this.opening) return; this.opening = true; const c = this.card.root, end = V(0, 0, -D), P = V(), prev = V(), did = {}, once = (k, f) => { if (!did[k]) { did[k] = 1; f(); } };
    this.yaw = this.yawT = this.pitch = this.pitchT = 0; this.vy = this.vp = 0; this.joyAt = this.time + 1.2; this.waveAt = this.time + 3.9; const box = GIFT_AT.clone().setY(.2);
    if (this.still) { this.gift.pose(9, 1, true); this.cardOn = true; c.visible = true; this.launch = 1; this.dim.material.uniforms.a.value = this.dimT = .8; this.opening = false; return done(); }
    const dummy = new T.Object3D(), line = Array.from({ length: 30 }, () => ({ o: V((Math.random() - .5) * .7, (Math.random() - .5) * .3, (Math.random() - .5) * .7), l: .25 + Math.random() * .8, d: Math.random() * .12 }));
    this.play(1.75, t => {
      this.gift.pose(t, pull);
      if (t > .25) once('l', () => this.flakes.burst(box, 14, 1.1, .8)); if (t > .35) once('r', () => this.flakes.burst(box, 20, 1.5, .9)); if (t > .47) once('t', () => { this.flakes.burst(box.clone().setY(.42), 80, 2.6, 1.5); this.flakes.impulse(box, 5, 5); this.on.gust(); });
      const k = clamp((t - .56) / .44, 0, 1); c.visible = t > .56; this.launch = k; if (!c.visible) return; this.cardOn = true; if (t > .8) this.dimT = .74; if (t > 1.12) once('done', done);
      // Fast out of the box, a short arc, then a firm stop in front of the visitor
      this.rig.updateMatrixWorld(); const s0 = this.rig.worldToLocal(box.clone()), e = 1 - Math.pow(1 - k, 2.6), s1 = this.rig.worldToLocal(box.clone().add(V(0, 1.75, .1)));
      bez(s0, s1, end.clone().add(V(0, .42, 0)), end, e, P); c.position.copy(P); this.launchScale = lerp(.42, 1, Math.pow(e, 1.4)); this.launchYaw = (1 - e) * -2.9; const st = t - 1; this.kick = st > 0 ? Math.exp(-st * 11) * Math.sin(st * 27) * .055 : 0;
      this.streaks.visible = k > .1 && t < 1.25; const now = this.rig.localToWorld(P.clone()), back = this.rig.localToWorld(bez(s0, s1, end.clone().add(V(0, .42, 0)), end, Math.max(0, e - .16), prev).clone()), dir = now.clone().sub(back), len = dir.length() || .01; dir.normalize();
      line.forEach((q, i) => { const life = clamp(1 - Math.max(0, t - .95 - q.d) / .2, 0, 1); dummy.position.copy(now).addScaledVector(dir, -len * (.45 + q.d * 2)).add(q.o); dummy.quaternion.setFromUnitVectors(V(0, 1, 0), dir); dummy.scale.set(life, Math.max(.02, len * q.l * 1.3 + .12), 1); dummy.updateMatrix(); this.streaks.setMatrixAt(i, dummy.matrix); }); this.streaks.instanceMatrix.needsUpdate = true;
      if (k > .3) once('part', () => { this.flakes.impulse(now, 3.2, 9); this.flakes.burst(now, 60, 2.4, .8, dir.clone().multiplyScalar(1.4)); }); if (k > .7) once('near', () => this.flakes.impulse(now, 3, 7));
    }, () => { this.streaks.visible = false; this.launch = 1; this.kick = 0; this.opening = false; once('done', done); });
  }
  flip() { this.yawT = (Math.round(this.yawT / Math.PI) + 1) * Math.PI; this.pitchT = 0; this.on.face(this.face); }
  get face() { return Math.abs(Math.round(this.yawT / Math.PI)) % 2; }

  go(stage) {
    this.backgroundDirty=true;this.stage=stage; const showCard = ['card', 'make', 'shared'].includes(stage); if (!showCard && this.cardOn && stage !== 'gift') this.cardOn = false; if (showCard && !this.cardOn) { this.cardOn = this.card.root.visible = true; this.launch = this.cardOut = 1; this.yaw = this.yawT = 0; if (!this.still) this.yaw = -1.1; }
    this.dimT = showCard ? .74 : stage === 'ornament' ? .5 : 0; this.held.visible = stage === 'ornament' || stage === 'place'; this.marks.visible = stage === 'place'; this.halo.visible = false; this.hover = null; if (stage === 'place') this.markFree();
    if (stage === 'tree' || stage === 'place') { this.gift.root.visible = false; if (this.still) this.cut = true; } if (stage !== 'tree') this.on.tag(null);
  }

  // ---- Tree and ornaments ----
  sync(items) {
    const ids = new Set(items.map(i => i.slot));
    for (const [id, o] of this.ornaments) if (!ids.has(id) || o.key !== items.find(i => i.slot === id).key) { setSlip(o.g, {}); this.hung.remove(o.g); this.ornaments.delete(id); }
    for (const it of items) { const had = this.ornaments.get(it.slot); if (had) { if (had.item.name !== it.name) setSlip(had.g, it); had.item = it; continue; } const s = this.slots.find(x => x.id === it.slot); if (!s) continue; const g = makeOrnament(it); g.position.copy(s.pos); g.rotation.y = s.a; this.hung.add(g); this.ornaments.set(it.slot, { g, key: it.key, item: it, slot: s }); if (this.seen && !this.still) this.swing.push({ g, t: 0 }); }
    this.seen = true; if (this.stage === 'place') this.markFree();
  }
  markFree() { this.free = this.slots.filter(s => !this.ornaments.has(s.id)); this.marks.geometry.dispose(); this.marks.geometry = new T.BufferGeometry().setFromPoints(this.free.map(s => s.pos.clone().add(V(Math.sin(s.a), -.03, Math.cos(s.a)).multiplyScalar(.09).setY(-.03)))); }
  hold(o) { for (const c of this.held.children) setSlip(c, {}); this.held.clear(); if (o) { const g = makeOrnament(o); g.position.y = o.name ? .27 : .19; this.held.add(g); this.heldH = o.name ? .58 : .4; } }
  focus(slot) { const s = this.slots.find(x => x.id === slot); if (!s) return; let d = (s.a - this.orbT.az) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; Object.assign(this.orbT, { az: this.orbT.az + d, el: .08, zoom: .26, y: clamp(s.pos.y - .2, .9, 5.7) }); }
  setSnowPlay(on) { this.snowPlay=on;this.backgroundDirty=true;if(this.stage!=='tree')return;if(on){this.beforeSnowView={...this.orbT};Object.assign(this.orbT,{az:this.orbT.az,el:.55,zoom:.48,y:1.05});}else if(this.beforeSnowView){Object.assign(this.orbT,this.beforeSnowView);this.beforeSnowView=null;} }
  orbit(k) { const o = this.orbT; if (k === 'left') o.az -= .6; if (k === 'right') o.az += .6; if (k === 'up') o.el = clamp(o.el + .15, -.03, 1.05); if (k === 'down') o.el = clamp(o.el - .15, -.03, 1.05); if (k === 'in') o.zoom = Math.max(.15, o.zoom * .75); if (k === 'out') { o.zoom = Math.min(1.15, o.zoom * 1.3); if (o.zoom > .9) o.y = 3.35; } if (k === 'reset') Object.assign(o, { az: Math.round(o.az / (Math.PI * 2)) * Math.PI * 2, el: .1, zoom: 1, y: 3.35 }); }
  /** Slots facing the visitor, nearest to a screen point. */
  near(x, y, list, rad, drop = 0) { let best = null, bd = rad; for (const s of list) { const p = s.pos.clone(); p.y -= drop; if ((this.cam.position.x) * Math.sin(s.a) + (this.cam.position.z) * Math.cos(s.a) < Math.hypot(p.x, p.z) * .8) continue; const q = this.screen(p), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = s; } } return best; }
  screen(p) { const q = p.clone().project(this.cam); return { x: (q.x + 1) / 2 * this.w, y: (1 - q.y) / 2 * this.h }; }

  // ---- Input ----
  _input() {
    const c = this.canvas, at = e => { this.ray.setFromCamera(new T.Vector2(e.clientX / this.w * 2 - 1, 1 - e.clientY / this.h * 2), this.cam); return this.ray; };
    const onCard = e => { if (!this.cardOn || this.launch < 1) return false; at(e); return this.ray.intersectObject(this.card.hit).length > 0; };
    const onGift = e => { if (this.stage !== 'gift' || !this.gift.root.visible) return false; const b = new T.Box3(GIFT_AT.clone().add(V(-.36, -.05, -.36)), GIFT_AT.clone().add(V(.36, .74, .36))); return !!at(e).ray.intersectBox(b, V()); };
    const onHeld = e => { if (this.stage !== 'place') return false; const s = this.screen(this.held.getWorldPosition(V())); return Math.hypot(s.x - e.clientX, s.y - e.clientY) < 60; };
    let last=null,mode='',start=null,pinch=0,floorLast=null,lastPuff=0;const floorAt=e=>this.floorSnow.ray(at(e).ray);const canFloor=e=>(this.stage==='gift'||(this.stage==='tree'&&this.snowPlay))&&floorAt(e);
    c.addEventListener('pointerdown', e => {
      try { c.setPointerCapture(e.pointerId); } catch { /* synthetic pointer */ } this.ptrs.set(e.pointerId, e); last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (this.ptrs.size > 1) { if (mode === 'orbit') { const [a, b] = [...this.ptrs.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); mode = 'pinch'; } return; } start = { x: e.clientX, y: e.clientY, yaw: this.yawT };
      mode=this.on.grab(e.clientX,e.clientY)?'snow':onCard(e)?'card':onGift(e)?'gift':onHeld(e)?'held':canFloor(e)?'floor':this.stage==='tree'||this.stage==='place'?'orbit':'gust';if(mode==='floor')floorLast=floorAt(e); c.className = mode === 'gust' ? '' : 'grabbing'; if (mode === 'held') this.dragging = true;
    });
    c.addEventListener('pointermove', e => {
      const L = last ?? { x: e.clientX, y: e.clientY, t: e.timeStamp - 16 }, dt = Math.max(.008, (e.timeStamp - L.t) / 1000), dx = e.clientX - L.x, dy = e.clientY - L.y, vx = dx / dt, vy = dy / dt; last = { x: e.clientX, y: e.clientY, t: e.timeStamp }; if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, e);
      this.tx = e.clientX / this.w * 2 - 1; this.ty = e.clientY / this.h * 2 - 1; this.on.move(e.clientX, e.clientY, vx, vy);
      if(mode==='floor'){const p=floorAt(e);if(p&&floorLast){const moved=this.floorSnow.sweep(floorLast,p);if(moved>.015&&e.timeStamp-lastPuff>45){const dir=p.clone().sub(floorLast).normalize();this.flakes.burst(p.clone().setY(.10),Math.min(22,6+Math.round(moved*9)),.65,.5,dir.multiplyScalar(.6));lastPuff=e.timeStamp;}this.backgroundDirty=true;}floorLast=p;return;}
      if (mode === 'card') { this.yawT += dx * .0105; this.pitchT = clamp(this.pitchT + dy * .005, -.55, .55); this.yaw += (this.yawT - this.yaw) * .55; return; }
      if (mode === 'pinch' && this.ptrs.size > 1) { const [a, b] = [...this.ptrs.values()], q = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); this.orbT.zoom = clamp(this.orbT.zoom * pinch / Math.max(20, q), .15, 1.15); pinch = q; return; }
      if (mode === 'orbit') { const o = this.orbT, z = 1 - o.zoom; o.az -= dx * .0085 * (.45 + .55 * o.zoom); o.el = clamp(o.el + dy * .005 * o.zoom, -.03, 1.05); o.y = clamp(o.y + dy * .011 * Math.max(0, z), 1.1, 5.7); return; }
      if (mode === 'held') { this.pullTo = { x: e.clientX, y: e.clientY }; this.hover = this.near(e.clientX, e.clientY - 26, this.free || [], 64); return; }
      if (mode !== 'snow' && Math.hypot(dx, dy) > 1) { at(e); const k = 1 / this.h, right = V(1, 0, 0).applyQuaternion(this.cam.quaternion), up = V(0, 1, 0).applyQuaternion(this.cam.quaternion); this.flakes.stir(this.ray.ray, right.multiplyScalar(clamp(vx, -2600, 2600) * k).addScaledVector(up, -clamp(vy, -2600, 2600) * k)); if (Math.hypot(vx, vy) > 500 && !this.cardOn) this.brush(this.ray.ray, .17); }
      if (!mode && e.pointerType === 'mouse') { const tip = this.stage === 'tree' && this.near(e.clientX, e.clientY, this.taken(), 30, .19); c.className = onCard(e) ? 'grab' : onGift(e) || tip ? 'hand' : onHeld(e) || this.stage === 'tree' ? 'grab' : ''; if (this.stage === 'place') this.hover = this.near(e.clientX, e.clientY, this.free || [], 40); }
    });
    const up = e => {
      this.ptrs.delete(e.pointerId); if (this.ptrs.size) return; const m=mode;floorLast=null;const tap=start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 9; mode = ''; c.className = '';
      if (m === 'snow') this.on.drop(); if (m === 'gift') this.on.gift(tap ? 1 : clamp(.8 + Math.hypot(e.clientX - start.x, e.clientY - start.y) / 260, .8, 1.4));
      if (m === 'card') { const moved = this.yawT - start.yaw, base = Math.round(start.yaw / Math.PI); this.yawT = (Math.abs(moved) > .9 && Math.abs(moved) < Math.PI / 2 + .01 ? base + Math.sign(moved) : Math.round(this.yawT / Math.PI)) * Math.PI; this.pitchT = 0; this.on.face(this.face); }
      if (m === 'held') { this.dragging = false; this.pullTo = null; if (this.hover) this.on.slot(this.hover.id); this.hover = null; }
      if (m === 'orbit' && tap) { if (this.stage === 'place') { const s = this.near(e.clientX, e.clientY, this.free || [], 44); if (s) this.on.slot(s.id); } else { const s = this.near(e.clientX, e.clientY, this.taken(), 40, .19); this.on.tag(s ? this.ornaments.get(s.id).item : null); if (!s) this.brush(at(e).ray, .35); } }
      if (e.pointerType !== 'mouse') this.tx = this.ty = 0;
    };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', e => { if (mode === 'gift' || mode === 'held') mode = 'gust'; this.dragging = false; this.pullTo = null; up(e); }); c.addEventListener('pointerleave', () => { this.tx = this.ty = 0; last = null; });
    c.addEventListener('wheel', e => { if (this.stage !== 'tree' && this.stage !== 'place') return; e.preventDefault(); this.orbT.zoom = clamp(this.orbT.zoom * Math.exp(e.deltaY * .0011), .15, 1.15); if (this.orbT.zoom > .95) this.orbT.y = 3.35; }, { passive: false });
    c.addEventListener('keydown', e => { if (this.stage !== 'tree' && this.stage !== 'place') return; const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'in', '=': 'in', '-': 'out', 0: 'reset' }[e.key]; if (k) { e.preventDefault(); this.orbit(k); } });
  }
  taken() { return [...this.ornaments.values()].map(o => o.slot); }
  /** Knock snow off the branches under a ray; it settles again later. */
  brush(ray, rad) { let n = 0; for (const c of this.caps) if (c.amount > .4 && ray.distanceSqToPoint(c.pos) < rad * rad && c.pos.dot(ray.direction) < 0) { c.want = 0; c.back = this.time + 9 + Math.random() * 6; if (n++ < 4) this.flakes.burst(c.pos, 9, .7, .3); } }

  // ---- Framing ----
  size() { this.w = innerWidth; this.h = innerHeight; this.r.setPixelRatio(this.dpr); this.r.setSize(this.w, this.h, false); this.bgDpr=Math.min(this.bgDpr??this.dpr,this.dpr);this.comp.setPixelRatio(this.bgDpr);this.comp.setSize(this.w,this.h);this.backgroundDirty=true; this.cam.aspect = this.w / this.h; this.flakes.mat.uniforms.k.value = this.h * this.dpr; }
  /** Space taken by the interface [top, right, bottom, left]; the scene centres in what is left. */
  frameFor(inset) { this.insetT = inset; }
  _camera(dt) {
    const k = this.cut ? 1 : 1 - Math.exp(-dt * 7); this.inset = this.inset.map((v, i) => lerp(v, this.insetT[i], k)); const [t, r, b, l] = this.inset, fw = this.w - l - r, fh = this.h - t - b, tan = Math.tan(this.cam.fov * Math.PI / 360), tall = fw / fh < .95;
    const dist = (nw, nh) => Math.max(nh / (2 * tan * fh / this.h), nw / (2 * tan * this.cam.aspect * fw / this.w)); let P, L, speed = 3.2;
    const st = this.stage;
    if(st==='tree'&&this.snowPlay){L=V(0,.12,6.3);P=V(0,5.8,10.8);speed=4.6;}
    else if (st === 'tree' || st === 'place') { const o = this.orb, g = this.orbT, q = this.still ? 1 : 1 - Math.exp(-dt * 8); for (const x in o) o[x] = lerp(o[x], g[x], q); const d = Math.max(treeR(lerp(3.2, o.y, clamp((1 - o.zoom) * 2.2, 0, 1))) + 1.45, dist(5.9, 8.3) * o.zoom), y = lerp(3.2, o.y, clamp((1 - o.zoom) * 2.2, 0, 1)); L = V(0, y, 0); P = V(Math.sin(o.az) * Math.cos(o.el) * d, Math.max(.8, y + Math.sin(o.el) * d), Math.cos(o.az) * Math.cos(o.el) * d); speed = this.onTree > .98 ? 30 : 3.4; this.onTree = Math.min(1, (this.onTree || 0) + dt * .7); }
    else { this.onTree = 0; const v = st === 'arrival' ? [[0, 3.15, 1.4], tall ? 5.6 : 9.5, 8, [.02, .09, 1]] : st === 'ornament' ? [[0, 3.2, 0], 5.6, 7.6, [-.5, .08, 1]] : st === 'landing' ? [[clamp((this.santa?.root.position.x ?? 0) + (tall ? .1 : .45), -2, .35), .92, 3.3], tall ? 2.7 : 3.9, 2.5, [-.06, .17, 1]] : [[tall ? .52 : .38, .80, 3.4], tall ? 2.65 : 3.5, 2.15, [-.1, .19, 1]]; L = V(...v[0]); P = V(...v[3]).normalize().multiplyScalar(dist(v[1], v[2])).add(L); }
    const m = this.cut ? 1 : 1 - Math.exp(-dt * speed); this.pos.lerp(P, m); this.look.lerp(L, m); this.cut = false;
        this.cam.position.copy(this.pos); this.cam.lookAt(this.look); this.cam.setViewOffset(this.w, this.h, (r - l) / 2, (b - t) / 2, this.w, this.h); this.cam.updateMatrixWorld();
    const unit = 2 * D * tan / this.h; this.fit = Math.min(fh * .95 * unit / CH, fw * .88 * unit, 1.5); this.unit = unit; this.free2 = [fw, fh];
    this.rig.position.copy(this.cam.position); this.rig.quaternion.copy(this.cam.quaternion);
  }

  frame(dt) {
    if (this.dead) return; this.time += dt; const q = this.seq; this._camera(dt);
    if (q) { q.t += dt; if (q.t >= q.dur) { this.seq = null; q.update(q.dur); q.done?.(); } else q.update(q.t); }
    if (this.ready) this._perform(this.still ? 0 : dt);
    // Card spring
    const n = Math.min(4, Math.ceil(dt / .009)), h = dt / n; for (let i = 0; i < n; i++) { this.vy += ((this.yawT - this.yaw) * 130 - this.vy * 17) * h; this.yaw += this.vy * h; this.vp += ((this.pitchT - this.pitch) * 130 - this.vp * 18) * h; this.pitch += this.vp * h; }
    const s = 1 - Math.exp(-dt * 8); this.hx = lerp(this.hx, this.still ? 0 : this.tx, s); this.hy = lerp(this.hy, this.still ? 0 : this.ty, s);
    const c = this.card.root; if (c.visible) { const L = this.launch ?? 1; if (L >= 1) c.position.set(0, this.still ? 0 : Math.sin(this.time * .9) * .008, -D); if (!this.cardOn) { this.cardOut = (this.cardOut ?? 1) - dt * 4; if (this.cardOut <= 0) c.visible = false; } else this.cardOut = 1; const f = this.fit * (L < 1 ? this.launchScale : 1) * (1 + (this.kick || 0)) * ease(this.cardOut); c.scale.setScalar(Math.max(.001, f)); c.rotation.set(this.pitch + this.hy * .2 + (this.still || this.ptrs.size ? 0 : Math.sin(this.time * .8) * .035), this.yaw + this.hx * .32 + (this.still || this.ptrs.size ? 0 : Math.sin(this.time * .55) * .07) + (L < 1 ? this.launchYaw : 0), 0, 'XYZ'); this.card.look(V(-c.position.x, -c.position.y, -c.position.z).normalize().applyQuaternion(c.quaternion.clone().invert())); }
    // Ornament in hand
    const H = this.held; if (H.visible) { const u = this.unit, [fw, fh] = this.free2, small = this.stage === 'place', want = V(0, 0, -D); let sc = Math.min(fh * .74, fw * .8) * u / (this.heldH || .4); if (small) { sc = Math.min(150, fh * .24) * u / .4; want.y = -fh * .5 * u + sc * .24; if (this.pullTo) { const [t, r, b, l] = this.inset; want.x = (this.pullTo.x - (l + fw / 2)) * u; want.y = -(this.pullTo.y - 26 - (t + fh / 2)) * u; sc *= .7; } } if (this.fresh) { this.fresh = false; H.position.copy(want); H.scale.setScalar(sc); } const g = 1 - Math.exp(-dt * (this.pullTo ? 26 : 9)); H.position.lerp(want, g); H.scale.setScalar(lerp(H.scale.x, sc, g)); H.rotation.y = this.still ? .25 : Math.sin(this.time * .8) * .55; H.rotation.z = this.hx * -.12; }
    if (this.marks.visible) { this.marks.material.size = .62 + (this.still ? 0 : Math.sin(this.time * 3.4) * .1); this.halo.visible = !!this.hover; if (this.hover) { this.halo.position.copy(this.hover.pos).add(V(Math.sin(this.hover.a) * .12, -.12, Math.cos(this.hover.a) * .12)); this.halo.lookAt(this.cam.position); } }
    for (const w of this.swing) { w.t += dt; w.g.rotation.x = Math.exp(-w.t * 1.7) * Math.sin(w.t * 8) * .55; w.g.scale.setScalar(springOut(w.t / .4, 1.4) || .001); } this.swing = this.swing.filter(w => w.t < 4);
    let dirty = false; for (const k of this.caps) { if (k.want === 0 && this.time > k.back) k.want = 1; if (Math.abs(k.want - k.amount) > .002) { k.amount += clamp(k.want - k.amount, -dt * 9, dt * .25); this.setCap(k); dirty = true; } } if (dirty) this.snowAttr.needsUpdate = true; this.back.smoke.material.uniforms.t.value = this.still ? 3 : this.time; const vis = Math.hypot(this.cam.position.x - 4.7, this.cam.position.z + 4.3) > Math.hypot(this.cam.position.x, this.cam.position.z) - 1.4; this.back.lamp.visible = this.back.smoke.visible = vis; this.warm[3].intensity = vis ? 11 : 0; this.back.smoke.rotation.y = Math.atan2(this.cam.position.x - 6.28, this.cam.position.z + 4.68); const tm = this.tracks.material; tm.opacity = lerp(tm.opacity, this.trackT ?? 0, 1 - Math.exp(-dt * 5)); this.warm[0].intensity = 2.5 + (this.still ? 0 : .3 * Math.sin(this.time * 9.1) * Math.sin(this.time * 5.3));
    this.floorSnow.step(this.still?0:dt);const wv=V(1,-.58,.27).applyQuaternion(this.cam.quaternion.clone().invert());this.flakes.mat.uniforms.windAngle.value=Math.atan2(wv.y,wv.x);this.flakes.step(dt,this.time,{x:this.look.x,z:this.look.z+1},this.still); if (!this.still) this.glow.material.opacity = this.stage === 'place' ? .1 : .46 + .07 * Math.sin(this.time * 1.7);
    const a = this.dim.material.uniforms.a; a.value = lerp(a.value, this.dimT, 1 - Math.exp(-dt * 7)); this.dim.visible = a.value > .01;
    this.n = (this.n || 0) + 1; this.r.shadowMap.autoUpdate = false; if (this.act < 9.5 || this.opening || this.n % (this.low ? 4 : 2) === 0) this.r.shadowMap.needsUpdate = true; this.r.toneMapping=T.ACESFilmicToneMapping;this.r.toneMappingExposure=1.05;const stillBackground=this.act>9.5&&!this.opening&&['card','make','shared','ornament'].includes(this.stage);if(!stillBackground||this.backgroundDirty||this.time-this.backgroundAt>=.032){this.comp.render(dt);this.backgroundDirty=false;this.backgroundAt=this.time;}this.output.render(this.r,null,this.comp.readBuffer);this.r.toneMapping=T.NeutralToneMapping; this.r.toneMappingExposure = 1.05; if (this.dim.visible) this.r.render(this.veil, this.cam); if (c.visible || H.visible) { if ((this.launch ?? 1) > .3 || !c.visible) this.r.clearDepth(); this.r.render(this.over, this.cam); }
    this.on.frame();
  }
  /** Render loop with an adaptive resolution. */
  run() { let last = performance.now(); const tick = now => { requestAnimationFrame(tick); if (document.hidden || this.paused) { last = now; return; } const raw = (now - last) / 1000; last = now; this.frame(Math.min(.083,raw));if(this.time>1&&!this.paused){this.slow=raw>.032?this.slow+1:Math.max(0,this.slow-.5);if(this.slow>18&&this.bgDpr>.7){this.bgDpr=Math.max(.7,this.bgDpr*.84);this.slow=0;this.comp.setPixelRatio(this.bgDpr);this.backgroundDirty=true;}} }; requestAnimationFrame(tick); }
}
