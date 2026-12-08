"""aurelle_book: open book, shape only. Run: blender --background --python build_book.py -- <outdir>
Units: 1 = half the cover width. Cover 2.0 x 1.0 x 0.10 (slab, with a rounded spine tab in front centre), two page blocks
(0.88 wide each, 0.82 deep, 0.20 thick at the outer edge, rising to 0.34 at the spine and curling), gold trim band on the cover edge."""
import sys, math
from pathlib import Path
import bpy, bmesh
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "game_card"))
from prop_common import reset, clay
out = Path(sys.argv[sys.argv.index("--") + 1]).resolve(); out.mkdir(parents=True, exist_ok=True)
sc = reset()
sc.render.resolution_x, sc.render.resolution_y = 2048, 1024
mats = {"cover": clay("cover", 0.45), "trim": clay("trim", 0.8), "page": clay("page", 0.95)}

def mk(name, bm, mat):
    me = bpy.data.meshes.new(name); bm.normal_update(); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); ob.data.materials.append(mat); sc.collection.objects.link(ob)
    for p in me.polygons: p.use_smooth = False
    return ob

def prism(poly, z0, z1):  # extrude a convex-ish 2D outline between z0 and z1
    bm = bmesh.new()
    lo = [bm.verts.new((x, y, z0)) for x, y in poly]; hi = [bm.verts.new((x, y, z1)) for x, y in poly]
    bm.faces.new(lo[::-1]); bm.faces.new(hi)
    n = len(poly)
    for i in range(n): bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
    return bm

# cover outline (x, y); y>0 = back, y<0 = toward camera. Spine tab bulges in front in the centre.
W, D = 1.0, 0.44
def cover_outline(m=0.0):
    w, d = W - m, D - m
    pts = [(-w, d), (w, d), (w, -d), (0.20, -d), (0.20, -d - 0.10 + m * 0.5)]
    # tab: round bulge
    for k in range(1, 8):
        a = math.pi * k / 8
        pts.append((0.20 * math.cos(a), -d - 0.10 + m * 0.5 - 0.0 * a))
    return pts
# simpler explicit outline for the tab (stepped like the icon)
def outline(m):
    w, d = W - m, D - m
    return [(-w, d), (w, d), (w, -d), (0.30, -d), (0.30, -d - 0.09), (0.20, -d - 0.12), (-0.20, -d - 0.12), (-0.30, -d - 0.09), (-0.30, -d), (-w, -d)]
cover = mk("cover", prism(outline(0.0), 0.0, 0.10), mats["cover"])
trim = mk("trim", prism(outline(0.0), 0.085, 0.115), mats["trim"])  # gold lip around the top edge of the cover
inner = mk("cover_top", prism(outline(0.07), 0.115, 0.125), mats["cover"])

def pages(sign):
    # page block: x from spine gap to outer edge, y deep; top surface curves up toward the spine
    bm = bmesh.new(); nx, ny = 24, 6
    x_in, x_out = 0.0, 0.90; y0, y1 = -0.32, 0.34
    def top(u):  # u=0 gutter (low V), peak ~0.5 out, settles toward the cover at the outer edge
        return 0.125 + 0.05 + 0.15 * math.sin(math.pi * u ** 0.75) ** 0.8 * (1 - 0.25 * u)
    grid = [[None] * (nx + 1) for _ in range(ny + 1)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            u = i / nx; x = sign * (x_in + (x_out - x_in) * u); y = y0 + (y1 - y0) * j / ny
            # front edge slightly lower so the page fan reads
            z = top(u) - 0.02 * (1 - j / ny)
            grid[j][i] = bm.verts.new((x, y, z))
    for j in range(ny):
        for i in range(nx):
            f = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
            bm.faces.new(f if sign > 0 else f[::-1])
    # skirt down to the cover top (z=0.125) on all four sides
    base = lambda v: bm.verts.new((v.co.x, v.co.y, 0.125))
    ring = [grid[0][i] for i in range(nx + 1)] + [grid[j][nx] for j in range(1, ny + 1)] + [grid[ny][i] for i in range(nx - 1, -1, -1)] + [grid[j][0] for j in range(ny - 1, 0, -1)]
    bring = [base(v) for v in ring]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]; ba, bb = bring[k], bring[(k + 1) % len(ring)]
        bm.faces.new((a, b, bb, ba))
    bm.faces.new(bring)
    return mk("pages_" + ("R" if sign > 0 else "L"), bm, mats["page"])
pages(1); pages(-1)

# lights
ld = bpy.data.lights.new("key", "AREA"); ld.energy, ld.size = 250, 4
lo = bpy.data.objects.new("key", ld); sc.collection.objects.link(lo); lo.location = (-3, -4, 5)
lo.rotation_euler = (-lo.location).to_track_quat("-Z", "Y").to_euler()
cd = bpy.data.cameras.new("cam"); cd.type = "ORTHO"; cd.ortho_scale = 2.6
cam = bpy.data.objects.new("cam", cd); sc.collection.objects.link(cam); sc.camera = cam
tgt = (0, 0, 0.12)
def shoot(name, elev, azim, scale=2.6):
    cd.ortho_scale = scale
    r = 10; e, a = math.radians(elev), math.radians(azim)
    cam.location = (tgt[0] + r * math.cos(e) * math.sin(a), tgt[1] - r * math.cos(e) * math.cos(a), tgt[2] + r * math.sin(e))
    from mathutils import Vector
    cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = str(out / name); bpy.ops.render.render(write_still=True)
ELEV = float(sys.argv[sys.argv.index("--") + 2]) if len(sys.argv) > sys.argv.index("--") + 2 else 33
shoot("match.png", ELEV, 0, 2.5)
for n, e, a in [("t-front.png", 33, 0), ("t-45.png", 33, 45), ("t-side.png", 15, 90), ("t-top.png", 89, 0)]:
    shoot(n, e, a, 2.6)
bpy.ops.wm.save_as_mainfile(filepath=str(out / "aurelle_book.blend"))
