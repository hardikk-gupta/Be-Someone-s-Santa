import bpy, math, random, os, sys
from mathutils import Vector
from math import sin,cos,pi
random.seed(241225)
OUT=os.path.dirname(os.path.abspath(__file__))
def reset():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,rough=.66,metal=0,coat=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if p.inputs.get('Coat Weight'):p.inputs['Coat Weight'].default_value=coat
 return m
pine=[mat('Fir needles '+str(i),c,.8) for i,c in enumerate([(.007,.033,.019),(.012,.055,.026),(.018,.074,.037),(.027,.095,.044),(.034,.13,.066)])]
snow=[mat('Fresh powder shadow',(.58,.68,.75),.89),mat('Fresh powder',(.86,.91,.95),.9),mat('Soft packed snow',(.71,.80,.87),.80)]
bark=[mat('Dark outer bark',(.067,.034,.019),.95),mat('Cinnamon bark highlight',(.13,.062,.028),.88)]
red=mat('Burgundy wool',(.27,.014,.025),.91)
redlight=mat('Wine-red wool ridges',(.36,.019,.029),.93)
reddeep=mat('Wool seam shadows',(.147,.008,.016),.92)
fur=mat('Natural warm ivory fur',(.83,.78,.66),.92)
furshade=mat('Silver shadow fleece',(.58,.57,.51),.96)
furwhite=mat('Cream hair highlights',(.91,.87,.77),.95)
skin=mat('Weathered rosy skin',(.61,.32,.23),.61)
skinshadow=mat('Rosy skin shadows',(.46,.20,.14),.68)
skinlight=mat('Warm cheek skin',(.71,.34,.24),.67)
hair=mat('Silver white hair',(.69,.68,.61),.85)
hairshade=mat('Silver beard shadows',(.46,.45,.41),.86)
black=mat('Scuffed black leather',(.035,.026,.022),.73)
blacksoft=mat('Worn black leather ridges',(.055,.042,.031),.69)
sole=mat('Rubber soles',(.018,.016,.014),.88)
gold=mat('Aged engraved brass',(.49,.31,.09),.30,.8)
whites=mat('Eye whites',(.64,.58,.49),.38)
irises=mat('Hazel charcoal eyes',(.034,.049,.036),.32,.0,.24)
brown=mat('Chestnut animal fur',(.17,.087,.045),.90)
browndark=mat('Dark brown fur marking',(.075,.052,.039),.9)
lightbrown=mat('Warm neck fur',(.32,.24,.15),.92)
antler=mat('Natural antler bone',(.38,.31,.20),.71)
woodred=mat('Crimson stained wood',(.28,.025,.028),.50,.05,.30)
wooddark=mat('Dark stained wood',(.12,.024,.018),.65)
woodgrain=mat('Wood highlight',(.39,.042,.035),.60)
def empty(n,location=(0,0,0),parent=None):
 o=bpy.data.objects.new(n,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=location;return o
def finish(o,n,m,p=None,smooth=True):
 o.name=n;o.data.materials.append(m)
 if p:o.parent=p
 if smooth:
  for poly in getattr(o.data,'polygons',[]):poly.use_smooth=True
 return o
def ball(n,loc,scale,m,p=None,segments=26,rings=16):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.scale=scale;return finish(o,n,m,p)
def box(n,loc,scale,m,p=None,bev=.03):
 bpy.ops.mesh.primitive_cube_add(size=2,location=loc);o=bpy.context.object;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);v=o.modifiers.new('Rounded edges','BEVEL');v.width=bev;v.segments=2;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return finish(o,n,m,p)
