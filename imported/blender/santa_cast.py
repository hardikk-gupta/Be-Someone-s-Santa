"""Models a realistic Santa, reindeer and sleigh in Blender, with strand hair and fur, and exports cast.glb.
Blender is Z up; characters face -Y, which becomes +Z in glTF. Run: python3 cast.py out.glb"""
import bpy, bmesh, sys, math, random
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
V = Vector; random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

def mat(name, hexcol, rough, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    c = [int(hexcol[i:i+2], 16)/255 for i in (1, 3, 5)]
    lin = [x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4 for x in c]
    b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m
M = {k: mat(k, *v) for k, v in dict(
    coat=('#a01c16', .92), fur=('#ece6da', .9), hair=('#fbf8f2', .55), under=('#d8d4cc', .95), skin=('#edb79a', .5), eye=('#fbf8f2', .1), iris=('#5a8296', .06), glove=('#1b1817', .55), lash=('#4a3428', .6), blush=('#d98a78', .5), lip=('#cc6f62', .38), mouth=('#4a1412', .6), glint=('#ffffff', .1), wire=('#d9aa52', .22, 1), pupil=('#060505', .05),
    belt=('#17120e', .42), mitten=('#1d2f27', .95), boot=('#1a1310', .45), trouser=('#6f1510', .95), brass=('#c79a4c', .3, 1), hide=('#6a4a34', .82), pale=('#b9a58c', .85), mane=('#d8cdbb', .85), antler=('#8f7452', .72), hoof=('#1e1814', .5), strap=('#5a130d', .55),
    lacquer=('#7a130e', .28), cushion=('#24382f', .95), sack=('#8a6a45', .98), rope=('#c9ae7c', .9)).items()}

def obj(bm, name):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o); return o
def ball(c, r, rot=None, seg=20):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(8, seg*2//3), radius=1)
    r = V((r, r, r)) if isinstance(r, (int, float)) else V(r)
    mt = Matrix.Translation(V(c)) @ (rot.to_4x4() if rot else Matrix()) @ Matrix.Diagonal((*r, 1))
    bmesh.ops.transform(bm, matrix=mt, verts=bm.verts); return bm
def tube(pts, radii, seg=16, sub=8):
    """Tapered tube through points (Catmull-Rom), capped with spheres so remesh closes it."""
    P = [V(p) for p in pts]; Q = [P[0]*2-P[1]] + P + [P[-1]*2-P[-2]]; path = []
    for i in range(len(P)-1):
        a, b, c, d = Q[i:i+4]
        for k in range(sub):
            t = k/sub
            path.append((.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3), radii[i]*(1-t)+radii[i+1]*t))
    path.append((P[-1], radii[-1])); bm = bmesh.new(); rings = []; up = V((.13, .37, .92)).normalized()
    for i, (p, r) in enumerate(path):
        tan = (path[min(i+1, len(path)-1)][0]-path[max(i-1, 0)][0]).normalized()
        x = tan.cross(up).normalized() if i == 0 else (x - tan*x.dot(tan)).normalized(); y = tan.cross(x)
        rings.append([bm.verts.new(p+(x*math.cos(a)+y*math.sin(a))*r) for a in [j*math.tau/seg for j in range(seg)]])
    for A, B in zip(rings, rings[1:]):
        for j in range(seg): bm.faces.new((A[j], A[(j+1) % seg], B[(j+1) % seg], B[j]))
    bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def ring(c, R, r, sy=1, rot=None, seg=48, rs=12, sz=1):
    bm = bmesh.new(); g = []
    for i in range(seg):
        a = i*math.tau/seg
        g.append([bm.verts.new(((R+r*math.cos(b))*math.cos(a), (R+r*math.cos(b))*math.sin(a)*sy, r*math.sin(b)*sz)) for b in [k*math.tau/rs for k in range(rs)]])
    for i in range(seg):
        for k in range(rs): bm.faces.new((g[i][k], g[(i+1) % seg][k], g[(i+1) % seg][(k+1) % rs], g[i][(k+1) % rs]))
    bmesh.ops.transform(bm, matrix=Matrix.Translation(V(c)) @ (rot.to_4x4() if rot else Matrix()), verts=bm.verts); return bm
def join(parts):
    out = bmesh.new()
    for p in parts:
        me = bpy.data.meshes.new('t'); p.to_mesh(me); p.free(); out.from_mesh(me); bpy.data.meshes.remove(me)
    return out
def use(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def make(name, parts, m, voxel=0, smooth=0, tris=0, tuft=0, freq=9):
    """Join parts; voxel>0 melts them into one skin; tuft adds a soft fluffy surface."""
    o = obj(join(parts), name); use(o)
    if voxel:
        o.data.remesh_voxel_size = voxel; bpy.ops.object.voxel_remesh()
        if smooth:
            md = o.modifiers.new('s', 'SMOOTH'); md.factor = .5; md.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    if tuft:
        ns = [v.normal.copy() for v in o.data.vertices]
        for v, n in zip(o.data.vertices, ns):
            v.co += n*tuft*(abs(noise.noise(v.co*freq))*2 + .6*noise.noise(v.co*freq*2.3))
    n = sum(len(p.vertices)-2 for p in o.data.polygons)
    if tris and n > tris:
        md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris/n; bpy.ops.object.modifier_apply(modifier='d')
    o.data.materials.clear(); o.data.materials.append(M[m])
    for p in o.data.polygons: p.use_smooth = True
    return o
def pivot(name, at, parent=None):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e); e.location = V(at)-(W[parent] if parent else V()); e.parent = parent; W[e] = V(at); return e
W = {}
def hang(p, *objs):
    """Parent meshes built in world space to a pivot, keeping them where they are."""
    for o in objs:
        o.data.transform(Matrix.Translation(-W[p])); o.parent = p
    return objs
