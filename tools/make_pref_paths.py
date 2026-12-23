#!/usr/bin/env python3
"""現在の日本地図（CC0のJapan prefectures.svg加工版）の県境線から、
都道府県ごとの塗り分け用SVGパスを生成する。

地図本体は島の輪郭と県境線だけで、県ごとの面を持たないため、
輪郭・県境を壁としてラスタ分割し、各県の領域を輪郭追跡して
app/src/main/assets/app/pref-paths.js に書き出す。
県境線の太さ11で分割したときの主要成分と県の対応は、
生成結果を目視確認して下の MANUAL_COMPONENTS に固定した。
"""
import json
import math
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / 'app/src/main/assets/app/index.html'
OUT = ROOT / 'app/src/main/assets/app/pref-paths.js'
W, H = 2090, 2600
BARRIER_WIDTH = 11

LAND_IDS = ['Hokkaido', 'Honshu', 'Awaji-island', 'Shikoku', 'Kyushu',
            'Okinawa', 'Sado-island']
BORDER_IDS = ['borders'] + [f'line-{i}' for i in
                            [12, 13, 14, 17, 26, 27, 29, 30, 31, 32, 37, 38, 39, 41, 42]]

# 県境線を太さ11で壁にしたときの主要成分（目視確認済み）。
# 大阪・兵庫・三重・新潟・長崎は島や線の切れ目で複数成分になる。
MANUAL_COMPONENTS = {
    '北海道': [1], '青森県': [13], '岩手県': [17], '宮城県': [32],
    '秋田県': [18], '山形県': [31], '福島県': [43], '茨城県': [71],
    '栃木県': [61], '群馬県': [72], '埼玉県': [95], '千葉県': [103],
    '東京都': [118], '神奈川県': [122], '新潟県': [37, 42],
    '富山県': [81], '石川県': [59], '福井県': [107], '山梨県': [115],
    '長野県': [75], '岐阜県': [96], '静岡県': [129], '愛知県': [156],
    '三重県': [161, 226], '滋賀県': [140], '京都府': [127],
    '大阪府': [177, 212], '兵庫県': [146, 203], '奈良県': [192],
    '和歌山県': [213], '鳥取県': [154], '島根県': [157],
    '岡山県': [162], '広島県': [178], '山口県': [211],
    '徳島県': [225], '香川県': [218], '愛媛県': [228], '高知県': [232],
    '福岡県': [235], '佐賀県': [249], '長崎県': [255, 269, 276],
    '熊本県': [263], '大分県': [245], '宮崎県': [273],
    '鹿児島県': [289], '沖縄県': [268],
}

TOKEN_RE = re.compile(r'[A-Za-z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?')


def parse_path(d):
    """SVGパスの M/L/H/V/C/Z（絶対・相対）を点列のリストにする。"""
    toks = TOKEN_RE.findall(d)
    i = 0
    cmd = None
    cur = np.array([0.0, 0.0])
    start = cur.copy()
    subpaths, pts = [], []

    def num():
        nonlocal i
        v = float(toks[i])
        i += 1
        return v

    while i < len(toks):
        if toks[i].isalpha():
            cmd = toks[i]
            i += 1
            if cmd in 'Zz':
                if pts:
                    pts.append(tuple(start))
                    subpaths.append(pts)
                    pts = []
                cur = start.copy()
                continue
        rel = cmd.islower()
        c = cmd.upper()
        if c == 'M':
            x, y = num(), num()
            cur = np.array([x, y]) + (cur if rel else 0)
            start = cur.copy()
            if pts:
                subpaths.append(pts)
            pts = [tuple(cur)]
            cmd = 'l' if rel else 'L'
        elif c == 'L':
            x, y = num(), num()
            cur = np.array([x, y]) + (cur if rel else 0)
            pts.append(tuple(cur))
        elif c == 'H':
            x = num()
            cur = np.array([x + (cur[0] if rel else 0), cur[1]])
            pts.append(tuple(cur))
        elif c == 'V':
            y = num()
            cur = np.array([cur[0], y + (cur[1] if rel else 0)])
            pts.append(tuple(cur))
        elif c == 'C':
            vals = [num() for _ in range(6)]
            p0 = cur.copy()
            p1 = np.array(vals[0:2]) + (cur if rel else 0)
            p2 = np.array(vals[2:4]) + (cur if rel else 0)
            p3 = np.array(vals[4:6]) + (cur if rel else 0)
            length = (np.linalg.norm(p1 - p0) + np.linalg.norm(p2 - p1)
                      + np.linalg.norm(p3 - p2))
            n = max(2, min(40, int(length / 4) + 1))
            for k in range(1, n + 1):
                t = k / n
                mt = 1 - t
                p = mt**3 * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t**3 * p3
                pts.append(tuple(p))
            cur = p3
        else:
            raise ValueError(f'unsupported path command: {cmd}')
    if pts:
        subpaths.append(pts)
    return subpaths


def segment(html):
    def get_d(pid):
        m = re.search(r'<path id="' + re.escape(pid) + r'" d="([^"]+)"', html)
        if not m:
            raise ValueError(f'path not found: {pid}')
        return m.group(1)

    land_img = Image.new('L', (W, H), 0)
    ld = ImageDraw.Draw(land_img)
    land_subpaths = []
    for pid in LAND_IDS:
        for sp in parse_path(get_d(pid)):
            land_subpaths.append(sp)
            if len(sp) >= 3:
                ld.polygon(sp, fill=255)
    barrier_img = Image.new('L', (W, H), 0)
    bd = ImageDraw.Draw(barrier_img)
    for sp in land_subpaths:
        if len(sp) >= 2:
            bd.line(sp, fill=255, width=BARRIER_WIDTH, joint='curve')
    for pid in BORDER_IDS:
        for sp in parse_path(get_d(pid)):
            if len(sp) >= 2:
                bd.line(sp, fill=255, width=BARRIER_WIDTH, joint='curve')
    land = np.array(land_img) > 0
    barrier = np.array(barrier_img) > 0
    labels, n = ndimage.label(
        land & ~barrier,
        structure=np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]]))
    return labels, n


