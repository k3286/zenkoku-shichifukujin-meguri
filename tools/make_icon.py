#!/usr/bin/env python3
"""アイコン案A（朱印・和紙）を各所へ展開する。
原画: tools/icon-master-512.png（icon-proposals-2026-12-23/icon-A-shuin-washi.png）
生成: mipmap各密度(通常/round)、adaptive foreground、512ストア用、docs/images/icon.png
"""
from PIL import Image
import pathlib, shutil
P = pathlib.Path.home() / 'workspace/shichifukujin-android'
master = Image.open(P / 'tools/icon-master-512.png').convert('RGB')
assert master.size == (512, 512)
for density, size in [('mdpi',48),('hdpi',72),('xhdpi',96),('xxhdpi',144),('xxxhdpi',192)]:
    d = P / f'app/src/main/res/mipmap-{density}'
    icon = master.resize((size, size), Image.LANCZOS)
    icon.save(d / 'ic_launcher.png')
    icon.save(d / 'ic_launcher_round.png')
# adaptive: 前景は安全域(中央66%)に収め、背景色は原画の隅の赤
fg = Image.new('RGBA', (432, 432), (0,0,0,0))
inner = master.resize((288, 288), Image.LANCZOS)
fg.paste(inner, (72, 72))
fg.save(P / 'app/src/main/res/drawable-nodpi/ic_launcher_foreground.png')
corner = master.getpixel((4, 4))
(P / 'app/src/main/res/values/colors.xml').write_text(
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
    f'    <color name="ic_launcher_background">#{corner[0]:02x}{corner[1]:02x}{corner[2]:02x}</color>\n'
    '</resources>\n')
for dest in ['store-assets/store-icon-512.png', 'store-icon-512.png', 'docs/images/icon.png']:
    out = P / dest; out.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(P / 'tools/icon-master-512.png', out)
print('icon A applied, bg=#%02x%02x%02x' % corner)
