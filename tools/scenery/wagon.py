"""Run from repository root with trimesh 5.2.5 and numpy. Coordinates are Y up."""
import numpy as np
import trimesh as tm

parts = []
oak, sap, iron, red = '794525', 'b97a40', '41404a', '9e3325'

def piece(mesh, pos, color, roll=0, yaw=0):
    mesh.apply_transform(tm.transformations.euler_matrix(roll, yaw, 0))
    mesh.apply_translation(pos)
    # Babylon converts linear glTF vertex colors back to display space.
    rgb = (np.array(list(bytes.fromhex(color))) / 255) ** 2.2 * 255
    mesh.visual.vertex_colors = np.tile([*rgb, 255], (len(mesh.vertices), 1)).astype('uint8')
    parts.append(mesh)

def board(pos, size, color, roll=0, yaw=0):
    piece(tm.creation.box(size), pos, color, roll, yaw)

for i in range(7):
    board((0, .72, (i-3)*.19), (2.55,.13,.18), sap if i%2 else oak)
for side in [-1,1]:
    for end in [-1,1]:
        board((end*1.14,1.13,side*.69), (.13,1.13,.13), oak)
        board((end*1.14,1.61,side*.69), (.16,.13,.16), iron)
    for i in range(3):
        broken = i==2 and side==-1
        board((-.61 if broken else 0,.9+i*.26,side*.64),
              (1.32 if broken else 2.55,.23,.11), [oak,sap,red][i])
        board((side*1.22,.9+i*.26,0), (.12,.22,1.24), [sap,oak,red][i])
    board((2.03,.57,side*.39), (1.85,.14,.13), oak)
for x in [-.84,.84]:
    board((x,.54,0), (.16,.16,1.96), iron)
    for side in [-1,1]:
        lost = x>0 and side==-1
        center = (-.22,.16,-1.65) if lost else (x,.56,side*.89)
        tilt = np.pi/2 if lost else 0
        for radius,thickness,color in [(.48,.085,sap),(.55,.038,iron)]:
            piece(tm.creation.torus(radius,thickness,major_sections=12,minor_sections=5),center,color,tilt)
        for i in range(4):
            spoke=tm.creation.box((.94,.066,.075))
            spoke.apply_transform(tm.transformations.rotation_matrix(i*np.pi/4,[0,0,1]))
            piece(spoke,center,oak,tilt)
        piece(tm.creation.cylinder(.13,.25,sections=8),center,iron,tilt)
board((1.1,.06,-1.5),(1.3,.09,.19),sap,yaw=.63)
wagon=tm.util.concatenate(parts)
wagon.export('assets/env/wreck.glb', include_normals=True)
