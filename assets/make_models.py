import bpy, math, random, os
from mathutils import Vector
random.seed(47)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,rough=.55,metal=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;return m
red=mat('Mulled wine velvet',(.43,.028,.025),.75);red2=mat('Crimson enamel',(.58,.047,.036),.36);cream=mat('Ivory fleece',(.86,.9,.87),.86);snow=mat('Fresh snow',(.72,.85,.89),.78);gold=mat('Antique brass',(.66,.42,.15),.27,.7);black=mat('Coal leather',(.028,.024,.024),.6);skin=mat('Warm woodgrain skin',(.79,.46,.31),.66);brown=mat('Chestnut lacquer',(.36,.18,.075),.66);lightbrown=mat('Caramel suede',(.63,.38,.17),.7);green=[mat('Pine jade '+str(i),c,.9) for i,c in enumerate([(.023,.10,.077),(.035,.15,.102),(.047,.19,.12),(.052,.225,.143)])];wood=mat('Cinnamon bark',(.17,.077,.033),.9)
def empty(n): o=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(o);return o
def finish(o,n,m,p=None):
 o.name=n;o.data.materials.append(m)
 if p:o.parent=p
 for poly in getattr(o.data,'polygons',[]):poly.use_smooth=True
 return o
def ball(n,loc,scale,m,p=None,segments=20,rings=12):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.scale=scale;return finish(o,n,m,p)
def box(n,loc,scale,m,p=None,bev=.06):
 bpy.ops.mesh.primitive_cube_add(size=2,location=loc);o=bpy.context.object;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);v=o.modifiers.new('Rounded edges','BEVEL');v.width=bev;v.segments=3;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return finish(o,n,m,p)
def tube(n,pts,r,m,p=None):
 cu=bpy.data.curves.new(n,'CURVE');cu.dimensions='3D';cu.resolution_u=12;cu.bevel_depth=r;cu.bevel_resolution=3;s=cu.splines.new('POLY');s.points.add(len(pts)-1)
 for a,q in zip(s.points,pts):a.co=(*q,1)
 o=bpy.data.objects.new(n,cu);bpy.context.collection.objects.link(o);o.data.materials.append(m);o.parent=p;return o
def limb(n,a,b,r,m,p):
 a,b=Vector(a),Vector(b);d=b-a;c=(a+b)/2
 o=ball(n,c,(r,r,d.length/2+r*.38),m,p);o.rotation_mode='QUATERNION';o.rotation_quaternion=d.to_track_quat('Z','Y');return o
def cone(n,loc,r,h,m,p=None,rot=0):
 bpy.ops.mesh.primitive_cone_add(vertices=28,radius1=r,radius2=.025,depth=h,location=loc);o=bpy.context.object;o.rotation_euler[0]=rot;return finish(o,n,m,p)
def save(n):
 bpy.ops.export_scene.gltf(filepath=os.path.join(os.getcwd(),'assets',n+'.glb'),export_format='GLB',export_apply=True)
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Santa: soft carved toy proportions, frontal direction -Y (glTF +Z).
s=empty('Santa')
ball('Coat',(0,0,1.05),(.58,.43,.65),red,s);ball('Coat hem',(0,0,.57),(.59,.45,.14),cream,s)
ball('Head',(0,-.04,1.85),(.405,.37,.4),skin,s)
for x in (-.31,.31):ball('Ear',(x,-.025,1.84),(.105,.085,.125),skin,s)
# sculpted beard & cheeks
for x,z,r in [(-.25,1.66,.18),(.25,1.66,.18),(-.14,1.52,.20),(.14,1.52,.20),(0,1.42,.21),(0,1.65,.23)]:
 ball('Beard', (x,-.29,z),(r,.16,r*1.15),cream,s)
ball('Nose',(0,-.425,1.85),(.112,.105,.085),skin,s)
for x in (-.15,.15):
 ball('Eye',(x,-.354,1.94),(.041,.026,.05),black,s)
 ball('Catchlight',(x-.013,-.377,1.956),(.011,.007,.013),cream,s)
 b=ball('Brows',(x,-.35,2.035),(.102,.045,.025),cream,s);b.rotation_euler[1]=x*.6
 ball('Moustache',(x*.62,-.42,1.775),(.15,.068,.065),cream,s)
ball('Hat brim',(0,-.015,2.12),(.45,.40,.10),cream,s)
# curved tapered hat using stacked offset rings
vs=[];fs=[];rings=10;N=20
for j in range(rings):
 t=j/(rings-1);r=.39*(1-t)**.84+.015;cx=.40*t*t;cy=.1*t*t;z=2.13+.48*t-.14*t*t*t
 for k in range(N):
  a=k*2*math.pi/N;vs.append((cx+r*math.cos(a),cy+r*math.sin(a)*.89,z))
