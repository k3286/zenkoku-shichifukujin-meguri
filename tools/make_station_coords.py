#!/usr/bin/env python3
"""札所の座標を OpenStreetMap から作る。

県ごとの place_of_worship（tools/coords-cache/<県>.json、Overpass API で取得）
と courses.js の札所名を照合し、名前が確実に一致して候補が1か所に
絞れるものだけを app/src/main/assets/app/station-coords.js に書き出す。
曖昧なもの（同名が県内に複数か所ある等）は入れない。

座標データの出典: OpenStreetMap contributors（ODbL 1.0）
https://www.openstreetmap.org/copyright
生成物 station-coords.js にも出典を明記する。キャッシュは再生成用で、
リポジトリには入れない。
"""
import json
import math
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'tools/coords-cache'
COURSES_JS = ROOT / 'app/src/main/assets/app/courses.js'
OUT = ROOT / 'app/src/main/assets/app/station-coords.js'
PREFS = ["北海道", "青森県", "岩手県", "宮城県", "秋田県", "山形県", "福島県",
         "茨城県", "栃木県", "群馬県", "埼玉県", "千葉県", "東京都", "神奈川県",
         "新潟県", "富山県", "石川県", "福井県", "山梨県", "長野県", "岐阜県",
         "静岡県", "愛知県", "三重県", "滋賀県", "京都府", "大阪府", "兵庫県",
         "奈良県", "和歌山県", "鳥取県", "島根県", "岡山県", "広島県", "山口県",
         "徳島県", "香川県", "愛媛県", "高知県", "福岡県", "佐賀県", "長崎県",
         "熊本県", "大分県", "宮崎県", "鹿児島県", "沖縄県"]


def normalize(name):
    s = unicodedata.normalize('NFKC', name)
    s = re.sub(r'[\s　・･]', '', s)
    return s


def name_variants(station):
    """札所名の照合候補（括弧の前後・山号付き等）。"""
    out = {normalize(station)}
    m = re.match(r'^(.*?)（(.+)）$', station)
    if m:
        out.add(normalize(m.group(1)))
        out.add(normalize(m.group(2)))
    # 「寛永寺 不忍池弁天堂」のような空白区切りは後半でも照合
    parts = station.split()
    if len(parts) > 1:
        out.add(normalize(parts[-1]))
        out.add(normalize(''.join(parts)))
    return {v for v in out if len(v) >= 2}


def osm_names(tags):
    names = set()
    for key in ('name', 'name:ja', 'alt_name', 'official_name', 'short_name',
                'old_name'):
        val = tags.get(key)
        if not val:
            continue
        for part in re.split(r'[;；]', val):
            names.add(normalize(part))
            # 「金龍山 浅草寺」のような山号＋名前は名前部分でも照合
            tokens = part.split()
            if len(tokens) > 1:
                names.add(normalize(tokens[-1]))
            m = re.match(r'^(.*?)（(.+)）$', part)
            if m:
                names.add(normalize(m.group(1)))
    return {n for n in names if len(n) >= 2}


def load_osm():
    """県 -> 正規化名 -> [(lat, lon, 元の名前)]"""
    by_pref = {}
    for pref in PREFS:
        index = {}
        for suffix in ('.json', '-extra.json'):
            path = CACHE / (pref + suffix)
            if not path.exists():
                continue
            data = json.loads(path.read_text())
            for el in data.get('elements', []):
                tags = el.get('tags', {})
                lat = el.get('lat', el.get('center', {}).get('lat'))
                lon = el.get('lon', el.get('center', {}).get('lon'))
                if lat is None or lon is None:
                    continue
                for name in osm_names(tags):
                    index.setdefault(name, []).append(
                        (round(lat, 6), round(lon, 6), tags.get('name', '')))
        by_pref[pref] = index
    return by_pref


def cluster(points, max_m=300):
    """300m以内の候補は同じ場所としてまとめる。離れた候補が残れば曖昧。"""
    groups = []
    for lat, lon, name in points:
        for g in groups:
            glat, glon = g[0][0], g[0][1]
            d = 6371000 * math.acos(min(1, math.sin(math.radians(lat)) *
                math.sin(math.radians(glat)) + math.cos(math.radians(lat)) *
                math.cos(math.radians(glat)) *
                math.cos(math.radians(lon - glon))))
            if d <= max_m:
                g.append((lat, lon, name))
                break
        else:
            groups.append([(lat, lon, name)])
    return groups


def main():
    src = COURSES_JS.read_text()
    courses = json.loads(re.search(r'const COURSES = (\[.*\]);', src, re.S).group(1))
    by_pref = load_osm()
    coords = {}
    total = 0
    ambiguous = []
    for _round in range(2):
     for course in courses:
        prefs = [p for p in PREFS if p in course['area']]
        seen = set()
        for station, _god in course['stations']:
            if station in seen:
                continue
            seen.add(station)
            if _round == 0:
                total += 1
            candidates = []
            for pref in prefs:
                for variant in name_variants(station):
                    candidates.extend(by_pref[pref].get(variant, []))
            if not candidates:
                continue
            groups = cluster(candidates)
            if len(groups) > 1:
                # 同名が複数あっても、同じコースの確定済み札所の近くに
                # 1か所だけあるなら、その札所と確認できる
                anchors = [coords[course['name'] + '|' + s2]
                           for s2, _g in course['stations']
                           if course['name'] + '|' + s2 in coords]
                picked = None
                if anchors:
                    def nearest(group):
                        lat, lon, _n = group[0]
                        return min(
                            6371000 * math.acos(min(1,
                                math.sin(math.radians(lat)) *
                                math.sin(math.radians(a[0])) +
                                math.cos(math.radians(lat)) *
                                math.cos(math.radians(a[0])) *
                                math.cos(math.radians(lon - a[1]))))
                            for a in anchors)
                    ranked = sorted(groups, key=nearest)
                    if nearest(ranked[0]) <= 5000 and \
                            nearest(ranked[1]) >= nearest(ranked[0]) + 3000 and \
                            nearest(ranked[1]) >= nearest(ranked[0]) * 2:
                        picked = ranked[0]
                if picked is None:
                    if _round == 1:
                        ambiguous.append((course['name'], station, len(groups)))
                    continue
                groups = [picked]
            lat, lon, _name = groups[0][0]
            coords[course['name'] + '|' + station] = [lat, lon]
    body = (
        "'use strict';\n"
        "// 札所の座標（tools/make_station_coords.py で生成。座標を確認できた札所だけ）\n"
        "// 出典: OpenStreetMap contributors（ODbL 1.0）"
        "https://www.openstreetmap.org/copyright\n"
        f"const STATION_COORDS = {json.dumps(coords, ensure_ascii=False)};\n"
    )
    OUT.write_text(body)
    print(f'座標あり {len(coords)} / {total} 札所'
          f'（{len(coords) / total:.1%}）、曖昧で除外 {len(ambiguous)}件')
    for name, station, n in ambiguous[:20]:
        print('  曖昧:', name, station, n, 'か所')


if __name__ == '__main__':
    main()
