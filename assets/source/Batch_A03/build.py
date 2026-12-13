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
start('griffon')
brown='9a6339';tan='d0a66b';ivory='e5d8b0';darkbrown='5b402f';yellow='e4a142'
spec={'root':((0,0,.85),(0,0,1.08),None),'neck':((0,-.35,1.08),(0,-.65,1.44),'root'),'head':((0,-.65,1.44),(0,-.9,1.43),'neck'),'tail':((0,.5,.83),(0,1.03,1.07),'root')}
limb((0,.49,.83),(0,-.41,1.06),.31,.34,brown,'root',10)
limb((0,-.36,1.02),(0,-.66,1.46),.24,.18,ivory,'neck',10)
limb((0,-.58,1.47),(0,-.79,1.48),.19,.15,ivory,'head',10)
limb((0,-.75,1.46),(0,-1.04,1.40),.11,.028,yellow,'head',6)
limb((0,-1.02,1.40),(0,-1.04,1.33),.04,.006,yellow,'head',6)
limb((0,.44,.85),(0,.80,1.02),.08,.055,brown,'tail');limb((0,.80,1.02),(.07,1.16,1.15),.055,.04,brown,'tail');limb((.07,1.12,1.14),(.15,1.33,1.16),.10,.012,darkbrown,'tail')
for s in [-1,1]:
 side='L' if s>0 else 'R';w='wing.'+side;tip='wingtip.'+side
 spec[w]=((s*.25,-.26,1.12),(s*.89,-.13,1.25),'root');spec[tip]=((s*.89,-.13,1.25),(s*1.57,.19,1.23),w)
 limb((s*.19,-.27,1.12),(s*.90,-.14,1.28),.19,.11,tan,w)
 limb((s*.9,-.14,1.28),(s*1.56,.15,1.23),.11,.03,tan,tip)
 # overlapping individually shaped feather meshes with ridges
 for j in range(11):
  x=.29+j*.12;y=-.21+.027*j;z=1.17+.07*m.sin(j*.25);ln=.59+.23*m.sin(j*.22)
  bn=w if x<.89 else tip
  mesh([(s*(x-.07),y,z),(s*(x+.07),y,z+.025),(s*(x+.11+ln*.32),y+ln,z-.14),(s*(x+.015+ln*.23),y+ln*.89,z-.12),(s*x,y+.18,z+.07)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4),(0,3,2,1)],ivory if j%3 else tan,bn)
 for j in range(6):
  x=.3+j*.17;bn=w if x<.89 else tip
  vane(s,x,-.18,1.27,tan,bn)
 box(s*.148,-.72,1.49,.056,.078,.046,'e6bd3a','head');box(s*.177,-.725,1.49,.013,.021,.045,'2b2425','head')
 limb((s*.12,-.62,1.58),(s*.18,-.46,1.81),.064,.004,ivory,'head',6)
 for tag,y in [('front',-.33),('hind',.34)]:
  a=tag+'.'+side;l=tag+'lower.'+side
  spec[a]=((s*.22,y,.84),(s*.26,y+.06,.44),'root');spec[l]=((s*.26,y+.06,.44),(s*.25,y-.03,.12),a)
  limb((s*.22,y,.87),(s*.26,y+.06,.44),.14,.075,brown if tag=='hind' else ivory,a)
  limb((s*.26,y+.06,.44),(s*.25,y-.03,.12),.075,.055,brown if tag=='hind' else yellow,l)
  for i in [-1,0,1]:limb((s*.25+i*.06,y-.03,.1),(s*.25+i*.07,y-.23,.055),.036,.012,darkbrown if tag=='hind' else ivory,l,5)
