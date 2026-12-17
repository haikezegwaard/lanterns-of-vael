import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[1])
for o in bpy.data.objects: print(o.type, o.name, [round(v,3) for v in o.dimensions], [round(v,3) for v in o.scale], [round(v,2) for v in o.rotation_euler])
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for b in arm.data.bones:
    if any(k in b.name for k in ['Hips','Spine','Neck','Head','Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase']) and 'Hand' not in b.name.replace('LeftHand','').replace('RightHand','') and not any(f in b.name for f in ['Thumb','Index','Middle','Ring','Pinky']):
        h=arm.matrix_world@b.head_local; t=arm.matrix_world@b.tail_local; print(b.name.split(':')[-1], [round(v,3) for v in h], [round(v,3) for v in t])
