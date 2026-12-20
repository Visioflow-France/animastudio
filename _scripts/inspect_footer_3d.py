import bpy, os
from mathutils import Vector

BASE = r"C:\Users\User\Desktop\Anima Studio"
GLB = os.path.join(BASE, "assets", "mascotte", "anima_footer_3d.glb")
OUT = os.path.join(BASE, "assets", "mascotte", "footer_3d_zoom.png")

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)

world = bpy.data.worlds.new("World"); bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.961, 0.949, 0.929, 1)

def add_area(name, loc, energy, target):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.size = 7
    lo = bpy.data.objects.new(name, ld); lo.location = loc
    d = Vector(target) - Vector(loc)
    lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(lo)

add_area("key", (-3.5, 9, 6), 4200, (0, 0.8, 0))   # plus vertical : ombre visible sous le yeti
add_area("fill", (7, 7, 8), 1500, (0, 1, 0))

cam_data = bpy.data.cameras.new("Cam"); cam_data.type = 'ORTHO'
cam_data.ortho_scale = 5.2
cam = bpy.data.objects.new("Cam", cam_data)
cam.location = (-1.87, 1.0, 10)   # centré sur le yeti
bpy.context.scene.collection.objects.link(cam)
bpy.context.scene.camera = cam

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 96
scene.render.resolution_x = 900
scene.render.resolution_y = 460
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print("[DONE]")
