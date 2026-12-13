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
start('undying_legionary')
spec={'root':((0,0,.70),(0,0,.91),None),'chest':((0,0,.91),(0,0,1.23),'root'),'head':((0,0,1.23),(0,0,1.5),'chest')}
frustum(0,0,.64,.20,.135,.27,.21,.15,dark,bone='root');frustum(0,0,.89,.18,.13,.31,.32,.19,steel,bone='chest');frustum(0,0,1.14,.34,.2,.10,.26,.15,edge,bone='chest');gem(0,-.18,1.05,.085,.16,cyan,'chest')
frustum(0,0,1.23,.14,.145,.19,.18,.16,bone,bone='head');frustum(0,.015,1.37,.18,.17,.18,.12,.12,steel,bone='head');box(0,-.13,1.39,.29,.07,.045,dark,'head')
for s in [-1,1]:
 box(s*.075,-.177,1.39,.065,.013,.023,cyan,'head')
 side='L' if s>0 else 'R';a='arm.'+side;f='fore.'+side;t='leg.'+side;l='shin.'+side
 spec[a]=((s*.29,0,1.18),(s*.38,0,.94),'chest');spec[f]=((s*.38,0,.94),(s*.41,-.03,.72),a)
 spec[t]=((s*.12,0,.78),(s*.18,0,.43),'root');spec[l]=((s*.18,0,.43),(s*.19,0,.13),t)
 frustum(s*.32,0,1.03,.17,.18,.19,.12,.12,steel,bone=a);frustum(s*.32,0,1.16,.17,.18,.045,.17,.18,edge,bone=a)
 limb((s*.31,0,1.12),(s*.38,0,.93),.09,.065,dark,a);limb((s*.38,0,.95),(s*.42,-.03,.72),.11,.09,steel,f)
 limb((s*.12,0,.79),(s*.18,0,.43),.135,.085,dark,t);limb((s*.18,0,.43),(s*.19,0,.13),.11,.10,steel,l)
 box(s*.19,-.075,.03,.23,.35,.16,steel,l);box(s*.18,-.081,.36,.19,.1,.16,edge,l)
 if s>0:
  box(.41,-.03,.67,.12,.14,.12,dark,f);limb((.42,-.07,.47),(.42,-.07,.96),.024,.025,gold,f);box(.42,-.07,.94,.24,.065,.06,edge,f);limb((.42,-.07,.98),(.42,-.07,1.59),.075,.012,edge,f,4)
 else:
  frustum(-.46,-.10,.68,.15,.07,.11,.23,.08,red,6,f);frustum(-.46,-.1,.79,.22,.08,.32,.21,.08,red,6,f);box(-.46,-.18,.91,.13,.04,.31,steel,f);gem(-.46,-.22,.98,.07,.13,cyan,f)
bones(spec)
def soldier(n,t,mode):
 a=2*m.pi*t;s=1 if n.endswith('L') else -1;part=n.split('.')[0];p=m.sin(a);h=(1-m.cos(a))/2
 if mode=='run':return ({'leg':.67*s*p,'shin':-.8*max(0,m.cos(a)*s),'arm':-.4*s*p,'fore':.27,'chest':.10}.get(part,0),0,0)
 if mode=='attack':return ({'arm':(1.4 if s>0 else .15)*h,'fore':.5*h,'chest':.15*h}.get(part,0),.3*h if part=='chest' else 0,0)
 return (.045*p if part in ('chest','head') else 0,0,0)