R = lambda x=0, y=0, z=0: (Matrix.Rotation(z, 3, 'Z') @ Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X'))


import numpy as np
RNG = np.random.default_rng(12)
def co_no(o):
    n = len(o.data.vertices); c = np.empty(n*3, 'f'); m = np.empty(n*3, 'f'); o.data.vertices.foreach_get('co', c); o.data.vertex_normals.foreach_get('vector', m); return c.reshape(-1, 3), m.reshape(-1, 3)
def push(o, fn):
    """Displace along the normal by fn(position); used for folds, wrinkles and dents."""
    c, n = co_no(o); d = np.array([fn(V(p)) for p in c.tolist()], 'f'); c = c+n*d[:, None]; o.data.vertices.foreach_set('co', c.ravel()); o.data.update(); return o
ridge = lambda p: 1-abs(noise.noise(p))*2
g = lambda p, c, r: math.exp(-((p-V(c)).length/r)**2)
def fuse(name, parts, m, voxel, smooth, tris, *fns):
    o = obj(join(parts), name); use(o); o.data.remesh_voxel_size = voxel; bpy.ops.object.voxel_remesh()
    md = o.modifiers.new('s', 'SMOOTH'); md.factor = .5; md.iterations = smooth; bpy.ops.object.modifier_apply(modifier='s')
    for f in fns: push(o, f)
    n = sum(len(p.vertices)-2 for p in o.data.polygons)
    if n > tris: md = o.modifiers.new('d', 'DECIMATE'); md.ratio = tris/n; bpy.ops.object.modifier_apply(modifier='d')
    o.data.materials.clear(); o.data.materials.append(M[m]); o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); return o
def strands(name, src, n, length, width, flow, m, seg=4, curl=.25, lift=.35, tint=(.78, 1.08), keep=lambda p, q: True):
    """Grow tapered hair ribbons all over a surface, combed along flow(position, normal)."""
    me = src.data; me.calc_loop_triangles(); T = np.array([t.vertices[:] for t in me.loop_triangles]); c, nn = co_no(src); a, b, d = c[T[:, 0]], c[T[:, 1]], c[T[:, 2]]
    ar = np.linalg.norm(np.cross(b-a, d-a), axis=1); idx = RNG.choice(len(T), n, p=ar/ar.sum()); u, w = RNG.random(n), RNG.random(n); k = u+w > 1; u[k], w[k] = 1-u[k], 1-w[k]
    P = a[idx]+(b-a)[idx]*u[:, None]+(d-a)[idx]*w[:, None]; Nn = nn[T[idx, 0]]*(1-u-w)[:, None]+nn[T[idx, 1]]*u[:, None]+nn[T[idx, 2]]*w[:, None]
    v, f, no, col = [], [], [], []
    for p, q in zip(P.tolist(), Nn.tolist()):
        p, q = V(p), V(q).normalized()
        if not keep(p, q): continue
        L = length(p) if callable(length) else length; L *= random.uniform(.7, 1.2); fl = V(flow(p, q)); fl = (fl-q*fl.dot(q)*.9); fl = fl.normalized() if fl.length > 1e-4 else q
        d = (fl*(1-lift)+q*lift).normalized(); clump = noise.noise_vector(p*22)*curl; ph = random.random()*6.28; tn = random.uniform(*tint); base = len(v); x = q.cross(d); x = x.normalized() if x.length > 1e-4 else V((1, 0, 0)); p = p-q*.002
        for i in range(seg+1):
            t = i/seg; wd = width*(1-t)**.6*(1 if i < seg else 0)+width*.06; one = i == seg; v += [tuple(p)] if one else [tuple(p-x*wd), tuple(p+x*wd)]; nv = (q*.85+d*.1+x*random.uniform(-.35, .35)).normalized(); no += [tuple(nv)]*(1 if one else 2); s = tn*(.52+.48*min(1, t*1.7+.12)); col += [(s, s, s*.985, 1)]*(1 if one else 2)
            d = (d*.8+fl*.32+clump*.5+x*math.sin(ph+t*7)*curl*.45-q*.12*t).normalized(); p = p+d*L/seg
        for i in range(seg): j = base+i*2; f.append((j, j+1, j+2) if i == seg-1 else (j, j+1, j+3, j+2))
    me2 = bpy.data.meshes.new(name); me2.from_pydata(v, [], f); me2.materials.append(M[m]); me2.polygons.foreach_set('use_smooth', [True]*len(f)); me2.update(); me2.normals_split_custom_set_from_vertices(no)
    a = me2.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); a.data.foreach_set('color', np.array(col, 'f').ravel()); o = bpy.data.objects.new(name, me2); S.collection.objects.link(o); o['strands'] = 1; return o
down = lambda p, q: (0, 0, -1)
FLUFF = dict(width=.0038, seg=2, curl=.9, lift=.62, m='fur')

