"""Models a snowy spruce bough needle by needle, renders it as texture cards, then grows whole trees and a log cabin from it.
python3 foliage.py outdir [bough|trees|cabin]"""
import bpy, bmesh, sys, math, random, os
import numpy as np
from mathutils import Vector as V, Matrix, Euler, noise
OUT, WHAT = sys.argv[-2], sys.argv[-1]; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; rng = np.random.default_rng(7); random.seed(7)
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.film_transparent = True; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'

def shader(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; build(nt, nt.nodes['Principled BSDF']); return m
def lin(h): return tuple((x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4) for x in (int(h[i:i+2], 16)/255 for i in (1, 3, 5)))+(1,)
def b_needle(nt, b):
    b.inputs['Roughness'].default_value = .42; at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'c'; nt.links.new(at.outputs[0], b.inputs['Base Color']); b.inputs['Subsurface Weight'].default_value = 0
NEEDLE = shader('needle', b_needle)
def plain(h, r):
    def f(nt, b): b.inputs['Base Color'].default_value = lin(h); b.inputs['Roughness'].default_value = r
    return f
BARK = shader('bark', plain('#4a3524', .95))
def b_snow(nt, b):
    b.inputs['Base Color'].default_value = (.86, .9, .95, 1); b.inputs['Roughness'].default_value = .55
    b.inputs['Subsurface Weight'].default_value = .35; b.inputs['Subsurface Radius'].default_value = (.02, .03, .04)
    n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 160; n.inputs['Detail'].default_value = 6; u = nt.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .35; u.inputs['Distance'].default_value = .004; nt.links.new(n.outputs[0], u.inputs['Height']); nt.links.new(u.outputs[0], b.inputs['Normal'])
SNOW = shader('snow', b_snow)
def mesh(name, v, f, mat, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.materials.append(mat)
    if col is not None: a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.asarray(col, 'f').ravel())
    me.update(); return me
def add(me, coll=None): o = bpy.data.objects.new(me.name, me); (coll or S.collection).objects.link(o); return o

def twigs():
    """Flat spruce spray: main axis along +Y, side shoots, and shoots on those."""
    T = []; sag = lambda y: -.16*y*y
    P = lambda t: V((.02*math.sin(t*5), t, sag(t))); T.append(([P(i/20) for i in range(21)], .009))
    y = .07; side = 1
    while y < .97:
        L = (.40*(1-y)**.72+.06)*random.uniform(.82, 1.1)*(min(1, y/.22)*.45+.55); a = math.radians(random.uniform(46, 58)); base = P(y); pts = []
        for i in range(9):
            u = i/8*L; pts.append(base+V((side*math.sin(a-u*.5)*u, math.cos(a-u*.5)*u, -.35*u*u+random.uniform(-.004, .004))))
        T.append((pts, .0045))
        if L > .13:
            d = .05; s2 = 1
            while d < L*.88:
                l2 = (L-d)*random.uniform(.42, .58)+.022; q = pts[min(8, int(d/L*8))]; ax = (pts[-1]-pts[0]).normalized(); perp = V((-ax.y, ax.x, 0))*s2; dr = (ax*.72+perp*.7).normalized()
                T.append(([q+dr*(l2*k/4)+V((0, 0, -.2*(l2*k/4)**2)) for k in range(5)], .0028)); d += random.uniform(.034, .05); s2 *= -1
        y += random.uniform(.022, .034); side *= -1
    return T
def bough():
    T = twigs(); v, f, c, sv, sf = [], [], [], [], []
    cold, warm, tipc = np.array(lin('#183a2c')[:3]), np.array(lin('#37633f')[:3]), np.array(lin('#6d9358')[:3])
    for pts, r in T:
        n = len(v)  # little bark tube, square section
        L = sum((b-a).length for a, b in zip(pts, pts[1:]))
        base = len(sv)
        for i, p in enumerate(pts):
            for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1)): sv.append(tuple(p+V((dx*r*(1-.6*i/len(pts)), 0, dz*r*(1-.6*i/len(pts))))))
        for i in range(len(pts)-1):
            for j in range(4): sf.append((base+i*4+j, base+i*4+(j+1) % 4, base+i*4+4+(j+1) % 4, base+i*4+4+j))
        for k in range(int(L*1150)+10):
            u = (k+random.random())/(L*1150+10); w = u*(len(pts)-1); i = min(len(pts)-2, int(w)); p = pts[i].lerp(pts[i+1], w-i); ax = (pts[i+1]-pts[i]).normalized()
            x = ax.cross(V((0, 0, 1))).normalized(); z = x.cross(ax); a = random.uniform(0, math.tau); rad = x*math.cos(a)*1.15+z*(math.sin(a)*.8+.18); ln = random.uniform(.017, .027)*(1 if u < .9 else .85)
            d = (ax*random.uniform(.55, .95)+rad).normalized(); sd = d.cross(V((random.random()-.5, random.random()-.5, 1))).normalized()*.00115; tip = p+d*ln; m = p+d*ln*.55
            b = len(v); v += [tuple(p-sd*.7), tuple(p+sd*.7), tuple(m+sd), tuple(tip), tuple(m-sd)]; f.append((b, b+1, b+2, b+3, b+4))
            t = random.random(); col = cold*(1-t)+warm*t; col = col*(1-max(0, u-.72)/.28*.55)+tipc*(max(0, u-.72)/.28*.55); col = col*random.uniform(.7, 1.25)
            c += [(*col*.6, 1)]*2+[(*col, 1)]*3
    snowy = []
    for pts, r in T:
        L = sum((b-a).length for a, b in zip(pts, pts[1:])); k = 0
        while k < L:
            w = k/L*(len(pts)-1); i = min(len(pts)-2, int(w)); p = pts[i].lerp(pts[i+1], w-i)
            q = noise.noise(p*6.5)+.55*noise.noise(p*19)-.10
            if q > 0: rr = min(.026, .007+.032*q); snowy.append((p+V((0, 0, .008+rr*.25)), rr))
            k += .011
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1); bm.verts.ensure_lookup_table()
    bv = np.array([v.co[:] for v in bm.verts]); bf = np.array([[v.index for v in f.verts] for f in bm.faces]); bm.free(); n = len(snowy)
    C0 = np.array([p[:] for p, _ in snowy]); R0 = np.array([r for _, r in snowy]); allv = (bv[None]*(R0[:, None, None]*np.array([1.05, 1.05, .62]))+C0[:, None]).reshape(-1, 3); allf = (bf[None]+(np.arange(n)*len(bv))[:, None, None]).reshape(-1, 3)
    me = mesh('snow', allv.tolist(), allf.tolist(), SNOW); o = add(me); bpy.context.view_layer.objects.active = o; o.select_set(True); print('snow blobs', n, flush=True)
    me.remesh_voxel_size = .006; bpy.ops.object.voxel_remesh(); md = o.modifiers.new('s', 'SMOOTH'); md.iterations = 3; bpy.ops.object.modifier_apply(modifier='s')
    n = len(o.data.vertices); co = np.empty(n*3, 'f'); no = np.empty(n*3, 'f'); o.data.vertices.foreach_get('co', co); o.data.vertex_normals.foreach_get('vector', no); co = co.reshape(-1, 3); no = no.reshape(-1, 3)
    co += no*np.array([.0035*noise.noise(V(q)*70)+.0015*noise.noise(V(q)*190) for q in co.tolist()], 'f')[:, None]; o.data.vertices.foreach_set('co', co.ravel()); o.data.update(); print('snow verts', n, flush=True)
    o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons)); o.data.materials.clear(); o.data.materials.append(SNOW)
    return mesh('needles', v, f, NEEDLE, c), mesh('stems', sv, sf, BARK), o
