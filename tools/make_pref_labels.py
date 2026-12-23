#!/usr/bin/env python3
"""県名ラベルの配置を計算する。

各県の領域マスク（make_pref_paths と同じ分割）を使い、
- ラベルの文字枠がその県の中にできるだけ収まる
- 県の中心（最も内側の点）の近く・やや上にある
- 隣県のラベル枠と重ならない
位置を探索して app/src/main/assets/app/pref-labels.js に書き出す。
小さい県は文字サイズを段階的に下げる（引き出し線は使わない）。
🏅・？印の位置も、ラベルの下で県の中に収まる点を選ぶ。
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
from make_pref_paths import INDEX, build_masks, segment  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'app/src/main/assets/app/pref-labels.js'
FONT_SIZES = [30, 27, 24, 21, 18, 15]
STEP = 3


def integral(mask):
    return np.pad(mask.astype(np.int64).cumsum(0).cumsum(1),
                  ((1, 0), (1, 0)))


def box_sum(tab, x0, y0, x1, y1):
    h, w = tab.shape[0] - 1, tab.shape[1] - 1
    x0 = np.clip(x0, 0, w); x1 = np.clip(x1, 0, w)
    y0 = np.clip(y0, 0, h); y1 = np.clip(y1, 0, h)
    return (tab[y1, x1] - tab[y0, x1] - tab[y1, x0] + tab[y0, x0])


def candidates(mask, pref, fs):
    """中心候補ごとに、文字枠が県内に収まる割合を計算する。"""
    dist = ndimage.distance_transform_edt(mask)
    py, px = np.unravel_index(np.argmax(dist), dist.shape)
    ys, xs = np.nonzero(mask)
    # 県の重心（やや上を狙う基準）
    cy, cx = ys.mean(), xs.mean()
    w = len(pref) * fs + 8          # 縁取り込みの文字枠幅
    h = fs + 8
    tab = integral(mask)
    # 候補は県内かつ中心から離れすぎない格子点
    cand = []
    x_lo, x_hi = xs.min(), xs.max()
    y_lo, y_hi = ys.min(), ys.max()
    gx = np.arange(x_lo, x_hi + 1, STEP)
    gy = np.arange(y_lo, y_hi + 1, STEP)
    XX, YY = np.meshgrid(gx, gy)
    inside = mask[YY, XX]
    # 文字枠: 中心 (x, y) に対し [x-w/2, x+w/2] × [y-h/2, y+h/2]
    frac = box_sum(tab,
                   (XX - w // 2).astype(int), (YY - h // 2).astype(int),
                   (XX + w // 2).astype(int), (YY + h // 2).astype(int)) / (w * h)
    # 中心（最も内側の点と重心の中間、やや上）への近さ
    tx, ty = (px + cx) / 2, (py + cy) / 2 - 10
    d = np.hypot(XX - tx, YY - ty)
    score = frac * 1000 - d * 0.45
    score = np.where(inside, score, -1e9)
    flat = np.argsort(score.ravel())[::-1][:400]
    for idx in flat:
        iy, ix = np.unravel_index(idx, score.shape)
        cand.append((float(score[iy, ix]), int(XX[iy, ix]),
                     int(YY[iy, ix]), float(frac[iy, ix])))
    return cand, (int(px), int(py)), float(dist.max())


def overlap_area(a, b):
    ax0, ay0, ax1, ay1 = a
    bx0, by0, bx1, by1 = b
    ox = max(0, min(ax1, bx1) - max(ax0, bx0))
    oy = max(0, min(ay1, by1) - max(ay0, by0))
    return ox * oy


def label_box(pref, x, y, fs):
    w = len(pref) * fs + 10
    h = fs + 10
    return (x - w / 2, y - h / 2, x + w / 2, y + h / 2)


def main():
    html = INDEX.read_text()
    labels, n = segment(html)
    masks = build_masks(labels, n)
    # 小さい県から先に置く（大きい県は後から避けられる）
    order = sorted(masks, key=lambda p: masks[p].sum())
    placed = {}   # pref -> (x, y, fs, frac)
    boxes = {}
    for pref in order:
        best = None
        for fs in FONT_SIZES:
            cand, pole, _ = candidates(masks[pref], pref, fs)
            fs_best = None
            for score, x, y, frac in cand:
                box = label_box(pref, x, y, fs)
                ov = sum(overlap_area(box, b) for b in boxes.values())
                total = score - ov * 2.2 - (30 - fs) * 4
                if fs_best is None or total > fs_best[0]:
                    fs_best = (total, x, y, fs, frac, ov)
            if best is None or fs_best[0] > best[0]:
                best = fs_best
            # 大きい文字で十分収まり重なりも無ければそのサイズで確定
            if fs_best[4] >= 0.72 and fs_best[5] == 0:
                best = fs_best
                break
        _, x, y, fs, frac, ov = best
        placed[pref] = (x, y, fs, frac)
        boxes[pref] = label_box(pref, x, y, fs)
        print(f'{pref}: pos=({x},{y}) fs={fs} inside={frac:.2f} overlap={ov:.0f}')
    # 改善パス: 重なりが残る県を、他を固定して置き直す
    for _ in range(3):
        moved = False
        for pref in order:
            x, y, fs, frac = placed[pref]
            box = boxes[pref]
            ov = sum(overlap_area(box, b) for p, b in boxes.items() if p != pref)
            if ov == 0:
                continue
            best = None
            for fs2 in FONT_SIZES:
                cand, _, _ = candidates(masks[pref], pref, fs2)
                for score, cx, cy, fr in cand:
                    b2 = label_box(pref, cx, cy, fs2)
                    ov2 = sum(overlap_area(b2, b)
                              for p, b in boxes.items() if p != pref)
                    total = score - ov2 * 2.2 - (30 - fs2) * 4
                    if best is None or total > best[0]:
                        best = (total, cx, cy, fs2, fr, ov2)
            if best and (best[5] < ov or best[4] > frac + 0.05):
                _, x, y, fs, frac, ov = best
                placed[pref] = (x, y, fs, frac)
                boxes[pref] = label_box(pref, x, y, fs)
                moved = True
                print(f'  redo {pref}: pos=({x},{y}) fs={fs} '
                      f'inside={frac:.2f} overlap={ov:.0f}')
        if not moved:
            break
    # 印（🏅・？）: ラベルの下で県の中に収まる点
    markers = {}
    for pref, (x, y, fs, frac) in placed.items():
        mask = masks[pref]
        mdist = ndimage.distance_transform_edt(mask)
        best = None
        lw = len(pref) * fs / 2 + 18
        for dy in range(-30, 141, 3):
            for dx in range(-110, 111, 3):
                # ラベル枠と重なる位置は避ける（薄い県では横も可）
                if abs(dx) < lw and abs(dy) < fs / 2 + 18:
                    continue
                mx, my = x + dx, y + dy
                if 0 <= my < mask.shape[0] and 0 <= mx < mask.shape[1] \
                        and mdist[my, mx] >= 6:
                    # 下・中心線に近く、ラベルに近いほど良い
                    cost = abs(dx) * 1.5 + abs(dy - (fs / 2 + 34))
                    if best is None or cost < best[0]:
                        best = (cost, mx, my)
        markers[pref] = [best[1], best[2]] if best else [x, y + fs]
    label_pos = {p: [placed[p][0], placed[p][1], placed[p][2]]
                 for p in masks}
    body = (
        "'use strict';\n"
        "// 県名ラベルと印の位置。tools/make_pref_labels.py で生成。\n"
        "// [x, y, 文字サイズ]。ラベルは県の形の中（中心付近・やや上）に置く。\n"
        f"const PREF_LABEL_POS = {json.dumps(label_pos, ensure_ascii=False)};\n"
        f"const PREF_MARKER_POS = {json.dumps(markers, ensure_ascii=False)};\n"
    )
    OUT.write_text(body)
    print('wrote', OUT)
    low = [(p, round(placed[p][3], 2), placed[p][2])
           for p in masks if placed[p][3] < 0.8]
    print('inside<0.8:', low)
    ovs = []
    prefs = list(boxes)
    for i in range(len(prefs)):
        for j in range(i + 1, len(prefs)):
            ov = overlap_area(boxes[prefs[i]], boxes[prefs[j]])
            if ov > 0:
                ovs.append((prefs[i], prefs[j], int(ov)))
    print('overlaps:', ovs)


if __name__ == '__main__':
    main()
