# Make the app icons from the baked city: a little skyline on a sky gradient, at pixel scale, scaled up sharp.
# Run: python3 tools/icons.py   (needs Pillow)
import json
from PIL import Image
meta = json.load(open('assets/city.json'))['s']
atlas = Image.open('assets/city.png').convert('RGBA')
def spr(k):
    x, y, w, h, ax, ay = meta[k]
    return atlas.crop((x, y, x + w, y + h)), ax, ay
S = 256
im = Image.new('RGBA', (S, S))
for y in range(S):
    t = y / S
    c = (int(70 + 120 * t), int(150 + 80 * t), int(230 + 20 * t), 255)
    for x in range(S): im.putpixel((x, y), c)
# sun
for y in range(S):
    for x in range(S):
        if (x - 200) ** 2 + (y - 50) ** 2 < 20 ** 2: im.putpixel((x, y), (255, 226, 120, 255))
def put(k, tx, ty):
    s, ax, ay = spr(k); im.alpha_composite(s, (tx - ax, ty - ay))
for k, i, j in [('grass0', 0, 0), ('grass1', 1, 0), ('grass2', 0, 1), ('grass3', 1, 1)]: pass
base_x, base_y = 128, 124
tiles = []
for j in range(-3, 5):
    for i in range(-3, 5):
        tiles.append((i, j))
for i, j in sorted(tiles, key=lambda p: p[0] + p[1]):
    k = 'road10' if j == 1 else 'road5' if i == 1 else 'grass%d' % ((i * 7 + j * 3) % 4)
    if i == 1 and j == 1: k = 'road15'
    put(k, base_x + (i - j) * 32, base_y + (i + j) * 16)
for k, i, j in sorted([('res8_1', -1, -1), ('res7_0', 2, -1), ('res3_0', -1, 2), ('court', 2, 2)], key=lambda p: p[1] + p[2]):
    put(k, base_x + (i - j) * 32, base_y + (i + j) * 16)
for n in (512, 192, 180, 32):
    out = (im.resize((n, n), Image.NEAREST) if n % S == 0 else im.resize((n, n), Image.LANCZOS)).convert('RGB')
    out.save('icons/icon-%d.png' % n)
print('icons written')
