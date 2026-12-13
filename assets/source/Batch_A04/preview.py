import bpy as b, math, os
from mathutils import Vector
os.chdir(os.path.dirname(os.path.abspath(__file__)))
P=b.ops
names=['rail_workshop','bone_bastion','ledger_annex','raptor_pen','beast_enclosure','spirit_lodge']
for i,name in enumerate(names):
 P.wm.read_factory_settings(use_empty=True);P.import_scene.gltf(filepath=os.path.abspath(name+'.glb'))
 s=b.context.scene;rig=next((o for o in s.objects if o.type=='ARMATURE'),None)
 if rig:
  rig.animation_data.use_nla=False;rig.animation_data.action=next(a for a in b.data.actions if a.name.startswith('idle'));s.frame_set(6)
 P.object.camera_add(location=(3,-5,4));cam=s.camera=b.context.object;target=Vector((0,0,.65));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.4
 s.world=b.data.worlds.new('world');s.world.color=(.8,.81,.83);s.view_settings.view_transform='Standard';s.render.engine='CYCLES';s.cycles.use_denoising=False;s.cycles.samples=20;s.cycles.max_bounces=1;s.render.resolution_x=300;s.render.resolution_y=280;s.render.resolution_percentage=100
 P.object.light_add(type='SUN',rotation=(.6,-.45,-.45));b.context.object.data.energy=1.6
 s.render.filepath=os.path.abspath(name+'.png');P.render.render(write_still=True)
