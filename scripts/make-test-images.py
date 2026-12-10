"""Draws the original, code-made test images used for tester tasks (made up, no third-party art).
usage: python scripts/make-test-images.py  -> docs/demo/test-images/*.png"""
import math, os
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(__file__), "..", "docs", "demo", "test-images")
W, H = 480, 360
def new(bg): im = Image.new("RGB", (W, H), bg); return im, ImageDraw.Draw(im)
def save(im, name): im.save(os.path.join(OUT, name), optimize=True)

# 1. yellow bicycle
im, d = new((226, 240, 250)); d.rectangle([0, 280, W, H], fill=(150, 200, 130))
for cx in (140, 340):
    d.ellipse([cx-62, 218, cx+62, 342], outline=(40, 40, 40), width=7)
    d.ellipse([cx-6, 274, cx+6, 286], fill=(40, 40, 40))
pts = {"rear": (140, 280), "seat": (205, 190), "pedal": (240, 280), "head": (320, 185), "front": (340, 280)}
Y = (245, 196, 30)
for a, b in [("rear", "seat"), ("seat", "pedal"), ("rear", "pedal"), ("seat", "head"), ("pedal", "head"), ("head", "front")]:
    d.line([pts[a], pts[b]], fill=Y, width=9)
d.line([(190, 180), (222, 180)], fill=(40, 40, 40), width=9); d.line([(320, 185), (345, 165)], fill=(40, 40, 40), width=8)
save(im, "yellow-bicycle.png")

# 2. two cats on a sofa
im, d = new((250, 238, 222)); d.rectangle([40, 190, 440, 300], fill=(120, 80, 160)); d.rectangle([40, 150, 440, 200], fill=(140, 100, 180))
d.rectangle([30, 170, 70, 310], fill=(100, 64, 140)); d.rectangle([410, 170, 450, 310], fill=(100, 64, 140))
for cx, col in ((170, (230, 140, 60)), (310, (90, 90, 100))):
    d.ellipse([cx-50, 190, cx+50, 270], fill=col); d.ellipse([cx-32, 130, cx+32, 195], fill=col)
    d.polygon([(cx-30, 142), (cx-22, 112), (cx-8, 134)], fill=col); d.polygon([(cx+30, 142), (cx+22, 112), (cx+8, 134)], fill=col)
    d.ellipse([cx-16, 156, cx-8, 166], fill=(20, 20, 20)); d.ellipse([cx+8, 156, cx+16, 166], fill=(20, 20, 20))
save(im, "two-cats-on-sofa.png")

# 3. sunset over hills
im, d = new((255, 170, 90))
for i in range(0, 220, 4):
    c = (255, 120 + i // 3, 70 + i // 2); d.rectangle([0, i, W, i+4], fill=c)
d.ellipse([190, 120, 290, 220], fill=(255, 230, 120))
d.polygon([(0, 360), (0, 250), (110, 205), (230, 270), (340, 215), (480, 270), (480, 360)], fill=(70, 60, 110))
d.polygon([(0, 360), (0, 300), (140, 262), (300, 310), (480, 280), (480, 360)], fill=(40, 40, 80))
save(im, "sunset-hills.png")

# 4. clock showing 3:00
im, d = new((245, 245, 245)); cx, cy, r = 240, 180, 140
d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=(255, 255, 255), outline=(30, 30, 30), width=8)
for h in range(12):
    a = math.radians(h*30-90); d.line([(cx+math.cos(a)*(r-22), cy+math.sin(a)*(r-22)), (cx+math.cos(a)*(r-6), cy+math.sin(a)*(r-6))], fill=(30, 30, 30), width=6)
d.line([(cx, cy), (cx, cy-r+38)], fill=(30, 30, 30), width=9)   # minute hand at 12
d.line([(cx, cy), (cx+r-68, cy)], fill=(30, 30, 30), width=12)   # hour hand at 3
d.ellipse([cx-9, cy-9, cx+9, cy+9], fill=(200, 40, 40))
save(im, "clock-three.png")

# 5. red umbrella in rain
im, d = new((170, 185, 200))
d.pieslice([110, 70, 370, 260], 180, 360, fill=(205, 30, 40)); d.line([(240, 165), (240, 290)], fill=(50, 50, 50), width=7); d.arc([240, 270, 270, 310], 0, 180, fill=(50, 50, 50), width=7)
for x in range(20, W, 34):
    for y in range(10 + (x % 3) * 20, H, 70):
        d.line([(x, y), (x-8, y+22)], fill=(235, 242, 255), width=3)
save(im, "red-umbrella-rain.png")

# 6. bar chart with three bars (values 30, 70, 50)
im, d = new((255, 255, 255)); d.line([(60, 40), (60, 310), (440, 310)], fill=(30, 30, 30), width=4)
for i, (v, c) in enumerate(((30, (79, 70, 229)), (70, (79, 70, 229)), (50, (79, 70, 229)))):
    x = 100 + i*120; d.rectangle([x, 310 - v*3.5, x+80, 310], fill=c)
for t in (0, 25, 50, 75, 100): d.line([(54, 310 - t*2.7), (66, 310 - t*2.7)], fill=(30, 30, 30), width=3)
save(im, "bar-chart-3.png")
print("wrote 6 images to", OUT)
