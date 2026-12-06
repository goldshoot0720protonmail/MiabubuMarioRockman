"""Draw the combat sprites at their native pixel resolution."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance

out = Path(__file__).resolve().parents[1] / 'assets'
out.mkdir(exist_ok=True)
ink = '#091225'
light = '#ffead0'
white = '#f7f8fb'
palette = dict(cut=('#ee5443','#ffd39b'), guts=('#ee8e2e','#f5d23f'),
               ice=('#3989c2','#edf3ee'), bomb=('#383448','#f0b646'),
               fire=('#d84035','#ffdc58'), elec=('#553978','#ffd443'),
               devil=('#e3a132','#ffdf60'), machine=('#538899','#c7d4c9'),
               bubbles=('#258b9d','#f56d69'), copy=('#2277a5','#92dbd1'))
parts = {}
def canvas(w=40,h=40):
    im=Image.new('RGBA',(w,h));return im,ImageDraw.Draw(im)
def poly(d,pts,col): d.polygon(pts,fill=col,outline=ink)
def rect(d,xy,col): d.rectangle(xy,fill=col,outline=ink)
def ell(d,xy,col): d.ellipse(xy,fill=col,outline=ink)
def shade(c): return tuple(int(int(c[i:i+2],16)*.67) for i in (1,3,5))
def master(name,step):
    im,d=canvas();base,accent=palette[name];s=step*2
    bulky=name in ('guts','bomb');wide=3 if bulky else 0
    # Far arm and leg, stamped boots, waist, then the nearer gauntlet.
    poly(d,[(10,18),(16,17),(17,25),(11,29),(5,27),(6,23)],shade(base))
    rect(d,(15+s,26,20+s,34),shade(base));rect(d,(12+s,33,21+s,37),base)
    poly(d,[(21-s,25),(27-s,24),(28-s,32),(32-s,34),(33-s,38),(22-s,38),(20-s,33)],base)
    rect(d,(19,26,26,30),accent)
    poly(d,[(13-wide,15),(24+wide,15),(28+wide,20),(25+wide,28),(14,28),(10-wide,23)],base)
    d.line((13,17,21,17),fill=accent,width=2)
    rect(d,(14,24,24,26),shade(base));rect(d,(18,24,21,26),accent)
    poly(d,[(24,17),(30,18),(31,22),(35,23),(35,28),(29,30),(24,26)],base)
    rect(d,(30,23,36,27),accent)
    # Readable face and helmet.
    ell(d,(10,4,27,19),base);rect(d,(13,10,27,16),light)
    d.rectangle((20,11,22,14),fill=ink);d.rectangle((25,10,26,13),fill=ink)
    d.line((20,16,24,16),fill='#8e4e56');rect(d,(9,9,13,15),accent)
    if name=='cut':
        poly(d,[(15,7),(9,4),(8,0),(12,1),(19,5),(24,0),(28,0),(25,5),(18,10)],white)
        ell(d,(15,5,19,9),accent)
    elif name=='guts':
        rect(d,(10,4,26,8),base);rect(d,(8,8,29,10),accent)
        rect(d,(4,21,13,29),accent);rect(d,(29,20,38,28),accent)
        d.rectangle((13,17,23,19),fill=white)
    elif name=='ice':
        ell(d,(7,2,29,20),accent);ell(d,(12,7,27,17),base)
        rect(d,(15,9,26,14),light);d.rectangle((22,10,24,13),fill=ink)
        rect(d,(10,16,25,19),white);d.line((14,21,21,24),fill=white,width=2)
    elif name=='fire':
        rect(d,(12,3,26,9),'#787788')
        poly(d,[(14,5),(12,2),(16,3),(18,0),(21,3),(23,0),(25,5)],'#ff9c28')
        rect(d,(28,20,35,27),'#a3a1aa');rect(d,(34,19,38,27),accent)
    elif name=='bomb':
        poly(d,[(12,7),(9,2),(14,3),(14,0),(18,3),(20,0),(24,5),(24,8)],'#e75540')
        ell(d,(26,20,36,30),ink);d.line((32,20,35,16),fill=accent)
    elif name=='elec':
        poly(d,[(11,4),(17,6),(13,1),(20,3),(23,0),(22,8),(25,8),(20,13),(16,11),(12,15)],accent)
        poly(d,[(15,18),(24,17),(19,21),(23,21),(15,26),(17,22),(13,22)],accent)
    return im
names=['cut','guts','ice','bomb','fire','elec']
for n in names:
    for f in range(2):parts[n+str(f)]=master(n,f)
for n in ['devil','machine','bubbles']:
    for f in range(2):
        im,d=canvas(64,60);base,accent=palette[n]
        if n=='devil':
            poly(d,[(7,54),(9,38),(12,32),(9,28),(12,19),(17,19),(22,9),(27,3),(38,2),(47,9),(50,21),(57,28),(57,41),(49,46),(47,53),(53,57),(36,58),(32,49),(26,57),(8,58)],base)
            d.arc((19,4,46,27),180,300,fill=accent,width=3)
            ell(d,(25,14,40,24),white);ell(d,(30+f,15,37+f,23),'#bd4444');rect(d,(33+f,17,35+f,21),ink)
        elif n=='machine':
            ell(d,(8,17,54,51),base);ell(d,(31,6,55,30),'#89c4d1')
            ell(d,(38,13,50,24),light);poly(d,[(33,15),(35,9),(40,12),(45,8),(48,13),(55,10),(51,17)],white)
            rect(d,(7,27,50,36),accent);ell(d,(3,29,18,47),shade(base));ell(d,(42,28,61,47),shade(base))
            rect(d,(1,34,20,42),base);ell(d,(1,34,7,42),'#d95948');rect(d,(23,38,35,47),'#d55455')
            poly(d,[(13,46),(24,47),(18,54+f*2)],'#ffb642');poly(d,[(43,46),(53,45),(48,54+f*2)],'#ffb642')
        else:
            ell(d,(3,3,60,58),'#5cc2ca');ell(d,(8,7,56,54),'#346f94')
            ell(d,(17,18,48,45),base);rect(d,(14,29,50,37),white)
            ell(d,(24+f,25,37+f,38),accent);ell(d,(28+f,29,34+f,35),ink)
            d.arc((6,5,58,55),195,255,fill=white,width=3)
        parts[n+str(f)]=im
for name in ['met','turret','watcher','bat','flea','sniper','bigeye','bombomb','picker','spine','penguin','flame','cutter','octopus','gunner','worm','platform','eye','screw','electric','fly','block']:
    for f in range(2):
        im,d=canvas(24,24)
        col={'met':'#fbc847','sniper':'#4b9870','penguin':'#53adca','flame':'#ee6d38','picker':'#ddbd6a','turret':'#c44849','bigeye':'#e69651','electric':'#f1c74a','worm':'#5bb68a'}.get(name,'#5a96a8')
        if name in ('met','sniper','picker','gunner','bigeye','penguin'):
            ell(d,(3+f,18,10+f,22),ink);ell(d,(12-f,18,21-f,22),ink)
            ell(d,(4,6,20,20),col);rect(d,(7,12,18,16),light);rect(d,(14,13,17,15),ink)
            if name=='met':d.pieslice((1,2,22,22),180,360,fill=col,outline=ink);rect(d,(0,11,23,13),col)
            if name=='sniper':rect(d,(13,8,22,21),'#d8dce0');rect(d,(17,10,20,17),col)
            if name=='picker':d.line((1,8,20,2),fill=white,width=2);d.line((10,4,16,18),fill=ink,width=2)
            if name=='bigeye':ell(d,(6,3,19,16),white);ell(d,(11,6,16,13),'#ed5a47')
            if name=='penguin':poly(d,[(15,12),(23,14),(15,16)],'#ffd15a')
        elif name in ('flame','electric','cutter','spine','worm','flea'):
            if name=='flame': poly(d,[(2,19),(5,10),(7,13),(10,1),(14,10),(18,5),(21,15),(19,20),(11,23)],col)
            elif name=='cutter':poly(d,[(1,2),(6,4),(13,11),(19,3),(23,2),(20,11),(15,15),(19,21),(15,22),(10,17),(5,21),(3,18),(9,13)],white)
            elif name=='spine':
                for x in (3,8,13,18):poly(d,[(x-2,15),(x,6+f),(x+4,15)],col)
                rect(d,(2,14,22,21),col)
            else:
                ell(d,(5,6,19,19),col);d.line((6,16,2,21,9,21),fill=white,width=2);d.line((18,16,22,21,17,21),fill=white,width=2)
            rect(d,(10,12,15,15),light);d.point((13,13),fill=ink)
        elif name in ('bat','fly','octopus','platform','eye','watcher'):
            poly(d,[(1,3+f*4),(9,9),(11,12),(9,16),(3,13)],col);poly(d,[(23,3+f*4),(16,9),(13,12),(15,16),(22,13)],col)
            ell(d,(5,7,19,20),col);ell(d,(8,9,17,16),white);rect(d,(12,10,15,14),ink)
        else:
            rect(d,(4,18,20,21),'#818894');ell(d,(3,6,20,20),col);rect(d,(12,10,23,15),col)
            rect(d,(20,11,23,14),ink);rect(d,(6,9,10,12),white)
        parts[name+str(f)]=im
atlas=Image.new('RGBA',(512,512));x=y=height=0; bounds={}
for name,im in parts.items():
    if x+im.width>512:x=0;y+=height+1;height=0
    atlas.alpha_composite(im,(x,y));bounds[name]=[x,y,im.width,im.height];x+=im.width+1;height=max(height,im.height)
atlas.crop((0,0,512,y+height)).save(out/'robots.png')
import json
(out/'robots.js').write_text('const ROBOT_ART = '+json.dumps(bounds,separators=(',',':'))+';\n')
for name in names:
    im=parts[name+'0'].crop((5,0,33,25));im.resize((112,100),Image.Resampling.NEAREST).save(out/(name+'.png'))
