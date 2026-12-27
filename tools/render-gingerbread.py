"""Рендер матовой пряничной пластинки для «Хоровода».

Нужны Python 3, NumPy и Pillow с поддержкой WebP.
Установка: python3 -m pip install numpy pillow
Проверочный рендер: python3 tools/render-gingerbread.py preview.webp

Исходный холст — 640 × 640 единиц, как у дорожек секвенсора.
Мелкая фактура считывается из skins/01/baked-crumb.jpg.
Этот скрипт воспроизводит корж прежней версии. Новый рельефный корж хранится в skins/01/lace-piernik.webp.
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


SIZE = 1152
UNITS = 640
SCALE = SIZE / UNITS


def noise(rng, cells):
    # Непрерывное неоднородное поле теста, независимо от формы контура.
    grid = rng.standard_normal((cells, cells)).astype('float32')
    return np.asarray(Image.fromarray(grid).resize((SIZE, SIZE), Image.Resampling.BICUBIC))


def lobe(angle, degrees, width):
    delta = angle - np.deg2rad(degrees)
    return np.exp(-(np.arctan2(np.sin(delta), np.cos(delta)) / width) ** 2)


def add_pores(rng, signed):
    cavities = np.zeros_like(signed)
    sugar = np.zeros_like(signed)
    for _ in range(10200):
        ix, iy = rng.integers(SIZE, size=2)
        if signed[iy, ix] < 2:
            continue
        pore = rng.random() < .80
        r = (rng.lognormal(-.18, .65) if pore else rng.lognormal(-.67, .47)) * SCALE
        rx = min(r * rng.uniform(.72, 1.42), 8 * SCALE)
        ry = min(r * rng.uniform(.55, 1.1), 6 * SCALE)
        radius = int(np.ceil(max(rx, ry) * 1.4))
        xs, xe = max(0, ix - radius), min(SIZE, ix + radius + 1)
        ys, ye = max(0, iy - radius), min(SIZE, iy + radius + 1)
        dx = (np.arange(xs, xe) - ix) / rx
        dy = (np.arange(ys, ye) - iy)[:, None] / ry
        f = np.maximum(0, 1 - dx * dx - dy * dy - .23 * dx * dy)
        power = rng.uniform(.28, 1.15)
        if pore:
            cavities[ys:ye, xs:xe] += f * power
        else:
            sugar[ys:ye, xs:xe] += f * power
    return cavities, sugar


def render(texture_path):
    rng = np.random.default_rng(16817)
    uv = (np.arange(SIZE, dtype=np.float32) + .5) / SCALE
    x, y = np.meshgrid(uv - 320, uv - 316)
    angle, radius = np.arctan2(x, -y), np.hypot(x, y)
    cloud = noise(rng, 8)
    bubbles = noise(rng, 85)
    crumbs = noise(rng, 264)
    pinch = noise(rng, 43)
    fine = rng.standard_normal((SIZE, SIZE)).astype('float32')

    rim = 254 + 7 * np.cos(2 * angle + .65) + 10 * np.cos(3 * angle - 2.3)
    rim += (57 * lobe(angle, 55, .36) - 12 * lobe(angle, 24, .27)
            + 27 * lobe(angle, 239, .36) + 11 * lobe(angle, 155, .36))
    contour = rim - radius + 1.55 * pinch + .92 * crumbs + .22 * fine
    axis = np.deg2rad(55)
    along = (x * np.cos(axis) + y * np.sin(axis)) / 31
    radial = x * np.sin(axis) - y * np.cos(axis)
    across = (radial - 277 + 1.8 * along + 8 * along * along) / 7
    hole = (np.hypot(along, across) - 1) * 7 + .7 * crumbs
    signed = np.minimum(contour, hole)
    depth = np.maximum(signed, 0)
    pits, flour = add_pores(rng, signed)

    # Подсушенный бортик ниже центра, мелкие углубления сохраняют тёмное дно.
    roll = 1 - np.exp(-depth / 9)
    top = 8.8 * roll + 2.0 * cloud + 1.8 * bubbles + .62 * crumbs - 2.2 * pits
    gy, gx = np.gradient(top * .72, 1 / SCALE)
    norm = np.sqrt(1 + gx * gx + gy * gy)
    light = (.43 * gx + .56 * gy + .68) / norm
    bevel = np.exp(-depth / 9.8)
    edge_light = bevel * (.48 + .52 * np.cos(angle + .8))
    browning = (10 * cloud + 4.1 * pinch + 4.5 * bubbles + 5.6 * crumbs + 3.3 * fine
                + 18 * (light - .56) - 26 * pits + 31 * flour)
    crumb = Image.open(texture_path).convert('RGB').resize((SIZE, SIZE), Image.Resampling.BICUBIC)
    texture = np.asarray(crumb, dtype=np.float32)
    relief = texture - texture.mean(axis=(0, 1))
    brown = np.array([174., 102., 48.], dtype=np.float32)
    face = brown + relief * .72 + browning[..., None] * np.array([.82, .68, .52])
    face += np.exp(-((depth - 12) / 9.5) ** 2)[..., None] * np.array([19, 13, 5])
    face -= bevel[..., None] * np.array([59, 53, 30])
    face += edge_light[..., None] * np.array([27, 21, 12])
    face += (.5 - .5 * np.sin(angle))[:, :, None] * np.array([4, 3, 1])
    alpha = np.clip(.5 + signed * SCALE, 0, 1)
    rgba = np.clip(np.dstack((face, alpha * 255)), 0, 255).astype('uint8')
    return Image.fromarray(rgba)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Отрендерить пряник для секвенсора.')
    parser.add_argument('output', type=Path, help='Путь для сохранения WebP.')
    parser.add_argument('--texture', type=Path, default=Path(__file__).resolve().parents[1] / 'skins/01/baked-crumb.jpg')
    args = parser.parse_args()
    render(args.texture).save(args.output, format='WEBP', method=6, quality=93, exact=True)