def world(top, k, sun=None, size=.2):
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*top, 1); w.node_tree.nodes['Background'].inputs[1].default_value = k
    for rot, e, c in (sun or []): l = bpy.data.lights.new('sun', 'SUN'); l.energy = e; l.angle = size; l.color = c; o = bpy.data.objects.new('sun', l); o.rotation_euler = [math.radians(a) for a in rot]; S.collection.objects.link(o)
def ortho(loc, rot, scale, w, h):
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('c', c); o.location = loc; o.rotation_euler = rot; S.collection.objects.link(o); S.camera = o; S.render.resolution_x = w; S.render.resolution_y = h; S.render.resolution_percentage = 100
def render(path, samples, denoise=True):
    S.cycles.samples = samples; S.cycles.use_denoising = denoise; S.render.filepath = path; bpy.ops.render.render(write_still=True); print('rendered', path, flush=True)

needles, stems, snowO = bough(); objs = [add(needles), add(stems)]
if WHAT == 'bough':
    # Soft even light from above: shading between needles is kept, direction is left to the site.
    world((.9, .95, 1), .62, [((28, -24, 0), 1.0, (1, 1, 1))], .35); ortho((0, .52, 3), (0, 0, 0), 1.1, 768, 1024)
    snowO.hide_render = True; render(OUT+'/bough_bare.png', 48, False); snowO.hide_render = False; render(OUT+'/bough_snow.png', 64, False)
    N = bpy.data.materials.new('n'); N.use_nodes = True; nt = N.node_tree; nt.nodes.clear(); g = nt.nodes.new('ShaderNodeNewGeometry'); m = nt.nodes.new('ShaderNodeVectorMath'); m.operation = 'MULTIPLY_ADD'; m.inputs[1].default_value = m.inputs[2].default_value = (.5, .5, .5); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(g.outputs['Normal'], m.inputs[0]); nt.links.new(m.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); S.view_layers[0].material_override = N; S.view_settings.view_transform = 'Raw'; render(OUT+'/bough_normal.png', 12, False)