# ------------------------------------------------------------------ Santa, about 1.85 m, faces -Y. Warm, round and smiling.
santa = pivot('santa', (0, 0, 0)); body = pivot('body', (0, 0, .94), santa); chest = pivot('chest', (0, .01, 1.06), body)
head = pivot('head', (0, .005, 1.52), chest); E = [(-.0345, -.0925, 1.7225), (.0345, -.0925, 1.7225)]; ER = .0158
def face(p):
    d = 0
    for e in E: d -= .0125*g(p, (e[0]*1.03, e[1]-.006, e[2]), .0205)
    for s in (-1, 1):
        d += .0055*g(p, (s*.047, -.098, 1.690), .021)                                   # apple cheeks, lifted
        d -= .0040*g(p, (s*.0275, -.112, 1.686), .0075)+.0045*g(p, (s*.036, -.106, 1.674), .008) # smile fold
        d -= .0011*max(0, ridge(V((p.x*26+s*p.z*8, 0, p.z*70)))-.2)*g(p, (s*.070, -.070, 1.722), .016)  # laughter lines
    return d+.0004*noise.noise(p*170)
skin = fuse('face', [ball((0, .004, 1.735), (.087, .100, .106)), ball((0, -.034, 1.690), (.078, .076, .085)), *[ball((s*.046, -.074, 1.688), (.035, .034, .031)) for s in (-1, 1)], ball((0, -.070, 1.762), (.060, .033, .022)),
  tube([(0, -.098, 1.742), (0, -.116, 1.720), (0, -.130, 1.704)], [.0095, .0125, .0185], 16), ball((0, -.134, 1.7015), (.0205, .0195, .0185)), *[ball((s*.0165, -.120, 1.697), (.0115, .0135, .0105)) for s in (-1, 1)],
  *[ball((s*.090, .014, 1.712), (.012, .021, .030), R(0, 0, s*.35)) for s in (-1, 1)], ball((0, -.070, 1.640), (.048, .040, .034)), tube([(0, .02, 1.64), (0, .015, 1.48)], [.064, .074])], 'skin', .0042, 3, 9000, face); skin['skin'] = 1
def lid(e, up, name):
    """Eyelid: a curved shell over the eyeball, cut so the eye smiles."""
    s = 1 if e[0] > 0 else -1; bm = bmesh.new(); rows = []; rim = []
    for i in range(19):
        a = math.radians(-82+164*i/18); u = i/18*2-1; arch = math.sqrt(max(0, 1-u*u)); edge = (math.radians(37)*arch+math.radians(3)*u*s) if up else (-math.radians(25)*arch+math.radians(3)*u*s); end = math.radians(88 if up else -80); row = []
        for k in range(8):
            el = edge+(end-edge)*k/7; r = ER+(.0021 if k else .0012)+.0012*math.sin(k/7*math.pi); row.append(bm.verts.new((e[0]+r*math.cos(el)*math.sin(a), e[1]+.0010-r*math.cos(el)*math.cos(a), e[2]+r*math.sin(el))))
        rows.append(row); r = ER+.0017; rim.append((e[0]+r*math.cos(edge)*math.sin(a), e[1]+.0010-r*math.cos(edge)*math.cos(a), e[2]+r*math.sin(edge)))
    for A, B in zip(rows, rows[1:]):
        for k in range(7): bm.faces.new((A[k], B[k], B[k+1], A[k+1]) if up else (A[k], A[k+1], B[k+1], B[k]))
    o = make(name, [bm], 'skin'); o['skin'] = 1; use(o); md = o.modifiers.new('t', 'SOLIDIFY'); md.thickness = .0022; md.offset = 0; bpy.ops.object.modifier_apply(modifier='t'); return o, make(name+'Lash', [tube(rim[1:-1], [.0009]+[.0015]*15+[.0009], 6, 2)] if up else [tube(rim[2:-2], [.0004]*15, 5, 1)], 'lash' if up else 'blush')
for i, e in enumerate(E):
    k = 'RL'[i]; ey = pivot('eye'+k, e, head); hang(ey, make('ball'+k, [ball(e, ER, seg=28)], 'eye'), make('iris'+k, [ball((e[0], e[1]-ER*.80, e[2]), (.0082, .0042, .0082), seg=24)], 'iris'), make('pupil'+k, [ball((e[0], e[1]-ER*.94, e[2]), (.0041, .0024, .0041), seg=16)], 'pupil'), make('glint'+k, [ball((e[0]+.0026, e[1]-ER*1.08, e[2]+.0030), .0013, seg=8)], 'glint'))
    up = pivot('lid'+k, e, head); hang(up, *lid(e, True, 'upper'+k)); hang(head, *lid(e, False, 'under'+k))
mouth = [make('mouth', [ball((0, -.0985, 1.6555), (.033, .0135, .0135))], 'mouth'), make('teeth', [tube([(-.024, -.1015, 1.6655), (0, -.110, 1.6615), (.024, -.1015, 1.6655)], [.003, .0046, .003], 10)], 'eye'),
  fuse('lip', [tube([(-.036, -.093, 1.667), (-.021, -.107, 1.6485), (0, -.1125, 1.6425), (.021, -.107, 1.6485), (.036, -.093, 1.667)], [.0025, .0058, .0072, .0058, .0025], 12)], 'lip', .0018, 2, 900)]
