import bpy, os, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def load(n,loc=(0,0,0),scale=1,angle=0):
 before=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=os.path.join(os.getcwd(),'assets',n+'.glb'))
 objects=set(bpy.data.objects)-before;root=bpy.data.objects.new(n+'Parent',None);bpy.context.collection.objects.link(root);root.location=loc;root.scale=(scale,)*3;root.rotation_euler[2]=angle
 # glTF root objects preserve original coordinates
 for o in objects:
  if o.parent is None:o.parent=root
 return root
def mat(n,c,rough=.6,metal=0):
 m=bpy.data.materials.new(n);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal;return m
def sphere(n,p,s,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=18,ring_count=12,location=p);o=bpy.context.object;o.name=n;o.scale=s;o.data.materials.append(m);return o
def cube(n,p,s,m,bevel=.03):
 bpy.ops.mesh.primitive_cube_add(size=2,location=p);o=bpy.context.object;o.name=n;o.scale=s;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m);b=o.modifiers.new('Soft edges','BEVEL');b.width=bevel;b.segments=3;return o
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
def lamp(n,p,c,energy,size):
 bpy.ops.object.light_add(type='AREA',location=p);o=bpy.context.object;o.name=n;o.data.energy=energy;o.data.color=c;o.data.shape='DISK';o.data.size=size;aim(o,(0,0,1.4))
snow=mat('Ice porcelain',(.53,.68,.64),.81);gold=mat('Brass',(.68,.47,.17),.31,.75);red=mat('Red lacquer',(.53,.04,.025),.47);pine=mat('Pine silver',(.32,.45,.41),.45,.45)
glow=bpy.data.materials.new('Candle lights');glow.use_nodes=True;n=glow.node_tree.nodes.get('Principled BSDF');n.inputs['Base Color'].default_value=(1,.64,.21,1);n.inputs['Emission Color'].default_value=(1,.58,.19,1);n.inputs['Emission Strength'].default_value=4
def island(r):
 bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=.25,location=(0,0,-.12));o=bpy.context.object;o.data.materials.append(snow);b=o.modifiers.new('Rounded snow island','BEVEL');b.width=.14;b.segments=4;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
def ornaments(loc):
 x,y,z=loc
 for k in range(90):
  t=k/90;a=t*math.tau*7;r=1.38*(1-t)+.11
  sphere('Light',(x+math.cos(a)*r,y+math.sin(a)*r,z+.6+t*3.54),(.034,)*3,glow)
 for k in range(18):
  t=(k+1)/21;a=k*2.399;r=1.41*(1-t)+.11
  sphere('Ornament',(x+math.cos(a)*r,y+math.sin(a)*r,z+.67+t*3.5),(.115,)*3,[gold,red,pine][k%3])
def star(p,r=.32):
 vs=[];fs=[]
 for y in [-.053,.053]:
  for i in range(10):
   a=math.pi/2+i*math.pi/5;R=r if i%2==0 else r*.43
   vs.append((p[0]+math.cos(a)*R,p[1]+y,p[2]+math.sin(a)*R))
 fs=[tuple(range(9,-1,-1)),tuple(range(10,20))]
 for i in range(10):j=(i+1)%10;fs.append((i,j,j+10,i+10))
 m=bpy.data.meshes.new('Star');m.from_pydata(vs,[],fs);o=bpy.data.objects.new('Brass Star',m);bpy.context.collection.objects.link(o);o.data.materials.append(gold);be=o.modifiers.new('Star bevel','BEVEL');be.width=.015;be.segments=3
tree=load('fir',(1.1,0,0),.94)
ornaments((1.1,0,0));star((1.1,0,4.48))
santa=load('santa',(-.7,-.25,0),.88,.10)
sleigh=load('sleigh',(-1.9,.65,0),.7,-.25)
deer=load('reindeer',(-.62,1.3,0),.62,1.45)
island(3.12)
cube('Gift',(.15,-1.3,.39),(.35,.35,.35),red,.055)
cube('Lid',(.15,-1.3,.75),(.38,.38,.065),red,.03)
cube('Ribbon A',(.15,-1.3,.825),(.043,.38,.016),gold,.01)
cube('Ribbon B',(.15,-1.3,.825),(.38,.043,.018),gold,.01)
cube('Front ribbon',(.15,-1.66,.39),(.043,.018,.35),gold,.01)
for x in [-.03,.32]:
 o=sphere('Bow',(x,-1.3,.89),(.18,.07,.07),gold);o.rotation_euler[1]=.38 if x<0 else -.38
bpy.ops.object.camera_add(location=(6.3,-10.2,6.5));cam=bpy.context.object;aim(cam,(0,0,1.8));cam.data.type='ORTHO';cam.data.ortho_scale=7.6;bpy.context.scene.camera=cam
lamp('Warm key',(-5,-5,7),(1,.79,.54),1250,5);lamp('Sky fill',(5,-3,6),(.62,.82,1),1350,5);lamp('Rim',(2,5,7),(.98,.66,.40),1800,4)
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=72;sc.cycles.use_denoising=False;sc.render.resolution_x=1000;sc.render.resolution_y=1000;sc.render.resolution_percentage=75;sc.render.image_settings.file_format='PNG';sc.render.film_transparent=True
sc.world.use_nodes=True;sc.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.23,.29,.28,1);sc.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.35
sc.render.filepath=os.path.join(os.getcwd(),'assets','winter-world.png');bpy.ops.render.render(write_still=True)
# an image of the tree only for low-power mode
for root in [santa,sleigh,deer]:
 for ob in root.children_recursive:ob.hide_render=True
for ob in bpy.data.objects:
 if ob.name.startswith(('Gift','Lid','Ribbon','Front ribbon','Bow')):ob.hide_render=True
cam.location=(4,-9,5);aim(cam,(1.1,0,2.15));cam.data.ortho_scale=6.1
sc.render.resolution_percentage=60;sc.cycles.samples=48;sc.render.filepath=os.path.join(os.getcwd(),'assets','winter-tree.png');bpy.ops.render.render(write_still=True)