class Batch:
 def __init__(self,name,materials,parent=None):
  self.name=name;self.mats=materials;self.parent=parent;self.v=[];self.f=[];self.m=[]
 def face(self,points,mi=0):
  n=len(self.v);self.v.extend(tuple(p) for p in points);self.f.append(tuple(range(n,n+len(points))));self.m.append(mi)
 def verts_faces(self,verts,faces,mi=0):
  k=len(self.v);self.v.extend(tuple(p) for p in verts);self.f.extend(tuple(k+x for x in f) for f in faces);self.m.extend([mi]*len(faces))
 def taper(self,points,radii,mi=0,n=5):
  points=[Vector(p) for p in points];vs=[];fs=[]
  for i,(p,r) in enumerate(zip(points,radii)):
   d=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
   u=d.cross(Vector((0,0,1)))
   if u.length<0.001:u=d.cross(Vector((1,0,0)))
   u.normalize();v=d.cross(u).normalized()
   for t in range(n):vs.append(p+r*(u*cos(t*2*pi/n)+v*sin(t*2*pi/n)))
  for i in range(len(points)-1):
   for j in range(n):a=i*n+j;b=i*n+(j+1)%n;fs.append((a,b,b+n,a+n))
  fs.append(tuple(range(n-1,-1,-1)));fs.append(tuple((len(points)-1)*n+i for i in range(n)))
  self.verts_faces(vs,fs,mi)
 def needle(self,p,d,l,w,mi=0):
  p=Vector(p);d=Vector(d).normalized();u=d.cross(Vector((0,0,1)))
  if u.length<.001:u=d.cross(Vector((0,1,0)))
  u.normalize();v=d.cross(u).normalized()
  tip=p+d*l;self.face([p+u*w,tip,p-u*w],mi)
 def finish(self,smooth=False):
  if not self.v:return
  m=bpy.data.meshes.new(self.name);m.from_pydata(self.v,[],self.f);m.update();o=bpy.data.objects.new(self.name,m);bpy.context.collection.objects.link(o);o.parent=self.parent
  for mat in self.mats:m.materials.append(mat)
  for poly,i in zip(m.polygons,self.m):poly.material_index=i;poly.use_smooth=smooth
  return o
def loft(n,rings,materials,parent=None,radial=40,fold=.02,phase=0):
 # rings list (z,rx,ry,x,y)
 verts=[];faces=[];mis=[]
 for i,(z,rx,ry,x,y) in enumerate(rings):
  for k in range(radial):
   a=k*2*pi/radial;f=1+fold*(sin(a*9+z*2+phase)*.58+sin(a*15-z*5+phase)*.28+sin(a*4+z*6)*.4)
   verts.append((x+rx*cos(a)*f,y+ry*sin(a)*f,z))
 for i in range(len(rings)-1):
  for k in range(radial):
   a=i*radial+k;b=i*radial+(k+1)%radial;faces.append((a,b,b+radial,a+radial));mis.append(1 if len(materials)>1 and (k%11==0) else 0)
 faces.extend([tuple(reversed(range(radial))),tuple((len(rings)-1)*radial+k for k in range(radial))]);mis.extend([0,0])
 m=bpy.data.meshes.new(n);m.from_pydata(verts,[],faces);m.update();o=bpy.data.objects.new(n,m);bpy.context.collection.objects.link(o);o.parent=parent
 for x in materials:m.materials.append(x)
 for poly,i in zip(m.polygons,mis):poly.material_index=i;poly.use_smooth=True
 return o
def limb(n,a,b,r1,r2,m,p,segments=14):
 a,b=Vector(a),Vector(b);d=b-a;direction=d.normalized();u=direction.cross(Vector((0,0,1)))
 if u.length<0.001:u=direction.cross(Vector((1,0,0)))
 u.normalize();v=direction.cross(u).normalized();verts=[];faces=[]
 for t,r in [(0,r1*.76),(.12,r1),(.45,(r1+r2)/2*1.04),(.76,r2*1.04),(1,r2*.94)]:
  for k in range(segments):
   angle=k*2*pi/segments;p0=a+d*t+r*(u*cos(angle)+v*sin(angle))*(1+.03*sin(angle*5+t*7))
   verts.append(p0)
 for i in range(4):
  for k in range(segments):a0=i*segments+k;b0=i*segments+(k+1)%segments;faces.append((a0,b0,b0+segments,a0+segments))
 faces.extend([tuple(range(segments-1,-1,-1)),tuple(4*segments+i for i in range(segments))])
 batch=Batch(n,[m],p);batch.verts_faces(verts,faces,0);return batch.finish(True)
def pipe(n,points,r,m,p=None):
 b=Batch(n,[m],p);b.taper(points,[r]*len(points),0,8);return b.finish(True)
def path_smooth(points,steps=6):
 # use Catmull interpolation by Hermite
 out=[];points=[Vector(p) for p in points]
 for i in range(len(points)-1):
  a=points[i];b=points[i+1];p=points[max(0,i-1)];q=points[min(len(points)-1,i+2)]
  for j in range(steps):
   t=j/steps;out.append(.5*((2*a)+(-p+b)*t+(2*p-5*a+4*b-q)*t*t+(-p+3*a-3*b+q)*t*t*t))
 return out+[points[-1]]
