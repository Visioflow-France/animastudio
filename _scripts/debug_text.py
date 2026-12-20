import bpy, os
from mathutils import Vector

BASE = r"C:\Users\User\Desktop\Anima Studio"
FONT = os.path.join(BASE, "_scripts", "fonts", "Inter-SemiBold.ttf")
PREVIEW = os.path.join(BASE, "assets", "mascotte", "debug_letters.png")

bpy.ops.wm.read_factory_settings(use_empty=True)

font = bpy.data.fonts.load(FONT)
print(f"[FONT] name={font.name}")
cu = bpy.data.curves.new("LettersCurve", 'FONT')
cu.body = "ANIMA STUDIO"
cu.font = font
cu.size = 2.749
cu.space_character = 0.98
cu.align_x = 'LEFT'
cu.extrude = 0.06
cu.bevel_depth = 0.008
cu.bevel_resolution = 2
cu.resolution_u = 4
letters = bpy.data.objects.new("Letters", cu)
bpy.context.scene.collection.objects.link(letters)
bpy.context.view_layer.objects.active = letters
letters.select_set(True)
bpy.ops.object.convert(target='MESH')

me = letters.data
print(f"[MESH] verts={len(me.vertices)}")
xs = sorted(set(round(v.co.x, 4) for v in me.vertices))
gaps = [(round(xs[i+1]-xs[i], 4), round(xs[i], 3), round(xs[i+1], 3)) for i in range(len(xs)-1) if xs[i+1]-xs[i] > 0.05]
print(f"[GAPS] >0.05: {gaps}")
gaps2 = [(round(xs[i+1]-xs[i], 4)) for i in range(len(xs)-1) if xs[i+1]-xs[i] > 0.15]
print(f"[GAPS] >0.15: {gaps2}")
maxy = max(v.co.y for v in me.vertices); miny = min(v.co.y for v in me.vertices)
maxx = max(v.co.x for v in me.vertices)
print(f"[BBOX] x=[0, {maxx:.3f}] y=[{miny:.3f}, {maxy:.3f}]")

world = bpy.data.worlds.new("W"); bpy.context.scene.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
cam_data = bpy.data.cameras.new("Cam"); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 19
cam = bpy.data.objects.new("Cam", cam_data); cam.location = (9.5, 0.9, 10)
bpy.context.scene.collection.objects.link(cam); bpy.context.scene.camera = cam
scene = bpy.context.scene
scene.render.engine = 'CYCLES'; scene.cycles.samples = 32
scene.render.resolution_x = 1520; scene.render.resolution_y = 200
scene.render.filepath = PREVIEW
bpy.ops.render.render(write_still=True)
print("[DONE]")
