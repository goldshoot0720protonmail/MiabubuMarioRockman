"""Rebuild the original pixel artwork used by the eight worlds (requires Pillow)."""
from pathlib import Path
import json
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1] / "assets"
parts = {}
ink = "#28253a"
gold = "#ffc544"
white = "#fff4d4"

def sprite(name, w=32, h=32):
    im = Image.new("RGBA", (w, h))
    parts[name] = im
    return ImageDraw.Draw(im)

def box(d, x, y, w, h, color):
    d.rectangle((x, y, x+w-1, y+h-1), fill=color)

def cell(d, x, y, w, h, light, fill, dark):
    box(d,x,y,w,h,ink)
    box(d,x+1,y+1,w-2,h-2,fill)
    box(d,x+1,y+1,w-2,2,light)
    box(d,x+1,y+2,2,h-4,light)
    box(d,x+2,y+h-4,w-3,3,dark)

for name, colors in [('brick',('#ffc47c','#db7044','#99402e')),
                     ('bluebrick',('#9bccc9','#427a8b','#294456')),
                     ('castlebrick',('#ffc976','#cb673d','#8c3b34'))]:
    d=sprite(name)
    for row in range(4):
        for col in range(-1,3):
            cell(d,col*16+(row%2)*8,row*8,16,8,*colors)

for name, palette in [('earth',('#ffc583','#c26b42','#8b4238')),
                      ('bedrock',('#9cd4d2','#518295','#2b495e'))]:
    d=sprite(name)
    box(d,0,0,32,32,ink)
    for poly in [[(0,0),(16,0),(15,13),(10,17),(0,16)],[(19,0),(31,0),(31,20),(20,21),(16,15)],[(0,19),(10,20),(12,25),(9,31),(0,31)],[(14,20),(19,24),(31,23),(31,31),(12,31)]]:
        d.polygon(poly,fill=palette[1]); d.line(poly[:2],fill=palette[0],width=2)
        d.line(poly[2:4],fill=palette[2],width=2)
d=sprite("step")
box(d,0,0,32,32,ink)
d.polygon([(1,1),(30,1),(23,8),(8,8),(1,18)],fill="#ffdbac")
d.polygon([(1,2),(8,8),(8,23),(1,30)],fill="#f5ad71")
d.polygon([(1,30),(8,23),(24,23),(30,30)],fill="#99534d")
d.polygon([(24,8),(30,1),(30,30),(23,23)],fill="#ad6051")
box(d,8,8,16,16,"#d78c65")
glyph=['011110','110011','000011','000110','001100','001100','000000','001100']
for name, face in [('question',gold),('question2','#ffa83d'),('spent','#aa7756')]:
    d=sprite(name);cell(d,0,0,32,32,'#ffe3a0',face,'#ae592d')
    for x in (4,26):
        for y in (4,26): box(d,x,y,2,2,'#854733')
    if name!='spent':
        for y,row in enumerate(glyph):
            for x,c in enumerate(row):
                if c=='1': box(d,10+x*2,7+y*2,2,2,ink)

def pipe(name,w,h,cap):
    d=sprite(name,w,h);box(d,0,0,w,h,ink)
    for x,ratio,col in [(2,.12,'#60bd4e'),(7,.14,'#b0ee77'),(15,.14,'#6fd254'),(24,.18,'#43ac4e'),(34,.12,'#2e9146'),(42,.12,'#237748')]:
        box(d,x,2 if cap else 0,max(1,int(w*ratio)),h-(4 if cap else 0),col)
    box(d,w-8,2 if cap else 0,6,h-(4 if cap else 0),'#267449')
    if cap: box(d,2,2,w-4,3,'#9ae26c');box(d,2,h-5,w-4,3,'#267449')
pipe('pipeLip',64,16,True);pipe('pipeStem',56,32,False)
parts['pipeMouth']=parts['pipeLip'].transpose(Image.Transpose.ROTATE_90)
parts['pipeNeck']=parts['pipeStem'].transpose(Image.Transpose.ROTATE_90)

