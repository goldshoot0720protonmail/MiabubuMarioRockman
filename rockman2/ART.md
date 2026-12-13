# 系列美術與參考資料

## 選單素材

標題、選關、X4 模式選擇都由 [menu-art.js](menu-art.js) 即時繪製。像素字、星空、城市、行星、地圖和金屬外框由程式生成。標題和模式選擇會跟著設定中的角色更新。各關使用戰鬥中的機甲圖集，保留原本的關卡編號與進度密碼。

## FC 影片場景

二至五代使用提供的四部 FC 通關影片取樣。每代一張 PNG，橫向左半為一般路段，右半為頭目場景。每列一關，由上至下採用遊戲選關編號，八位頭目之後接續追加關卡。三代的回聲關依場景比對，對應各自的夜間或改造配置。

| 篇章 | 影片長度 | 關卡 | 圖集 | 取樣時間與區域 |
| --- | --- | ---: | --- | --- |
| 星環救援 | 44 分 33 秒 | 14 | [fc2.png](fc2.png) | [二代](../tools/fc/scenes2.cjs) |
| 荒星密令 | 54 分 22 秒 | 19 | [fc3.png](fc3.png) | [三代](../tools/fc/scenes3.cjs) |
| 深海曙光 | 56 分 52 秒 | 16 | [fc4.png](fc4.png) | [四代](../tools/fc/scenes4.cjs) |
| 彗星之約 | 52 分 34 秒 | 16 | [fc5.png](fc5.png) | [五代](../tools/fc/scenes5.cjs) |

每格為 256 × 192 像素。前 144 列是遠景，接著 16 列是可踩表面，最後 32 列是向下重複的地基。[繪圖程式](render.js) 讓遠景緩慢捲動，依實際碰撞平台寬度剪裁地形。二代泡泡人下水後和衝撞人爬到夜空後會切換場景。遊戲沿用喵布布角色、機甲和音效。

[二代地形](zones.js) 依影片中可見的落腳點與換房順序，編成 14 關共 250 個房間段落。以 16 欄、15 列表示平台高度與缺口，將上下換房展開為寬螢幕路線的梯子與高低差。畫面未顯示的碰撞、路線分支和敵人配置由本作補足。保留雙跳、三顆星和中繼站。這是依畫面改編的資料，沒有讀取 NES ROM 或匯入原始碰撞表。三至五代只更換場景，沿用原有關卡路線。

### 從本機影片重建

使用 Node.js 和 FFmpeg，在專案根目錄執行下列命令，將路徑換成對應的原始影片。遠端倉庫不包含影片或音軌。

```sh
node tools/fc/extract.cjs 2 "/path/to/episode2.mp4"
node tools/fc/extract.cjs 3 "/path/to/episode3.mp4"
node tools/fc/extract.cjs 4 "/path/to/episode4.mp4"
node tools/fc/extract.cjs 5 "/path/to/episode5.mp4"
```

原片尺寸為 1234 × 1080，幀率為 60 fps。腳本以每秒 15 個取樣點定位畫格，使用最近鄰取樣轉成 256 × 224 的可見區域，再從各畫格的常見顏色建立調色盤。各關從乾淨區塊重組背景與地形，避開遮擋和狀態列。剪輯時序或畫面邊界不同的影片需要重新標記取樣位置。

## 劇情畫面

[一代台詞與繪圖](../rockman/story.js)和[二至六代台詞與繪圖](story.js)配合本作的角色、關卡與能力編寫。繁中對話是為遊戲新寫的內容。登場橫幅上的 CLEAR POINTS 沿用影片當時的數字，實際戰鬥分數由遊戲計算。