def compact_glb(path):
 # KHR_mesh_quantization: preserve all pivots and layer shapes while keeping
 # browser downloads small. Mesh-space positions use signed shorts with one
 # uniform scale on mesh leaf nodes; normals use normalized signed bytes.
 import struct,json,numpy as np
 raw=open(path,'rb').read();n,_=struct.unpack_from('<II',raw,12)
 g=json.loads(raw[20:20+n]);bo=20+n;bl,_=struct.unpack_from('<II',raw,bo);data=raw[bo+8:bo+8+bl]
 oldviews=g['bufferViews'];oldaccess=g['accessors'];views=[];accs=[];binout=bytearray();cache={}
 def add(oldi,kind):
  key=(oldi,kind)
  if key in cache:return cache[key]
  a=dict(oldaccess[oldi]);v=oldviews[a['bufferView']];offset=v.get('byteOffset',0)+a.get('byteOffset',0);length=v['byteLength']
  chunk=data[offset:offset+length]
  stride=None
  if kind=='POSITION':
   vec=np.frombuffer(chunk,dtype='<f4',count=a['count']*3).reshape(-1,3)
   q=np.round(vec*4096).astype('<i2');padded=np.zeros((len(q),4),dtype='<i2');padded[:,:3]=q
   chunk=padded.tobytes();stride=8;a['componentType']=5122;a['min']=q.min(0).astype(int).tolist();a['max']=q.max(0).astype(int).tolist()
  elif kind=='NORMAL':
   vec=np.frombuffer(chunk,dtype='<f4',count=a['count']*3).reshape(-1,3)
   q=np.round(np.clip(vec,-1,1)*127).astype('i1');padded=np.zeros((len(q),4),dtype='i1');padded[:,:3]=q
   chunk=padded.tobytes();stride=4;a['componentType']=5120;a['normalized']=True;a.pop('min',None);a.pop('max',None)
  while len(binout)%4:binout.append(0)
  view={'buffer':0,'byteLength':len(chunk),'byteOffset':len(binout)}
  if 'target' in v:view['target']=v['target']
  if stride: view['byteStride']=stride
  idx=len(views);views.append(view);binout.extend(chunk);a['bufferView']=idx;a.pop('byteOffset',None);idx=len(accs);accs.append(a);cache[key]=idx;return idx
 for mesh in g['meshes']:
  for prim in mesh['primitives']:
   attrs={}
   for semantic,oi in prim['attributes'].items():
    # These solid-color meshes have no material textures; UVs are redundant.
    if not semantic.startswith('TEXCOORD'):attrs[semantic]=add(oi,semantic)
   prim['attributes']=attrs
   if 'indices' in prim:prim['indices']=add(prim['indices'],'indices')
 for node in g['nodes']:
  if 'mesh' in node:
   assert not node.get('children'),'Mesh node must be a leaf'
   assert 'matrix' not in node,'Unexpected matrix node'
   node['scale']=[x/4096 for x in node.get('scale',[1,1,1])]
 g['bufferViews']=views;g['accessors']=accs
 while len(binout)%4:binout.append(0)
 g['buffers']=[{'byteLength':len(binout)}]
 g.setdefault('extensionsUsed',[]).append('KHR_mesh_quantization');g.setdefault('extensionsRequired',[]).append('KHR_mesh_quantization')
 js=json.dumps(g,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
 out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(binout))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(binout),b'BIN\x00')+binout
 open(path,'wb').write(out)

def save(n):
 path=os.path.join(OUT,n+'-real.glb')
 bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',export_apply=True,export_materials='EXPORT',export_yup=True)
 compact_glb(path)
 print('READY',n,path,os.path.getsize(path),flush=True)
