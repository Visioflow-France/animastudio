import bpy, os

BASE = r"C:\Users\User\Desktop\Anima Studio"

def probe(path, label):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try:
        font = bpy.data.fonts.load(path)
    except Exception as e:
        print(f"[PROBE] {label}: LOAD FAIL {e}")
        return
    for body in ("H", "ANIMA STUDIO"):
        cu = bpy.data.curves.new("t", 'FONT')
        cu.body = body
        cu.font = font
        cu.size = 1.0
        cu.align_x = 'LEFT'
        ob = bpy.data.objects.new("t", cu)
        bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob
        ob.select_set(True)
        bpy.ops.object.convert(target='MESH')
        me = ob.data
        ys = [v.co.y for v in me.vertices]
        xs = [v.co.x for v in me.vertices]
        print(f"[PROBE] {label} '{body}': capH={max(ys):.4f} width={max(xs)-min(xs):.4f}")
        bpy.data.objects.remove(ob)
        bpy.data.meshes.remove(me)
        bpy.data.curves.remove(cu)

probe(os.path.join(BASE, "_scripts", "fonts", "Inter-SemiBold.ttf"), "Inter-SB")
# comparer avec la fonte par défaut de Blender
bpy.ops.wm.read_factory_settings(use_empty=True)
cu = bpy.data.curves.new("t", 'FONT')
cu.body = "H"
cu.size = 1.0
ob = bpy.data.objects.new("t", cu)
bpy.context.scene.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob
ob.select_set(True)
bpy.ops.object.convert(target='MESH')
ys = [v.co.y for v in ob.data.vertices]
print(f"[PROBE] Bfont-default 'H': capH={max(ys):.4f}")
