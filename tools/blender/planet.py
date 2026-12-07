"""
Planeta 3D girando -> fotogramas PNG con fondo transparente (para pasar a pixel art).

Uso (Blender 4.x, sin abrir la ventana):
  blender --background --factory-startup --python tools/blender/planet.py -- <carpeta_salida> [semilla] [estilo]

estilo: earth (tierra) | mars (rojo) | ice (helado)
Genera <carpeta_salida>/frame_00.png ... frame_15.png (256x256).
"""
import bpy
import math
import os
import sys

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else "planet_frames")
SEED = float(argv[1]) if len(argv) > 1 else 3.0
STYLE = argv[2] if len(argv) > 2 else "earth"
FRAMES = 16
SIZE = 256

STYLES = {
    #        océano/bajo           costa                tierra               alto/montaña         nubes  hielo
    "earth": [(0.02, 0.10, 0.35), (0.05, 0.35, 0.60), (0.15, 0.45, 0.12), (0.45, 0.35, 0.18), True, True],
    "mars":  [(0.30, 0.08, 0.03), (0.55, 0.18, 0.06), (0.75, 0.35, 0.12), (0.90, 0.60, 0.35), False, True],
    "ice":   [(0.10, 0.25, 0.45), (0.35, 0.60, 0.80), (0.75, 0.90, 0.98), (1.00, 1.00, 1.00), True, False],
}
low, coast, land, high, has_clouds, has_ice = STYLES.get(STYLE, STYLES["earth"])

os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# --- Render: Eevee, fondo transparente, sin suavizado extra (luego se pixela) ---
scene.render.engine = "BLENDER_EEVEE_NEXT"
scene.render.resolution_x = SIZE
scene.render.resolution_y = SIZE
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
scene.world = bpy.data.worlds.new("World")
scene.world.color = (0.035, 0.045, 0.09)  # luz ambiente: el lado de noche no se pierde en el espacio


def node(tree, kind, x=0, y=0, **values):
    n = tree.nodes.new(kind)
    n.location = (x, y)
    for key, value in values.items():
        n.inputs[key].default_value = value
    return n


# --- Planeta ---
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1)
planet = bpy.context.object
bpy.ops.object.shade_smooth()
mat = bpy.data.materials.new("Planet")
mat.use_nodes = True
t = mat.node_tree
t.nodes.clear()
out = node(t, "ShaderNodeOutputMaterial", 900, 0)
bsdf = node(t, "ShaderNodeBsdfPrincipled", 600, 0, Roughness=0.8)
coord = node(t, "ShaderNodeTexCoord", -900, 0)
noise = node(t, "ShaderNodeTexNoise", -650, 0, Scale=2.2, Detail=10.0, Roughness=0.6)
noise.noise_dimensions = "4D"
noise.inputs["W"].default_value = SEED
ramp = node(t, "ShaderNodeValToRGB", -350, 0)
cr = ramp.color_ramp
cr.interpolation = "CONSTANT"  # bandas de color planas: se ve "pixel" al reducir
cr.elements[0].position = 0.0
cr.elements[0].color = (*low, 1)
cr.elements[1].position = 0.5
cr.elements[1].color = (*coast, 1)
e = cr.elements.new(0.53)
e.color = (*land, 1)
e = cr.elements.new(0.64)
e.color = (*high, 1)
t.links.new(coord.outputs["Object"], noise.inputs["Vector"])
t.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])

color = ramp.outputs["Color"]
if has_ice:
    # Casquetes polares: |z| alto -> blanco
    sep = node(t, "ShaderNodeSeparateXYZ", -650, -300)
    absz = node(t, "ShaderNodeMath", -450, -300)
    absz.operation = "ABSOLUTE"
    pole = node(t, "ShaderNodeMath", -250, -300)
    pole.operation = "GREATER_THAN"
    pole.inputs[1].default_value = 0.9
    mix = node(t, "ShaderNodeMix", 100, -100)
    mix.data_type = "RGBA"
    mix.inputs["B"].default_value = (0.95, 0.97, 1.0, 1)
    t.links.new(coord.outputs["Object"], sep.inputs["Vector"])
    t.links.new(sep.outputs["Z"], absz.inputs[0])
    t.links.new(absz.outputs[0], pole.inputs[0])
    t.links.new(pole.outputs[0], mix.inputs["Factor"])
    t.links.new(color, mix.inputs["A"])
    color = mix.outputs["Result"]
t.links.new(color, bsdf.inputs["Base Color"])
t.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
planet.data.materials.append(mat)