| 篇章 | 圖片與取樣位置 |
| --- | --- |
| [一代](../rockman/assets/new/fc1.png) | 六位頭目登場、17:48 威利登場、17:56 飛碟、28:58 和 29:13 兩個機甲階段、29:33 投降、29:59 山路、31:26 返家 |
| [二代](story2.png) | 00:37 夜景、42:35 草地 |
| [三代](story3.png) | 51:04 研究所、52:04 樹下。將研究所片段用於開場通訊 |
| [四代](story4.png) | 00:37 月夜、54:54 列車 |
| [五代](story5.png) | 00:07 剪影、49:36 荒野 |
| 六代 | 用專案的 [earth.png](earth.png) 和 [guardians6.png](guardians6.png) 繪製世界大賽與返家路程 |

使用 [cinema.cjs](../tools/fc/cinema.cjs) 從對應影片重建一至五代劇情圖集。第二個參數是本機檔案路徑。小型精靈保留低頻顏色，避免壓色時失去頭目身上的亮部。

```sh
node tools/fc/cinema.cjs 1 "/path/to/episode1.mp4"
node tools/fc/cinema.cjs 2 "/path/to/episode2.mp4"
node tools/fc/cinema.cjs 3 "/path/to/episode3.mp4"
node tools/fc/cinema.cjs 4 "/path/to/episode4.mp4"
node tools/fc/cinema.cjs 5 "/path/to/episode5.mp4"
```

## 章節參考