bones(spec)
def griff(n,t,mode):
 k=n.split('.')[0];s=1 if n.endswith('L') else -1;p=m.sin(m.tau*t);q=(1-m.cos(m.tau*t))/2
 if mode=='fly':
  return (.12*p if k=='neck' else -.42*q if k.startswith(('front','hind')) else 0, s*.65*p if k=='wing' else s*.36*p if k=='wingtip' else 0,0)
 if mode=='dive':return (-.4*q if k in ('neck','head') else -.55*q if k.startswith(('front','hind')) else 0,s*.65*q if k.startswith('wing') else 0,0)
 if mode=='run':return (.55*p*s*(-1 if k.startswith('hind') else 1) if k.startswith(('front','hind')) else .08*p if k=='neck' else 0,0,0)
 return (.04*p if k in ('neck','tail','head') else 0,.09*s*p if k.startswith('wing') else 0,0)
finish([(n,d,lambda p,t,n=n:griff(p,t,n)) for n,d in [('idle',60),('run',24),('fly',24),('dive',36)]])
# gadget family: each has its own mechanism, shared palette
start('arcbolt_turret')
frustum(0,0,0,.37,.37,.14,.31,.31,black,8,'base')
for i in range(3):
 a=i*m.tau/3;limb((.22*m.cos(a),.22*m.sin(a),.18),(.46*m.cos(a),.46*m.sin(a),.025),.075,.09,bronze,'base',6)
frustum(0,0,.14,.22,.22,.17,.18,.18,brass,8,'base')
frustum(0,0,.31,.18,.23,.23,.19,.22,copper,8,'head')
jewel(0,0,.52,.115,blue,'head')
for s in [-1,1]:
 limb((s*.12,-.02,.42),(s*.12,-.51,.42),.075,.06,black,'head');limb((s*.12,-.40,.42),(s*.12,-.53,.42),.10,.10,brass,'head')
 limb((s*.12,-.53,.42),(s*.12,-.555,.42),.06,.05,blue,'head')
bones({'base':((0,0,0),(0,0,.31),None),'head':((0,0,.31),(0,0,.58),'base')})
finish([('idle',60,lambda n,t:(0,.35*m.sin(m.tau*t) if n=='head' else 0,0)),('attack',16,lambda n,t:(.20*m.sin(m.pi*t) if n=='head' else 0,0,0))])
start('shield_projector')
frustum(0,0,0,.34,.34,.10,.30,.30,black,8,'base');frustum(0,0,.10,.29,.29,.18,.14,.14,brass,8,'base')
frustum(0,0,.28,.13,.13,.43,.10,.10,bronze,8,'base')
jewel(0,0,.79,.17,blue,'core')
for i in range(4):
 a=i*m.pi/2;x,y=m.cos(a),m.sin(a);limb((.11*x,.11*y,.32),(.30*x,.30*y,.61),.06,.04,light,'base');limb((.30*x,.30*y,.61),(.30*x,.30*y,.85),.04,.02,light,'base')
bones({'base':((0,0,0),(0,0,.65),None),'core':((0,0,.79),(0,0,1),'base')})
finish([('idle',60,lambda n,t:(0,m.tau*t if n=='core' else 0,0))])
def drone(name,war=False):
 start(name);base='body'
 frustum(0,0,.45,.22,.20,.16,.31,.27,black,8,base);frustum(0,0,.61,.31,.27,.17,.21,.19,steel if war else copper,8,base)
 jewel(0,-.24,.65,.10,cyan if war else blue,base)
 spec={'body':((0,0,.52),(0,0,.8),None)}
 for s in [-1,1]:
  bn='pod.'+('L' if s>0 else 'R');spec[bn]=((s*.23,0,.65),(s*.46,0,.65),base)
  limb((s*.2,0,.65),(s*.46,0,.65),.065,.09,edge if war else brass,bn)
  frustum(s*.43,0,.51,.15,.14,.23,.15,.14,steel if war else bronze,8,bn)
  frustum(s*.43,0,.46,.12,.12,.07,.14,.14,cyan if war else blue,8,bn)
  if war:
   limb((s*.43,-.1,.64),(s*.43,-.34,.64),.07,.045,black,bn);limb((s*.43,-.34,.64),(s*.43,-.36,.64),.065,.065,cyan,bn)
  else:
   limb((s*.19,-.07,.51),(s*.22,-.27,.37),.027,.023,brass,base);limb((s*.22,-.27,.37),(s*.09,-.36,.32),.026,.022,brass,base)
 bones(spec)
 finish([('idle',54,lambda n,t:(.07*m.sin(m.tau*t),0,0)),('run',24,lambda n,t:(.20 if n=='body' else -.15,0,0)),('attack' if war else 'repair',24,lambda n,t:(-.22*m.sin(m.pi*t) if n=='body' else .20*m.sin(m.pi*t),0,0))])