wire = [tube([(c[0]+.0242*math.cos(a), -.1195+.0008*math.cos(a)-.05*(abs(c[0]+.0242*math.cos(a))-.034)*-.35, 1.7185+.0232*math.sin(a)) for a in [k*math.tau/20 for k in range(21)]], [.00125]*21, 7, 2) for c in ((-.0355, 0), (.0355, 0))]
wire += [tube([(-.0125, -.1205, 1.7235), (0, -.1275, 1.7265), (.0125, -.1205, 1.7235)], [.00125]*3, 7, 5)]+[tube([(s*.0592, -.1175, 1.7215), (s*.083, -.085, 1.7265), (s*.0935, .012, 1.7300)], [.0011]*3, 7, 6) for s in (-1, 1)]
glasses = make('glasses', wire, 'wire')
bl = [ball((0, -.082, 1.610), (.062, .038, .034)), ball((0, -.115, 1.545), (.098, .062, .075)), ball((0, -.140, 1.455), (.092, .060, .090)), ball((0, -.160, 1.375), (.060, .046, .075))]
for s in (-1, 1): bl += [tube([(s*.086, .0, 1.715), (s*.092, -.028, 1.655), (s*.084, -.066, 1.600), (s*.068, -.105, 1.515), (s*.045, -.135, 1.42)], [.015, .030, .046, .056, .050])]
beard = fuse('beard', bl, 'under', .008, 5, 3000, lambda p: .009*max(0, ridge(V((p.x*20+math.sin(p.z*34)*.35, p.y*8, p.z*6)))-.25))
bflow = lambda p, q: (p.x*1.5*max(0, (p.z-1.52)*4)-p.x*4.5*max(0, 1.47-p.z)+.22*math.sin(p.z*60+p.x*30), -.18, -1)
openface = lambda p, q: not (p.y < -.05 and p.z > 1.639 and abs(p.x) < .050+(p.z-1.639)*.4)
ms = make('moustache', [tube([(s*.003, -.1310, 1.6815), (s*.026, -.1360, 1.6750), (s*.054, -.1190, 1.6640), (s*.078, -.0960, 1.6680), (s*.092, -.0780, 1.6800)], [.0085, .0130, .0112, .0068, .002], 14) for s in (-1, 1)], 'under', .0040, 2, 1300)
bw = make('brows', [tube([(s*.0165, -.1110, 1.7665), (s*.0365, -.1125, 1.7755), (s*.0640, -.0880, 1.7610)], [.0045, .0070, .0025], 10) for s in (-1, 1)], 'under', .0028, 1, 600)
hr = fuse('hairBase', [ball((s*.084, .012, 1.712), (.022, .050, .056)) for s in (-1, 1)]+[ball((0, .078, 1.680), (.082, .038, .085))], 'under', .008, 2, 900)
hang(head, skin, *mouth, glasses, beard, ms, bw, hr,
  strands('beardHair', beard, 6200, lambda p: .064+.036*(p.z < 1.5), .0021, bflow, 'hair', 4, .75, .24, (.86, 1.08), keep=openface),
  strands('chinHair', beard, 2100, .05, .0017, lambda p, q: (p.x*2+.5*math.sin(p.z*90), -.3, -1), 'hair', 4, 1.1, .42, (.9, 1.1), keep=lambda p, q: openface(p, q) and p.z < 1.62),
  strands('moustacheHair', ms, 1800, .034, .0013, lambda p, q: (1 if p.x > 0 else -1, .25*(abs(p.x) > .05), -.30+.95*(abs(p.x) > .062)), 'hair', 5, .28, .2, (.9, 1.1)),
  strands('browHair', bw, 620, .019, .0010, lambda p, q: (1 if p.x > 0 else -1, -.1, .45-.75*(abs(p.x) > .042)), 'hair', 3, .4, .42, (.9, 1.1)),
  strands('sideHair', hr, 1700, .06, .0017, lambda p, q: (p.x*2, .1, -1), 'hair', 5, .8, .2, (.86, 1.08)))
hat = fuse('hat', [tube([(0, .010, 1.785), (0, .022, 1.865), (.016, .050, 1.935), (.062, .080, 1.968), (.120, .090, 1.925), (.150, .088, 1.850), (.156, .082, 1.790)], [.116, .112, .088, .062, .047, .036, .024], 28)], 'coat', .008, 3, 3000, lambda p: .007*max(0, ridge(V((p.x*9, p.y*9, p.z*13)))-.35)+.008*max(0, ridge(V((p.x*4, p.y*4, p.z*24)))-.4)*(p.z > 1.84))
brim = make('brim', [ring((0, .008, 1.800), .110, .023, 1.02, R(-.12), seg=60)], 'under'); pom = make('pompom', [ball((.158, .082, 1.762), .026)], 'under')
hang(head, hat, brim, pom, strands('brimFur', brim, 2900, .024, flow=lambda p, q: (q.x*.2, q.y*.2, -.5), **FLUFF), strands('pomFur', pom, 900, .034, flow=lambda p, q: (.1, 0, -.3), width=.0028, seg=2, curl=.7, lift=.85, m='fur'))