if WHAT == 'trees':
    coll = bpy.data.collections.new('B'); [S.collection.objects.unlink(o) for o in objs+[snowO]]; [coll.objects.link(o) for o in objs+[snowO]]
    # Moon from upper left, faint sky fill: lit once here because these stand far away.
    world((.13, .24, .44), .5, [((58, 0, -38), 1.7, (.62, .80, 1))], .06); ortho((0, -40, 5.05), (math.pi/2, 0, 0), 10.6, 576, 1024)
    for n in range(3):
        kids = []; H = 9.6; r0 = 2.15+.25*n; t = .55
        trunk = mesh('trunk', [(.15*math.cos(a)*(1-z*.97), .15*math.sin(a)*(1-z*.97), z*H) for z in (0, 1) for a in [k*math.tau/10 for k in range(10)]], [(k, (k+1) % 10, 10+(k+1) % 10, 10+k) for k in range(10)], BARK); kids.append(add(trunk))
        while t < H-.1:
            R = (r0*(1-(t-.5)/(H-.5))**.88+.12)*random.uniform(.84, 1.12); up = max(0, t/H-.45)/.55; cnt = max(6, int(R*6.6+up*3)); ph = random.random()*7
            for k in range(cnt):
                a = ph+k*math.tau/cnt+random.uniform(-.25, .25); ln = max(.24, R*random.uniform(.8, 1.12)*(1+up*.25)); e = bpy.data.objects.new('i', None); e.instance_type = 'COLLECTION'; e.instance_collection = coll; tilt = -.42+.95*(t/H)**1.3+random.uniform(-.14, .14); e.location = (0, 0, t); e.rotation_euler = Euler((tilt, random.uniform(-.2, .2), a), 'XYZ'); e.scale = (ln*1.05, ln, ln); S.collection.objects.link(e); kids.append(e)
            t += .075+.19*(1-t/H)
        render(f'{OUT}/fir{n}.png', 40)
        for o in kids: bpy.data.objects.remove(o)