def build_masks(labels, n):
    sizes = np.bincount(labels.ravel())
    masks = {}
    for pref, comps in MANUAL_COMPONENTS.items():
        mask = np.zeros(labels.shape, dtype=bool)
        for comp in comps:
            if comp >= len(sizes) or sizes[comp] < 300:
                raise ValueError(f'manual component missing/small: {pref} {comp}')
            mask |= labels == comp
        masks[pref] = mask
    # 残りの小成分（島・線で切れた断片）は一番近い県の主要領域へ寄せる
    pref_names = list(MANUAL_COMPONENTS.keys())
    points, owners = [], []
    for pref in pref_names:
        ys, xs = np.nonzero(masks[pref])
        pts = np.column_stack([xs, ys]).astype(float)
        if len(pts) > 4000:
            pts = pts[::len(pts) // 4000 + 1]
        points.append(pts)
        owners.extend([pref] * len(pts))
    tree = cKDTree(np.vstack(points))
    manual = {c for comps in MANUAL_COMPONENTS.values() for c in comps}
    for comp in range(1, n + 1):
        if comp in manual or sizes[comp] == 0:
            continue
        ys, xs = np.nonzero(labels == comp)
        pts = np.column_stack([xs, ys]).astype(float)
        if len(pts) > 500:
            pts = pts[::len(pts) // 500 + 1]
        dists, idx = tree.query(pts, k=1)
        masks[owners[idx[np.argmin(dists)]]] |= labels == comp
    return masks


def simplify(points, tol=2.5):
    """Douglas-Peuckerで輪郭点を間引く（閉じた輪郭用）。"""
    pts = [tuple(p) for p in points]
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) < 4:
        return pts

    def perp_dist(p, a, b):
        ax, ay = a
        bx, by = b
        px, py = p
        dx, dy = bx - ax, by - ay
        if dx == 0 and dy == 0:
            return math.hypot(px - ax, py - ay)
        return abs(dy * px - dx * py + bx * ay - by * ax) / math.hypot(dx, dy)

    def rdp(seq):
        if len(seq) <= 2:
            return seq
        a, b = seq[0], seq[-1]
        dists = [perp_dist(p, a, b) for p in seq[1:-1]]
        k = int(np.argmax(dists)) + 1
        if dists[k - 1] <= tol:
            return [a, b]
        return rdp(seq[:k + 1])[:-1] + rdp(seq[k:])

    # 閉輪郭は一番遠い2点で割ってから間引く
    arr = np.array(pts, dtype=float)
    center = arr.mean(axis=0)
    i0 = int(np.argmax(np.sum((arr - center) ** 2, axis=1)))
    i1 = int(np.argmax(np.sum((arr - arr[i0]) ** 2, axis=1)))
    lo, hi = min(i0, i1), max(i0, i1)
    part1 = pts[lo:hi + 1]
    part2 = pts[hi:] + pts[:lo + 1]
    return rdp(part1)[:-1] + rdp(part2)[:-1]


def mask_to_path(mask):
    fig = plt.figure()
    try:
        cs = plt.contour(mask.astype(float), levels=[0.5])
        paths = []
        for collection in cs.collections:
            for path in collection.get_paths():
                verts = path.vertices
                if len(verts) < 8:
                    continue
                # 面積の小さい断片は落とす（海岸のノイズ）
                x, y = verts[:, 0], verts[:, 1]
                area = abs(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)) / 2
                if area < 60:
                    continue
                pts = simplify([(float(px), float(py)) for px, py in verts])
                rounded = []
                for px, py in pts:
                    q = (int(round(px)), int(round(py)))
                    if not rounded or rounded[-1] != q:
                        rounded.append(q)
                if len(rounded) >= 3:
                    paths.append(rounded)
    finally:
        plt.close(fig)
    return ''.join(
        'M' + 'L'.join(f'{x},{y}' for x, y in pts) + 'Z' for pts in paths)


def main():
    html = INDEX.read_text()
    labels, n = segment(html)
    masks = build_masks(labels, n)
    pref_paths, mark_pos = {}, {}
    for pref, mask in masks.items():
        pref_paths[pref] = mask_to_path(mask)
        # 印（🏅・？・県名）は県の中で一番内側の点に置く
        dist = ndimage.distance_transform_edt(mask)
        y, x = np.unravel_index(np.argmax(dist), dist.shape)
        mark_pos[pref] = [int(x), int(y)]
        print(pref, 'px', int(mask.sum()), 'path chars', len(pref_paths[pref]),
              'mark', mark_pos[pref])
    body = (
        "'use strict';\n"
        "// 都道府県ごとの塗り分け用パスと印の位置。tools/make_pref_paths.py で生成。\n"
        "// 元地図: Wikimedia Commons「Japan prefectures.svg」（Andreasl01作、CC0）を加工。\n"
        f"const PREF_PATHS = {json.dumps(pref_paths, ensure_ascii=False)};\n"
        f"const PREF_MARK_POS = {json.dumps(mark_pos, ensure_ascii=False)};\n"
    )
    OUT.write_text(body)
    print('wrote', OUT, len(body), 'chars')


if __name__ == '__main__':
    main()