# --- Nubes (esfera algo mayor, gira más rápido) ---
clouds = None
if has_clouds:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.025)
    clouds = bpy.context.object
    bpy.ops.object.shade_smooth()
    cm = bpy.data.materials.new("Clouds")
    cm.use_nodes = True
    cm.surface_render_method = "BLENDED"  # transparencia suave (sin grano)
    ct = cm.node_tree
    ct.nodes.clear()
    o = node(ct, "ShaderNodeOutputMaterial", 700, 0)
    mixs = node(ct, "ShaderNodeMixShader", 450, 0)
    transp = node(ct, "ShaderNodeBsdfTransparent", 200, 100)
    white = node(ct, "ShaderNodeBsdfPrincipled", 200, -150, Roughness=1.0)
    white.inputs["Base Color"].default_value = (1, 1, 1, 1)
    cc = node(ct, "ShaderNodeTexCoord", -600, 0)
    cn = node(ct, "ShaderNodeTexNoise", -400, 0, Scale=4.0, Detail=6.0, Roughness=0.55)
    cn.noise_dimensions = "4D"
    cn.inputs["W"].default_value = SEED + 10
    cramp = node(ct, "ShaderNodeValToRGB", -150, 0)
    cramp.color_ramp.interpolation = "CONSTANT"
    cramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    cramp.color_ramp.elements[1].position = 0.6
    cramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    ct.links.new(cc.outputs["Object"], cn.inputs["Vector"])
    ct.links.new(cn.outputs["Fac"], cramp.inputs["Fac"])
    ct.links.new(cramp.outputs["Color"], mixs.inputs["Fac"])
    ct.links.new(transp.outputs[0], mixs.inputs[1])
    ct.links.new(white.outputs[0], mixs.inputs[2])
    ct.links.new(mixs.outputs[0], o.inputs["Surface"])
    clouds.data.materials.append(cm)

# --- Atmósfera: brillo en el borde (fresnel) ---
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=1.07)
atmo = bpy.context.object
bpy.ops.object.shade_smooth()
am = bpy.data.materials.new("Atmosphere")
am.use_nodes = True
am.surface_render_method = "BLENDED"
at = am.node_tree
at.nodes.clear()
ao = node(at, "ShaderNodeOutputMaterial", 600, 0)
amix = node(at, "ShaderNodeMixShader", 350, 0)
atr = node(at, "ShaderNodeBsdfTransparent", 100, 100)
aem = node(at, "ShaderNodeEmission", 100, -100, Strength=1.6)
glow = {"earth": (0.35, 0.65, 1.0, 1), "mars": (1.0, 0.55, 0.3, 1), "ice": (0.7, 0.9, 1.0, 1)}
aem.inputs["Color"].default_value = glow.get(STYLE, glow["earth"])
lw = node(at, "ShaderNodeLayerWeight", -300, 0, Blend=0.35)
pw = node(at, "ShaderNodeMath", -50, 0)
pw.operation = "POWER"
pw.inputs[1].default_value = 5.0
at.links.new(lw.outputs["Facing"], pw.inputs[0])
at.links.new(pw.outputs[0], amix.inputs["Fac"])
at.links.new(atr.outputs[0], amix.inputs[1])
at.links.new(aem.outputs[0], amix.inputs[2])
at.links.new(amix.outputs[0], ao.inputs["Surface"])
atmo.data.materials.append(am)

# --- Luz y cámara ---
bpy.ops.object.light_add(type="SUN", rotation=(math.radians(60), math.radians(-35), math.radians(-40)))
sun = bpy.context.object
sun.data.energy = 4.0
bpy.ops.object.camera_add(location=(0, -6, 0), rotation=(math.radians(90), 0, 0))
cam = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 2.3
scene.camera = cam

# Eje inclinado como la Tierra: primero gira sobre su eje (Z) y luego se inclina (X)
for obj in (planet, clouds):
    if obj:
        obj.rotation_mode = "ZXY"

# --- Render de cada fotograma (vuelta completa = 16 fotogramas, sin salto al repetir) ---
for i in range(FRAMES):
    angle = 2 * math.pi * i / FRAMES
    planet.rotation_euler = (math.radians(15), 0, angle)
    if clouds:
        clouds.rotation_euler = (math.radians(15), 0, angle * 2)  # 2 vueltas: también enlaza
    scene.render.filepath = os.path.join(OUT, f"frame_{i:02d}.png")
    bpy.ops.render.render(write_still=True)

print("OK", OUT)