def tree():
 reset();s=empty('NorwaySpruce')
 needles=Batch('Needle sprays',pine,s);wood=Batch('Boughs and rough bark',bark,s);powder=Batch('Accumulated powder snow',snow,s)
 # tapered deeply grooved central trunk and thin upward crown
 trunk=[];rad=[]
 for i in range(23):
  z=i*.199;trunk.append(Vector((.015*sin(z*2),.012*sin(z*3+.7),z)));rad.append(.145*(1-z/4.6)**.8+.006)
 wood.taper(trunk,rad,0,12)
 for j in range(7):
  a=j*2*pi/7+.05;wood.taper([(0,0,.12),(cos(a)*.12,sin(a)*.12,.055),(cos(a)*.32,sin(a)*.32,-.018)],[.047,.039,.009],0,5)
 # subtle bark strips raised on trunk
 for j in range(15):
  a=j*2*pi/15;pts=[]
  for i in range(8):
   t=i/7;z=.10+t*3.8;r=.145*(1-z/4.6)**.8+.005;pts.append((cos(a)*r,sin(a)*r,z))
  wood.taper(pts,[.006*(1-i/9) for i in range(8)],1,4)
 # uneven spiral layers from oldest lower branches up to dense young crown
 for tier in range(15):
  h=.63+tier*.248
  span=1.46*max(.05,1-(h-.50)/4.03)**.79
  n=10 if tier<4 else (9 if tier<9 else 7)
  for k in range(n):
   a=k*2*pi/n+tier*2.399+random.uniform(-.17,.17);r=span*random.uniform(.84,1.07)
   z=h+random.uniform(-.058,.055)
   axis=Vector((cos(a),sin(a),0));side=Vector((-sin(a),cos(a),0))
   p0=Vector((0,0,z));p1=axis*r*.36+Vector((0,0,z-.04));p2=axis*r*.72+Vector((0,0,z-.14*r));p3=axis*r+Vector((0,0,z+.10*r))
   points=path_smooth([p0,p1,p2,p3],5)
   wood.taper([p0,p1,p2,p3],[.036*r+.005,.025*r+.003,.016*r,.003],k%2,6)
   # branch forks, both sides and densely tapering at tip
   for j in range(2,10):
    t=j/10;base=points[min(len(points)-2,round(t*(len(points)-1)))]
    fanlength=r*(.28*(1-t)+.055)*random.uniform(.84,1.15)
    for sign in (-1,1):
     # flat little sprays shaped like a true spruce fork rather than ellipsoids
     d=(axis*(.45+.44*t)+side*sign*random.uniform(.55,.9)+Vector((0,0,.02))).normalized()
     end=base+d*fanlength+Vector((0,0,.015+.055*r*(1-t)))
     mid=base+(end-base)*.52+Vector((0,0,-.015*r))
     wood.taper([base,mid,end],[.008*r+.0015,.005*r+.001,.0012],0,4)
     # Individual tapered blades point outward and forward, at varied angles.
     pdir=(end-base).normalized();sdir=Vector((-pdir.y,pdir.x,0)).normalized()
     for q in range(4):
      u=(q+.5)/4;origin=base.lerp(end,u)
      for m in range(3):
       sign2=-1 if m%2 else 1;lift=random.uniform(-.23,.52)
       v=(pdir*random.uniform(.2,.65)+sdir*sign2*random.uniform(.55,1)+Vector((0,0,lift))).normalized()
       ll=random.uniform(.043,.108)*(0.65+.35*r)*(1-.22*u);needlecolor=random.randrange(5)
       needles.needle(origin+Vector((0,0,random.uniform(-.012,.016))),v,ll,random.uniform(.0045,.0072),needlecolor)
     # Powder drapes along forks in intermittent thin layered ridges, leaving needles exposed.
     if random.random()<.58 and (tier<12 or random.random()<.60):
      width=fanlength*random.uniform(.18,.27)+.02
      ortho=Vector((-pdir.y,pdir.x,0)).normalized()
      vs=[];fs=[]
      for i in range(5):
       u=.13+i*.185;center=base.lerp(end,u);center.z+=.018+random.uniform(0,.014)
       wide=width*(sin(pi*(u+.04))**.65)*random.uniform(.85,1.12)
       for m in range(5):
        b=-1+m*.5;point=center+ortho*b*wide
        point.z+=.039*(1-b*b)*(r*.55+.45)+random.uniform(-.003,.004)
        vs.append(point)
      for i in range(4):
       for m in range(4):
        q=i*5+m;fs.append((q,q+1,q+6,q+5))
      powder.verts_faces(vs,fs,random.randrange(3))
   # last main stem needles swept out along all directions
   for q in range(8):
    t=.5+q*.062;base=p2.lerp(p3,t)
    for m in range(6):
     ang=m*2*pi/6+random.uniform(-.1,.1);d=(axis*.6+side*cos(ang)*.9+Vector((0,0,sin(ang)*.75))).normalized()
     needles.needle(base,d,random.uniform(.055,.10)*(r*.35+.65),.0055,random.randrange(5))
 # leader top: dense upward needles and short pointed little branchlets
 for j in range(8):
  z=4.08+j*.067
  for k in range(12):
   a=k*2*pi/12+j*.4;v=Vector((cos(a)*.65,sin(a)*.65,.75));needles.needle((0,0,z),v,random.uniform(.09,.16),.0026,random.randrange(2,5))
 wood.finish(True);needles.finish(False);powder.finish(True);save('fir')

