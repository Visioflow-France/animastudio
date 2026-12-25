# Nettoie l'écran de la tablette dans cas-tablette.webp :
# - peint la dalle avec un dégradé sombre crédible (grain anti-banding)
# - préserve le stylet, les doigts et le pouce (masques de couleur par zone)
# - génère assets/projets/cas-tablette-clean.webp
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import os

import os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # racine du projet
SRC = "assets/projets/cas-tablette.webp"
OUT = "assets/projets/cas-tablette-clean.webp"

im = Image.open(SRC).convert("RGBA")
W, H = im.size            # 2560 x 1668
s = W / 1440.0

# Quadrilatère de la dalle (coordonnées base 1440, calibrées au clic)
quad = [(370, 148), (792, 72), (1032, 606), (588, 690)]
qn = [(x * s, y * s) for (x, y) in quad]

arr = np.array(im).astype(np.int16)
r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
bright = np.maximum(np.maximum(r, g), b)
skin = (r - b > 18) & (r > 55)
skin_soft = (r - b > 14) & (r > 42)
light = bright > 70

# Zone à peindre : l'intérieur de la dalle (léger retrait inclus plus bas)
pm = Image.new("L", (W, H), 0)
ImageDraw.Draw(pm).polygon([(int(x), int(y)) for (x, y) in qn], fill=255)
paint = np.array(pm) > 0

# Zones préservées (dans la dalle uniquement)
keep = np.zeros((H, W), bool)

def zone(x0, y0, x1, y1, cond):
    global keep
    x0, y0, x1, y1 = int(x0 * s), int(y0 * s), int(x1 * s), int(y1 * s)
    sub = np.zeros((H, W), bool)
    sub[max(0, y0):y1, max(0, x0):x1] = True
    keep = keep | (sub & cond)

# Stylet + doigts (le stylet s'efface en douceur avant de toucher l'écran)
zone(770, 138, 1045, 318, light | skin)
# Pouce gauche (peau, ombres comprises)
zone(420, 352, 592, 778, skin)
zone(420, 352, 592, 778, skin_soft)

keep &= paint

# Le visage du joueur (maquette Footpass) touche le bout du pouce : retrait forcé
fx0, fy0 = int(549 * s), int(368 * s)
fx1, fy1 = int(616 * s), int(454 * s)
keep[fy0:fy1, fx0:fx1] = False

# ── Composantes connectées : seuls les amas qui touchent le stylet, les
#    doigts ou le pouce survivent (les lettres et visages isolés tombent). ──
seeds = Image.new("L", (W, H), 0)
sd = ImageDraw.Draw(seeds)
def seed_line(p0, p1, w):
    sd.line([(p0[0] * s, p0[1] * s), (p1[0] * s, p1[1] * s)], fill=255, width=int(w * s))
seed_line((1000, 190), (820, 320), 26)             # axe du stylet
seed_line((890, 240), (900, 280), 30)              # cœur des doigts
seed_line((560, 395), (480, 660), 34)              # axe du pouce
seed_m = (np.array(seeds) > 0) & keep

# Propagation (BFS) sur masque réduite x4, puis remontée pleine résolution
f = 4
small = keep[::f, ::f]
seed_s = seed_m[::f, ::f]
hh, ww = small.shape
visited = np.zeros(small.shape, bool)
stack = list(zip(*np.nonzero(seed_s)))
while stack:
    y, x = stack.pop()
    if y < 0 or x < 0 or y >= hh or x >= ww or visited[y, x] or not small[y, x]:
        continue
    visited[y, x] = True
    stack.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
full = np.repeat(np.repeat(visited, f, axis=0), f, axis=1)[:H, :W]
keep = full & keep

# Adoucir le bord des zones préservées (fondu 4px)
keepim = Image.fromarray((keep * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2.5))
keepf = np.array(keepim) > 30

# Bord de la dalle adouci (fondu 2px vers le châssis)
paintim = Image.fromarray((paint * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.6))
paintf = np.array(paintim) > 60

final_paint = paintf & ~keepf

# Dégradé de dalle : léger éclairage haut-gauche -> sombre bas, + grain
ys, xs = np.nonzero(np.array(pm) > 0)
y_min, y_max = ys.min(), ys.max()
yy = np.linspace(0, 1, H)[:, None, None]
top = np.array([22, 24, 29], dtype=float)
bot = np.array([10, 11, 14], dtype=float)
grad = top[None, None, :] * (1 - yy) + bot[None, None, :] * yy
xx = np.linspace(0, 1, W)[None, :, None]
grad = grad + np.array([6, 6, 8], dtype=float)[None, None, :] * (1 - xx)
rng = np.random.default_rng(7)
noise = rng.normal(0, 1.6, (H, W, 1))
grad = np.clip(grad + noise, 0, 255)

out = np.array(im).copy()
sel = final_paint
out[sel, 0:3] = grad[sel, 0:3].astype("uint8")
# Alpha inchangé (la zone de la dalle est opaque)

res = Image.fromarray(out, "RGBA")
res.save(OUT, "WEBP", quality=92)
print("OK ->", OUT, res.size)