# Body: the coat and the trousers are each one skin, so elbows, shoulders and knees bend instead of hinging.
# "Skin" meshes are weighted to these joints by the site when it loads. Arms are modelled 48 degrees out.
wool = lambda a, f: (lambda p: a*max(0, ridge(V((p.x*f, p.y*f, p.z*f*2.1)))-.35)+a*.35*noise.noise(p*f*3.1))
def folds(at, rad, amp, k=(6, 6, 34)): return lambda p: amp*math.exp(-((p-V(at)).length/rad)**2)*ridge(V((p.x*k[0], p.y*k[1], p.z*k[2])))
AA = math.radians(48); SH = lambda s, t: (s*(.216+t*math.sin(AA)), .012, 1.432-t*math.cos(AA))
coat = [ball((0, -.052, 1.145), (.280, .275, .235)), ball((0, -.012, 1.325), (.232, .185, .185)), tube([(-.17, .012, 1.445), (0, .018, 1.490), (.17, .012, 1.445)], [.090, .100, .090]), ball((0, .02, 1.02), (.245, .215, .11))]
for s in (-1, 1): coat += [tube([(s*.15, .010, 1.440), SH(s, .02), SH(s, .14), SH(s, .275), SH(s, .40), SH(s, .505)], [.095, .098, .088, .077, .073, .072], 18)]
coat = fuse('coatSkin', coat, 'coat', .0115, 6, 9000, wool(.007, 5), *[folds(SH(s, .275), .085, .009, (16, 16, 16)) for s in (-1, 1)], *[folds(SH(s, .03), .10, .006, (13, 13, 13)) for s in (-1, 1)], lambda p: .012*math.exp(-((p.z-1.045)/.03)**2)*(.6+.6*noise.noise(p*14)))
front = lambda z: -.052-.272*math.sqrt(max(.04, 1-((z-1.145)/.245)**2)) if z < 1.27 else -.262+(z-1.27)*.40
plk = make('placket', [tube([(0, front(z)+.008, z) for z in (1.44, 1.37, 1.30, 1.23, 1.16, 1.10, 1.07)], [.027]*7, 10)], 'under', .008, 1, 900)
col = make('collarBase', [ring((0, -.004, 1.500), .122, .050, .98, R(.16), seg=56)], 'under')
hang(chest, plk, col, strands('placketFur', plk, 1600, .024, flow=lambda p, q: (q.x*2, 0, -.6), **FLUFF), strands('collarFur', col, 2700, .042, flow=lambda p, q: (q.x, q.y, -.9), **FLUFF))
belt = make('belt', [ring((0, -.026, 1.035), .266, .010, .99, R(.05), 72, 10, 3.6)], 'belt')
buckle = make('buckle', [ring((0, -.302, 1.048), .054, .0085, 1, R(math.pi/2) @ R(0, 0, math.pi/4), 4, 10), tube([(-.004, -.308, 1.048), (.038, -.310, 1.048)], [.0048, .0042], 8)], 'brass'); buckle.data.polygons.foreach_set('use_smooth', [False]*len(buckle.data.polygons)); hang(body, belt, buckle)
bm = bmesh.new(); rows = []
for i in range(17):
    t = i/16; z = 1.045-.285*t; rr = .256+.052*t**.8
    rows.append([bm.verts.new(((rr+.014*t*math.sin(a*9+1.3*math.sin(a*2)))*math.cos(a), (rr*.98+.014*t*math.sin(a*9+1.3*math.sin(a*2)))*math.sin(a)-.022, z)) for a in [k*math.tau/112 for k in range(112)]])
for A, B in zip(rows, rows[1:]):
    for j in range(112): bm.faces.new((A[j], B[j], B[(j+1) % 112], A[(j+1) % 112]))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces); hem = make('hemSkin', [ring((0, -.022, .760), .308, .031, .98, seg=90)], 'under')
hang(santa, coat, make('skirtSkin', [bm], 'coat'), hem, strands('hemFurSkin', hem, 3400, .036, flow=down, **FLUFF),
  fuse('trouserSkin', [ball((0, .01, .945), (.205, .165, .10)), *[tube([(s*.100, .005, .95), (s*.112, -.004, .74), (s*.114, -.012, .51), (s*.114, .002, .36)], [.112, .098, .074, .068], 18) for s in (-1, 1)]], 'trouser', .0105, 4, 4200, wool(.007, 7), *[folds((s*.114, -.012, .51), .09, .008) for s in (-1, 1)]))