finish([(n,d,lambda p,t,n=n:soldier(p,t,n)) for n,d in [('idle',60),('run',24),('attack',30)]])
start('raptor_scout')
green='486c46';light='8f9a59';olive='4b5731';claw='e4cb98';orange='c07845'
spec={'root':((0,0,.85),(0,0,1),None),'neck':((0,-.19,.96),(0,-.55,1.25),'root'),'head':((0,-.55,1.25),(0,-.86,1.22),'neck'),'jaw':((0,-.57,1.19),(0,-.90,1.15),'head'),'tail1':((0,.25,.90),(0,.62,.97),'root'),'tail2':((0,.62,.97),(0,1.06,1.13),'tail1')}
limb((0,.32,.82),(0,-.27,1.02),.23,.24,green,'root',10);limb((0,-.2,.95),(0,-.57,1.28),.16,.12,olive,'neck');limb((0,-.50,1.29),(0,-.9,1.23),.17,.095,green,'head');limb((0,-.58,1.15),(0,-.92,1.14),.102,.055,light,'jaw')
limb((0,.18,.9),(0,.62,.97),.17,.09,green,'tail1');limb((0,.62,.97),(0,1.12,1.15),.09,.007,green,'tail2')
for s in [-1,1]:
 box(s*.13,-.63,1.30,.06,.07,.046,orange,'head');box(s*.16,-.646,1.30,.018,.02,.037,'171d1b','head')
 for i in range(4):limb((s*.067,-.66-i*.054,1.19),(s*.067,-.66-i*.054,1.145),.014,.001,claw,'head',5)
 side='L' if s>0 else 'R';a='thigh.'+side;l='shin.'+side;f='foot.'+side
 spec[a]=((s*.19,.12,.91),(s*.24,-.05,.51),'root');spec[l]=((s*.24,-.05,.51),(s*.24,.16,.22),a);spec[f]=((s*.24,.16,.22),(s*.24,-.07,.09),l)
 limb((s*.19,.12,.92),(s*.24,-.05,.51),.16,.105,green,a);limb((s*.24,-.05,.51),(s*.24,.16,.22),.08,.052,green,l);limb((s*.24,.16,.22),(s*.24,-.10,.08),.056,.055,light,f)
 for i in [-1,0,1]:limb((s*.24+i*.042,-.06,.08),(s*.24+i*.059,-.23,.05),.03,.008,claw,f,5)
 limb((s*.12,-.30,.89),(s*.24,-.40,.67),.055,.036,olive,'neck');limb((s*.24,-.40,.67),(s*.25,-.56,.72),.032,.018,green,'neck')
for i in range(5):
 z=.94+i*.069;y=.25-i*.18;limb((0,y,z+.13),(0,y+.08,z+.27),.065,.003,orange,'root' if i<3 else 'neck',4)
for i in range(3):
 y=.27+i*.20;z=.82+i*.06;limb((0,y,z),(0,y+.07,z+.10),.156-i*.032,.128-i*.025,olive,'tail1' if i<2 else 'tail2')
bones(spec)
def raptor(n,t,mode):
 p=m.sin(m.tau*t);q=(1-m.cos(m.tau*t))/2;s=1 if n.endswith('L') else -1;k=n.split('.')[0]
 if mode=='run':return ({'thigh':.85*p*s,'shin':-.95*max(0,s*p),'foot':.3*s*p,'neck':.10*p,'head':-.09*p}.get(k,0),0,.10*p if n.startswith('tail') else 0)
 if mode=='attack':return ({'neck':-.45*q,'head':.27*q,'jaw':.5*q}.get(k,0),0,0)
 return (.04*p if k=='neck' else 0,0,.12*p if n.startswith('tail') else 0)
finish([(n,d,lambda p,t,n=n:raptor(p,t,n)) for n,d in [('idle',60),('run',22),('attack',26)]])
start('ossuary_forge')
stone='3d424d';gray='6a7180';metal='303944'
frustum(0,0,0,1.7,1.35,.23,1.6,1.24,stone);frustum(0,0,.23,1.52,1.20,.12,1.47,1.15,gray)
box(0,.18,.35,2.1,1.7,.94,metal);box(0,-.72,.35,1.04,.28,.66,'1b252f')
for s in [-1,1]:
 box(s*1.02,-.62,.35,.39,.48,.95,gray);frustum(s*1.0,-.62,1.30,.29,.29,.60,.08,.08,steel,4,None,m.pi/4)
 gem(s*1.02,-.62,1.88,.14,.34,cyan)
 box(s*.52,-.92,.42,.12,.10,.62,cyan)
 frustum(s*.82,.61,1.2,.33,.33,.73,.29,.29,stone);frustum(s*.82,.61,1.9,.38,.38,.13,.38,.38,edge)