def fleece_ring(n,z,rx,ry,height,parent):
 o=loft(n,[(z-height/2,rx*.96,ry*.97,0,0),(z-height*.25,rx,ry,0,0),(z+height*.22,rx*1.012,ry*1.012,0,0),(z+height/2,rx*.97,ry*.98,0,0)],[fur,furshade],parent,radial=44,fold=.027)
 # little thin pointed irregular fiber locks
 b=Batch(n+' loose fibers',[furwhite,fur,furshade],parent)
 for i in range(240):
  a=random.uniform(0,2*pi);zz=z+random.uniform(-height/2,height/2);p=Vector((rx*cos(a),ry*sin(a),zz))
  d=Vector((cos(a)*.45,sin(a)*.45,-random.uniform(.4,.95)));b.needle(p,d,random.uniform(.016,.046),.003,random.randrange(3))
 b.finish(False);return o

def santa():
 reset();s=empty('Santa')
 # A 2.4m unit model compatible with the existing app; realistic body proportions rather than toy head.
 # body z .80 to 1.95, head ~.43 high; feet at zero, face -Y / glTF +Z.
 loft('Long weighted wool coat',[(.74,.36,.265,0,0),(.80,.375,.27,0,0),(.94,.34,.245,0,.016),(1.07,.315,.23,0,.01),(1.19,.365,.295,0,-.015),(1.36,.39,.295,0,-.025),(1.53,.365,.267,0,0),(1.67,.33,.23,0,.025),(1.81,.235,.18,0,.027),(1.90,.135,.13,0,.015)],[red,reddeep],s,radial=56,fold=.035)
 fleece_ring('Long fur coat hem',.77,.374,.278,.112,s)
 fleece_ring('Fur collar',1.83,.25,.185,.14,s)
 # carefully tapered center strip, fur fibrous visible under night rim light
 furstrip=Batch('Front seam fleece and fur locks',[fur,furshade,furwhite],s)
 zrs=[(.79,.272),(1.00,.24),(1.20,.31),(1.38,.311),(1.58,.25),(1.77,.187),(1.86,.139)]
 vs=[]
 for z,rr in zrs:
  for j in range(7):
   x=-.063+(j/6)*.126;y=-rr-.023-.035*(1-(x/.063)**2);vs.append((x,y,z))
 fs=[]
 for i in range(len(zrs)-1):
  for j in range(6):q=i*7+j;fs.append((q,q+1,q+8,q+7))
 furstrip.verts_faces(vs,fs,0)
 for k in range(185):
  t=random.random()*(len(zrs)-1);i=min(len(zrs)-2,int(t));u=t-i;z=zrs[i][0]*(1-u)+zrs[i+1][0]*u;rr=zrs[i][1]*(1-u)+zrs[i+1][1]*u
  x=random.uniform(-.063,.063);p=(x,-rr-.04,z);d=Vector((random.uniform(-.3,.3),-.35,-.85));furstrip.needle(p,d,random.uniform(.014,.042),.0024,random.randrange(3))
 furstrip.finish(True)
 # tailoring folds and seams in subtle material; use bounded curves for narrow compression folds.
 seams=Batch('Coat tailoring seams',[reddeep,redlight],s)
 for side in (-1,1):
  for k in range(4):
   z=1.13+k*.105;pts=[(side*(.16+.025*cos(j*pi/10)),-(.29-.025*j/7),z+.019*sin(j*pi/7)) for j in range(7)]
   seams.taper(pts,[.003,.005,.006,.005,.004,.003,.001],1,4)
  seams.taper([(side*.26,.11,.84),(side*.28,.14,1.0),(side*.27,.20,1.30),(side*.245,.16,1.58)], [.005,.005,.004,.002],0,5)
 seams.finish(True)
 loft('Black leather belt',[(1.13,.366,.298,0,-.018),(1.15,.375,.305,0,-.018),(1.245,.373,.302,0,-.018),(1.26,.36,.295,0,-.018)],[black,blacksoft],s,radial=48,fold=.011)
 for x in (-.13,.13):
  box('Brass buckle vertical strip',(x*.68,-.337,1.197),(.018,.023,.075),gold,s,.006)
 for z in (1.137,1.258):
  box('Brass buckle horizontal strip',(0,-.337,z),(.105,.022,.015),gold,s,.006)
 box('Buckle prong',(0,-.364,1.197),(.09,.008,.009),gold,s,.003)
 # head, oval cheek/jaw; separate normal human nose, ears, eyes and eyebrows.
 head=empty('HeadPivot',(0,-.008,1.875),s)
 ball('Neck',(0,.01,.015),(.116,.103,.13),skin,head)
 ball('Skull',(0,-.009,.241),(.176,.154,.236),skin,head,44,26)
 ball('Jaw',(0,-.041,.11),(.139,.123,.124),skin,head,34,20)
 for side in (-1,1):
  ball('Ear '+str(side),(side*.166,-.005,.226),(.037,.031,.070),skin,head,24,16)
  ball('Ear inner '+str(side),(side*.181,-.024,.228),(.014,.013,.035),skinshadow,head,18,12)
  ball('Weathered cheek '+str(side),(side*.093,-.126,.197),(.070,.044,.055),skinlight,head)
  # lids and eye balls partly sunk into face; small catchlights
  ball('Eye socket '+str(side),(side*.073,-.140,.275),(.057,.024,.029),skinshadow,head)
  ball('Eye white '+str(side),(side*.073,-.158,.274),(.039,.012,.017),whites,head)
  ball('Iris '+str(side),(side*.074,-.169,.274),(.012,.006,.013),irises,head,24,16)
  ball('Pupil '+str(side),(side*.074,-.173,.274),(.006,.003,.007),black,head,16,12)
  ball('Small catchlight '+str(side),(side*.072-.003,-.177,.279),(.003,.0015,.003),furwhite,head,16,12)
  ball('Upper eyelid '+str(side),(side*.073,-.16,.283),(.043,.01,.010),skin,head,20,12)
  ball('Brow '+str(side),(side*.078,-.15,.319),(.049,.014,.013),hair,head,24,12)
 ball('Nose bridge',(0,-.148,.254),(.035,.052,.069),skin,head,30,18)
 ball('Nose tip',(0,-.194,.216),(.045,.039,.033),skinlight,head,30,18)
 for side in (-1,1):ball('Nose wing '+str(side),(side*.033,-.183,.205),(.021,.022,.020),skin,head)
 # beard: fine ribbons shaped over organic tapered beard base; individually varying strands, no spheres.
 loft('Full tapered beard',[(-.235,.038,.027,0,-.09),(-.190,.094,.047,0,-.112),(-.095,.139,.066,0,-.136),(.00,.155,.074,0,-.13),(.095,.148,.055,0,-.102),(.15,.132,.038,0,-.083)],[hair,hairshade],head,radial=40,fold=.065)
 strands=Batch('Individually carved beard and hair strands',[hair,furwhite,hairshade],head)
 for j in range(140):
  f=j/139;x=(f-.5)*.29;z0=.124-.038*abs(x/.145)+random.uniform(-.009,.01)
  L=random.uniform(.185,.33)*(1-.26*abs(x/.145));points=[]
  for i in range(8):
   t=i/7;xx=x*(1-.53*t)+.010*sin(t*pi*3.1+j*.79)*sin(pi*t);yy=-.164-.035*sin(pi*t)-.022*random.random()*.2;zz=z0-L*t;points.append((xx,yy,zz))
  strands.taper(points,[.0026*(1-i/9)+.0004 for i in range(8)],random.randrange(3),4)
 for sign in (-1,1):
  for j in range(28):
   x=sign*(.01+j*.003);p0=(x,-.196,.164+random.uniform(-.01,.012));p1=(sign*.063,-.205,.151);p2=(sign*.135,-.175,.139+random.uniform(-.025,.022))
   strands.taper(path_smooth([p0,p1,p2],3),[.0035*(1-i/8)+.0004 for i in range(7)],j%3,4)
  for j in range(25):
   a=random.uniform(.1,1.2);x=sign*(.153+random.uniform(-.012,.018));p0=(x,.04*cos(a),.345+random.uniform(-.023,.025));p1=(x*1.09,.035,.23);p2=(x*1.08,-.023,.143+random.uniform(-.025,.02));strands.taper(path_smooth([p0,p1,p2],3),[.0028]*7,j%3,4)
 strands.finish(True)
 # Cap has wool folds and curved tapered profile; brim around actual head dimensions
 fleece_ring('Hat wool fur brim',.413,.192,.168,.097,head)
 loft('Long folded wool hat',[(.439,.184,.158,0,0),(.49,.16,.136,.005,.005),(.55,.125,.108,.016,.011),(.62,.09,.078,.037,.029),(.66,.061,.057,.075,.05),(.673,.035,.035,.12,.069),(.646,.016,.020,.16,.079)],[red,redlight],head,radial=40,fold=.049)
 ball('Fur pompom',(.17,.08,.628),(.052,.055,.053),fur,head,26,18)
 # actual named pivot hierarchy, legs standing down, arms hanging.
 for side,label in [(-1,'Left'),(1,'Right')]:
  hip=empty(label+'Hip',(side*.176,.023,.98),s)
  limb(label+' trouser thigh',(0,0,0),(0,.006,-.42),.133,.106,red,hip,22)
  knee=empty(label+'Knee',(0,.006,-.42),hip)
  limb(label+' trouser calf',(0,0,0),(0,.006,-.39),.100,.076,red,knee,18)
  ankle=empty(label+'Ankle',(0,.004,-.40),knee)
  loft(label+' leather boot shaft',[(0,.108,.125,0,-.025),(.06,.109,.13,0,-.018),(.15,.102,.102,0,0),(.23,.108,.112,0,.01),(.27,.113,.115,0,.01)],[black,blacksoft],ankle,radial=28,fold=.05)
  ball(label+' leather boot toe',(0,-.079,.032),(.125,.193,.085),black,ankle)
  ball(label+' boot sole',(0,-.076,-.042),(.127,.192,.028),sole,ankle)
  pipe(label+' boot stitching',[(-.10,-.07,.018),(-.075,-.194,.024),(0,-.229,.025),(.075,-.194,.024),(.10,-.07,.018)],.003,blacksoft,ankle)
  shoulder=empty(label+'Shoulder',(side*.295,.013,1.68),s)
  # down/out relaxed sleeve: movement around shoulder rotation.x bends toward camera.
  limb(label+' tailored upper sleeve',(0,0,0),(side*.065,-.006,-.34),.132,.105,red,shoulder,22)
  elbow=empty(label+'Elbow',(side*.065,-.006,-.34),shoulder)
  limb(label+' tailored fore sleeve',(0,0,0),(side*.022,-.035,-.28),.108,.083,red,elbow,20)
  wrist=empty(label+'Wrist',(side*.022,-.035,-.28),elbow)
  ball(label+' fur sleeve cuff',(0,0,.02),(.105,.105,.067),fur,wrist,24,16)
  ball(label+' leather glove palm',(0,-.008,-.074),(.075,.047,.094),black,wrist,24,16)
  for j in range(4):
   ball(label+' finger '+str(j),((j-1.5)*.026,-.017,-.119),(.015,.027,.044),blacksoft,wrist,16,12)
  ball(label+' thumb',(-side*.056,-.045,-.075),(.028,.037,.046),black,wrist,18,14)
 save('santa')

