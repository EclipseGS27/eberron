import bpy as b, math as m, os
from mathutils import Vector as V
P=b.ops
os.chdir(os.path.dirname(os.path.abspath(__file__)))
def start(name):
 global parts,mat,asset,rig
 P.wm.read_factory_settings(use_empty=True);parts=[];mat={};asset=name;rig=None
def material(c):
 if c not in mat:
  a=b.data.materials.new(c);a.diffuse_color=tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,);mat[c]=a
 return mat[c]
def mesh(verts,faces,c,bone=None):
 a=b.data.meshes.new('part');a.from_pydata(verts,[],faces);a.update();o=b.data.objects.new('part',a);b.context.collection.objects.link(o);a.materials.append(material(c));parts.append((o,bone));return o
def frustum(x,y,z,rx,ry,h,tx,ty,c,n=8,bone=None,angle=0):
 vs=[]
 for zz,u,v in [(z,rx,ry),(z+h,tx,ty)]:
  for i in range(n):
   a=2*m.pi*i/n+angle;vs.append((x+u*m.cos(a),y+v*m.sin(a),zz))
 fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 return mesh(vs,fs,c,bone)
def box(x,y,z,w,d,h,c,bone=None):
 return frustum(x,y,z,w*.707,d*.707,h,w*.707,d*.707,c,4,bone,m.pi/4)
def limb(a,z,r1,r2,c,bone=None,n=8):
 a,z=V(a),V(z);q=(z-a).to_track_quat('Z','Y');o=frustum(0,0,0,r1,r1,(z-a).length,r2,r2,c,n,bone)
 for v in o.data.vertices:v.co=q@v.co+a
 return o
def gem(x,y,z,w,h,c,bone=None):
 frustum(x,y,z,w*.5,w*.5,h*.35,w,w,c,6,bone);frustum(x,y,z+h*.35,w,w,h*.65,0.002,.002,c,6,bone)
def bones(spec):
 global rig
 arm=b.data.armatures.new('skeleton');rig=b.data.objects.new('rig',arm);b.context.collection.objects.link(rig);b.context.view_layer.objects.active=rig;rig.select_set(True);P.object.mode_set(mode='EDIT')
 for name,(a,z,parent) in spec.items():
  p=arm.edit_bones.new(name);p.head=a;p.tail=z;p.align_roll(V((0,1,0)) if abs((V(z)-V(a)).normalized().y)<.95 else V((0,0,1)))
  if parent:p.parent=arm.edit_bones[parent]
 P.object.mode_set(mode='OBJECT')
def finish(clips=None):
 # vertex colors combine parts into a single mesh with a single material
 for o,bone in parts:
  a=o.data;co=a.materials[0].diffuse_color;col=a.color_attributes.new(name='paint',type='FLOAT_COLOR',domain='POINT')
  lo=min(v.co.z for v in a.vertices);hi=max(v.co.z for v in a.vertices)
  for i,v in enumerate(a.vertices):
   f=.69+.31*(v.co.z-lo)/max(.001,hi-lo)
   col.data[i].color=tuple(x*f for x in co[:3])+(1,)
  a.materials.clear()
  if rig and bone:o.vertex_groups.new(name=bone).add(list(range(len(a.vertices))),1,'REPLACE')
 P.object.select_all(action='DESELECT')
 for o,_ in parts:o.select_set(True)
 b.context.view_layer.objects.active=parts[0][0];P.object.join();o=b.context.object;o.name=asset
 c=b.data.materials.new('paint');c.use_nodes=True;nt=c.node_tree;n=nt.nodes.new('ShaderNodeVertexColor');n.layer_name='paint';nt.links.new(n.outputs[0],nt.nodes.get('Principled BSDF').inputs[0]);nt.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.85;o.data.materials.append(c)
 if rig:
  o.parent=rig;o.modifiers.new('skin','ARMATURE').object=rig;rig.animation_data_create()
  for name,dur,fn in clips:
   act=b.data.actions.new(name);rig.animation_data.action=act;act.use_fake_user=True
   for i in range(9):
    t=i/8
    for p in rig.pose.bones:
     p.rotation_mode='XYZ';p.rotation_euler=fn(p.name,t);p.keyframe_insert('rotation_euler',frame=1+t*dur)
   rig.animation_data.action=None;tr=rig.animation_data.nla_tracks.new();tr.name=name;tr.strips.new(name,1,act)
 b.context.scene.render.fps=30
 P.wm.save_as_mainfile(filepath=os.path.abspath(asset+'.blend'));P.export_scene.gltf(filepath=os.path.abspath(asset+'.glb'),export_animation_mode='NLA_TRACKS')
