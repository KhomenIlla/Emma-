# -*- coding: utf-8 -*-
# Процедурная генерация фото-досок: шашечный рисунок + текстура (наши, без чужих ассетов)
import math, random
from PIL import Image, ImageDraw, ImageFilter

random.seed(42)
S = 800
SQ = S // 8

def noise_lines(draw, x0, y0, size, color, alpha, n, horizontal=True):
    for _ in range(n):
        off = random.uniform(2, size - 2)
        w = random.choice([1, 1, 2])
        if horizontal:
            y = y0 + off
            draw.line([(x0 + random.uniform(0, size * .2), y), (x0 + size - random.uniform(0, size * .2), y)],
                      fill=color + (alpha,), width=w)
        else:
            x = x0 + off
            draw.line([(x, y0 + random.uniform(0, size * .2)), (x, y0 + size - random.uniform(0, size * .2))],
                      fill=color + (alpha,), width=w)

def make_board(path, light, dark, decor, fmt='PNG'):
    img = Image.new('RGBA', (S, S))
    d = ImageDraw.Draw(img, 'RGBA')
    for row in range(8):
        for col in range(8):
            light_sq = (row + col) % 2 == 0
            x0, y0 = col * SQ, row * SQ
            d.rectangle([x0, y0, x0 + SQ, y0 + SQ], fill=light if light_sq else dark)
            # лёгкая вариация тона каждого поля
            jitter = random.randint(-10, 10)
            base = light if light_sq else dark
            overlay = tuple(max(0, min(255, c + jitter)) for c in base[:3]) + (28,)
            d.rectangle([x0, y0, x0 + SQ, y0 + SQ], fill=overlay)
            decor(d, x0, y0, SQ, light_sq)
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    # тонкая рамка
    d.rectangle([0, 0, S - 1, S - 1], outline=(0, 0, 0, 90), width=3)
    img.convert('RGB').save(path, fmt, optimize=True, quality=85)

# Дерево: волокна горизонтальные у светлых, вертикальные у тёмных
def wood(d, x0, y0, size, light):
    c = (86, 56, 32) if not light else (150, 116, 80)
    noise_lines(d, x0, y0, size, c, 40, 7, horizontal=light)
    noise_lines(d, x0, y0, size, (60, 38, 20) if not light else (120, 92, 62), 26, 3, horizontal=not light)

# Море: мягкие волны-дуги
def sea(d, x0, y0, size, light):
    c = (30, 60, 80) if not light else (90, 130, 155)
    for i in range(4):
        y = y0 + (i + 1) * size / 5 + random.uniform(-4, 4)
        d.arc([x0 + 4, y - 8, x0 + size - 4, y + 8], 200, 340, fill=c + (45,), width=2)

# Мрамор: прожилки — ломаные со сглаживанием
def marble(d, x0, y0, size, light):
    c = (40, 60, 75) if not light else (140, 140, 145)
    for _ in range(3):
        x, y = x0 + random.uniform(0, size), y0 + random.uniform(0, size)
        pts = [(x, y)]
        for _ in range(4):
            x += random.uniform(-size / 3, size / 3); y += random.uniform(-size / 3, size / 3)
            pts.append((max(x0, min(x0 + size, x)), max(y0, min(y0 + size, y))))
        d.line(pts, fill=c + (60,), width=2, joint='curve')
    for _ in range(14):
        px, py = x0 + random.uniform(0, size), y0 + random.uniform(0, size)
        d.point((px, py), fill=c + (90,))

make_board('assets/boards/brown.png', (214, 188, 151), (122, 82, 49), wood)
make_board('assets/boards/blue.png', (213, 227, 234), (108, 143, 163), sea)
make_board('assets/boards/marble.jpg', (231, 229, 224), (136, 148, 156), marble, fmt='JPEG')
print('доски сгенерированы')