for side, s in (('L', 1), ('R', -1)):
    ax = s*.216; sh = pivot('arm'+side, (ax, .012, 1.432), chest); el = pivot('fore'+side, (ax, .012, 1.157), sh); ha = pivot('hand'+side, (ax, .012, .925), el)
    cu = make('cuff'+side, [ring((ax, .012, .935), .064, .025, 1, seg=40)], 'under')
    hang(el, cu, strands('cuffFur'+side, cu, 1500, .027, flow=down, **FLUFF))
    hang(ha, fuse('mitt'+side, [ball((ax, .010, .905), (.046, .044, .04)), ball((ax, .004, .845), (.034, .052, .055)), *[tube([(ax, .036-.026*i, .83), (ax-s*.006, .036-.027*i, .782), (ax-s*.018, .034-.026*i, .748)], [.0175, .0165, .0135], 12) for i in range(4)], tube([(ax-s*.006, -.030, .885), (ax-s*.018, -.062, .848), (ax-s*.024, -.066, .815)], [.021, .0185, .014], 12)], 'glove', .0052, 2, 2600, lambda p: .0012*noise.noise(p*90)))
    hx = s*.112; hp = pivot('leg'+side, (hx, 0, .92), body); kn = pivot('shin'+side, (hx, 0, .50), hp); fo = pivot('foot'+side, (hx, .01, .10), kn)
    bt = make('bootTrim'+side, [ring((s*.114, .005, .395), .071, .021, 1, seg=40)], 'under')
    hang(kn, bt, strands('bootFur'+side, bt, 1400, .026, flow=down, **FLUFF))
    hang(santa, fuse('bootSkin'+side, [tube([(s*.114, .005, .40), (s*.114, .014, .25), (s*.114, .018, .12)], [.073, .066, .058]), tube([(s*.114, .030, .078), (s*.117, -.060, .070), (s*.122, -.150, .058)], [.058, .056, .052]), ball((s*.123, -.165, .054), (.052, .060, .050)), ball((s*.115, .036, .052), (.052, .056, .05))], 'boot', .0085, 3, 3400, folds((s*.114, -.012, .13), .075, .007), lambda p: -.5*max(0, .012-p.z)))
    hang(fo, make('sole'+side, [ball((s*.119, -.066, .010), (.052, .150, .011))], 'hoof'))
# ------------------------------------------------------------------ Reindeer, 1.15 m at the shoulder
deer = pivot('deer', (0, 0, 0)); db = pivot('deerBody', (0, 0, .95), deer)
torso = fuse('barrel', [ball((0, -.36, .98), (.155, .2, .235)), ball((0, .0, .95), (.175, .36, .205)), ball((0, .38, 1.01), (.16, .19, .205)), ball((0, -.3, 1.12), (.085, .16, .09)), tube([(0, -.42, 1.06), (0, -.60, 1.2), (0, -.70, 1.36)], [.145, .105, .082]), *[ball((s*.085, -.36, .86), (.075, .11, .16)) for s in (-1, 1)], *[ball((s*.085, .4, .9), (.085, .15, .19)) for s in (-1, 1)]], 'hide', .016, 5, 3200, lambda p: .006*noise.noise(p*7)+.003*noise.noise(p*19))
mane = fuse('maneBase', [tube([(0, -.68, 1.27), (0, -.60, 1.08), (0, -.53, .92)], [.06, .085, .06])], 'mane', .014, 2, 700)
flank = lambda p, q: (0, 1, -.35)
hang(db, torso, mane, strands('coatHair', torso, 6000, .036, .0044, flank, 'hide', 2, .3, .12, (.8, 1.25)), strands('maneHair', mane, 1700, .12, .0032, lambda p, q: (p.x, .25, -1), 'mane', 4, .4, .2), strands('tailHair', make('tail', [ball((0, .565, 1.07), (.035, .035, .06))], 'mane'), 500, .06, .003, down, 'mane', 3, .4, .3),
  make('collar', [ring((0, -.50, 1.04), .165, .011, 1.28, R(-.75), sz=2.6)], 'strap'), make('girth', [ring((0, -.12, .955), .19, .008, 1.17, R(math.pi/2), sz=3.4)], 'strap'), make('trace', [tube([(s*.17, -.5, 1.0), (s*.2, -.1, .98), (s*.2, .55, .95)], [.009]*3, 8) for s in (-1, 1)], 'strap'),
  make('bells', [ball(p, .02, seg=14) for p in [(0, -.695, .90), (.08, -.672, .925), (-.08, -.672, .925), (.14, -.62, .99), (-.14, -.62, .99), (.196, -.12, .97), (-.196, -.12, .97)]], 'brass')); hang(db, bpy.data.objects['tail'])
dh = pivot('deerHead', (0, -.70, 1.38), db)
def antler(s):
    n = lambda *q: [(s*a, b, c) for a, b, c in q]
    return [tube(n((.045, -.70, 1.52), (.12, -.62, 1.66), (.24, -.54, 1.80), (.31, -.58, 1.97), (.27, -.68, 2.12)), [.019, .018, .0155, .012, .005], 12), tube(n((.07, -.68, 1.56), (.08, -.80, 1.63), (.085, -.90, 1.72), (.07, -.94, 1.79)), [.014, .012, .009, .004], 10), tube(n((.235, -.545, 1.795), (.25, -.42, 1.86), (.24, -.36, 1.95)), [.012, .009, .004], 9), tube(n((.31, -.575, 1.95), (.38, -.55, 2.04), (.385, -.57, 2.12)), [.010, .008, .004], 9), tube(n((.30, -.62, 2.03), (.33, -.71, 2.09), (.32, -.76, 2.16)), [.009, .007, .004], 9), tube(n((.14, -.61, 1.68), (.17, -.70, 1.74), (.17, -.74, 1.81)), [.010, .008, .004], 9)]