steel='485564';edge='82919e';dark='202935';red='9e2839';cyan='4fe5f2';gold='bc8650';bone='cfc0a3'
brass='c28a3d';bronze='765038';black='312c37';copper='9c4931';light='e4ba63';blue='52d8ed';jade='486d52'
def jewel(x,y,z,r,c,bone=None):
 frustum(x,y,z-r,r*.15,r*.15,r,r,r,c,6,bone)
 frustum(x,y,z,r,r,r,.001,.001,c,6,bone)
def vane(s,x,y,z,c,bone):
 mesh([(s*x,y,z),(s*(x+.43),y+.07,z+.13),(s*(x+.35),y+.43,z-.04),(s*x,y+.32,z-.07)],[(0,1,2,3)],c,bone)
stone='424855';trim='85909b';roof='272c39';red='9f3442';ice='72c5da';wood='765037';hide='b36c35';cloth='d5a66a';ivory='e3cf9a';grass='52644c'
def foundation(x=0,y=0,w=1.1,d=.85):
 frustum(x,y,0,w,d,.13,w*.96,d*.96,stone,8,angle=m.pi/8)
 frustum(x,y,.13,w*.96,d*.96,.08,w*.89,d*.89,trim,8,angle=m.pi/8)
def pillar(x,y,h=.9):
 box(x,y,.20,.28,.28,h,stone);box(x,y,.2+h,.35,.35,.09,trim)
 frustum(x,y,.29+h,.23,.23,.44,.015,.015,roof,4,angle=m.pi/4)
def banner(x,y,z,c):
 box(x,y,z,.28,.035,.48,c);box(x,y-.028,z+.30,.08,.025,.16,trim)
def rib(x,y,z,h=1):
 limb((x,y,z),(x*.65,y,z+h*.70),.095,.065,ivory);limb((x*.65,y,z+h*.70),(x*.21,y,z+h),.065,.012,ivory)
def tent(x,y,w,d,h,c):
 # stretched hide with raised central ridge, distinct roof facets
 vs=[(x-w,y-d,.18),(x+w,y-d,.18),(x+w,y+d,.18),(x-w,y+d,.18),(x,y-d,h),(x,y+d,h)]
 mesh(vs,[(0,1,4),(0,4,5,3),(1,2,5,4),(2,3,5),(0,3,2,1)],c)
 for s in [-1,1]:
  limb((x+s*w,y-d,.14),(x,y-d,h+.07),.035,.035,wood);limb((x+s*w,y+d,.14),(x,y+d,h+.07),.035,.035,wood)
 limb((x,y-d-.12,h+.06),(x,y+d+.12,h+.06),.055,.055,wood)
def fence(x,y,x2,y2,count=5):
 for i in range(count):
  t=i/(count-1);a=x+(x2-x)*t;b=y+(y2-y)*t
  frustum(a,b,.02,.075,.075,.48,.06,.06,wood,6);frustum(a,b,.5,.06,.06,.15,.005,.005,ivory,6)
 for z in [.18,.37]:limb((x,y,z),(x2,y2,z),.045,.045,wood,6)
start('rail_workshop')
foundation()
box(0,.15,.21,1.25,1.1,.62,stone);frustum(0,.15,.83,.76,.68,.36,.45,.45,roof,4,angle=m.pi/4)
for x in [-.57,.57]:
 pillar(x,-.35,.5);limb((x,-.25,.75),(x,-.25,1.32),.11,.11,roof);limb((x,-.25,1.32),(x,-.25,1.41),.145,.145,trim)
