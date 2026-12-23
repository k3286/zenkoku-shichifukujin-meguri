#!/usr/bin/env python3
"""フィーチャーグラフィック1024x500生成（アイコン差し替え時は再実行）"""
from PIL import Image, ImageDraw, ImageFont, ImageOps
import pathlib
P = pathlib.Path.home() / 'workspace/shichifukujin-android'
W, H = 1024, 500
img = Image.new('RGB', (W, H), (127, 29, 29))
d = ImageDraw.Draw(img)
# 右側に地図スクショの地図部分を切り抜いて貼る
shot = Image.open(P / 'store-assets/screenshot-1-map.png')
crop = shot.crop((30, 420, 794, 1360)).resize((360, 444))
img.paste(crop, (W - 390, 28))
d.rounded_rectangle([W - 390, 28, W - 30, 472], radius=18, outline=(245, 158, 11), width=4)
# アイコン
icon = Image.open(P / 'store-assets/store-icon-512.png').convert('RGBA').resize((150, 150))
mask = Image.new('L', (150, 150), 0)
ImageDraw.Draw(mask).ellipse([2, 2, 148, 148], fill=255)
icon.putalpha(mask)
img.paste(icon, (48, 52), icon)
serif = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
sans = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
d.text((212, 92), '全国七福神めぐり', font=ImageFont.truetype(serif, 50), fill=(255, 247, 237))
d.text((52, 238), '日本地図からコースを探して、', font=ImageFont.truetype(sans, 40), fill=(255, 237, 213))
d.text((52, 292), '回った札所を記録', font=ImageFont.truetype(sans, 40), fill=(255, 237, 213))
d.rounded_rectangle([52, 362, 596, 436], radius=16, fill=(245, 158, 11))
d.text((76, 378), '県内全制覇で地図が金色に！', font=ImageFont.truetype(sans, 36), fill=(67, 20, 7))
d.text((52, 452), '40都道府県・135コース収録', font=ImageFont.truetype(sans, 28), fill=(254, 215, 170))
img.save(P / 'store-assets/feature-graphic-1024x500.png')
print('saved', img.size)