skull = fuse('skull', [ball((0, -.745, 1.455), (.072, .095, .085)), tube([(0, -.80, 1.45), (0, -.92, 1.385), (0, -1.0, 1.345)], [.068, .05, .046]), ball((0, -.82, 1.40), (.045, .08, .05)), *[ball((s*.055, -.80, 1.475), (.022, .03, .018)) for s in (-1, 1)]], 'hide', .008, 3, 3200, lambda p: -.012*(g(p, (.066, -.81, 1.458), .014)+g(p, (-.066, -.81, 1.458), .014))-.007*(g(p, (.026, -1.03, 1.352), .010)+g(p, (-.026, -1.03, 1.352), .010))+.0015*noise.noise(p*30))
muz = fuse('muzzle', [ball((0, -1.012, 1.335), (.049, .046, .042)), ball((0, -.985, 1.308), (.036, .05, .026))], 'pale', .007, 2, 900)
hang(dh, skull, muz, strands('headHair', skull, 1700, .02, .0018, lambda p, q: (0, 1, .1), 'hide', 2, .3, .15, (.75, 1.2), keep=lambda p, q: p.y > -.97),
  make('deerNose', [ball((0, -1.047, 1.352), (.034, .014, .021), seg=16)], 'pupil'), make('deerEyes', [ball((s*.062, -.812, 1.459), (.012, .016, .0155), seg=16) for s in (-1, 1)], 'pupil'),
  fuse('ears', [tube([(s*.06, -.69, 1.50), (s*.13, -.66, 1.53), (s*.19, -.64, 1.525)], [.014, .031, .006], 12) for s in (-1, 1)], 'hide', .006, 1, 700), fuse('antlers', antler(1)+antler(-1), 'antler', .0062, 1, 5200, lambda p: .0018*noise.noise(V((p.x*60, p.y*60, p.z*14)))),
  make('bridle', [ring((0, -.915, 1.385), .056, .005, 1.0, R(1.0), sz=2.2), ring((0, -.765, 1.43), .088, .005, 1.12, R(.35), sz=2.2)], 'strap'))
for n, x, y in (('FL', 1, -.40), ('FR', -1, -.40), ('BL', 1, .42), ('BR', -1, .42)):
    f = n[0] == 'F'; k = 0 if f else .09; ky = y-.015 if f else y+k
    up = pivot('deerLeg'+n, (x*.095, y, .86), db); lo = pivot('deerShin'+n, (x*.095, ky, .47), up)
    hang(up, fuse('dUp'+n, [tube([(x*.085, y, .88), (x*.095, y-.01 if f else y+.03, .66), (x*.095, ky, .47)], [.075 if f else .1, .05 if f else .062, .031], 14), ball((x*.095, ky, .47), .032)], 'hide', .010, 3, 900))
    hang(lo, fuse('dLo'+n, [tube([(x*.095, ky, .48), (x*.095, (ky+y)/2, .28), (x*.095, y, .11)], [.031, .021, .026], 12), ball((x*.095, y, .10), .028)], 'hide', .008, 2, 700), make('dHoof'+n, [tube([(x*.095+d, y+.0, .09), (x*.095+d*1.2, y-.04, .0)], [.02, .03], 10) for d in (-.014, .014)], 'hoof'))
# ------------------------------------------------------------------ Sleigh (1.9 long, faces -Y)
sleigh = pivot('sleigh', (0, 0, 0))
def spline(p, sub=10):
    P = [V((0, *q)) for q in p]; Q = [P[0]*2-P[1]]+P+[P[-1]*2-P[-2]]; out = []
    for i in range(len(P)-1):
        a, b, c, d = Q[i:i+4]
        out += [.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3) for t in [k/sub for k in range(sub)]]
    return out+[P[-1]]
