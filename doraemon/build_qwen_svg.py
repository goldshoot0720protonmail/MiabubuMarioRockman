# -*- coding: utf-8 -*-
"""哆啦A夢「咦 茶裡有榜首味」— Qwen-SVG 風格單檔動畫。

構圖：離散圓點（fibonacci 分佈）+ 關鍵字快照切換；CSS keyframe 做眨眼、蒸氣、拉花與字幕。
輸出：doraemon_tea.svg
"""
import math

W, H = 960, 540
INK = "#241c2c"
BLUE = "#3aa6e0"
BLUE_D = "#2b8fc9"
RED = "#e0392f"
WHITE = "#fdfcf8"

def fib_dome(cx, cy, rx, ry, n1=340, n2=None, seed=0.0):
    """兩層同心「fibonacci 甜甜圈」線圈：稀疏外圈 + 密集內圈（Qwen-SVG 招牌質感）。"""
    n2 = n2 or n1
    out = []
    for (n, k0, k1, op) in ((n1, 0.46, 1.0, 1), (n2, 0.0, 0.44, 0.9)):
        th0 = math.pi * (3 - math.sqrt(5))
        for i in range(int(n / 2)):
            t = k0 + (k1 - k0) * (i + 0.5) / (n / 2)
            a = seed + i * th0
            x = cx + rx * t * math.cos(a)
            y = cy + ry * t * math.sin(a)
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r=".9"/>')
    return out

def dots(cx, cy, rx, ry, n=300, seed=0.0, r=0.9, k_min=0.0, taper=1.0):
    th0 = math.pi * (3 - math.sqrt(5))
    out = []
    for i in range(n):
        t = k_min + (1 - k_min) * math.sqrt((i + 0.5) / n)
        a = seed + i * th0
        # taper: outer dots a touch bigger, giving the fibonacci-dome density of Qwen-SVG
        rr = r * (1 + (taper - 1) * t)
        out.append(f'<circle cx="{cx + rx*t*math.cos(a):.1f}" cy="{cy + ry*t*math.sin(a):.1f}" r="{rr:.2f}"/>')
    return out

parts = []
P = parts.append

P(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
  'font-family="PingFang TC, Noto Sans CJK TC, Microsoft JhengHei, sans-serif" role="img" '
  'aria-label="哆啦A夢捧著熱茶，字幕：咦 茶裡有榜首味">')
P('<title>哆啦A夢 · 咦 茶裡有榜首味</title>')
P('<rect id="paper" x="0" y="0" width="960" height="540" fill="#f7f1e4"/>')

