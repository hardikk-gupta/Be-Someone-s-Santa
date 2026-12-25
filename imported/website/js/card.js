// The fortune card: a solid block of glass with its picture, emblem and words suspended at different depths.
import * as T from 'three';
import { frontLayers, backLayers, foilColor, EMBLEM, W, H } from './cardart.js';
import { tex } from './tex.js';
export const CW = 1, CH = H / W, TH = .1;

const rounded = (w, h, r, S = T.Shape) => { const s = new S(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
/** Star with faceted arms, like a cut compass rose. */
function facetStar(R, r, n, h, rot = Math.PI / 2) {
  const v = [], P = i => { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; return [q * Math.cos(a), q * Math.sin(a), 0]; };
  for (let i = 0; i < n * 2; i++) v.push(...P(i), ...P(i + 1), 0, 0, h);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
}
const puff = (shape, depth, bevel = .006) => new T.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 28 });

const GLASS_V = 'varying vec3 n,v,p;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-q.xyz;p=position;gl_Position=projectionMatrix*q;}';
export class Card {
  constructor(renderer) {
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); this.aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    this.gold = new T.MeshStandardMaterial({ color: '#f0cc86', metalness: 1, roughness: .22, envMapIntensity: 1.35, emissive: '#6b4512', emissiveIntensity: .55 }); this.enamel = new T.MeshPhysicalMaterial({ color: '#c9321c', roughness: .12, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.2 });
    const b = .013, slab = new T.ExtrudeGeometry(rounded(CW - b * 2, CH - b * 2, .052), { depth: TH - b * 2, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 7, curveSegments: 16 }); slab.translate(0, 0, -TH / 2 + b);
    const put = (m, o) => { const x = new T.Mesh(slab, m); x.renderOrder = o; this.body.add(x); return x; };
    // The block itself: a breath of tint, coloured light gathering in the polished edges, then crisp reflections on top.
    this.hit = put(new T.MeshBasicMaterial({ color: '#bcd7ef', transparent: true, opacity: .07, depthWrite: false, side: T.BackSide }), 0);
    const edge = side => new T.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: T.AdditiveBlending, uniforms: { k: { value: side === T.BackSide ? .42 : .8 } }, vertexShader: GLASS_V, fragmentShader: 'varying vec3 n,v,p;uniform float k;void main(){vec3 N=normalize(n),V=normalize(v);float f=pow(1.-abs(dot(N,V)),2.1);float e=smoothstep(.40,.5,abs(p.x))+smoothstep(.655,.73,abs(p.y));e=min(1.,e);vec3 film=.55+.45*cos(6.2832*(f*1.15+p.y*.55+p.x*.35+vec3(0.,.33,.67)));vec3 c=mix(vec3(.62,.82,1.),film,.6)*(f*(.25+.9*e));gl_FragColor=vec4(c*k,1.);}' });
    put(edge(T.BackSide), 1); put(edge(T.FrontSide), 60);
    const shine = new T.MeshPhysicalMaterial({ color: '#000', roughness: .1, metalness: 0, ior: 1.5, specularIntensity: .55, envMapIntensity: .8, transparent: true, depthWrite: false, blending: T.AdditiveBlending, normalMap: tex('snow', false, 5), normalScale: new T.Vector2(.045, .045) }); put(shine, 61);
    // Grit: specks of ground glass that flash one by one as the card turns
    this.grit = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { side: { value: 1 } }, vertexShader: 'varying vec3 e;varying vec2 p;void main(){p=position.xy;e=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 e;varying vec2 p;uniform float side;float h(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}void main(){vec3 E=normalize(e);vec3 s=vec3(0.);for(int i=0;i<2;i++){float g=i==0?190.:330.;vec2 u=(p+E.xy*(i==0?.05:.012))*g;vec2 c=floor(u),f=fract(u)-.5;float r=h(vec3(c,float(i)+2.)),a=h(vec3(c.yx,7.));float t=fract(a*9.+E.x*(5.+6.*r)+E.y*(6.+5.*a));float on=step(.80,r)*smoothstep(.90,1.,1.-abs(t-.5)*2.);vec3 w=.6+.4*cos(6.2832*(a+vec3(0.,.33,.67)));s+=mix(vec3(1.),w,.45)*on*smoothstep(.5,.05,length(f))*(i==0?.95:.6);}float words=step(abs(p.x),.41)*(side>0.?step(p.y,.062)*step(-.545,p.y):step(p.y,.23)*step(-.47,p.y));gl_FragColor=vec4(s*(1.-.85*words),1.);}' });
    this.sides = [new T.Group(), new T.Group()]; this.sides[1].rotation.y = Math.PI; this.body.add(...this.sides); this.sheets = [{}, {}];
    this.sides.forEach((s, i) => { const m = new T.Mesh(new T.PlaneGeometry(CW - .05, CH - .05), i ? this.grit.clone() : this.grit); if (i) m.material.uniforms.side.value = -1; m.position.z = TH / 2 - .004; m.renderOrder = 40; s.add(m); });
    this.emblems = { north: this._north(), post: this._post(), midnight: this._midnight() }; for (const e of Object.values(this.emblems)) { e.userData.y = (.5 - EMBLEM.y / H) * CH; e.position.z = TH * .22; e.traverse(o => o.renderOrder = 18); this.sides[0].add(e); }
    this.seal = new T.Mesh(facetStar(.105, .034, 8, .014), this.gold); this.seal.userData.y = (.5 - 330 / H) * CH; this.seal.position.z = TH * .2; this.seal.renderOrder = 18; this.sides[1].add(this.seal); this.seal.material.depthWrite = true;
  }
  _north() {
    const g = new T.Group(), a = (geo, m, z = 0, r = 0) => { const o = new T.Mesh(geo, m); o.position.z = z; o.rotation.z = r; g.add(o); };
    a(facetStar(.105, .03, 4, .012), this.enamel, 0, Math.PI / 4); a(facetStar(.158, .03, 4, .022), this.gold, .001); a(new T.TorusGeometry(.118, .0032, 8, 80), this.gold); return g;
  }
  _post() {
    const g = new T.Group(), tree = new T.Shape();
    [[0, .125], [.052, .05], [.03, .054], [.078, -.022], [.046, -.018], [.1, -.095], [.016, -.095], [.016, -.13], [-.016, -.13], [-.016, -.095], [-.1, -.095], [-.046, -.018], [-.078, -.022], [-.03, .054], [-.052, .05]].forEach(([x, y], i) => tree[i ? 'lineTo' : 'moveTo'](x, y));
    g.add(new T.Mesh(puff(tree, .003, .004), this.enamel), new T.Mesh(new T.TorusGeometry(.15, .0045, 8, 80), this.enamel));
    const s = new T.Mesh(facetStar(.026, .01, 5, .008), this.gold); s.position.set(0, .13, .008); g.add(s); return g;
  }
  _midnight() {
    const g = new T.Group(), moon = new T.Shape(); moon.absarc(0, 0, .135, .95, Math.PI * 2 - .55, false); moon.absarc(.062, .02, .108, Math.PI * 2 - .95, 1.25, true);
    const o = new T.Mesh(puff(moon, .004, .007), this.gold); o.rotation.z = .1; g.add(o);
    const s = new T.Mesh(facetStar(.07, .016, 8, .014), this.gold); s.position.set(.066, .03, .001); g.add(s); return g;
  }
  /** Lay one side's layers into the glass, reusing textures when only the words changed. */
  _lay(i, layers) {
    const Z = { sheet: .06, sky: .12, stars: .16, far: .2, near: .3, ring: .36, panels: .62, text: .78, frame: .9 }, order = Object.keys(Z);
    for (const name in layers) {
      const l = layers[name], old = this.sheets[i][name]; if (old) { this.sides[i].remove(old.mesh); old.mesh.geometry.dispose(); old.mesh.material.map.dispose(); old.mesh.material.dispose(); }
      const t = new T.CanvasTexture(l.canvas); t.colorSpace = T.SRGBColorSpace; t.anisotropy = this.aniso; const w = l.w / W, h = l.h / W, bw = l.w + l.bleed * 2, bh = l.h + l.bleed * 2; t.repeat.set(l.w / bw, l.h / bh); const base = [l.bleed / bw, l.bleed / bh]; t.offset.set(...base);
      const full = l.w > W * .9, geo = full ? faceGeo2(w, h, .036) : new T.PlaneGeometry(w, h), foil = l.kind === 'foil';
      const m = foil ? new T.MeshPhysicalMaterial({ map: t, color: this.foil, metalness: 1, roughness: .2, iridescence: .45, iridescenceIOR: 1.5, envMapIntensity: 1.4, emissive: this.foil.clone().multiplyScalar(.3), transparent: true, depthWrite: false }) : new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
      const mesh = new T.Mesh(geo, m); mesh.position.set((l.x + l.w / 2) / W - .5, (.5 - (l.y + l.h / 2) / H) * CH, TH / 2 * Z[name]); mesh.renderOrder = 5 + order.indexOf(name) * 3; mesh.userData = { x: mesh.position.x, y: mesh.position.y }; this.sides[i].add(mesh);
      this.sheets[i][name] = { mesh, deep: l.deep, move: l.move, base, sx: W / bw, sy: W / bh };
    }
  }
  /** Redraw for a gift. */
  print(g) {
    const key=JSON.stringify([g.style,g.fortune,g.to,g.wish,g.from,g.anon]); if(this.printKey===key) return false; this.printKey=key;
    const same = this.style === g.style, hadWish = this.wish; this.style = g.style; this.wish = !!g.wish; this.foil = new T.Color(foilColor(g.style)); if (g.style === 'post') this.foil.set('#d8dee2');
    this._lay(0, frontLayers(g, same ? ['text'] : null)); this._lay(1, backLayers(g, same ? (hadWish === this.wish ? ['text'] : ['text', 'panels', 'frame']) : null));
    for (const k in this.emblems) this.emblems[k].visible = k === g.style; this.look(this.last || new T.Vector3(0, 0, 1)); return true;
  }
  /** v: direction to the viewer in card space. Deeper layers slide further, each at its own rate. */
  look(v) {
    this.last = v; for (const i of [0, 1]) {
      const z = i ? -v.z : v.z, x = i ? -v.x : v.x; this.sides[i].visible = z > -.05; const q = Math.max(.38, z), tx = T.MathUtils.clamp(x / q, -1.05, 1.05), ty = T.MathUtils.clamp(v.y / q, -.8, .8);
      for (const n in this.sheets[i]) { const s = this.sheets[i][n]; if (s.move) s.mesh.position.set(s.mesh.userData.x - tx * s.deep, s.mesh.userData.y - ty * s.deep, s.mesh.position.z); else if (s.deep) s.mesh.material.map.offset.set(clamp01(s.base[0], s.base[0] + tx * s.deep * s.sx), clamp01(s.base[1], s.base[1] + ty * s.deep * s.sy)); }
      const e = i ? [this.seal] : Object.values(this.emblems); for (const o of e) o.position.set(-tx * .045, o.userData.y - ty * .045, o.position.z);
    }
  }
}
// Never slide past the drawn bleed.
const clamp01 = (b, o) => Math.min(b * 2, Math.max(0, o));
function faceGeo2(w, h, r) { const g = new T.ShapeGeometry(rounded(w, h, r), 8), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return g; }
export { facetStar, puff };