def reindeer():
 reset();r=empty('Reindeer')
 # deer body with a barrel chest, narrow waist and anatomically sloping head
 ball('Ribcage',(.05,0,.84),(.49,.184,.23),brown,r,32,22);ball('Hindquarters',(-.33,0,.83),(.23,.16,.225),brown,r,30,20)
 limb('Tapering winter neck',(.29,0,.91),(.51,0,1.33),.205,.116,brown,r,26)
 limb('Light throat',(.35,-.004,.99),(.55,0,1.29),.146,.082,lightbrown,r,20)
 ball('Skull',(.59,0,1.36),(.182,.125,.137),brown,r,30,18)
 limb('Long muzzle',(.67,0,1.34),(.84,0,1.29),.115,.082,lightbrown,r,22)
 ball('Nostrils',(.86,0,1.293),(.058,.077,.051),browndark,r)
 for y in [-1,1]:
  ball('Eye',(.63,y*.114,1.39),(.032,.017,.030),black,r,20,12)
  o=ball('Pointed ear',(.49,y*.13,1.47),(.105,.072,.040),brown,r,20,12);o.rotation_euler[2]=y*.8
  o=ball('Inner ear',(.49,y*.151,1.475),(.069,.043,.026),lightbrown,r);o.rotation_euler[2]=y*.8
  joint=empty(('Left' if y<0 else 'Right')+'Antler',(.51,y*.066,1.48),r)
  b=Batch('Forked natural antler '+str(y),[antler],joint)
  pts=[(0,0,0),(-.075,y*.07,.18),(-.16,y*.14,.32),(-.24,y*.16,.43)]
  b.taper(pts,[.026,.023,.015,.006],0,8)
  for p,q in [(pts[1],(.04,y*.13,.27)),(pts[2],(-.08,y*.20,.43)),(pts[2],(-.26,y*.19,.37)),(pts[3],(-.17,y*.24,.51))]:
   b.taper([p,q],[.014,.002],0,6)
  b.finish(True)
  for kind,x in [('Fore',.28),('Hind',-.30)]:
   leg=empty(('Left' if y<0 else 'Right')+kind+'Leg',(x,y*.107,.79),r)
   xoff=-.03 if kind=='Fore' else .105
   limb('Upper '+kind,(0,0,0),(xoff,0,-.29),.078,.045,brown,leg,17)
   knee=empty(('Left' if y<0 else 'Right')+kind+'Knee',(xoff,0,-.29),leg)
   limb('Lower shin',(0,0,0),(-xoff*.5,0,-.41),.039,.028,browndark,knee,14)
   ball('Dark cloven hoof',(-xoff*.5,0,-.44),(.059,.047,.047),black,knee,20,14)
 ball('Tail',(-.50,0,.87),(.105,.075,.079),lightbrown,r)
 # harness straps & tiny buckles
 b=Batch('Leather harness',[black,gold],r)
 b.taper([(.32,-.16,.94),(.34,-.18,1.05),(.46,-.11,1.21),(.52,0,1.25),(.46,.11,1.21),(.34,.18,1.05),(.32,.16,.94)],[.017]*7,0,5)
 b.taper([(.1,-.185,.72),(.1,-.20,.93),(.1,-.12,1.06),(.1,.12,1.06),(.1,.20,.93),(.1,.185,.72)],[.016]*6,0,5)
 b.finish(True);save('reindeer')