if WHAT == 'cabin':
    [bpy.data.objects.remove(o) for o in objs+[snowO]]
    def b_wood(nt, b):
        t = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.2, 14, 14); n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3; n.inputs['Detail'].default_value = 9; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = lin('#1f130c'); r.color_ramp.elements[1].color = lin('#6d4527'); r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .72
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .6; bp.inputs['Distance'].default_value = .02
        for a, c in ((t.outputs['Object'], mp.inputs[0]), (mp.outputs[0], n.inputs[0]), (n.outputs[0], r.inputs[0]), (r.outputs[0], b.inputs['Base Color']), (n.outputs[0], bp.inputs['Height']), (bp.outputs[0], b.inputs['Normal'])): nt.links.new(a, c)
        b.inputs['Roughness'].default_value = .85
    WOOD = shader('wood', b_wood); LOGS = WOOD.copy(); [setattr(n.inputs['Scale'], 'default_value', (13, 13, 1.1)) for n in LOGS.node_tree.nodes if n.bl_idname == 'ShaderNodeMapping']; GLOW = shader('glow', lambda nt, b: (setattr(b.inputs['Emission Color'], 'default_value', lin('#ff9a36')), setattr(b.inputs['Emission Strength'], 'default_value', 1.35))); DOOR = shader('door', plain('#6e1d14', .5)); STONE = shader('stone', plain('#5d5a55', .95)); DARK = shader('frame', plain('#2a1a10', .8))
    def put(op, mat, **k): op(**k); o = bpy.context.object; o.data.materials.append(mat); return o
    C, Q = bpy.ops.mesh.primitive_cylinder_add, bpy.ops.mesh.primitive_cube_add; W, Dp, h = 3.0, 2.3, 2.1; r = .13
    for i in range(9):
        z = r+i*.236
        for y in (-Dp, Dp): o = put(C, LOGS, radius=r*random.uniform(.95, 1.05), depth=2*W+.5, location=(0, y, z), rotation=(0, math.pi/2, 0), vertices=20); bpy.ops.object.shade_smooth()
        for x in (-W, W): o = put(C, LOGS, radius=r*random.uniform(.95, 1.05), depth=2*Dp+.5, location=(x, 0, z+.118), rotation=(math.pi/2, 0, 0), vertices=20); bpy.ops.object.shade_smooth()
    gable = lambda y: mesh('g', [(-W, y, h), (W, y, h), (0, y, h+2.0), (-W, y+.1, h), (W, y+.1, h), (0, y+.1, h+2.0)], [(0, 1, 2), (5, 4, 3), (0, 2, 5, 3), (1, 4, 5, 2)], WOOD); add(gable(-Dp)); add(gable(Dp-.1))
    pitch = math.atan2(2.0, W)
    for s in (-1, 1):
        o = put(Q, DARK, size=1, location=(s*1.62, 0, h+.98), rotation=(0, s*pitch, 0)); o.scale = (4.25, 2*Dp+1.1, .1)
        o = put(bpy.ops.mesh.primitive_grid_add, SNOW, x_subdivisions=110, y_subdivisions=120, size=1, location=(0, 0, 0)); bm = bmesh.new(); bm.from_mesh(o.data)
        for v in bm.verts: u, w = v.co.x, v.co.y; e = min(1, (.5-abs(u))*11, (.5-abs(w))*14); e = math.sqrt(max(0, 1-(1-max(0, e))**2)); v.co = V((u*4.45, w*(2*Dp+1.3)+.08*noise.noise(V((u*7, s, 0))), e*(.34+.07*noise.noise(V((u*4, w*5, s))))+(-.05 if e == 0 else 0)))
        bm.to_mesh(o.data); bm.free(); bpy.ops.object.shade_smooth(); o.rotation_euler = (0, s*pitch, 0); o.location = (s*1.66, 0, h+1.05)
    o = put(C, SNOW, radius=.2, depth=2*Dp+1.15, location=(0, 0, h+2.16), rotation=(math.pi/2, 0, 0), vertices=28); o.scale = (1.7, .8, 1); bpy.ops.object.shade_smooth()
    for x in (-1.75, 1.75):
        put(Q, GLOW, size=1, location=(x, -Dp-.15, 1.2)).scale = (.92, .06, .92)
        for dx, dz, sx, sz in ((0, .5, 1.16, .1), (0, -.5, 1.24, .12), (-.5, 0, .1, 1), (.5, 0, .1, 1), (0, 0, .05, .92), (0, 0, .92, .05)): put(Q, DARK, size=1, location=(x+dx, -Dp-.2, 1.2+dz)).scale = (sx, .1, sz)
        o = put(bpy.ops.mesh.primitive_uv_sphere_add, SNOW, radius=1, location=(x, -Dp-.26, .76)); o.scale = (.62, .12, .07)
    put(Q, GLOW, size=1, location=(0, -Dp-.02, 3.0)).scale = (.5, .06, .5)
    for dx, dz, sx, sz in ((0, .29, .66, .08), (0, -.29, .7, .09), (-.29, 0, .08, .56), (.29, 0, .08, .56), (0, 0, .04, .5), (0, 0, .5, .04)): put(Q, DARK, size=1, location=(dx, -Dp-.07, 3.0+dz)).scale = (sx, .1, sz)
    put(Q, DOOR, size=1, location=(0, -Dp-.13, .85)).scale = (.95, .1, 1.7)
    for dx, sx, sz, z in ((-.53, .12, 1.8, .9), (.53, .12, 1.8, .9), (0, 1.18, .14, 1.78)): put(Q, DARK, size=1, location=(dx, -Dp-.18, z)).scale = (sx, .12, sz)
    bpy.ops.mesh.primitive_torus_add(major_radius=.24, minor_radius=.075, location=(0, -Dp-.24, 1.2), rotation=(math.pi/2, 0, 0)); bpy.context.object.data.materials.append(shader('wreath', plain('#23482f', .9)))
    put(Q, STONE, size=1, location=(1.7, .5, h+1.9)).scale = (.62, .62, 1.9); o = put(bpy.ops.mesh.primitive_uv_sphere_add, SNOW, radius=1, location=(1.7, .5, h+2.86)); o.scale = (.42, .42, .13)
    for x, e in ((-1.75, 38), (1.75, 38), (0, 18)): l = bpy.data.lights.new('w', 'POINT'); l.energy = e; l.color = (1, .62, .28); l.shadow_soft_size = .2; o = bpy.data.objects.new('w', l); o.location = (x, -Dp-1.0, 1.5); S.collection.objects.link(o)
    world((.13, .24, .44), .42, [((52, 0, -48), 1.35, (.62, .80, 1))], .06); c = bpy.data.cameras.new('c'); c.lens = 60; o = bpy.data.objects.new('c', c); o.location = (-7.2, -17.5, 2.9); o.rotation_euler = (V((0, 0, 2.05))-o.location).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); S.camera = o; S.render.resolution_x, S.render.resolution_y = 768, 512; render(OUT+'/cabin.png', 64)