for name, cap in [('mushroom','#eb6251'),('oneUp','#4ca45b')]:
    d=sprite(name)
    d.rounded_rectangle((8,18,24,31),radius=4,fill=white,outline=ink,width=2)
    box(d,12,23,2,4,ink);box(d,20,23,2,4,ink)
    d.polygon([(1,21),(1,14),(5,7),(10,2),(22,2),(28,8),(31,14),(31,21),(27,24),(5,24)],fill=cap,outline=ink,width=2)
    d.ellipse((11,4,20,13),fill=white);d.ellipse((3,13,9,20),fill=white);d.ellipse((24,11,29,18),fill=white)
for i in range(2):
    d=sprite('goomba'+str(i))
    for x in (3+i*3,18-i*3):
        d.rounded_rectangle((x,25,x+11,31),radius=3,fill='#663d41',outline=ink)
    d.ellipse((8,16,23,29),fill='#f7bf87',outline=ink,width=2)
    d.polygon([(1,21),(3,15),(11,4),(14,2),(19,2),(23,5),(30,15),(31,21),(28,24),(4,24)],fill='#b86641',outline=ink,width=2)
    for x in (9,18):
        box(d,x,13,5,8,white);box(d,x+2,14,2,6,ink)
    d.line((7,10,14,14,17,14,24,9),fill=ink,width=2)
    box(d,7,16,2,2,'#e69862')
for i in range(2):
    d=sprite('koopa'+str(i),32,46)
    d.ellipse((3+i*4,38,15+i*4,45),fill='#df9f42',outline=ink,width=2);d.ellipse((18-i*3,39,30-i*3,45),fill='#e8b453',outline=ink,width=2)
    d.ellipse((1,1,16,19),fill='#efbc54',outline=ink,width=2);d.ellipse((0,10,14,19),fill='#ffe296',outline=ink)
    box(d,6,4,4,7,white);box(d,6,5,2,4,ink)
    d.ellipse((6,17,30,40),fill='#479754',outline=ink,width=2);d.arc((4,15,31,40),5,165,fill=white,width=3)
    d.polygon([(13,20),(20,19),(23,25),(20,31),(13,31),(10,26)],fill='#67bf62',outline='#28684f')
d=sprite('shell');d.ellipse((1,7,30,30),fill='#429b59',outline=ink,width=2);d.arc((1,7,30,30),0,180,fill=white,width=4)
d.polygon([(11,11),(18,9),(24,15),(20,22),(12,22),(8,16)],fill='#82c95c',outline='#316f49')
for i,w in enumerate((17,11,5,11)):
    d=sprite('coin'+str(i));x=(32-w)//2
    d.ellipse((x,3,x+w,29),fill='#f6a528',outline=ink,width=2)
    d.arc((x+2,5,x+w-2,26),90,270,fill='#ffe896',width=2)
    box(d,15,9,2,14,'#ffe99f')
d=sprite('star');d.polygon([(16,0),(20,10),(31,12),(23,20),(26,31),(16,26),(6,31),(8,20),(0,12),(12,10)],fill=gold,outline=ink,width=2)
box(d,13,13,2,7,ink);box(d,18,13,2,7,ink)
d=sprite('flower');box(d,15,14,3,16,'#3c875b')
d.ellipse((2,18,16,27),fill='#77ba5e',outline=ink);d.ellipse((17,16,31,24),fill='#77ba5e',outline=ink)
d.ellipse((2,1,29,19),fill='#eb6c47',outline=ink,width=2);d.ellipse((7,5,24,15),fill=gold);d.ellipse((11,7,20,13),fill=white)
d=sprite('fireball',14,14);d.ellipse((0,0,13,13),fill='#e75c36',outline=ink);d.ellipse((3,2,11,10),fill=gold);box(d,6,4,3,3,white)

# Paint scenery on a half-resolution grid so the silhouette matches the tiles.
for n in (1,2,3):
    w=32+(n-1)*16
    d=sprite('cloud'+str(n),w,20)
    d.rounded_rectangle((0,10,w-1,18),radius=5,fill='#d2e8ee',outline='#354e66')
    for j in range(n):
        x=8+16*j;d.ellipse((x,2,x+14,17),fill='#fff5dc',outline='#354e66')
    d.rounded_rectangle((3,11,w-4,16),radius=3,fill='#fff5dc')
    d=sprite('bush'+str(n),w,15)
    for j in range(n+1):
        x=14*j;d.ellipse((x,5+(j%2)*2,min(x+18,w-1),23),fill='#72bd68',outline='#2b774f')
    box(d,1,13,w-2,2,'#48965d')