drone('repair_drone');drone('arcbolt_drone',True)
start('augmented_death_knight')
spec={'root':((0,0,.70),(0,0,.91),None),'chest':((0,0,.91),(0,0,1.23),'root'),'head':((0,0,1.23),(0,0,1.5),'chest')}
frustum(0,0,.64,.20,.135,.27,.21,.15,dark,bone='root');frustum(0,0,.89,.18,.13,.31,.32,.19,'404354',bone='chest');frustum(0,0,1.14,.39,.24,.13,.30,.18,edge,bone='chest');gem(0,-.18,1.05,.085,.16,cyan,'chest')
frustum(0,0,1.23,.14,.145,.19,.18,.16,bone,bone='head');frustum(0,.015,1.37,.18,.17,.18,.12,.12,steel,bone='head');box(0,-.13,1.39,.29,.07,.045,dark,'head')
for s in [-1,1]:
 box(s*.075,-.177,1.39,.065,.013,.023,cyan,'head')
 side='L' if s>0 else 'R';a='arm.'+side;f='fore.'+side;t='leg.'+side;l='shin.'+side
 spec[a]=((s*.29,0,1.18),(s*.38,0,.94),'chest');spec[f]=((s*.38,0,.94),(s*.41,-.03,.72),a)
 spec[t]=((s*.12,0,.78),(s*.18,0,.43),'root');spec[l]=((s*.18,0,.43),(s*.19,0,.13),t)
 frustum(s*.32,0,1.03,.21,.21,.22,.12,.12,steel,bone=a);frustum(s*.32,0,1.16,.21,.21,.065,.21,.21,edge,bone=a)
 limb((s*.31,0,1.12),(s*.38,0,.93),.09,.065,dark,a);limb((s*.38,0,.95),(s*.42,-.03,.72),.11,.09,steel,f)
 limb((s*.12,0,.79),(s*.18,0,.43),.135,.085,dark,t);limb((s*.18,0,.43),(s*.19,0,.13),.11,.10,steel,l)
 box(s*.19,-.075,.03,.23,.35,.16,steel,l);box(s*.18,-.081,.36,.19,.1,.16,edge,l)
 if s>0:
  box(.41,-.03,.67,.12,.14,.12,dark,f);limb((.42,-.07,.47),(.42,-.07,.96),.024,.025,gold,f);box(.42,-.07,.94,.24,.065,.06,edge,f);limb((.42,-.07,.98),(.42,-.07,1.59),.075,.012,edge,f,4)
 else:
  frustum(-.46,-.10,.68,.15,.07,.11,.23,.08,red,6,f);frustum(-.46,-.1,.79,.22,.08,.32,.21,.08,red,6,f);box(-.46,-.18,.91,.13,.04,.31,steel,f);gem(-.46,-.22,.98,.07,.13,cyan,f)
for s in [-1,1]:
 a='arm.'+('L' if s>0 else 'R')
 limb((s*.31,0,1.25),(s*.46,.01,1.60),.09,.006,edge,a,5)
 limb((s*.09,.02,1.48),(s*.23,.03,1.78),.067,.004,edge,'head',5)
