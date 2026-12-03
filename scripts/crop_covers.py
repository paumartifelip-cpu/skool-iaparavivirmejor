"""Recorta las portadas de los cursos de las capturas del classroom (uso único)."""
import sys, os
from PIL import Image

IMG_DIR, OUT = sys.argv[1], sys.argv[2]
K = 3024 / 2000
COLS = [354, 789, 1225]          # x izquierda (coordenadas de la captura a 2000 px)
W, H, PITCH = 415.5, 222.5, 460  # ancho, alto de la imagen y salto entre filas
# captura -> (y de la primera fila, nº de tarjetas)
SHOTS = [("1", 331, 6), ("2", 263, 6), ("3", 274, 6), ("4", 246, 6), ("5", 259, 6),
         ("6", 331, 6), ("9", 257, 6), ("8", 268, 6), ("7", 250, 4)]

def refine(im, x0, x1, y):
    best, by = -1, y
    px = im.load()
    for yy in range(y - 14, y + 15):
        d = 0
        for x in range(x0 + 20, x1 - 20, 6):
            a, b = px[x, yy], px[x, yy - 1]
            d += sum(abs(a[i] - b[i]) for i in range(3))
        if d > best:
            best, by = d, yy
    return by

n = 0
for name, y0, count in SHOTS:
    im = Image.open(os.path.join(IMG_DIR, name + ".png")).convert("RGB")
    for i in range(count):
        r, c = divmod(i, 3)
        x0, x1 = round(COLS[c] * K), round((COLS[c] + W) * K)
        top = refine(im, x0, x1, round((y0 + r * PITCH) * K))
        crop = im.crop((x0 + 2, top + 1, x1 - 2, top + round(H * K) - 2))
        n += 1
        crop.save(os.path.join(OUT, f"{n:02d}.jpg"), quality=90)
print("ok", n)