2～6 的建議挑戰順序參考影片章節。[二代](https://www.youtube.com/watch?v=NvCiNkcBYts)、[三代](https://www.youtube.com/watch?v=BxRR-SlLPfA)、[四代](https://www.youtube.com/watch?v=9XDMjfsIpic)、[五代](https://www.youtube.com/watch?v=xtvyB6ZuWwE)、[六代](https://www.youtube.com/watch?v=EPU-kBTX9FY)。

X 系列的選單布局參考使用者提供的畫面。遊戲不顯示原作截圖。對照連結為 [X](https://www.youtube.com/watch?v=uYBtawJRDug)、[X2 截圖所示網址](https://www.youtube.com/watch?v=4HW4scbQZXg)、[X3](https://www.youtube.com/watch?v=1GAIZ-woRvY)、[X4](https://www.youtube.com/watch?v=MuspQDD77bY)。遊戲沒有載入影片或影片音軌。

## 生成美術

封面以專案中的喵布布為主角。二代的 classic 圖集依使用者上傳的頭像設計機甲。其餘圖集為新繪場景與守衛。以下保留各項生成指示。

### cover.png

Create a single premium Japanese action arcade game key visual, ultra-wide horizontal 2.7:1 landscape banner. No text. The supplied image is a reference sprite strip of our original protagonist. Draw ONE character once, a gorgeous dynamic detailed modern anime key illustration of the same round young calico cat with white fur, orange and black patches, white fluffy cheeks, lively bright green eyes, pink inner ears, blue round headphones, in a black tech bomber jacket over a cream hood, black gloves and bright blue futuristic powered sneakers. Big head and small body. Dashing mid-air toward viewer and LEFT, confident determined grin, a huge foreshortened bright cobalt blue and cyan glowing round sci-fi energy gauntlet pointing toward lower left, other arm back, long bright red-orange scarf streaming right, striped calico tail. Hand-inked sharp navy outlines, sculpted cel shadows, highlights, vivid electric cyan rimlighting. Key art for a spectacular original anime platform game. The cat is very large on the RIGHT half of the frame, face centered at (72% across, 41% down). Keep ears comfortably inside the frame. Leave left 43 percent open, dark deep cobalt night sky with sparse stars and diagonal light streaks, for later text overlay. Background is a spectacular deep ultramarine starry night, a giant bright pale blue crescent planet and orbital ring behind the cat on right, soaring angular futuristic high rise city skyline with glowing turquoise and tangerine windows down at bottom, wisps of blue cloud, comet trails, dynamic luminous speed lines and sparking stars shooting diagonally, glowing light streak at feet. Punchy vivid linework and cel shaded anime art on a dramatic perspective. Full bleed edge to edge. No letters, no logo, no interface, no borders, no watermark, no second figure or repeated poses, no panels.

### coverX.png

Using this provided illustration as reference of our original kitten, create a completely new second ultra wide 2.7:1 landscape video game banner, no text, premium modern Japanese anime action key visual in sharp linework. The same confident adorable calico kitten with big green eyes and headphones now wears gleaming pearly white, black and bright teal futuristic space armor, a small star on chest, luminous emerald gauntlets and thruster sneakers, long tangerine scarf trailing right. Dramatic pose dashing and wall-jumping to the left with one outstretched clenched fist, foreshortened. ONE cat only, huge, face and body and fist confined to RIGHT half, ears safely inside frame, face at 73% across. Background: moon base with a sweeping mint green illuminated planetary horizon and giant ringed gas planet, lavender and indigo star-filled sky and radiant pink and cyan space meteor streaks. LEFT 43 percent dark indigo negative space with only stars and subtle sweeping effects to allow future logo overlay. Exciting and polished professional half-tone cel shading, glossy armor detail, bright and saturated cyan highlights. No words, no typography, no text, no border.

### worlds.png

A production asset sheet made of exactly NINE different beautiful seamless videogame scenic backgrounds. Landscape 16:9 whole image, a mathematical grid of 3 columns x 3 rows, nine equal horizontal 16:9 rectangle panels. Fill to all four edges. Each scene touches adjacent scenes with a straight hard cut at the exact thirds. ZERO borders, gutters, lines or dividers, NO text. Style is premium 32-bit pixel art for a retro futuristic arcade action platform game. Crisp clusters of pixels, vibrant cel-shaded anime skies, glowing focal elements, large bold iconic shapes. Atmospheric layering with a lighter distant horizon. All are wide side-scrolling stage BACKGROUNDS only, middle distance and far distance, so no walkable foreground, no characters or objects in foreground, NO platforms, no UI. In each panel leave open sky in top half and a relatively calm band of color in the lower third, where the game will be drawn. Each scene uses its own color key:
Top left: bright azure blue sky with beautiful sunlit cumulus clouds, floating futuristic airship port suspended in the sky, far-off white and turquoise aircraft, utopian spires and blue mountains.
Top center: deep vermilion volcanic world, black industrial iron towers with brilliantly glowing orange lava waterfalls.
Top right: emerald electric green rainforest with giant ancient trees, overgrown sci-fi ruins and sunbeams.
Middle left: cobalt stormy city of electric towers and industrial neon-yellow glowing lights, golden lightning over purple clouds.
Middle center: mysterious violet cavern filled with luminous gigantic lavender amethyst crystals, sparkling dust and stalactites.
Middle right: turquoise underwater world, pale aqua sunbeams through the surface above, submerged city with domes, seaweed and silhouetted tiny fish.
Bottom left: vivid pink magical twilight skyline with distant pink skyscrapers and a glowing high speed monorail bridge against stars and a peach sun.
Bottom center: Icy blue alpine world with snow-capped mountain peaks, white scientific observatory domes and green aurora sky.
Bottom right: epic dark blue gothic space citadel with glowing crimson pyramidal spires, glowing fiery solar eclipse with red corona and deep starry indigo sky.
No other panels. Exact equal 3 by 3 grid edge to edge.

### earth.png

A production asset sheet made of exactly NINE different beautiful seamless videogame scenic backgrounds. Landscape 16:9 whole image, a mathematical grid of 3 columns x 3 rows, nine equal horizontal 16:9 rectangle panels. Fill to all four edges. Each scene touches adjacent scenes with a straight hard cut at the exact thirds. ZERO borders, gutters, lines or dividers, NO text. Style is premium 32-bit pixel art for a retro futuristic arcade action platform game. Crisp clusters of pixels, vibrant cel-shaded anime skies, glowing focal elements, large bold iconic shapes. Atmospheric layering with a lighter distant horizon. All are wide side-scrolling stage BACKGROUNDS only, middle distance and far distance, so no walkable foreground, no characters or objects in foreground, NO platforms, no UI. In each panel leave open sky in top half and a relatively calm band of color in the lower third, where the game will be drawn. Each scene uses its own color key:
Top left: warm golden Egyptian desert giant pyramids and sandstone sunset ruins.
Top center: cherry red retro futuristic tall pagodas in a blooming pink cherry blossom forest with misty violet mountains.
Top right: vibrant green prehistoric fern jungle and hidden large turquoise waterfalls, giant sauropod dinosaurs in distance.
Middle left: moody petrol teal rusting industrial clock tower metropolis, giant brass gears and golden light through pipes.
Middle center: bright sea green Caribbean coast beach cliffs with distant futuristic white buildings, white clouds and huge waves.
Middle right: deep ocean trench with glowing fuchsia corals, mysterious violet sea creatures and sunken ruins, soft blue rays.
Bottom left: midnight East Asian bamboo grove with fireflies and a huge round yellow moon.
Bottom center: pale arctic fjord with navy and blue icy fortress spires and icebergs, glittering sun.
Bottom right: imposing dark crimson metallic palace over a desert canyon with a swirling red portal in the sky.
Exactly 3 x 3 pictures, evenly sized panels, zero text, no grid lines.

### space.png

A production asset sheet made of exactly NINE different beautiful seamless videogame scenic backgrounds. Landscape 16:9 whole image, a mathematical grid of 3 columns x 3 rows, nine equal horizontal 16:9 rectangle panels. Fill to all four edges. Each scene touches adjacent scenes with a straight hard cut at the exact thirds. ZERO borders, gutters, lines or dividers, NO text. Style is premium 32-bit pixel art for a retro futuristic arcade action platform game. Crisp clusters of pixels, vibrant cel-shaded anime skies, glowing focal elements, large bold iconic shapes. Atmospheric layering with a lighter distant horizon. All are wide side-scrolling stage BACKGROUNDS only, middle distance and far distance, so no walkable foreground, no characters or objects in foreground, NO platforms, no UI. In each panel leave open sky in top half and a relatively calm band of color in the lower third, where the game will be drawn. Each scene uses its own color key:
Top left: distant neon cyberpunk city megatowers, violet pink neon haze blue skyscrapers.
Top center: volcanic alien planet volcanic rocks, outer space moons and pools of magma.
Top right: luminous emerald green bio lab in the jungle, glass spheres in a tree forest.
Middle left: yellow thunderstorm high in the clouds on a futuristic orbital weather station.
Middle center: dark abandoned industrial moon base with a blue earthrise and laser antennae towers.
Middle right: inside of immense aqua glass tube looking out at alien underwater leviathan and luminous deep sea.
Bottom left: surreal world of floating bright pink crystal shards and violet clouds.
Bottom center: futuristic white science fiction floating ruins and mountains, morning sky, god rays.
Bottom right: dark futuristic citadel towers flanking an enormous luminous purple black hole with a thin glowing magenta accretion disc.
Exactly 3 x 3 pictures, evenly sized panels, zero text, no grid lines.

### classic.png

User-provided reference: the in-game grid of eight pixel heads in the center of the uploaded screenshot. Adapt those eight specific heads into a GAME SPRITE ATLAS, one original custom colorful little full-body mech suit per head, with the same helmets as the reference and new articulated limbs. Strict transparent background! Square sheet 3x3. ALL NINE sprites are equally sized and separated on a perfect 3 columns x 3 rows equal square grid with 10% padding per cell, occupying centers at x=16.67%,50%,83.33% and y=16.67%,50%,83.33%. No frame, no boxes, no text, no browser, no scenery, no backgrounds, no numbers. Pixel art, crisp 16-bit arcade sprites, thick outlines, chunky chibi proportions, action poses in 3/4 view facing LEFT, big heads and short bodies.
Top left: green bubble scuba helmet robot with round goggles and flippers. Top center: blue round body wind robot with yellow fan turbine for chest. Top right: red racing robot with large golden V helmet and red running boots.
Middle left: red and yellow box-shaped heat robot with red face and yellow hood. Middle center: replace the W logo with a new original floating robotic black orb with bright blue luminous W insignia, encased in golden mechanical floating armor. Middle right: orange log-shaped wood robot with leafy shoulder pads.
Bottom left: red metallic robot with silver circular saw head ornament. Bottom center: blue white ice-blue visor robot with shining forehead lens and blue boots. Bottom right: red robot with white helmet and two pointed drill hands.
Use only the game imagery. Each separate hero a full body miniature robot carefully centered in its own space, a standalone game asset.

### guardians.png

Create a square TRANSPARENT BACKGROUND videogame sprite sheet. Precisely 3 equal columns x 3 equal rows on an invisible regular square grid, nine DIFFERENT compact chibi mechanized animal guardians, exactly one isolated full-body sprite in each cell. Each character centered on a third of image width and height, identical size, fits inside its own square with about 10% blank margin on all sides. Their centers are x = 16.67%, 50%, 83.33% and y = 16.67%, 50%, 83.33%. No drawn grid, no keylines between cells, no words or text, no shadows on the ground, no environment, no visual effects outside their bodies. A cohesive set of highly polished colorful 32-bit arcade pixel art sprites, metallic segmented plating, thick dark indigo pixel outlines, glossy sharp white highlights, high contrast cel shading, glowing eyes in black visors. Chunky expressive silhouettes with cutely fierce faces, big heads and small bodies, side view three quarters facing LEFT, intricate mechanical details that read at tiny size. All brand new original designs. Each sprite is a self-contained hovering compact mini boss.
Top row left to right: (1) bright cyan and white robot falcon, angular spread feather wings with yellow beak; (2) orange and vermilion volcano robot bull, large curved gold horns, heavy mechanical feet; (3) mint green robot mantis with curved leaf-shaped forearms and antennae.
Middle row left to right: (4) golden yellow and black bumblebee robot with white wings and pink glowing eyes; (5) lavender and deep purple robotic bat with large ears and little swept up wings; (6) turquoise and sapphire deep sea robotic anglerfish, large white jaw and glowing lure.
Bottom row left to right: (7) coral pink and white robot rabbit with tall ears, chunky jet boots; (8) pearl ice blue and silver powerful robot polar bear with large forearms; (9) an imposing dark navy and crimson robot lion with spiky golden mane, gold crown and a glowing red diamond core. Equal sizes. Nine full body solo sprites, clean and completely separated by transparent gutters.

### 其餘守衛圖集

A transparent square videogame spritesheet, exactly THREE rows and THREE columns, 9 completely different original animal robot guardians, one per cell. All 9 are separate full body colorful detailed pixel art sprites. Transparent background. Strictly regular grid, centers x=16.67%,50%,83.33%, y=16.67%,50%,83.33%. Each sprite centered in its own identical square with 10% padding all around. No drawn grid, no shadows or backgrounds, no captions, no lettering or numbers. ONE solitary vivid glossy chibi animal mech in each cell. Slightly fierce cute expressive robotic faces, chunky proportions with big heads, metallic plated armor with glowing eyes, each looking to LEFT in 3/4 view, dramatic and crisp 32 bit arcade pixel art with dark ink outlines white highlights and high color contrast. Perfectly square sheet of 9 isolated sprites with discernibly unique silhouettes.

#### guardians3.png

Top row: red rust raccoon with copper gear tail, ocean blue sailfish, gold and rust scarab beetle. Middle row: green armored cactus gecko, purple sand scorpion, orange brass desert camel. Bottom row: pink long legged flamingo, silver desert jackal, regal Egyptian dark blue and gold sphinx with pharaoh crown.

#### guardians4.png

Top row: scarlet koi fish, teal sea turtle, bright yellow pufferfish. Middle row: coral-red hermit crab, mint green seahorse, navy orca. Bottom row: violet squid, silver swordfish, enormous iridescent sea dragon king with gold trident crown.

#### guardians5.png

Top row: white porcelain arctic fox with red festival ribbons, emerald bamboo panda, blue wind crane. Middle row: yellow and navy striped tiger, lilac curious tanuki, green and gold dragonfly. Bottom row: pink blossom deer, black raven with icy eyes, red gold fire phoenix empress.

#### guardians6.png

Top row: fiery red triceratops, brilliant yellow pterodactyl, green stegosaurus. Middle row: purple giant snail, blue crocodile, orange sabertooth tiger. Bottom row: bubblegum pink dodo, white wooly mammoth with large tusks, powerful black and gold tyrannosaurus with blazing violet eyes.

#### guardiansX.png

Top row: cyan winged wolf, crimson ram with spiral horns, green cobra. Middle row: gold and onyx jaguar, purple owl, azure hammerhead shark. Bottom row: pink lynx, silver gorilla, giant majestic black and crimson dragon with neon cyan trim and wings.

#### guardiansX2.png

Top row: lemon green dart frog, red cap mushroom with feet, turquoise lizard. Middle row: amber stag beetle, violet wolf spider, scarlet parrot. Bottom row: magenta butterfly, platinum white chameleon, dark armored wasp queen with long glowing golden antennae.

#### guardiansX3.png

Top row: blue alien space cat, orange rocket dolphin, green alien praying beetle. Middle row: golden comet hedgehog, purple galaxy jellyfish, cyan space whale. Bottom row: vibrant pink axolotl, silver owl with broad wings, black white and gold robot angel with six wings and a radiant halo.

#### guardiansX4.png

Top row: sapphire armored griffin, red blazing salamander, mint winged horse. Middle row: fierce golden kirin with horn, violet three-headed dog, turquoise ice yeti. Bottom row: rose-colored unicorn, platinum eagle, a final villain crowned menacing obsidian and fire red two-headed hydra with wings and golden horns.

## X 系列的序關和劇情

四部通關影片共選用 189 個時間點。每篇從可遊玩的序關開始，中繼站切換背景並播放第二段對話。八位頭目都有出擊和通關台詞，接著依序挑戰要塞。過場使用影片畫格，戰鬥沿用喵布布角色和機甲。路線、碰撞和[繁中台詞](x-story.js)為本作編排。

| 篇章 | 序關 | 影片取樣舉例 | 關數含序關 | 圖集 |
| --- | --- | --- | ---: | --- |
| X | 夜襲高速公路 | 04:54 霸法攔路、05:02 傑洛救援、54:30 山崖 | 13 | [關卡](worldX.png) · [過場](storyX.png) |
| X2 | 荒漠兵工廠 | 02:31 巨型機械、03:20 通訊、56:10 夕陽 | 14 | [關卡](worldX2.png) · [過場](storyX2.png) |
| X3 | 獵人總部 | 04:11 被俘、04:18 獲救、02:08:20 研究所廢墟 | 13 | [關卡](worldX3.png) · [過場](storyX3.png) |
| X4 | 空中都市 | 00:28 巨龍、02:24 墜落現場、02:30 卡尼爾、50:31 返航 | 13 | [關卡](worldX4.png) · [過場](storyX4.png) |

X3 的全路線影片有重複段落，取不同路線的畫面組合成一條劇情。X4 影片是艾克斯路線，ZERO 共用戰鬥場景，有另寫的序關、軍港通訊與結局。序關記錄獨立於原有密碼。

[場景清單](../tools/fc/x-scenes.cjs)列出各畫格的秒數與可見區域。X～X3 按 256 × 224 取樣。X4 去除兩側黑邊後按 320 × 240 取樣。關卡圖集每列高 192 像素，開頭一列是序關。左右兩格各 256 × 144，下方 48 像素為地形。過場圖集每列左邊是行動畫面，右邊是出擊背景，最後四列放八張劇情畫面。

重建時在專案根目錄執行 `node tools/fc/x-art.cjs X4 "/path/to/X4.mp4"`，依篇章替換代號及影片路徑。需要 Node.js 和 FFmpeg。影片不隨遊戲發佈。