for i in range(3):box(0,-.22,.98+i*.09,.19,.07,.035,cyan,'chest')
bones(spec)
def soldier(n,t,mode):
 a=2*m.pi*t;s=1 if n.endswith('L') else -1;part=n.split('.')[0];p=m.sin(a);h=(1-m.cos(a))/2
 if mode=='run':return ({'leg':.67*s*p,'shin':-.8*max(0,m.cos(a)*s),'arm':-.4*s*p,'fore':.27,'chest':.10}.get(part,0),0,0)
 if mode=='attack':return ({'arm':(1.4 if s>0 else .15)*h,'fore':.5*h,'chest':.15*h}.get(part,0),.3*h if part=='chest' else 0,0)
 return (.045*p if part in ('chest','head') else 0,0,0)
finish([(n,d,lambda p,t,n=n:soldier(p,t,n)) for n,d in [('idle',60),('run',24),('attack',30)]])
start('clanspear')
spec={'root':((0,0,.70),(0,0,.91),None),'chest':((0,0,.91),(0,0,1.23),'root'),'head':((0,0,1.23),(0,0,1.5),'chest')}
frustum(0,0,.64,.20,.135,.27,.21,.15,'374c43',bone='root');frustum(0,0,.89,.18,.13,.31,.32,.19,'854c2e',bone='chest');frustum(0,0,1.14,.34,.2,.10,.26,.15,'cfad69',bone='chest');gem(0,-.18,1.05,.085,.16,'cbb369','chest')
frustum(0,0,1.23,.14,.145,.19,.18,.16,'c48d5f',bone='head');frustum(0,.015,1.37,.18,.17,.10,.12,.12,'4a3028',bone='head');box(0,-.13,1.39,.29,.07,.045,'374c43','head')
for s in [-1,1]:
 box(s*.075,-.177,1.39,.065,.013,.023,'2c2526','head')
 side='L' if s>0 else 'R';a='arm.'+side;f='fore.'+side;t='leg.'+side;l='shin.'+side
 spec[a]=((s*.29,0,1.18),(s*.38,0,.94),'chest');spec[f]=((s*.38,0,.94),(s*.41,-.03,.72),a)
 spec[t]=((s*.12,0,.78),(s*.18,0,.43),'root');spec[l]=((s*.18,0,.43),(s*.19,0,.13),t)
 frustum(s*.32,0,1.03,.17,.18,.19,.12,.12,'854c2e',bone=a);frustum(s*.32,0,1.16,.17,.18,.045,.17,.18,'cfad69',bone=a)
 limb((s*.31,0,1.12),(s*.38,0,.93),.09,.065,'374c43',a);limb((s*.38,0,.95),(s*.42,-.03,.72),.11,.09,'854c2e',f)
 limb((s*.12,0,.79),(s*.18,0,.43),.135,.085,'374c43',t);limb((s*.18,0,.43),(s*.19,0,.13),.11,.10,'854c2e',l)
 box(s*.19,-.075,.03,.23,.35,.16,'854c2e',l);box(s*.18,-.081,.36,.19,.1,.16,'cfad69',l)
 if s>0:
  box(.41,-.03,.67,.12,.14,.12,'374c43',f);limb((.42,-.07,.05),(.42,-.07,1.76),.023,.023,'653b28',f);limb((.42,-.07,1.74),(.42,-.07,2.01),.07,.005,'b3c4b6',f,4)
 else:
  frustum(-.46,-.10,.68,.15,.07,.11,.23,.08,'627c45',6,f);frustum(-.46,-.1,.79,.22,.08,.32,.21,.08,'627c45',6,f);box(-.46,-.18,.91,.13,.04,.31,'854c2e',f);gem(-.46,-.22,.98,.07,.13,'cbb369',f)
for i in range(5):
 limb((0,.07,1.44+i*.019),(0,.21,1.64+i*.015),.049,.004,'b56e41','head',5)