def sleigh():
 reset();sl=empty('Sleigh')
 # sled bed and velvet seating
 box('Solid plank bed',(-.23,0,.45),(.78,.44,.074),wooddark,sl,.045)
 for i in range(7):
  y=(i-3)*.119;box('Individual floor plank',(-.23,y,.53),(.76,.059,.036),woodred if i%2 else woodgrain,sl,.013)
 box('Deep velvet bench',(-.50,0,.73),(.40,.39,.11),red,sl,.066);box('Velvet tufted back',(-.91,0,1.02),(.085,.40,.25),red,sl,.080)
 # curved wood side panels, contoured side profile with bevel
 profile=[(-1.13,.55),(-1.11,.93),(-.94,1.25),(-.74,1.18),(-.57,.91),(-.29,.83),(.56,.82),(.91,.93),(1.04,.84),(.94,.60),(.51,.49),(-.87,.49)]
 for side in (-1,1):
  vs=[];fs=[]
  for y in (side*.435,side*.49):vs.extend((x,y,z) for x,z in profile)
  n=len(profile);fs.extend([tuple(range(n-1,-1,-1)),tuple(n+i for i in range(n))])
  for i in range(n):j=(i+1)%n;fs.append((i,j,j+n,i+n))
  b=Batch('Carved sleigh side',[woodred],sl);b.verts_faces(vs,fs);o=b.finish(True)
  be=o.modifiers.new('Edge rounds','BEVEL');be.width=.023;be.segments=3
  top=path_smooth([(x,side*.49,z) for x,z in profile[:9]],4);pipe('Brass rail outer rim',top,.024,gold,sl)
  # long slender curled runners
  rail=path_smooth([(-1.12,side*.52,.21),(-.96,side*.53,.07),(-.33,side*.53,.045),(.65,side*.53,.05),(.99,side*.53,.10),(1.19,side*.52,.26),(1.27,side*.5,.46),(1.22,side*.49,.57)],5)
  pipe('Aged brass runner',rail,.042,gold,sl)
  for x in [-.75,.60]:pipe('Runner support',[(x,side*.50,.12),(x,side*.48,.32),(x,side*.47,.50)],.034,gold,sl)
 # mantle supported bag tied with cord, cloth wrinkles reshaped
 loft('Gift sack',[(.60,.21,.19,-.80,.04),(.69,.32,.25,-.80,.04),(.94,.34,.265,-.80,.04),(1.18,.24,.22,-.82,.035),(1.29,.15,.14,-.84,.03),(1.34,.12,.10,-.84,.03),(1.41,.18,.13,-.84,.03)],[fur,furshade],sl,radial=40,fold=.08)
 b=Batch('Sack cord',[gold],sl);pts=[(-.84+.13*cos(k*2*pi/22),.03+.12*sin(k*2*pi/22),1.30) for k in range(23)];b.taper(pts,[.012]*len(pts),0,5);b.taper([(-.73,.025,1.30),(-.64,-.02,1.22),(-.61,-.07,1.14)],[.01,.009,.004],0,5);b.finish(True)
 save('sleigh')

kinds=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['fir','santa','reindeer','sleigh']
for kind in kinds:globals()[kind if kind!='fir' else 'tree']()
