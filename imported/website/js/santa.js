// Santa's body and his performance. Coat, trousers and boots bend with the joints; legs and arms are
// solved from where the feet and hands must be, so his boots stay planted on the snow while he walks.
import * as T from 'three';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), { lerp, clamp, smoothstep: ss } = T.MathUtils, UP = V(0, 1, 0);
const QTR = new T.Quaternion().setFromAxisAngle(UP, -Math.PI / 2), SHOULDER = .275, FORE = .232, THIGH = .42, SHIN = .40, SPREAD = 48 * Math.PI / 180;
const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * k * (k * (k * 6 - 15) + 10); };

// ---- Skin: how much each joint pulls on each point (rest pose, Y up, facing +Z) ----
const RULES = {
  coat(x, y, z, add) {
    const s = x < 0 ? 'R' : 'L', ax = Math.abs(x) - .216, ay = y - 1.432, dx = Math.sin(SPREAD), dy = -Math.cos(SPREAD), t = ax * dx + ay * dy, off = Math.hypot(ax - t * dx, ay - t * dy, z + .012), arm = ss(t, -.03, .10) * (1 - ss(off, .125, .175)), fore = arm * ss(t, SHOULDER - .055, SHOULDER + .055), ch = ss(y, .99, 1.15);
    add('fore' + s, fore); add('arm' + s, arm - fore); add('chest', (1 - arm) * ch); add('body', (1 - arm) * (1 - ch));
  },
  trouser(x, y, z, add) { const l = ss(x, -.03, .03), leg = 1 - ss(y, .83, .97), sh = leg * (1 - ss(y, .43, .57)); for (const [s, k] of [['L', l], ['R', 1 - l]]) { add('shin' + s, sh * k); add('leg' + s, (leg - sh) * k); } add('body', 1 - leg); },
  skirt(x, y, z, add) { const l = ss(x, -.13, .13), front = ss(z, -.10, .20), leg = (1 - ss(y, .80, 1.02)) * (.12 + .80 * front); add('legL', leg * l); add('legR', leg * (1 - l)); add('body', 1 - leg); },
  boot(x, y, z, add) { const s = x < 0 ? 'R' : 'L', f = Math.max(1 - ss(y, .09, .19), ss(z, .05, .10)); add('foot' + s, f); add('shin' + s, 1 - f); },
};
/** Where a point of the coat skirt should lie when he sits: over the thighs in front, down onto the seat behind. */
const LAP = -1.42;
function lap(px, py, pz, w, out, trim) {
  let x = px, y = py, z = pz, dx = 0, dy = 0, dz = 0; if (trim) { const a = Math.atan2((pz - .022) / .302, px / .308); x = .308 * Math.cos(a); y = .765; z = .022 + .302 * Math.sin(a); dx = px - x; dy = py - y + .02; dz = pz - z; } // fur trim keeps its thickness
  const len = 1.045 - y, ax = Math.abs(x), k = ss(z, -.08, .13), wide = ss(ax, .15, .31), front = [x * (1 + .10 * wide), 1.045 - Math.min(.03, len) - wide * Math.min(.13, len * .75), Math.max(z * .62, .10) + len * (1.02 - .35 * wide)], back = [x * (1 + .22 * ss(len, .16, .3)), Math.max(y, .845 + (z + .3) * .02), z * (1 + .22 * ss(len, .16, .3))];
  const X = lerp(back[0], front[0], k) + dx, Y = lerp(back[1], front[1], k) - .92 + dy, Z = lerp(back[2], front[2], k) + dz, c = 1 - w + w * Math.cos(LAP), s = w * Math.sin(LAP), d = c * c + s * s; // undo what the bent legs will add
  out.set(X - px, (c * Y + s * Z) / d + .92 - py, (c * Z - s * Y) / d - pz);
}
const JOINTS = ['body', 'chest', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'];

export class Santa {
  constructor(root) {
    this.root = root; root.rotation.order = 'YXZ'; this.j = Object.fromEntries([...JOINTS, 'eyeL', 'eyeR', 'lidL', 'lidR'].map(n => [n, root.getObjectByName(n)]));
    const j = this.j; this.at = Object.fromEntries(JOINTS.map(n => [n, j[n].position.clone()])); root.position.set(0, 0, 0); j.armL.rotation.z = SPREAD; j.armR.rotation.z = -SPREAD; root.updateMatrixWorld(true);
    const bones = JOINTS.map(n => j[n]), inv = bones.map(b => b.matrixWorld.clone().invert()), list = []; root.traverse(o => { if (o.isMesh && /^(coat|trouser|skirt|hem|hemFur|boot)Skin/.test(o.name)) list.push(o); });
    for (const o of list) {
      const src = o.geometry, n = src.attributes.position.count, g = new T.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4), p = V(), q = V(), nm = new T.Matrix3().getNormalMatrix(o.matrixWorld), rule = RULES[/^hem|^skirt/.test(o.name) ? 'skirt' : o.name.match(/^[a-z]+/)[0]];
      for (let i = 0; i < n; i++) {
        p.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(pos, i * 3); q.fromBufferAttribute(src.attributes.normal, i).applyMatrix3(nm).normalize().toArray(nor, i * 3);
        const w = []; rule(p.x, p.y, p.z, (name, k) => { if (k > .002) w.push([JOINTS.indexOf(name), k]); }); w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); const sum = w.reduce((a, b) => a + b[1], 0) || 1; w.forEach(([b, k], m) => { idx[i * 4 + m] = b; wt[i * 4 + m] = k / sum; });
      }
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new T.BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(wt, 4)); for (const k of ['color', 'uv']) if (src.attributes[k]) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index);
      const drape = rule === RULES.skirt; if (drape) { const mo = new Float32Array(n * 3), d = V(); for (let i = 0; i < n; i++) { let w = 0; rule(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], (name, k) => { if (name !== 'body') w += k; }); lap(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], w, d, /^hem/.test(o.name)); d.toArray(mo, i * 3); } g.morphAttributes.position = [new T.BufferAttribute(mo, 3)]; g.morphTargetsRelative = true; }
      const m = new T.SkinnedMesh(g, o.material); if (drape) (this.drapes ??= []).push(m); m.name = o.name; m.frustumCulled = false; m.castShadow = o.castShadow; m.receiveShadow = true; o.parent.remove(o); root.add(m); m.updateMatrixWorld(true); m.bind(new T.Skeleton(bones, inv));
    }
    j.head.scale.setScalar(1.13); this.hips = { L: j.legL.position.clone(), R: j.legR.position.clone() }; this.blinkAt = 1; this.time = 0;
  }

  /** Two-bone reach: point the pair at a world target, bending toward the pole. fold is +1 for knees, -1 for elbows. */
  _reach(up, low, l1, l2, target, pole, fold) {
    const par = up.parent, S = up.position, t = par.worldToLocal(target.clone()).sub(S), p = pole.clone().transformDirection(par.matrixWorld.clone().invert()), d = clamp(t.length(), Math.abs(l1 - l2) + .02, (l1 + l2) * .9985), a = t.clone().normalize(); p.addScaledVector(a, -p.dot(a)).normalize();
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), u = a.clone().multiplyScalar(c).addScaledVector(p, Math.sqrt(1 - c * c)), v = a.clone().multiplyScalar(d).addScaledVector(u, -l1).normalize(), cb = clamp(u.dot(v), -1, 1), sb = Math.sqrt(1 - cb * cb) || 1e-4;
    const Z = u.clone().multiplyScalar(cb).sub(v).multiplyScalar(fold / sb).normalize(), Y = u.clone().negate(), X = Y.clone().cross(Z).normalize(); up.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); low.rotation.set(fold * Math.acos(cb), 0, 0); up.updateMatrixWorld(true);
  }

  // ---- The scene, planned once the sleigh's landing place is known ----
  /** at: final sleigh matrix. gift, seat: where they end up. */
  plan(at, gift, seat) {
    const W = (x, y, z) => V(x, y, z).applyMatrix4(at), yaw0 = Math.atan2(...(d => [d.x, d.z])(V(0, 0, 1).transformDirection(at))), P = V(gift.x - .60, 0, gift.z - .06), out = yaw0 + Math.PI / 2, E = W(.98, 0, .06).setY(0);
    this.gift = gift; this.seat = seat; const Q = V(seat.x - .02, 0, seat.z + .40);
    // time, place, heading, hip height, lean
    const K = this.keys = [
      [2.15, W(0, 0, -.30), yaw0, 1.00, .06], [2.42, W(.02, 0, -.10), yaw0 + .10, 1.13, .52], [2.72, W(.06, 0, .10), yaw0 + .75, 1.345, .10], [3.00, W(.40, 0, .10), out - .15, 1.17, .10], [3.24, W(.76, 0, .08), out, .905, .10],
      [3.55, E.clone().lerp(P, .20), out + .28, .895, .05], [3.95, E.clone().lerp(P, .68), 1.25, .895, .04], [4.28, P, 1.40, .895, .06],
      [4.62, P, 1.48, .56, .86], [4.80, P, 1.48, .56, .88], [5.15, P.clone().add(V(-.02, 0, -.06)), 1.55, .895, .08],
      [5.50, V(gift.x - .50, 0, gift.z - .46), 2.30, .895, .04], [5.90, V(gift.x - .02, 0, gift.z - .74), 1.62, .895, .04], [6.35, V(gift.x + .62, 0, gift.z - .66), 1.25, .895, .04], [6.80, Q.clone().add(V(-.22, 0, -.02)), 1.12, .895, .04], [7.15, Q, .45, .895, .04], [7.45, Q, -.16, .895, .05],
      [7.78, Q.clone().add(V(0, 0, -.16)), -.18, .72, .48], [8.15, V(seat.x, 0, seat.z + .09), -.18, .565, .10]];
    this.end = 8.3; const f = this.feet = { L: [], R: [] }, put = (s, t0, t1, p, yaw, lift = .1) => f[s].push({ t0, t1, p, yaw, lift });
    put('L', -1, 0, W(.13, .47, .24), yaw0); put('R', -1, 0, W(-.13, .47, .24), yaw0); put('R', 2.56, 2.76, W(.02, .47, -.02), yaw0 + .7, .05); put('L', 2.74, 3.08, W(.80, 0, .20).setY(0), out, .34); put('R', 3.04, 3.42, W(1.00, 0, -.06).setY(0), out + .15, .42);
    let side = 'L'; const step = (t, d, look) => { const t1 = t + d, r = this._root(Math.min(8.2, t1 + look)), o = V(side === 'L' ? .105 : -.105, 0, .02).applyAxisAngle(UP, r.yaw); put(side, t, t1, r.p.clone().setY(0).add(o), r.yaw + (side === 'L' ? .1 : -.1)); side = side === 'L' ? 'R' : 'L'; };
    for (const t of [3.40, 3.70, 4.00]) step(t, .31, .17); step(4.22, .24, .3); for (const t of [5.08, 5.39, 5.70, 6.01, 6.32, 6.63]) step(t, .32, .17); step(6.94, .26, .25); step(7.18, .24, .3); step(7.38, .2, .1);
  }
  _root(t) {
    const K = this.keys, n = K.length; if (t <= K[0][0]) return { p: K[0][1], yaw: K[0][2], hip: K[0][3], lean: K[0][4] }; if (t >= K[n - 1][0]) return { p: K[n - 1][1], yaw: K[n - 1][2], hip: K[n - 1][3], lean: K[n - 1][4] };
    let i = 0; while (K[i + 1][0] < t) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], h = c[0] - b[0], u = (t - b[0]) / h, u2 = u * u, u3 = u2 * u, H = [2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u, -2 * u3 + 3 * u2, u3 - u2];
    const cub = g => { const s = (p, q, tp, tq) => tq - tp < 1e-6 ? 0 : (q - p) / (tq - tp), A = g(a), B = g(b), C = g(c), Dd = g(d), s0 = s(A, B, a[0], b[0]), s1 = (C - B) / h, s2 = s(C, Dd, c[0], d[0]), lim = (p, q) => p * q <= 0 ? 0 : 2 * p * q / (p + q); return H[0] * B + H[1] * h * (i ? lim(s0, s1) : 0) + H[2] * C + H[3] * h * (i + 2 < n ? lim(s1, s2) : 0); };
    return { p: V(cub(k => k[1].x), 0, cub(k => k[1].z)), yaw: cub(k => k[2]), hip: cub(k => k[3]), lean: cub(k => k[4]) };
  }
  _foot(s, t) {
    const F = this.feet[s]; let i = F.length - 1; while (i && F[i].t0 > t) i--; const f = F[i], b = F[Math.max(0, i - 1)]; if (t >= f.t1 || !i) return { p: f.p.clone(), yaw: f.yaw, pitch: 0, air: 0 };
    const u = (t - f.t0) / (f.t1 - f.t0), k = u * u * (3 - 2 * u), p = b.p.clone().lerp(f.p, k), arc = Math.sin(Math.PI * Math.pow(u, .8)); p.y += arc * f.lift; if (f.lift > .3) p.y = Math.max(p.y, Math.sin(Math.PI * Math.min(1, u * 1.25)) * .62 * (u < .8 ? 1 : 0)); return { p, yaw: lerp(b.yaw, f.yaw, k), pitch: u < .35 ? .75 * Math.sin(u / .35 * Math.PI / 2) * (1 - u) : lerp(.45, -.28, ss(u, .35, .85)) * (1 - ss(u, .9, 1)), air: arc };
  }

  /** t: performance clock. ride: sleigh matrix while he is still aboard. o: { look, wave, joy, box } */
  pose(t, ride, o = {}) {
    const { root, j, at } = this, time = this.time, aboard = t < 2.15, r = this._root(t), seated = ease(t, 7.6, 8.15); let L, R;
    j.body.scale.setScalar(1);
    if (aboard) { root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.quaternion.setFromRotationMatrix(ride); root.position.copy(V(0, 0, -.30).applyMatrix4(ride)); L = { p: V(.13, .47, .24).applyMatrix4(ride), pitch: 0 }; R = { p: V(-.13, .47, .24).applyMatrix4(ride), pitch: 0 }; r.hip = 1.00; r.lean = .06 + .02 * Math.sin(time * 7); }
    else { root.position.copy(r.p); root.rotation.set(0, r.yaw, 0); L = this._foot('L', t); R = this._foot('R', t); }
    // Weight shifts onto the planted boot; hips dip between steps, shoulders turn against them
    const walk = Math.min(1, ease(t, 3.2, 3.5) * (1 - ease(t, 4.2, 4.4)) + ease(t, 5.0, 5.3) * (1 - ease(t, 7.2, 7.5))), sway = ((L.air || 0) - (R.air || 0)) * walk, bob = Math.max(L.air || 0, R.air || 0) * walk, breath = Math.sin(time * 1.6), joy = o.joy || 0, ho = joy * Math.sin(time * 22) * .008;
    j.body.position.set(-sway * .030, r.hip - .022 * walk + bob * .030 + ho, 0); const lf = root.worldToLocal(L.p.clone()), rf = root.worldToLocal(R.p.clone()), twist = clamp((lf.z - rf.z) * .32, -.2, .2) * walk;
    j.body.rotation.set(r.lean * .55, -twist, -sway * .035); j.chest.rotation.set(r.lean * .45 + breath * .007 - joy * .05, twist * 1.9, sway * .05); j.chest.scale.set(1 + breath * .005, 1, 1 + breath * .007 + ho * .6);
    const lk = o.look || { x: 0, y: 0 }, down = Math.max(1 - ease(t, 2.4, 2.7), 0) * .10 + ease(t, 4.1, 4.4) * (1 - ease(t, 5.0, 5.3)) * .28, face = seated + (1 - seated) * .35 * (t > 5 ? 1 : 0), camYaw = clamp(-r.yaw * .55, -.75, .75) * (aboard ? 0 : 1) * (1 - ease(t, 4.05, 4.3) * (1 - ease(t, 5.05, 5.4))) * (1 - seated);
    j.head.rotation.set(-r.lean * .62 + down + lk.y * .16 * face + Math.sin(time * .9) * .018 - joy * .10, camYaw + lk.x * .38 * face + (seated ? Math.sin(time * .47) * .05 : 0) - twist, Math.sin(time * .7) * .015 + joy * .05 * Math.sin(time * 3)); for (const e of [j.eyeL, j.eyeR]) e.rotation.set(lk.y * .16 * face + down * .6, lk.x * .26 * face + camYaw * .3, 0);
    root.updateMatrixWorld(true);
    // Legs
    const fw = V(0, 0, 1).applyQuaternion(root.quaternion); for (const [s, f] of [['L', L], ['R', R]]) {
      const ank = f.p.clone(); ank.y += .10 + Math.max(0, f.pitch || 0) * .09; const yaw = f.yaw ?? 0, tq = aboard ? root.quaternion.clone() : new T.Quaternion().setFromEuler(new T.Euler(f.pitch || 0, yaw, 0, 'YXZ')), pole = V(s === 'L' ? .16 : -.16, .12, 1).normalize().applyQuaternion(root.quaternion);
      this._reach(j['leg' + s], j['shin' + s], THIGH, SHIN, ank, pole, 1); const sh = j['shin' + s]; sh.updateMatrixWorld(true); const q = new T.Quaternion(); sh.getWorldQuaternion(q); j['foot' + s].quaternion.copy(q.invert().multiply(tq));
    }
    const bend = ['legL', 'legR'].reduce((a, n) => a + V(0, -1, 0).applyQuaternion(j[n].quaternion).z / 2, 0); for (const m of this.drapes) m.morphTargetInfluences[0] = ss(bend, .4, .95);
    root.updateMatrixWorld(true);
    // Arms: hold the box, swing with the walk, rest on the knees, wave
    const carry = 1 - ease(t, 4.84, 5.12), wv = o.wave || 0; this.box = this._box(t, ride, r);
    for (const s of ['L', 'R']) {
      const m = s === 'L' ? 1 : -1, sh = j['arm' + s].getWorldPosition(V()), rot = q => q.applyQuaternion(root.quaternion), other = s === 'L' ? rf : lf, mine = s === 'L' ? lf : rf, sw = clamp((other.z - mine.z) * .55, -.26, .26) * walk;
      let T0 = sh.clone().add(rot(V(m * .10, -.455 + Math.abs(sw) * .12, .05 + sw))), pole = rot(V(m * .55, -.1, -1)); const knee = j['shin' + s].getWorldPosition(V()).lerp(j['leg' + s].getWorldPosition(V()), .34).add(rot(V(m * .055, .155, 0)));
      T0.lerp(knee, seated); pole.lerp(rot(V(m * 1, -.15, -.35)), seated);
      if (carry > 0) { const c = this.box.p, side = V(m * .196, -.05, -.02).applyQuaternion(this.box.hands); T0.lerp(c.clone().add(side), carry); pole.lerp(rot(V(m * .8, -.75, -.25)), carry); }
      if (s === 'R' && wv > 0) { T0.lerp(sh.clone().add(rot(V(-.20 + Math.sin(time * 10.5) * .075, .33, .17))), wv); pole.lerp(rot(V(-1, -.6, .05)), wv); }
      if (joy && !(s === 'R' && wv)) { T0.lerp(root.localToWorld(V(m * .16, r.hip + .20 + ho * 2, .36)), joy * .9); pole.lerp(rot(V(m, -.3, -.2)), joy); }
      this._reach(j['arm' + s], j['fore' + s], SHOULDER, FORE, T0, pole.normalize(), -1); j['hand' + s].rotation.set(lerp(-.08, .25, seated * (s === 'R' ? 1 - wv : 1)) * (1 - carry), 0, m * -.12 * carry + (s === 'R' ? wv * Math.sin(time * 10.5) * .22 : 0));
    }
    // Blink now and then; eyes crease when he laughs
    if (time > this.blinkAt + .16) this.blinkAt = time + 2 + Math.random() * 3.2; const b = time > this.blinkAt ? Math.sin((time - this.blinkAt) / .16 * Math.PI) : 0; for (const l of [j.lidL, j.lidR]) l.rotation.x = Math.max(b * .95, joy * .30);
  }
  /** Where the gift is while he has it: lap, chest, then down onto the snow. */
  _box(t, ride, r) {
    const q = this.root.quaternion.clone(), S = .18; if (t < 2.15) return { p: V(0, 1.24, .17).applyMatrix4(ride), q: q.clone().multiply(QTR), hands: q };
    const chest = this.j.body.getWorldPosition(V()).add(V(0, lerp(.27, .22, ease(t, 2.4, 2.8)), lerp(.48, .455, ease(t, 2.4, 2.8))).applyQuaternion(q)), k = ease(t, 4.20, 4.72); const p = chest.lerp(this.gift.clone().setY(S), k); p.y = Math.max(S, p.y); return { p, q: q.clone().multiply(QTR).slerp(new T.Quaternion().setFromAxisAngle(UP, -.32), k), hands: q };
  }
  seated(t) { return t >= this.end; }
}