# ------------------------------------------------------------------ style
P(f"""<style>
.ink {{ stroke: {INK}; stroke-width: 3; stroke-linejoin: round; stroke-linecap: round }}
.thin {{ stroke: {INK}; stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round }}
.blade {{ stroke: {INK}; stroke-width: 2; stroke-linecap: round; fill: none }}

/* 眨眼：每 6.5 秒閉一次 */
@keyframes blink {{ 0%, 92%, 100% {{ transform: scaleY(1) }} 95% {{ transform: scaleY(.08) }} }}
#pupilL {{ animation: blink 6.5s ease-in-out infinite; transform-box: fill-box; transform-origin: center }}

/* 熱氣上飄 */
@keyframes steam {{ 0% {{ opacity: 0; transform: translateY(8px) }} 35% {{ opacity: .8 }} 100% {{ opacity: 0; transform: translateY(-18px) }} }}
.steam path {{ animation: steam 2.8s ease-out infinite }}
.steam path:nth-child(2) {{ animation-delay: .9s }}
.steam path:nth-child(3) {{ animation-delay: 1.8s }}

/* 說話時嘴型做短促張合，和 1.72 秒台詞播放節奏相近 */
@keyframes talk {{ 0%, 100% {{ transform: scaleY(1) }} 42% {{ transform: scaleY(.76) }} 70% {{ transform: scaleY(1.08) }} }}
#mouth {{ animation: talk 1.72s steps(2, end) infinite; transform-box: fill-box; transform-origin: center }}

/* 窗外涼被隨風微晃 */
@keyframes sway {{ 0%, 100% {{ transform: skewX(0deg) }} 50% {{ transform: skewX(1.2deg) }} }}
#futon {{ animation: sway 6s ease-in-out infinite; transform-box: fill-box; transform-origin: 50% 0 }}

/* 「咦」彈出 + 問號脈動 */
@keyframes sigh {{ 0% {{ opacity: 0; transform: translateY(-10px) scale(.6) }} 8%, 82% {{ opacity: 1; transform: none }} 100% {{ opacity: 0; transform: translateY(-6px) }} }}
#sigh {{ animation: sigh 4.6s ease-out forwards; transform-box: fill-box; transform-origin: bottom center }}
@keyframes pulse {{ 0%, 100% {{ transform: scale(1) }} 50% {{ transform: scale(1.14) }} }}
#qmark {{ animation: pulse 1.8s ease-in-out infinite; transform-box: fill-box; transform-origin: center }}

/* 茶湯濃淡抽樣 */
@keyframes sip {{ 0%, 100% {{ opacity: .92 }} 50% {{ opacity: .75 }} }}
#brew {{ animation: sip 3s ease-in-out infinite }}

@media (prefers-reduced-motion: reduce) {{ #sigh, #qmark, #mouth, #pupilL {{ animation: none }} }}
</style>""")

# ------------------------------------------------------------------ defs
P("""<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efe6d2"/><stop offset="1" stop-color="#e4d5b8"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9edf3"/><stop offset="1" stop-color="#eef4ec"/></linearGradient>
<linearGradient id="drape" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a8845c"/><stop offset=".45" stop-color="#c6a47a"/><stop offset="1" stop-color="#8f6c47"/></linearGradient>
<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c49c6b"/><stop offset="1" stop-color="#a8835a"/></linearGradient>
<radialGradient id="tea" cx=".4" cy=".3" r=".85"><stop offset="0" stop-color="#b6783c"/><stop offset="1" stop-color="#7d4c23"/></radialGradient>
<linearGradient id="cup" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#fbf8ef"/><stop offset="1" stop-color="#e7dfcf"/></linearGradient>
</defs>""")

# ------------------------------------------------------------------ 背景：大雄房間（整體縮進，底部讓出字幕帶）
P('<g transform="translate(20 8) scale(0.958 0.913) translate(0 10)">')
P('<rect width="960" height="540" fill="url(#wall)"/>')
P('<rect x="0" y="396" width="960" height="144" fill="url(#floor)"/>')
P('<path d="M0 410 H960" stroke="#8f6c47" stroke-width="3"/>')

# 左側門與門框
P('<rect x="0" y="58" width="78" height="352" fill="#5b4a5d"/>')
P('<rect x="10" y="74" width="58" height="318" fill="#6c586e"/>')
P('<rect x="24" y="102" width="30" height="128" rx="4" fill="#7d6a7e" class="thin"/>')
P('<circle cx="60" cy="250" r="4" fill="#cbb7a0"/>')

# 窗簾（綁束造型）
P('<g>')
P('<path d="M112 40 C126 150 120 270 98 410 L134 410 C140 280 134 160 150 40 Z" fill="url(#drape)"/>')
P('<path d="M120 40 C126 150 118 270 106 400 M138 40 C136 160 130 270 120 400" stroke="#7d5c3a" stroke-width="2" fill="none" opacity=".65"/>')
P('<path d="M104 236 q22 9 34 2" stroke="#7d5c3a" stroke-width="6" fill="none" stroke-linecap="round"/>')
P('<circle cx="121" cy="239" r="7" fill="#8f6c47"/>')
P('</g>')