if WHAT == 'mountain':
    [bpy.data.objects.remove(o) for o in objs+[snowO]]
    NX, NY = 620, 330; xs = np.linspace(-30, 30, NX); ys = np.linspace(-9, 14, NY); vs = []
    peaks = [(-13, 5, 5.6, 9), (2.5, 6, 7.8, 9.5), (-4, 3, 4.6, 6), (15, 5, 6.0, 9), (26, 7, 5.4, 8), (-26, 7, 5.6, 8), (9, 2, 3.6, 7), (-20, 1, 3.2, 7), (20, 1, 3.0, 7)]
    for y in ys:
        for x in xs:
            env = sum((h*math.exp(-1.9*math.hypot((x-px)/w, (y-py)/w)**1.35))**3 for px, py, h, w in peaks)**(1/3); p = V((x*.16, y*.16, 0)); rid = 0; amp = 1; f = 1
            for _ in range(6): rid += amp*(1-abs(noise.noise(p*f*1.7+V((3.1, 1.7, f)))*2)); amp *= .5; f *= 2.1
            vs.append((x, y, env*(.62+.27*rid)+.4*rid-.6))
    fs = [(j*NX+i, j*NX+i+1, j*NX+NX+i+1, j*NX+NX+i) for j in range(NY-1) for i in range(NX-1)]
    def b_rock(nt, b):
        g = nt.nodes.new('ShaderNodeNewGeometry'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 10; ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; ad.inputs[1].default_value = .55; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .74; r.color_ramp.elements[1].position = .92; r.color_ramp.elements[0].color = (.035, .05, .06, 1); r.color_ramp.elements[1].color = (.75, .82, .9, 1)
        nt.links.new(g.outputs['Normal'], sp.inputs[0]); nt.links.new(nz.outputs[0], ad.inputs[0]); nt.links.new(sp.outputs[2], ad.inputs[2]); nt.links.new(ad.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .9
    o = add(mesh('mtn', vs, fs, shader('rock', b_rock))); o.data.polygons.foreach_set('use_smooth', [True]*len(o.data.polygons))
    world((.13, .24, .44), .5, [((60, 0, -52), 1.9, (.62, .80, 1))], .04); ortho((0, -60, 5.6), (math.radians(88), 0, 0), 54, 2048, 512); render(OUT+'/mountain.png', 40)