top = spline([(-.98, .98), (-.86, 1.06), (-.74, .90), (-.56, .66), (-.24, .535), (.12, .60), (.42, .97), (.72, 1.25), (.92, 1.3)])
low = spline([(-.98, .98), (-.97, .74), (-.82, .5), (-.5, .37), (0, .34), (.45, .38), (.72, .6), (.86, .95), (.92, 1.3)])
def panel(x, t):
    bm = bmesh.new(); n = len(top)
    L = [low[round(i*(len(low)-1)/(n-1))] for i in range(n)]
    grid = [[[bm.verts.new((x+dx+(.10*math.sin(min(1, k/5)*math.pi*.5))*(1 if x > 0 else -1), *(L[i]*(1-k/5)+top[i]*(k/5))[1:])) for k in range(6)] for i in range(n)] for dx in (-t, t)]
    for g in grid:
        for i in range(n-1):
            for k in range(5):
                try: bm.faces.new((g[i][k], g[i+1][k], g[i+1][k+1], g[i][k+1]))
                except ValueError: pass
    for k in (0, 5):
        for i in range(n-1): bm.faces.new((grid[0][i][k], grid[0][i+1][k], grid[1][i+1][k], grid[1][i][k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0005); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
def shell(t=.02):
    bm = bmesh.new(); rows = []
    for i, p in enumerate(low):
        q = low[min(i+1, len(low)-1)]-low[max(i-1, 0)]; nrm = V((0, -q.z, q.y)).normalized()
        w = .39+.10*min(1, max(0, (p.z-.37)/.5))
        rows.append([bm.verts.new((x, *(p+nrm*o)[1:])) for x, o in ((-w, 0), (0, 0), (w, 0), (w, t*2), (0, t*2), (-w, t*2))])
    for A, B in zip(rows, rows[1:]):
        for j in range(6): bm.faces.new((A[j], A[(j+1) % 6], B[(j+1) % 6], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return bm
run = [(-1.22, .42), (-1.33, .30), (-1.25, .12), (-1.0, .035), (-.5, .03), (.4, .03), (.95, .03), (1.08, .06)]
curl = [(-1.22, .42), (-1.12, .43), (-1.10, .35), (-1.16, .32)]
gold = []
for s in (-1, 1):
    gold.append(tube([(s*.505, p.y, p.z) for p in top[::4]]+[(s*.505, .92, 1.3)], [.024]*(len(top[::4])+1), 10, 4))
    gold += [tube([(s*.36, *p) for p in run], [.024]*len(run), 10, 8), tube([(s*.36, *p) for p in curl], [.024, .022, .018, .012], 10, 6), ball((s*.505, -.98, .98), .045, seg=14), ball((s*.505, .93, 1.31), .045, seg=14)]
    gold += [tube([(s*.38, y, .4), (s*.37, y+.03, .2), (s*.36, y, .03)], [.022, .016, .022], 10, 5) for y in (-.6, 0, .55)]
    gold += [tube([(s*.492, -.74, .70), (s*.480, -.50, .49), (s*.470, -.10, .44), (s*.490, .30, .56), (s*.503, .56, .86)], [.009, .012, .012, .012, .009], 8, 6)]
gold.append(tube([(-.505, .92, 1.3), (.505, .92, 1.3)], [.024, .024], 10, 2)); gold.append(tube([(-.5, -.98, .98), (.5, -.98, .98)], [.024, .024], 10, 2))
hang(sleigh, make('hull', [panel(.40, .014), panel(-.40, .014), shell()], 'lacquer'), make('trim', gold, 'brass'),
  make('seat', [ball((0, .33, .62), (.43, .24, .1)), ball((0, .56, .86), (.43, .12, .26), R(-.45))], 'cushion', .025, 3, 1600))
for p in bpy.data.objects['hull'].data.polygons: p.use_smooth = p.area < .004 or True
use(bpy.data.objects['hull']); bpy.ops.object.shade_smooth_by_angle(angle=.7)

# Sack: its mouth cinched with rope
sack = pivot('sack', (0, 0, 0))
folds = [ball((0, 0, .28), (.3, .28, .28)), ball((.06, .02, .42), (.24, .22, .2)), ball((-.13, -.06, .2), (.2, .2, .19)), ball((.15, -.08, .2), (.18, .18, .18)), tube([(0, 0, .5), (.0, 0, .68), (.01, 0, .72)], [.16, .068, .07])]
folds += [tube([(math.cos(a)*.05, math.sin(a)*.05, .70), (math.cos(a)*.13, math.sin(a)*.13, .82)], [.035, .038], 8) for a in [k*math.tau/7 for k in range(7)]]
hang(sack, make('sackCloth', folds, 'sack', .016, 3, 3200, .006, 6), make('sackRope', [ring((0, 0, .70), .078, .016), ring((0, 0, .725), .076, .015)], 'rope'))


ROOTS = (santa, deer, sleigh, sack)
# ------------------------------------------------------------------ Soft contact shading, baked to vertex colours
def shade(root):
    bpy.context.view_layer.update(); kids = [o for o in root.children_recursive if o.type == 'MESH']; solid = [o for o in kids if not o.get('strands')]; vs, fs, off = [], [], 0
    for o in solid:
        mw = o.matrix_world; vs += [mw @ v.co for v in o.data.vertices]; fs += [[i+off for i in p.vertices] for p in o.data.polygons]; off += len(o.data.vertices)
    tree = BVHTree.FromPolygons(vs, fs); dirs = []
    for i in range(28):
        z = 1-(i+.5)/28; r = math.sqrt(1-z*z); a = i*2.39996; dirs.append(V((r*math.cos(a), r*math.sin(a), z)))
    for o in kids:
        mw = o.matrix_world; rot = mw.to_3x3()
        if o.get('strands'): continue
        col = o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); warm = o.get('skin')
        for v in o.data.vertices:
            n = (rot @ v.normal).normalized(); q = V((0, 0, 1)).rotation_difference(n); p = mw @ v.co + n*.006
            hit = sum(max(0, 1-(h[3]/.28)) for h in (tree.ray_cast(p, q @ d, .28) for d in dirs) if h[0] is not None)
            a = max(.25, 1-1.35*hit/28); a = max(.62, 1-.7*hit/28) if warm else max(.6, a) if o.name == 'coatSkin' else a; c = (a, a, a, 1)
            if warm: r = min(1, .85*g(p, (0, -.150, 1.701), .022)+1.0*g(p, (.052, -.104, 1.690), .030)+1.0*g(p, (-.052, -.104, 1.690), .030)); c = (a, a*(1-.42*r), a*(1-.40*r), 1)
            col.data[v.index].color = c
arms = [bpy.data.objects['armL'], bpy.data.objects['armR']]
for o, k in zip(arms, (-1, 1)): o.rotation_euler = (0, k*AA, 0)  # shade with the arms out, matching the coat
for r in ROOTS: shade(r)
for o in arms: o.rotation_euler = (0, 0, 0)

n = {r.name: sum(len(p.vertices)-2 for o in r.children_recursive if o.type == 'MESH' for p in o.data.polygons) for r in ROOTS}
print('triangles', n)
for o in bpy.data.objects:  # fabric and leather textures tile over simple box-projected UVs
    if o.type == 'MESH' and not o.get('strands'): use(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=.25, correct_aspect=False, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
out = sys.argv[-1]
bpy.ops.wm.save_as_mainfile(filepath=out.replace('.glb', '.blend'))
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_yup=True, export_apply=True, export_texcoords=True, export_animations=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