for name,w,h in [('hillBig',81,36),('hillSmall',49,20)]:
    d=sprite(name,w,h);pts=[(0,h-1)]
    for x in range(0,w,2):
        t=abs((x-(w-1)/2)/((w-1)/2));y=round(2+(h-3)*t**1.35);pts.append((x,y))
    pts.append((w-1,h-1));d.polygon(pts,fill='#69ad6c',outline='#387754');d.line(pts[1:len(pts)//2],fill='#a4d17d',width=2)
    for x,y in [(w//2-4,9),(w//2+1,8),(w*3//4,h-5)]:
        box(d,x,y,2,4,'#488d60')
d=sprite('castle',160,160)
wall=parts['castlebrick']
for x in range(0,160,32):
    for y in range(96,160,32): parts['castle'].alpha_composite(wall,(x,y))
for x in range(32,128,32):
    for y in (32,64): parts['castle'].alpha_composite(wall,(x,y))
for start,end,y in [(0,160,83),(32,128,19)]:
    for x in range(start,end,16):
        box(d,x,y,10,13,'#bc603c');box(d,x,y,10,3,'#ffcb82');box(d,x+8,y+2,2,11,ink)
for x in (53,97): box(d,x,46,10,20,ink)
d.rounded_rectangle((63,104,97,172),radius=16,fill=ink)
d=sprite('flag',32,28);d.polygon([(0,1),(31,1),(31,26)],fill='#fff4cf',outline='#2b6444')
d.ellipse((16,8,23,14),fill='#478954')
for x,y in [(14,6),(17,4),(20,4),(23,6)]:box(d,x,y,2,3,'#478954')

# Terrain added by the later worlds: structural tiles repeat without seams.
d=sprite('castleStone')
cell(d,0,0,32,32,'#b2c1c7','#707f8f','#435363')
box(d,7,8,15,2,'#8999a1');box(d,17,20,7,2,'#5d6e7e')
d=sprite('treeTop');box(d,0,2,32,28,'#307459')
for x,y in [(-5,1),(2,4),(9,0),(16,5),(22,1),(28,6)]:
    d.ellipse((x,y,x+12,y+18),fill='#81cb73')
    d.line((x+1,y+6,x+5,y+2,x+9,y+1),fill='#b8dd84',width=2)
for x,y in [(0,16),(8,18),(19,16),(25,20)]:
    d.polygon([(x,y),(x+5,y+4),(x+10,y-1),(x+7,y+10),(x+3,y+12)],fill='#4ca25e')
d=sprite('trunk');box(d,0,0,32,32,'#a96e4a')
for x in (2,12,23):d.line((x,0,x,10,x+3,14,x+3,30),fill='#825240',width=2)
d=sprite('shroomTop');box(d,0,0,32,17,'#de5847');box(d,0,17,32,4,'#bf493f');box(d,0,21,32,8,'#ffe3b2')
d.ellipse((5,3,15,12),fill=white);d.ellipse((23,-4,31,5),fill=white)
d=sprite('shroomStem');box(d,0,0,32,32,'#edce9d');box(d,0,0,4,32,'#ad8a71');box(d,26,0,6,32,'#c9a381')
d=sprite('bridge');box(d,0,1,32,30,ink)
for x in (0,16):
    cell(d,x,2,16,24,'#ffd18f','#bc8151','#965940')
    box(d,x+3,7,2,3,'#60493d')
box(d,0,25,32,5,'#815044')
d=sprite('lift');cell(d,0,2,32,25,'#ffce85','#c67e4b','#89553c')
for x in (5,15,25):box(d,x,8,2,12,'#965e44')
d=sprite('coral')
for points in [[(15,31),(14,12),(17,4)],[(14,23),(7,18),(6,10)],[(15,16),(23,13),(25,5)],[(7,17),(2,14),(2,10)]]:
    d.line(points,fill='#844a69',width=5);d.line(points,fill='#ef806d',width=3)
d=sprite('cannon');cell(d,0,0,32,32,'#8193a4','#455363','#283847')
d.ellipse((2,1,29,27),fill='#9ba4a7',outline=ink,width=2);d.ellipse((6,5,25,23),fill='#283345',outline='#556578',width=2)
d=sprite('spring');box(d,2,2,28,4,'#d55344');box(d,4,6,24,2,'#ffe6aa')
d.line((8,9,23,12,9,16,23,20,9,24,22,26),fill='#87939b',width=3);box(d,2,27,28,5,'#c55543')
d=sprite('vine')
d.line((14,0,18,8,14,19,17,31),fill='#3b7e49',width=4)
for x,y,flip in [(4,4,False),(16,11,True),(3,19,False)]:
    d.polygon([(x,y),(x+8,y+1),(x+12,y+8),(x+5,y+7)],fill='#78b957',outline='#3c8450')
d=sprite('axe')
d.line((6,29,23,5),fill='#80543d',width=4)
d.polygon([(7,4),(15,3),(19,6),(23,5),(27,10),(24,19),(18,23),(14,18),(17,12),(11,12)],fill='#c6dfdf',outline=ink,width=2)
d=sprite('toad',32,40)
d.ellipse((5,32,14,38),fill='#925b45');d.ellipse((17,32,26,38),fill='#925b45')
d.ellipse((8,22,24,35),fill='#fbdf9c',outline=ink);box(d,9,25,4,8,'#4080a8');box(d,20,25,4,8,'#4080a8')
d.ellipse((7,11,25,26),fill='#f6c887',outline=ink);box(d,12,18,2,4,ink);box(d,19,18,2,4,ink)
d.ellipse((1,0,30,17),fill=white,outline=ink,width=2)
for x,y in [(2,6),(12,1),(23,6)]:d.ellipse((x,y,x+7,y+7),fill='#e56854')
d=sprite('peach',32,48)
d.polygon([(5,17),(6,9),(10,6),(22,6),(27,12),(27,23),(24,26),(8,26)],fill='#ebad4a',outline=ink)
d.ellipse((9,9,24,23),fill='#ffdb9a',outline=ink);box(d,12,14,2,4,ink)
d.polygon([(9,9),(12,6),(21,6),(24,10),(24,14),(17,10),(12,12)],fill='#f8c859')
d.polygon([(10,7),(9,0),(14,4),(17,0),(19,4),(24,1),(22,8)],fill=gold,outline=ink)
d.polygon([(10,23),(22,23),(24,31),(30,45),(26,47),(2,47),(8,31)],fill='#ec7c99',outline=ink,width=2)
d.ellipse((12,23,19,28),fill='#75b7ca');box(d,7,37,17,2,'#f8acb3')

# Additional enemies face left. Paired poses are synchronized by the renderer.
def oval(d,bounds,color,outline=ink,width=1):d.ellipse(bounds,fill=color,outline=outline,width=width)
def poly(d,points,fill):d.polygon(points,fill=fill,outline=ink,width=1)
for pose in range(2):
    n=str(pose)
    # A Buzzy Beetle has a blue armored back and a low articulated head.
    d=sprite('beetle'+n)
    oval(d,(4+pose*3,23,13+pose*3,31),'#d7a359')
    oval(d,(19-pose*3,24,29-pose*3,31),'#d7a359')
    oval(d,(7,5,31,26),'#3a536f',width=2);d.arc((12,8,26,22),190,310,fill='#8da8b2',width=3)
    oval(d,(0,16,14,27),'#d5a85f');box(d,3,17,3,5,white);box(d,3,20,2,3,ink)
    d=sprite('spiny'+n)
    oval(d,(3+pose*3,24,13+pose*3,31),'#dcad66');oval(d,(18-pose*3,24,28-pose*3,31),'#dcad66')
    oval(d,(6,10,31,28),'#c15444',width=2);oval(d,(0,19,14,28),'#eac078');box(d,3,22,2,4,ink)
    for x,y in [(6,10),(13,5),(22,6),(27,13)]:
        poly(d,[(x-2,y+7),(x+2,y),(x+6,y+8)],white)
    d=sprite('piranha'+n,32,48)
    box(d,13,21,7,27,'#44875b')
    d.ellipse((1,31,16,41),fill='#6ab562',outline=ink);d.ellipse((16,27,29,37),fill='#85c873',outline=ink)
    oval(d,(2,2,29,28),'#d85f4c',width=2)
    if pose:
        poly(d,[(1,6),(14,13),(30,5),(26,14),(15,19),(4,14)],white)
        poly(d,[(4,6),(14,12),(27,6),(14,15)],ink)
    else:
        d.line((4,8,15,15,28,7),fill=white,width=3)
    oval(d,(6,15,11,20),white,None);oval(d,(19,18,24,23),white,None)
    d=sprite('fish'+n,34,32)
    poly(d,[(22,15),(33,6+pose*3),(32,25-pose*3)],'#e8895b')
    oval(d,(2,8,26,28),'#eb795d',width=2);oval(d,(1,14,12,24),white)
    poly(d,[(10,10),(12,1),(18,4),(20,10)],'#efaf6e')
    box(d,5,16,3,5,ink);d.arc((11,13,24,26),25,140,fill='#ffd499',width=3)
    d=sprite('squid'+n,32,44)
    poly(d,[(16,1),(23,7),(28,20),(31,24),(23,25),(22,32),(9,32),(8,25),(1,24),(5,16),(10,6)],'#eee9dc')
    box(d,7,20,18,7,'#536575');box(d,10,21,4,5,white);box(d,19,21,4,5,white)
    for tx in (8,14,20):
        d.line((tx,29,tx-2+pose*3,35,tx-4+pose*5,41-pose*4),fill='#b3c6ca',width=4)
    d=sprite('lakitu'+n,40,44)
    oval(d,(13,4,29,24),'#e6bf66',width=2)
    oval(d,(8,9,19,17),'#344455');oval(d,(17,8,27,16),'#344455')
    box(d,11,10,4,3,white);box(d,19,9,4,3,white);box(d,18,2,4,3,'#436d47')
    for b in [(1,22,18,36),(11,17,29,36),(23,22,38,37)]:oval(d,b,'#eef2df')
    oval(d,(4,26,35,41),'#e5e9d9');box(d,11,29,3,4,ink);box(d,24,29,3,4,ink)
    d.arc((13,30,24,36),10,170,fill=ink,width=1)
    d=sprite('hammerBro'+n,36,48)
    # The helmet and a raised hammer distinguish the silhouette from ordinary Koopas.
    oval(d,(5+pose*3,39,18+pose*3,47),'#edb864');oval(d,(20-pose*3,39,32-pose*3,46),'#edb864')
    oval(d,(12,16,33,41),'#57965b',width=2)
    oval(d,(4,17,21,41),'#e1b361');oval(d,(0,6,20,22),'#eabe69',width=2)
    oval(d,(3,1,23,13),'#619660',width=2);box(d,1,10,18,3,white)
    box(d,5,13,3,4,ink);d.line((14,30,24,22-pose*5),fill='#ebc378',width=5)
    d.line((23,24-pose*5,29,9-pose*3),fill='#704b3f',width=3)
    poly(d,[(24,6),(32,8),(35,13),(30,16),(23,11)],'#8796a2')
    d=sprite('bowser'+n,70,66)
    poly(d,[(42,40),(55,39),(68,36),(66,47),(58,54),(44,55)],'#68995e')
    oval(d,(25,14,64,53),'#4a8258',width=3)
    for x,y in [(31,9),(42,7),(53,11),(59,21),(60,32)]:
        poly(d,[(x-3,y+11),(x+3,y),(x+8,y+11)],'#ffe2aa')
    oval(d,(14,24,45,57),'#ddb968',width=2)
    for y in (36,42,49):d.line((18,y,31,y+2),fill='#ac864f',width=2)
    oval(d,(10+pose*5,50,32+pose*5,64),'#d3ac63',width=2);oval(d,(39-pose*4,51,58-pose*4,64),'#d9b263',width=2)
    poly(d,[(9,8),(12,2),(18,10),(26,3),(29,15),(35,6),(36,23),(15,23)],'#d67949')
    oval(d,(5,11,34,34),'#7aa163',width=2);oval(d,(0,22,23,36),'#dfb775',width=2)
    poly(d,[(7,13),(3,4),(11,9),(14,13)],'#ffe9ba')
    box(d,7,17,8,5,white);box(d,8,18,3,5,ink);d.line((5,14,15,17),fill='#a9573e',width=3)
    d.line((2,31,15,32,23,28),fill=ink,width=2);poly(d,[(5,31),(9,31),(7,36)],white)
    oval(d,(19,29,36,40),'#8eae6c');oval(d,(8,32+pose*2,22,42+pose*2),'#dfb775')

d=sprite('spinyEgg');oval(d,(3,7,28,28),'#bc5146',width=2)
for x,y in [(5,4),(17,1),(22,13),(4,20)]:poly(d,[(x-2,y+6),(x+2,y),(x+6,y+7)],white)
d=sprite('bullet');oval(d,(1,5,32,27),'#3d4758',width=2)
box(d,24,6,7,21,'#5b6977');box(d,5,11,7,4,white);box(d,5,13,3,3,ink)
oval(d,(12,18,22,25),white)
d=sprite('hammer',24,24);d.line((4,20,15,9),fill=ink,width=5);d.line((4,19,15,8),fill='#bd8b59',width=3)
poly(d,[(6,4),(10,1),(22,9),(20,15),(16,17),(6,10)],'#8394a0')
d=sprite('bowserFlame',48,20)
poly(d,[(1,9),(7,4),(15,4),(23,1),(20,6),(31,3),(28,8),(47,6),(34,13),(39,17),(23,15),(16,19),(8,14)],'#f08443')
poly(d,[(3,9),(11,7),(17,8),(23,6),(18,11),(29,10),(16,14),(10,12)],gold)
d=sprite('lavaDrop',24,32)
poly(d,[(2,18),(7,11),(9,1),(14,8),(17,3),(21,15),(23,22),(19,29),(12,31),(5,27)],'#ec7141')
oval(d,(6,16,18,28),gold,None);box(d,7,17,2,3,ink);box(d,14,17,2,3,ink)
d=sprite('wing',20,19)
poly(d,[(1,17),(3,9),(7,6),(16,1),(16,6),(19,4),(16,10),(18,9),(13,15),(7,18)],'#faf1d3')
d.line((5,14,13,8),fill='#a7bec5',width=2)
d=sprite('beetleShell');oval(d,(2,7,30,29),'#405675',width=2);d.arc((4,6,26,23),160,310,fill='#9bb8bf',width=3);box(d,3,25,25,3,'#dea85d')

# Cast iron mount for the castle firebars and the links supporting the axe bridge.
d=sprite('firebarMount')
cell(d,0,0,32,32,'#a9b5bf','#636e82','#384453')
for x,y in [(3,3),(25,3),(3,25),(25,25)]:
    box(d,x,y,4,4,'#394555');box(d,x,y,3,2,'#cad1ce')
d.polygon([(9,6),(22,6),(26,10),(26,21),(21,26),(10,26),(6,22),(6,10)],fill='#333f4b')
d.ellipse((9,9,23,23),fill='#87929a');d.ellipse((12,12,20,20),fill='#424b56')
d=sprite('castleChain',16,16)
for x,y in [(1,8),(7,2)]:
    d.polygon([(x,y+3),(x+3,y),(x+6,y),(x+8,y+2),(x+8,y+5),(x+5,y+8),(x+2,y+8),(x,y+6)],fill='#697987')
    d.line([(x+1,y+4),(x+4,y+1),(x+6,y+1)],fill='#d6dfdf',width=2)
    box(d,x+3,y+3,3,3,'#273342')

# Reserve enough rows for all frames before tightly cropping below.
atlas=Image.new('RGBA',(512,sum(im.height+2 for im in parts.values())))
positions={};x=y=row_h=0
for name,im in parts.items():
    if x+im.width>512: x=0;y+=row_h+2;row_h=0
    atlas.alpha_composite(im,(x,y));positions[name]=[x,y,im.width,im.height]
    x+=im.width+2;row_h=max(row_h,im.height)
atlas.crop((0,0,512,y+row_h)).save(ROOT/'world-atlas.png',optimize=True)
(ROOT/'world-atlas.js').write_text('const WORLD_ART = '+json.dumps(positions,indent=0)+';\n')