frustum(0,.04,1.24,1.53,1.07,.37,.85,.60,steel,4,None,m.pi/4);frustum(0,.1,1.60,.61,.58,.44,.42,.42,metal);gem(0,.1,2.04,.43,.83,cyan);box(0,-.99,.11,.9,.48,.18,gray)
for side in [-1,1]:
 for z in [.60,.91]:
  box(side*1.07,.1,z,.14,1.23,.08,edge)
 for i in range(3):
  box(side*.72,-.74,1.24+i*.11,.14,.2,.11,edge)
 # red roof pennants
 box(side*.70,.09,1.55,.31,.055,.38,red)
 # ribbed machinery ducts
 for j in range(3):
  frustum(side*.82,.61,1.37+j*.16,.36,.36,.065,.36,.36,edge)
for i in range(3):box(0,-.87,.43+i*.19,.64,.08,.055,'3ae3ee')
finish()
start('hunter_camp')
earth='7f5a3c';wood='653b28';hide='c69858';ochre='9c4d2b';cloth='ce9d47';leaf='527451'
frustum(0,0,0,1.7,1.30,.12,1.62,1.2,earth,10)
for s in [-1,1]:
 for y in [-.7,.7]:limb((s*1.03,y,.10),(s*1.08,y,1.14),.10,.08,wood)
 box(s*1.01,0,.14,.15,1.30,.78,wood)
 for i in range(4):box(s*(.48+i*.35),.66,.13,.08,.11,.62,wood)
# two triangular sloped roof planes, asymmetric hide roof
mesh([(-1.18,-.91,1.00),(1.18,-.91,1.00),(1.10,0,1.86),(-1.10,0,1.86),(-1.18,.91,1.00),(1.18,.91,1.00)],[(0,1,2,3),(3,2,5,4)],hide)
for s in [-1,1]:
 limb((s*1.22,-.94,1),(s*1.12,0,1.90),.065,.06,wood)
 limb((s*1.22,.94,1),(s*1.12,0,1.90),.065,.06,wood)
limb((-1.22,0,1.9),(1.22,0,1.9),.065,.065,wood)
for s in [-1,1]:
 limb((s*1.15,-.92,1.01),(s*1.07,0,1.86),.025,.025,ochre)
 limb((s*.76,-.92,1.01),(s*.75,0,1.86),.025,.025,ochre)
limb((0,-1.25,.12),(0,-1.25,2.2),.075,.065,wood);mesh([(.03,-1.25,2.08),(.75,-1.25,2.08),(.65,-1.25,1.65),(.03,-1.25,1.58)],[(0,1,2,3)],leaf)
# extra lashings, central firepit and hide decoration
for s in [-1,1]:
 for y in [-.7,.7]:
  frustum(s*1.05,y,.80,.13,.13,.055,.13,.13,hide)
  frustum(s*1.05,y,1.02,.13,.13,.06,.13,.13,hide)
 for x in [.45,.84]:
  # roof ridge decorative beams
  limb((s*x,-.92,1.04),(s*x,0,1.89),.035,.035,wood)
for i in range(8):
 a=i*m.pi/4
 frustum(.58+.19*m.cos(a),-.92+.19*m.sin(a),.12,.083,.078,.08,.062,.064,'676154',5)
gem(.58,-.92,.13,.15,.28,'dea83a')
for i in range(3):limb((-.85+i*.22,-.75,.38),(-.88+i*.22,-.88,.85),.06,.003,bone,5)
finish()