bones(spec)
def soldier(n,t,mode):
 a=2*m.pi*t;s=1 if n.endswith('L') else -1;part=n.split('.')[0];p=m.sin(a);h=(1-m.cos(a))/2
 if mode=='run':return ({'leg':.67*s*p,'shin':-.8*max(0,m.cos(a)*s),'arm':-.4*s*p,'fore':.27,'chest':.10}.get(part,0),0,0)
 if mode=='attack':return ({'arm':(1.4 if s>0 else .15)*h,'fore':.5*h,'chest':.15*h}.get(part,0),.3*h if part=='chest' else 0,0)
 return (.045*p if part in ('chest','head') else 0,0,0)
finish([(n,d,lambda p,t,n=n:soldier(p,t,n)) for n,d in [('idle',60),('run',24),('attack',30)]])
start('horncrest_charger')
hide='768853';darkhide='405d43';horn='e3cba4';ridge='a77846'
spec={'root':((0,0,.78),(0,0,.99),None),'neck':((0,-.34,.92),(0,-.65,.91),'root'),'head':((0,-.65,.91),(0,-.97,.76),'neck'),'tail':((0,.52,.78),(0,1.15,.85),'root')}
limb((0,.55,.80),(0,-.38,.86),.40,.47,hide,'root',10);limb((0,-.35,.9),(0,-.68,.92),.28,.27,darkhide,'neck',10)
limb((0,-.55,.94),(0,-.88,.82),.29,.22,hide,'head',10)
# flared bony shield, brow horns and nose horn
limb((0,-.57,.94),(0,-.63,1.02),.49,.38,ridge,'head',10)
for s in [-1,1]:
 limb((s*.25,-.70,1.06),(s*.30,-1.14,1.21),.083,.009,horn,'head',6)
 for i in range(4):
  a=(i+.4)*m.pi/8
  limb((s*.4*m.sin(a),-.57,1.0+.38*m.cos(a)),(s*.54*m.sin(a),-.56,1.03+.53*m.cos(a)),.055,.005,horn,'head',5)
 box(s*.219,-.85,.92,.048,.065,.045,'e9b844','head')
 box(s*.239,-.86,.92,.014,.02,.044,'222323','head')
 for tag,y in [('front',-.30),('hind',.39)]:
  side='L' if s>0 else 'R';a=tag+'.'+side;l=tag+'lower.'+side
  spec[a]=((s*.28,y,.78),(s*.34,y,.43),'root');spec[l]=((s*.34,y,.43),(s*.33,y-.05,.15),a)
  limb((s*.28,y,.80),(s*.34,y,.43),.20,.13,hide,a);limb((s*.34,y,.43),(s*.33,y-.05,.15),.13,.105,darkhide,l)
  box(s*.33,y-.10,.02,.27,.36,.15,hide,l)
  for j in [-1,0,1]:limb((s*.33+j*.066,y-.22,.07),(s*.33+j*.066,y-.28,.035),.034,.012,horn,l,5)
limb((0,-.88,.91),(0,-1.02,1.15),.063,.005,horn,'head');limb((0,.48,.80),(0,1.21,.85),.18,.008,hide,'tail',9)
# tribal harness and blanket
box(0,.06,1.21,.64,.50,.06,'95532f','root')
for s in [-1,1]:
 box(s*.39,.07,.81,.08,.42,.35,'95532f','root');box(s*.44,.07,.99,.04,.36,.058,'d4a358','root')
bones(spec)
def charger(n,t,mode):
 p=m.sin(m.tau*t);q=(1-m.cos(m.tau*t))/2;s=1 if n.endswith('L') else -1;k=n.split('.')[0]
 return ((.53*s*p*(-1 if k.startswith('hind') else 1) if k.startswith(('front','hind')) else .1*p if k=='neck' else 0) if mode=='run' else -.32*q if mode=='attack' and k in ('neck','head') else .05*p if k=='neck' else 0,0,.12*p if k=='tail' else 0)
finish([(n,d,lambda p,t,n=n:charger(p,t,n)) for n,d in [('idle',60),('run',24),('attack',31)]])