for x in [-.22,.22]:
 limb((x,.17,.45),(x,-.94,.45),.085,.085,trim);limb((x,-.92,.45),(x,-1.05,.45),.11,.11,ice)
 box(x,-.55,.18,.075,.83,.07,red)
banner(0,-.42,.48,red);jewel(0,.13,1.23,.14,ice)
finish()
start('bone_bastion')
foundation(w=1.15,d=.93)
box(0,.15,.21,1.16,1.12,.99,stone);frustum(0,.15,1.2,.72,.72,.6,.015,.015,roof,4,angle=m.pi/4)
for x in [-.72,.72]:
 for y in [-.43,.65]:pillar(x,y,.85)
box(0,-.45,.21,.56,.10,.63,roof)
for x in [-.36,.36]:
 limb((x,-.52,.28),(x*.75,-.52,.82),.075,.075,trim);limb((x*.75,-.52,.82),(0,-.52,1.06),.075,.075,trim)
 banner(x*1.55,-.65,.51,red)
jewel(0,-.50,1.10,.11,ice)
finish()
start('ledger_annex')
foundation(w=.94,d=.86)
box(0,.1,.21,1.04,1.05,.67,stone)
frustum(0,.1,.88,.69,.69,.35,.48,.48,roof,4,angle=m.pi/4)
for x in [-.51,.51]:pillar(x,-.35,.57)
box(0,-.49,.23,.44,.09,.40,roof);box(0,-.52,.65,.44,.15,.09,trim)
for x in [-.35,.35]:banner(x,-.48,.55,red)
frustum(0,.1,1.23,.29,.29,.13,.15,.15,trim,8);jewel(0,.1,1.53,.24,ice)
finish()
start('raptor_pen')
for x in [-.85,.85]:fence(x,-.62,x,.76)
fence(-.85,.76,.85,.76,7)
fence(-.85,-.62,-.32,-.62,3);fence(.32,-.62,.85,-.62,3)
tent(.42,.4,.36,.35,.69,hide)
for x in [-.32,.32]:
 limb((x,-.62,.08),(x,-.62,.80),.09,.075,wood);limb((x,-.62,.80),(0,-.62,.96),.07,.055,ivory)
frustum(-.43,.28,.02,.23,.22,.18,.21,.2,wood,8);frustum(-.43,.28,.20,.18,.17,.015,.18,.17,grass,8)
finish()
start('beast_enclosure')
for x in [-1,1]:
 fence(x,-.64,x,.83,6)
 for y in [-.64,.83]:rib(x,y,.05,1.22)
fence(-1,.83,1,.83,7)
tent(0,.50,.76,.32,1.14,cloth)
for x in [-.7,.7]:
 rib(x,-.65,.03,1.15);box(x,-.7,.40,.16,.07,.43,hide)
for x in [-.46,.46]:limb((x,-.65,.32),(x,-.65,.86),.055,.055,wood)
finish()
start('spirit_lodge')
frustum(0,0,.015,.83,.75,.11,.77,.68,wood,10)
frustum(0,0,.12,.68,.61,.46,.60,.54,hide,10)
frustum(0,0,.58,.80,.73,.66,.06,.06,cloth,10)
for i in range(10):
 a=m.tau*i/10; x,y=m.cos(a),m.sin(a)
 limb((.77*x,.70*y,.58),(.08*x,.08*y,1.28),.035,.025,wood)
for x in [-.32,.32]:
 rib(x,-.62,.12,.78)
box(0,-.64,.12,.32,.06,.48,wood)
limb((0,0,1.18),(0,0,1.60),.05,.02,wood)
for s in [-1,1]:
 limb((0,0,1.43),(s*.35,0,1.57),.06,.008,ivory)
 jewel(s*.22,-.04,1.48,.065,'63b69b')
finish()
