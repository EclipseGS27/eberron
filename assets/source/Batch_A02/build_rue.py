import bpy as b,math as m,os
from mathutils import Vector as V
os.chdir(os.path.dirname(os.path.abspath(__file__)))
P=b.ops
def make(r):
 P.wm.read_factory_settings(use_empty=True)
 name='ruehnar'
 def v(x,y,z=0):return V((x,-z,y))*.01
 pts=[];fs=[];cs=[];weights=[]
 def add(p,c,k):
  if B=='head' and 164<=p.z<=172 and p.y<=-19.49 and abs(p.x)<13 and c not in (hair,'383a42','1e252a','45474d'):
   p.y=-19.8+(p.x*p.x)/35+(168-p.z)*.13+(p.y+19.5)*.28
  pts.append(p*.01);weights.append(B)
  cs.append(tuple((a/255)**2.2*k for a in bytes.fromhex(c))+(1,))
 def sweep(c,rows,n=8,s=1,axis=0):
  st=len(pts)
  for i,(x,y,z,w,h) in enumerate(rows):
   for j in range(n):
    a=m.tau*j/n;dx=w*m.sin(a);dz=h*m.cos(a)
    p=V((s*x+dx,-z-dz,y)) if not axis else V((s*x+dx,-z,y-dz))
    add(p,c,(.56+.52*i/(len(rows)-1))*(1+.09*m.cos(a+.6)))
   if i:
    for j in range(n):
     q=st+(i-1)*n+j;t=st+(i-1)*n+(j+1)%n;fs.append((q,t,t+n,q+n))
  fs.extend([tuple(reversed(range(st,st+n))),tuple(range(len(pts)-n,len(pts)))])
 def disc(c,x,y,z,w,h,s=1,n=8):
  sweep(c,[(x,y,z,w,h),(x,y,z+0.45,w*.86,h*.86),(x,y,z+.65,w*.55,h*.55)],n,s,1)
 def ring(c,y,Y,w,W,h,H,x=0,z=0,n=10):sweep(c,[(x,y,z,w,h),(x,Y,z,W,H)],n)
 D='26322f';K='151e23';L='37434a';T='687570';G='ba914f';F='ecdfa7';A='6cceae';R='e1c5a0';E='fce5b4';skin='dd9965';hair='22252c'
 B='root';bones={B:((0,88),(0,104),None),'spine':((0,104),(0,151),B),'head':((0,151),(0,181),'spine')}
 ring(D,79,100,19,19,13,14);ring(L,90,103,23,21,16,15)
 disc(G,0,97,16,9,7);disc(K,0,97,18,6,4);disc(A,0,97,20,3,3,1,4)
 B='spine'
 sweep(R,[(0,98,0,22,15),(0,107,0,19,14),(0,134,0,30,19),(0,143,0,31,16),(0,151,0,12,11)],12)
 ring(G,102,104,22,21,15,15)
 ring(D,143,160,11,16,11,14)
 for y in [110,117,124]:disc(G,0,y,16+(y-110)*.19,1.65,1.65,1,6)
 for s in [-1,1]:
  def l(c,rows,n=8):sweep(c,rows,n,s)
  l(G,[(0,125,18,1,2),(12,138,16,6,3),(26,144,7,9,8),(19,151,4,5,5)])
  l('303532',[(3,130,19,1,2),(15,140,17,6,3),(25,145,8,7,8),(19,151,5,4,6)])
  l(R,[(14,99,-7,7,7),(22,85,-8,8,7),(26,62,-11,3,5)][::-1])
 sweep(G,[(0,127,20,1,2),(0,139,20,8,5),(0,147,15,5,4),(0,151,13,8,5)])
 disc(F,0,137,25,4,6,1,4);disc(A,0,137,27,3,4,1,4)
 # asymmetric mantle and split embroidered coat
 ring('24684e',91,104,24,22,17,16)
 sweep('24684e',[(17,55,-4,7,7),(14,84,3,10,9),(14,99,13,10,4)],8)
 sweep('303739',[(13,104,16,8,4),(15,132,17,15,5),(18,145,10,14,8)],8)
 for t in [-1,1]:
  sweep(R,[(21,46,-8,12,6),(19,65,-7,13,8),(15,91,-6,11,8),(13,101,-4,6,6)],8,t)
 B='head'
 sweep(skin,[(0,150,6,7,8),(0,155,5,13,13),(0,165,3,18,17),(0,177,2,19,18),(0,187,1,16,15),(0,191,1,9,9)],16)
 for s in [-1,1]:
  l(skin,[(16,160,2,2,2),(19,166,1,4,4),(32,176,-1,.5,.5)])
  disc(K,7.4,168.6,19.5,5.3,3.4,s)
  disc('fff0ce',7.4,168,20,4.8,2.9,s)
  disc('496e53',6.6,168,21,2.9,3.3,s)
  disc(K,6.6,168.4,22,2,2.6,s)
  disc('ffffff',6.1,169.5,23,.8,.9,s,5)
  l('23292d',[(2,172,20,1,.6),(7,174,20,5,1.2),(11,175.4,18,3,.7)],5)
 sweep('f3985b',[(0,162,20,2.4,2),(0,164,21,1.7,2.6),(0,168,19,1,1)],6)
 sweep('833728',[(0,158,18.5,3,.7),(0,158.8,18.7,5,.8),(3,159.7,18,2,.6)],6)
 sweep('24262d',[(0,156,-7,14,11),(0,174,-5,22,20),(0,186,-2,22,21),(0,195,0,14,14),(0,197,0,6,7)],12)
 for i in range(15):
  a=i*m.tau/15;X=m.sin(a);Z=m.cos(a);h=157+20*max(Z,0)+3*m.sin(i*13)
  sweep([hair,'383a42','1e252a','45474d'][i%4],[(X*26+4,h,Z*24,.25,.25),(X*20+3,h+5,Z*21,5,5),(X*18,182+2*m.sin(i),Z*17,8,8),(X*10-4,193,Z*10,8,7),(-4,197,1,3,3)],6)
 for s in [-1,1]:
  l('34363e',[(16,170+3*s,17,.2,.2),(12,181,20,5,4),(6,190,16,8,7),(-3,196,6,4,4)],7)
 sweep('444651',[(-7,191,4,6,5),(-10,199,7,5,3),(-4,204,7,3,2),(6,205,7,.2,.2)],6)
 for s in [-1,1]:
  side='L' if s>0 else 'R';a='arm.'+side;f='forearm.'+side;t='thigh.'+side;u='shin.'+side
  bones[a]=((s*30,137),(s*40,109),'spine');bones[f]=((s*40,109),(s*45,86),a)
  bones[t]=((s*11,89),(s*17,52),'root');bones[u]=((s*17,52),(s*20,14),t)
  B=t;l(D,[(17,47,3,8,9),(17,55,3,11,12),(14,72,0,13,14),(11,91,0,11,13)])
  B=u;l(L,[(21,9,1,10,11),(20,26,0,9,10),(18,45,2,13,14),(17,55,3,9,10)])
  l(K,[(22,0,7,14,21),(22,5,7,14,21)])
  l('344347',[(22,4,7,14,21),(22,9,8,14,20),(20,16,3,10,12),(20,21,0,10,11)])
  for y,c,w in [(17,D,11),(21,G,11),(37,G,14),(39,'283037',15),(48,G,15)]:
   l(c,[(19,y,1,w,w+1),(19,y+(9 if y==39 else 2),1,w+.5,w+1)])
  disc(G,20,41,16,5,7,s,4);disc(T,20,41,18,3,4,s,4)
  B=a;l(D,[(40,104,0,7,8),(39,113,0,10,11),(33,135,0,13,13),(29,142,0,9,9)])
  l(G,[(34,126,0,15,16),(34,130,0,16,17)])
  l(R if s<0 else L,[(34,130,0,16,17),(32,142,0,14,15),(29,148,0,8,9)])
  l(E if s<0 else T,[(32,142,0,14,15),(29,148,0,9,10),(28,149,0,6,7)])
  disc(G,34,136,16,4,4,s,4)
  B=f;w=15 if s==1 else 10
  l(L,[(46,84,11,8,9),(43,97,6,w,w),(40,111,0,w-2,w-2)])
  for y,z,c in [(85,11,G),(91,9,T),(102,4,G),(106,2,D)]:
   l(c,[(44,y,z,w,w),(43,y+4,z-1,w+1,w+1)])
  if False:
   disc(K,44,97,21,10,11);disc(G,44,97,23,9,10);disc('048bac',44,97,25,7,8);disc(A,44,98,27,5,6,1,6)
  l('293a37',[(46,69,16,6,7),(47,75,16,10,10),(46,86,12,9,9)])
  for i in range(3):l(L,[(41+i*5,70,21,2,3),(41+i*5,78,22,3,4),(41+i*5,81,22,2,3)],5)
  l(T,[(37,75,19,2,3),(39,82,20,4,5),(41,85,16,3,4)],6)
  if s<0:
   # carried spear aligned with forearm; clearly visible in silhouette
   B=f
   sweep('312b3a',[(s*46,8,20,2.5,2.5),(s*46,84,20,2.5,2.5),(s*46,180,20,2.5,2.5)],8)
   sweep(G,[(s*46,179,20,3,3),(s*46,187,20,4,4)],8)
   sweep('719b9e',[(s*46,185,20,2,1),(s*46,191,20,9,2),(s*46,211,20,5,2),(s*46,228,20,.2,.15)],4)
  B='root'
 mesh=b.data.meshes.new(name);mesh.from_pydata(pts,[],fs);mesh.update()
 obj=b.data.objects.new(name,mesh);b.context.collection.objects.link(obj)
 col=mesh.color_attributes.new(name='Paint',type='FLOAT_COLOR',domain='POINT')
 for i,c in enumerate(cs):col.data[i].color=c
 ma=b.data.materials.new('Ember');ma.use_nodes=True;nt=ma.node_tree;node=nt.nodes.new('ShaderNodeVertexColor');node.layer_name='Paint';bs=nt.nodes.get('Principled BSDF');nt.links.new(node.outputs[0],bs.inputs[0]);bs.inputs['Roughness'].default_value=.82;mesh.materials.append(ma)
 arm=b.data.armatures.new('humanoid');rig=b.data.objects.new('rig',arm);b.context.collection.objects.link(rig);b.context.view_layer.objects.active=rig;rig.select_set(True);P.object.mode_set(mode='EDIT')
 for key,(a,z,parent) in bones.items():
  e=arm.edit_bones.new(key);e.head=v(*a);e.tail=v(*z);e.align_roll(V((0,-1,0)))
  if parent:e.parent=arm.edit_bones[parent]
  obj.vertex_groups.new(name=key).add([i for i,w in enumerate(weights) if w==key],1,'REPLACE')
 P.object.mode_set(mode='OBJECT');obj.parent=rig;obj.modifiers.new('skin','ARMATURE').object=rig
 sc=b.context.scene;sc.render.fps=30;rig.animation_data_create()
 for clip,dur in [('idle',60),('run',24),('cast',36),('attack',24)]:
  act=b.data.actions.new(clip);act.use_fake_user=True;rig.animation_data.action=act
  for i in range(9):
   frame=1+i*dur/8;phase=i*m.pi/4;wave=m.sin(phase);pulse=(1-m.cos(phase))/2
   for p in rig.pose.bones:
    p.rotation_mode='XYZ';x=y=z=0;s=1 if p.name.endswith('L') else -1;k=p.name.split('.')[0]
    if clip=='idle':
     x={'spine':.025,'head':-.04,'arm':.05*s}.get(k,0)*wave
     if k=='forearm':x=.24+.16*s+.07*wave
     if k=='arm':x+=.10*s
     if k=='head':y=.12*wave
    if clip=='run':x={'thigh':.61*s*wave,'shin':-.88*max(0,s*m.cos(phase)),'arm':-.58*s*wave,'forearm':.62,'spine':.12}.get(k,0)
    if clip in ('cast','attack'):
     x={'spine':.13,'arm':1.39 if s>0 else -.42,'forearm':.3 if s>0 else .7,'head':-.17}.get(k,0)*pulse
     if k=='spine':y=-.28*pulse
     if clip=='attack' and k=='arm' and s<0:x=1.3*pulse
     if k=='forearm' and s>0:x+=.58*m.sin(phase)*pulse
    p.rotation_euler=(x,y,z);p.keyframe_insert('rotation_euler',frame=frame)
  rig.animation_data.action=None;tr=rig.animation_data.nla_tracks.new();tr.name=clip;tr.strips.new(clip,1,act);tr.mute=True
 for tr in rig.animation_data.nla_tracks:tr.mute=False
 sc.frame_set(1)
 P.wm.save_as_mainfile(filepath=os.path.abspath(name+'.blend'))
 P.export_scene.gltf(filepath=os.path.abspath(name+'.glb'),export_animation_mode='NLA_TRACKS')
 print('DONE',name,len(mesh.polygons))
for i in (0,):make(i)