# 窗框
P('<rect x="176" y="56" width="642" height="302" rx="12" fill="#f1ebe0" stroke="#b09a78" stroke-width="3"/>')
P('<rect x="192" y="72" width="610" height="270" rx="4" fill="url(#sky)"/>')
# 窗外：陽台掛著的粉色棉被
P('<g id="futon">')
P('<rect x="192" y="188" width="610" height="92" fill="#ecd5cf"/>')
P('<rect x="192" y="212" width="610" height="16" fill="#d79f9b"/>')
P('<rect x="192" y="256" width="610" height="10" fill="#d8bda9"/>')
for x in range(212, 796, 58):
    P(f'<path d="M{x} 192 l11 -15 M{x} 201 l11 -15" stroke="#dbc6bf" stroke-width="3" opacity=".85"/>')
P('</g>')
P('<path d="M192 300 H802 M192 318 H802" stroke="#a9bbb7" stroke-width="4"/>')
for x in (480, 612):
    P(f'<rect x="{x-6}" y="72" width="12" height="36" fill="#b8a98f"/>')
for x in (330, 470, 610, 750):
    P(f'<rect x="{x-9}" y="72" width="18" height="270" fill="#ddd2bd" stroke="#b09a78" stroke-width="2"/>')
P('<rect x="192" y="72" width="610" height="270" rx="4" fill="none" stroke="#b09a78" stroke-width="3"/>')

# 此排點的「纖塵」：牆上細小塵埃
P(f'<g fill="#ffffff" opacity=".55">{"".join(dots(700, 140, 70, 40, n=22, seed=1.3, r=.8))}</g>')

# ------------------------------------------------------------------ 陰影
P('<ellipse cx="498" cy="512" rx="196" ry="15" fill="#3a2a1a" opacity=".2"/>')

# ------------------------------------------------------------------ 哆啦A夢
P('<g id="doraemon">')
# 腳
P(f'<path d="M364 494 a60 21 0 1 1 120 0 a60 21 0 1 1 -120 0 Z" fill="{WHITE}" class="ink"/>')
P(f'<path d="M512 494 a60 21 0 1 1 120 0 a60 21 0 1 1 -120 0 Z" fill="{WHITE}" class="ink"/>')
# 身體
BODY = ("M498 338 C456 338 418 348 410 380 C402 416 404 458 412 478 "
        "Q452 492 498 492 Q544 492 584 478 C592 458 594 416 586 380 C578 348 540 338 498 338 Z")
P(f'<path d="{BODY}" fill="{BLUE}" class="ink"/>')
# 身體點狀陰影（左側外緣）
P(f'<clipPath id="bodyClip"><path d="{BODY}"/></clipPath>')
P(f'<g clip-path="url(#bodyClip)" fill="{BLUE_D}" opacity=".5">'
  f'{"".join(dots(498+5, 418+4, 92, 82, n=100, seed=1.7, r=1.0, k_min=.95))}</g>')
# 白肚
BELLY = ("M498 352 C458 352 430 372 430 404 Q430 446 438 462 Q498 474 558 462 "
         "Q566 446 566 404 C566 372 538 352 498 352 Z")