for j in range(rings-1):
 for k in range(N):a=j*N+k;b=j*N+(k+1)%N;fs.append((a,b,b+N,a+N))
me=bpy.data.meshes.new('Hat mesh');me.from_pydata(vs,[],fs);o=bpy.data.objects.new('Bent hat',me);bpy.context.collection.objects.link(o);finish(o,'Bent hat',red,s);ball('Pom',(0.415,.10,2.49),(.12,.12,.12),cream,s)
# belt and buckle
ball('Belt',(0,0,.92),(.586,.445,.125),black,s);box('Buckle',(0,-.448,.95),(.13,.035,.11),gold,s,.025);box('Buckle inset',(0,-.482,.95),(.075,.015,.065),black,s,.014)
for x in [-1,1]:
 limb('Sleeve',(x*.43,0,1.38),(x*.67,-.19,1.05),.155,red,s);ball('Cuff',(x*.67,-.19,1.05),(.132,.115,.105),cream,s);ball('Mitten',(x*.7,-.27,1.02),(.13,.10,.12),red2,s)
 limb('Trouser',(x*.24,0,.54),(x*.3,-.32,.29),.19,red,s);ball('Boot',(x*.30,-.37,.16),(.19,.24,.16),black,s)
save('santa')
# Reindeer model, nose pointing x-positive
r=empty('Reindeer');ball('Body',(0,0,.77),(.48,.225,.26),brown,r);limb('Neck',(.3,0,.85),(.47,0,1.25),.15,brown,r);ball('Head',(.58,0,1.27),(.23,.16,.18),lightbrown,r);ball('Muzzle',(.76,0,1.23),(.15,.12,.11),lightbrown,r);ball('Nose',(.87,0,1.25),(.086,.085,.082),red2,r)
for y in (-.12,.12):
 ball('Eye',(.63,y,1.33),(.042,.038,.048),black,r);o=ball('Ear',(.45,y*1.5,1.43),(.12,.07,.09),brown,r)
 for x in (-.29,.27):
  limb('Leg',(x,y,.65),(x-.04,y,.19),.067,brown,r);ball('Hoof',(x-.04,y,.11),(.095,.085,.09),black,r)
 tube('Antler',[(.45,y,1.40),(.39,y*1.7,1.63),(.24,y*2.1,1.80)],.035,gold,r);tube('Antler tine',[(.39,y*1.7,1.63),(.51,y*1.9,1.77)],.025,gold,r)
ball('Tail',(-.49,0,.83),(.12,.115,.13),cream,r)
save('reindeer')
# Sleigh: carved red runners with curved gold piping.
sl=empty('Sleigh')
box('Sleigh seat',(-.38,0,.55),(.72,.48,.16),red2,sl,.135);box('Velvet cushion',(-.35,0,.75),(.56,.4,.12),red,sl,.085)
for zside in (-.48,.48):
 pts=[(-1.12,zside,.20),(-.92,zside,.10),(.75,zside,.10),(1.04,zside,.18),(1.20,zside,.38),(1.16,zside,.52)]
 tube('Curled runner',pts,.062,gold,sl);tube('Gilded rim',[(-1.08,zside,.74),(-.65,zside,.61),(.52,zside,.63),(.83,zside,.85)],.044,gold,sl)
 for x in (-.66,.53):limb('Brass support',(x,zside,.12),(x,zside,.45),.047,gold,sl)
 ball('Side panel',(-.24,zside,.55),(.8,.07,.21),red2,sl)
box('Sleigh back',(-1.03,0,.84),(.15,.48,.38),red2,sl,.1)
ball('Present sack',(-.79,.0,1.12),(.35,.31,.47),cream,sl);ball('Sack tie',(-.79,0,1.53),(.19,.15,.08),gold,sl)
save('sleigh')
# Fir: dense concentric tiers of drooping, sculptural boughs, snow caps.
tree=empty('Fir');cone('Trunk',(0,0,.50),.22,1,wood,tree)
for tier in range(10):
 z=.66+tier*.355;r=1.43*(1-tier/11)**1.06; n=12 if tier<6 else 8
 cone('Dense interior',(0,0,z+.16),r*.8,.75,green[tier%4],tree)
 for k in range(n):
  a=k*2*math.pi/n+tier*.59;rd=r*(.85+random.random()*.15); x,y=math.cos(a),math.sin(a)
  b=ball('Layered bough',(x*rd*.63,y*rd*.63,z),(.27,rd*.61,.20),green[(tier+k)%4],tree,16,8);b.rotation_euler[2]=a-math.pi/2;b.rotation_euler[0]=-.18
  if k%3!=1:
   q=ball('Powder cap',(x*rd*.71,y*rd*.71,z+.13),(.14,rd*.37,.075),snow,tree,14,8);q.rotation_euler[2]=a-math.pi/2
cone('Fir tip',(0,0,4.19),.23,.94,green[3],tree)
save('fir')
print('Santa models created.')
