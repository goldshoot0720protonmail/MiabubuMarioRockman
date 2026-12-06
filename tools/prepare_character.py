"""Prepare aligned action frames and the fire-flower palette from the generated sheet."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'assets'
sheet = Image.open(ROOT/'miabubu-sprites.png').convert('RGBA')
atlas = Image.new('RGBA', (864, 320))
# The rows are the ordinary costume and its fire-flower palette.
for frame in range(6):
    x, y = frame % 3 * 512, frame // 3 * 512
    sprite = sheet.crop((x, y, x+512, y+512))
    alpha = sprite.getchannel('A').point(lambda v: 0 if v<40 else min(255,round(v*255/252)))
    sprite.putalpha(alpha)
    sprite = sprite.crop(alpha.getbbox())
    size = tuple(round(v/3.05) for v in sprite.size)
    sprite = sprite.resize(size,Image.Resampling.LANCZOS)
    left = frame*144+(144-size[0])//2
    atlas.alpha_composite(sprite,(left,160-size[1]))
    fire = sprite.copy()
    pixels = fire.load()
    for sy in range(fire.height):
        for sx in range(fire.width):
            r,g,b,a = pixels[sx,sy]
            # Keep the calico markings, inky outline, and the face of the mascot.
            if sy>size[1]*.30 and a>0 and 29<r<132 and g<=r+9 and b>r*.68 and abs(b-r)<34:
                light=int(r*.64)
                pixels[sx,sy]=(min(255,149+light),min(255,45+light),min(255,30+light),a)
    atlas.alpha_composite(fire,(left,320-size[1]))
atlas.save(ROOT/'miabubu-frames.png',optimize=True)
icon=sheet.crop((175,0,373,173))
icon.thumbnail((80,70),Image.Resampling.LANCZOS)
icon.save(ROOT/'miabubu-icon.png')