P(f'<path d="{BELLY}" fill="{WHITE}"/>')
P(f'<path d="{BELLY}" fill="none" stroke="{BLUE_D}" stroke-width="1.6" opacity=".55"/>')
# 紅領巾
P(f'<path d="M414 372 Q440 338 498 338 Q556 338 582 372 Q560 388 498 388 Q436 388 414 372 Z" fill="{RED}" class="ink"/>')
P(f'<g fill="#b82a22" opacity=".45">{"".join(dots(498, 362, 82, 22, n=40, seed=.7, r=.85, k_min=.55))}</g>')
# 嘴部白圈
P(f'<circle cx="498" cy="316" r="32" fill="{WHITE}"/>')
# 手臂
P(f'<path d="M418 384 C392 394 374 420 376 446 Q392 458 404 442 C408 424 420 410 436 402 Z" fill="{BLUE}" class="ink"/>')
P(f'<path d="M578 384 C604 394 622 420 620 446 Q604 458 592 442 C588 424 576 410 560 402 Z" fill="{BLUE}" class="ink"/>')
# 托盤 + 茶杯（捧在胸前）
P('<g id="tray">')
P('<path d="M402 424 A96 14 0 1 1 594 424 A96 14 0 1 1 402 424 Z" fill="#d6c4a2" class="ink"/>')
P('<path d="M402 419 A96 14 0 1 1 594 419 A96 14 0 1 1 402 419 Z" fill="#f1e2c3" stroke="#9c844f" stroke-width="2.4"/>')
P('<g fill="none" stroke="#c9b184" stroke-width="1.2" opacity=".8">'
  '<path d="M404 419 A94 12 0 1 1 592 419 A94 12 0 1 1 404 419 Z"/>'
  '<path d="M414 419 A84 9 0 1 1 582 419 A84 9 0 1 1 414 419 Z"/></g>')
P('<ellipse cx="498" cy="399" rx="41" ry="9" fill="#cfc5b3" stroke="#b3a68d" stroke-width="2.2"/>')
P('<path d="M457 352 C457 384 474 399 498 399 C522 399 539 384 539 352 Z" fill="url(#cup)" class="ink"/>')
P('<ellipse cx="498" cy="352" rx="41" ry="10" fill="#f6f0e3" class="thin"/>')
P('<ellipse id="brew" cx="498" cy="352" rx="34" ry="7" fill="url(#tea)"/>')
P('<path d="M539 358 C560 358 564 380 541 385" fill="none" class="ink"/>')
# 茶裡浮現的問號
P('<text id="qmark" x="548" y="352" font-size="28" font-weight="800" fill="#c46a2e" '
  'stroke="#fff" stroke-width="5" paint-order="stroke" text-anchor="middle">？</text>')
# 熱氣
P('<g class="steam" stroke="#a49a8a" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0">')
P('<path d="M472 338 q-6 -10 2 -18 q8 -8 2 -16"/>')
P('<path d="M494 334 q-6 -10 2 -18 q8 -8 2 -16"/>')
P('<path d="M516 338 q-6 -10 2 -18 q8 -8 2 -16"/>')
P('</g>')
P('</g>')
# 雙手扶著盤
P(f'<circle cx="404" cy="418" r="23" fill="{WHITE}" class="ink"/>')
P(f'<circle cx="592" cy="418" r="23" fill="{WHITE}" class="ink"/>')
for dx in (-7, 6):
    P(f'<path d="M{404+dx} 414 q1 -5 3 -8" stroke="{INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>')
    P(f'<path d="M{592+dx} 414 q-1 -5 -3 -8" stroke="{INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>')

# 頭
P(f'<path d="M386 196 A112 112 0 1 1 610 196 A112 112 0 1 1 386 196 Z" fill="{BLUE}" class="ink"/>')
P(f'<g fill="{BLUE}" opacity=".9">{"".join(dots(498+8, 196+4, 105, 105, n=140, seed=.9, r=1.15, k_min=.97))}</g>')
P(f'<g fill="#ffffff" opacity=".5">{"".join(dots(498-3, 196-4, 97, 97, n=110, seed=4.4, r=.9, k_min=.975))}</g>')
# 白色臉（上緣一個大弧，下緣收成微笑的碗形）
FACE = ("M390 198 A108 108 0 0 1 606 198 "
        "C606 268 574 308 498 312 C422 308 390 268 390 198 Z")
P(f'<path d="{FACE}" fill="{WHITE}" class="ink"/>')
P(f'<clipPath id="faceClip"><path d="{FACE}"/></clipPath>')
P(f'<g clip-path="url(#faceClip)" fill="#b9c7ce" opacity=".6">'
  f'{"".join(dots(498+7, 222+4, 110, 100, n=140, seed=3.1, r=1.0, k_min=.95))}</g>')
# 眼睛
P(f'<path d="M443 128 A27 39 0 1 1 497 128 A27 39 0 1 1 443 128 Z" fill="{WHITE}" class="thin"/>')
P(f'<path d="M499 128 A27 39 0 1 1 553 128 A27 39 0 1 1 499 128 Z" fill="{WHITE}" class="thin"/>')
P(f'<g id="pupilL"><circle cx="468" cy="142" r="10" fill="{INK}"/><circle cx="471" cy="138" r="3.2" fill="#fff"/></g>')
P(f'<circle cx="528" cy="142" r="10" fill="{INK}"/><circle cx="531" cy="138" r="3.2" fill="#fff"/>')
# 鼻
P(f'<circle cx="498" cy="168" r="22" fill="{RED}" class="ink" stroke-width="2.6"/>')
P('<circle cx="490" cy="161" r="5.5" fill="#fff" opacity=".75"/>')
# 臉部中線
P(f'<path d="M498 190 V214" stroke="{INK}" stroke-width="2.2"/>')
# 嘴：驚呼的「咦」口型
P('<g id="mouth">')
P(f'<path d="M462 232 Q498 226 534 232 Q544 252 534 270 Q514 286 498 286 '
  f'Q482 286 462 270 Q452 252 462 232 Z" fill="#8e2231" class="thin"/>')
P('<path d="M470 243 Q498 238 526 243 Q520 256 498 258 Q476 256 470 243 Z" fill="#e8898c"/>')
P('<path d="M488 274 Q498 270 508 274 Q498 281 488 274 Z" fill="#c0455a"/>')
P('</g>')
# 鬍鬚
P('<g class="blade">')
P('<path d="M440 192 L388 186 M440 206 L386 208 M442 220 L392 231"/>')
P('<path d="M556 192 L608 186 M556 206 L610 208 M554 220 L604 231"/>')
P('</g>')
# 脖子（藍）與頸鈴
P(f'<path d="M472 306 Q498 330 524 306 L524 336 Q498 346 472 336 Z" fill="{BLUE}" class="ink"/>')
P(f'<path d="M479 334 A19 19 0 1 1 517 334 A19 19 0 1 1 479 334 Z" fill="#f5c518" class="ink" stroke-width="2.4"/>')
P('<path d="M498 318 V330" stroke="#c99a0a" stroke-width="3" stroke-linecap="round"/>')
P('<circle cx="498" cy="318" r="3" fill="#c99a0a"/>')
P('<circle cx="493" cy="329" r="5" fill="#fff" opacity=".55"/>')
P('</g>')

# 「咦」驚嘆氣泡
P('<g id="sigh" text-anchor="middle" stroke-linejoin="round">')
P('<circle cx="640" cy="112" r="38" fill="#fffdf6" stroke="#251f30" stroke-width="3"/>')
P('<path d="M618 140 L604 162 L632 146 Z" fill="#fffdf6" stroke="#251f30" stroke-width="3" stroke-linejoin="round"/>')
P('<path d="M620 138 L606 158" stroke="#fffdf6" stroke-width="5"/>')
P('<text x="640" y="127" font-size="42" font-weight="800" fill="#e0392f" stroke="none">咦</text>')
P('</g>')

P('</g>')

# ------------------------------------------------------------------ 字幕
P('<g id="captions" font-size="35" font-weight="800" text-anchor="middle" letter-spacing="2">')
P('<text id="sub" x="480" y="514" fill="#fff" stroke="#251f30" stroke-width="7" paint-order="stroke">咦 茶裡有榜首味</text>')
P('</g>')

# 作者落款
P('<text x="946" y="530" font-size="13" fill="#6b5a45" text-anchor="end">Qwen-SVG · 1 file · 0 bitmap</text>')
P('</svg>')

open('doraemon_tea.svg', 'w', encoding='utf-8').write('\n'.join(p for p in parts if p))
print('elements:', len(parts))
