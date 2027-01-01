# 剝剝看 Peelback

給小朋友在 iPad 上玩的「可以拆開的 3D 模型」。

線上：https://peelback.aronlab.dev/

入口是「展廳」，一次看一個；走進去的網址是 `#bus`、`#plane`、`#car`、`#train`、`#penguin`、`#dino`、`#bear`、`#capy`、`#eleph`、`#chimp`（以前的 `#animal` 會轉到 `#bear`）。
第一次來的人會先看介紹片 `#intro`（`kit/intro.js`：粒子聚成 Model Y、一層一層拆開、四台照真實比例、天黑亮燈，自動播放），
看完或按「進展廳」「跳過」回展廳；展廳右上角的播放鍵可以再看一次。五個首屏概念的原型在 `design/landing/`。

- No.01 公車：台北客運日野 HS8JRVL 低地板公車（柴油／電動切換）→ `bus/`
- No.02 飛機：星宇航空 A350-1000「空山金」→ `plane/`
- No.03 汽車：特斯拉 Model Y → `car/`
- No.04 火車：台灣高鐵 700T → `train/`
- No.05 企鵝：六種可以換（皇帝、國王、巴布亞、阿德利、黑腳、小藍）→ `penguin/`（沒有燈光，專屬按鈕是「走路」「游泳」「寶寶」「比身高」；皇帝和阿德利晚上有極光）
- No.06 恐龍：六種可以換（暴龍、三角龍、劍龍、腕龍、伶盜龍、甲龍）→ `dino/`（專屬按鈕是「走路」、每一種的絕招、「叫一聲」「寶寶」「比大小」）
- No.07 北極熊、No.08 卡皮巴拉、No.09 非洲象、No.10 黑猩猩：四個獨立的頁面，程式都在 `animal/`（專屬按鈕是「走路」、絕招、「叫一聲」「寶寶」「比大小」；絕招依序是站起來、泡水、噴水、敲樹根）

加新的一台：照 `plane/vehicle.js` 寫一份，在 `kit/entry.js` 的 `LOAD` 和 `CATALOG` 各加一筆、在 `tools/build.mjs` 的 `FIRST` 寫它一打開就要的 3D 檔（`cat` 選 `vehicle` 交通工具或 `animal` 動物；展廳只分這兩大類，不要一台開一類）。

## 部署

`npm run build` 會直接寫好 `public/`（網頁＋`assets/` 裡拆開的程式 `app-`、`c-`＋3D 資料；走到哪一頁才下載哪一份，`full-雜湊.js` 是拆開的抓不到時用的整包）。拆檔、算貼圖這種會卡住畫面的工作放在背後做（`kit/work.js` 的 `offload`，傳進去的函式不能用到外面的變數）；恐龍和企鵝打開後，其他種類會先在背後下載好，按切換才不用等，push 到 main，GitHub Actions 部署到 Cloudflare Pages
（`.github/workflows/cloudflare.yml`，需要倉庫 Secrets：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`）。

## 3D 模型的來源（姓名標示）

名單寫在 `kit/credits.js`（作品名照下載檔附的 license.txt，作者寫現在的名字），「資料」小卡和 https://peelback.aronlab.dev/credits 都從那裡來；換模型時兩邊會一起改。
下面這些都改過：拆成零件，調整了大小和顏色。

- 特斯拉 Model Y 外殼、車內：[2025 Tesla Model Y](https://sketchfab.com/3d-models/2025-tesla-model-y-619601e7800d418da5922c4fa7833f74) by BloxBloger，**[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/)（只能非商業使用）**
- 其他都是 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)：
  - 汽車底盤：[Tesla ModelX chassis](https://sketchfab.com/3d-models/tesla-modelx-chassis-c33162ad8de946f98ff604017f71b2da) by Michael Zhang
  - 汽車電池：[Tesla Batterie Pack V2](https://sketchfab.com/3d-models/tesla-batterie-pack-v2-2c31307729b74bbfbc150f4e6f93a54e) by AniMtrX
  - 汽車前馬達：[Tesla Front Small Drive Unit](https://sketchfab.com/3d-models/tesla-front-small-drive-unit-5a7ef5ea984544a29f584f53dee67753) by Altrous（下載時叫 tangentinnovationgroup）
  - 汽車後馬達：[Tesla Rear Small Drive- Model X](https://sketchfab.com/3d-models/tesla-rear-small-drive-model-x-3d2a2cd4131a4044805f5725ea560992) by Altrous（下載時叫 tangentinnovationgroup）
  - 飛機機翼、尾翼、舵面、機頭機尾外殼：[A350 V4](https://sketchfab.com/3d-models/a350-v4-257f54a3e1f544618682637d7bf028cf) by Newbie99999993（機身中段照它量的尺寸用程式畫）
  - 飛機引擎：[Roll Royce Trent XWB Engine](https://sketchfab.com/3d-models/roll-royce-trent-xwb-engine-f9bf20b45f64400a98d2d5ec7ec2bfce) by hakai315（下載時叫 hikami3150）
  - 飛機起落架：[A350-1000 Landing Gear](https://sketchfab.com/3d-models/a350-1000-landing-gear-92ef171f3c4a4029a2a2ebb241d15a0d) by N.S STUDIOS
  - 高鐵 700T 車頭、客車廂：[THSR 700T / Interior (Locomotive 01)](https://sketchfab.com/3d-models/thsr-700t-interior-locomotive-01-42b78950675942cb871904f69006783f)、[Taiwan HSR700T / Interior (Cabin 02)](https://sketchfab.com/3d-models/taiwan-hsr700t-interior-cabin-02-60721f1bd93e4ad9a94908f894709572) by Basic Hsu（照實車尺寸校正；座位照高鐵官網座位圖另外排）

自己做的：

- 公車外殼、座椅：自己在 Blender 建（tools/bus_build.py），尺寸照弘鉅汽車公開規格，外型照維基共享資源上臺北客運的實車照片
- 公車、飛機其他的部分：用程式自己畫的
- 皇帝企鵝：自己在 Blender 用程式建，沒有用別人的模型。外型照維基共享資源的實拍照片，骨頭照博物館骨架照片，肌肉和內臟照一般鳥類簡化。
  `tools/penguin_build.py` 建模（約九萬片羽毛）→ `tools/penguin_export.py` 減面、把羽絲畫成貼圖、挑 5.7 萬片羽片，輸出 `penguin/sk/`（身上只看羽絲貼圖、短絨毛和輪廓一圈羽片；剝開後的底絨靠近才一片片長出來）；`tools/penguin_render.py` 出效果圖

「空山金」塗裝是藝術家空山基和星宇航空合作的設計，這裡照實機照片重畫。

這是非官方作品，和台北客運、星宇航空、空中巴士、勞斯萊斯、特斯拉、台灣高鐵都沒有合作關係；名稱和標誌屬於各自的公司。
這個倉庫沒有開放授權：借用的模型（`car/sk/`、`plane/sk/`、`train/sk/`）照上面各自的 CC 授權，其他是 Aron 做的。

原始下載檔不在這個倉庫（`ref/` 只留在本機）；`car/sk/` 是拆成零件、壓縮過的版本（`tools/sk_export.py`、`tools/sk_parts.py`）。

共用的介面在 `kit/`：`app.js`（場景、鏡頭、一層一層拆、名牌、點零件、透視、燈光）、`i18n.js`（注音／中文／英文）、
`sound.js`、`style.css`、`entry.js`（換車）、`home.js`（展廳）、`intro.js`（介紹片）。每台車一個資料夾：`model.js`（幾何，真實尺寸）、`data.js`（零件說明，中英文）、
`vehicle.js`（層、按鈕、每格的動畫）。加新的一台：照 `plane/vehicle.js` 寫一份，在 `kit/entry.js` 加進清單。

同一個零件在好幾個地方（例如飛機三個廚房），每個地方要各自是一個 piece，名牌才會指到真的東西，不會指到中間空的地方。

## 建置

需要 teardown 技能的 node_modules（esbuild、three）：`~/.claude/skills/teardown/node_modules`，
以及這個專案自己的 `npm install`（注音用的 pinyin-pro、opencc-js）。

```bash
npm run build                 # 先產生注音（kit/zhuyin.json），再打包 dist/peelback.html、dist/peelback.artifact.html
node tools/shot.mjs "$PWD/dist/peelback.html#plane" "$PWD/shots/x.png" 1366 1024 3000
```

Node 裝在 `~/.local/share/nodejs/current/bin`（沒有加進 PATH）。
- 六種恐龍：全部用程式算出來的，沒有用別人的模型。骨架比例照博物館骨架照片和論文，顏色、叫聲、動作是推想的（頁面上有寫）。
  `node tools/dino_build.mjs [種類…]` → `dino/sk/<種類>.bin`（每種數秒，身形在 `tools/dino/kinds.mjs`，骨頭和內臟在 `tools/dino/bones.mjs`）
  `tools/dino/face.mjs` 依各種頭骨的比例塑出吻部、眉脊、眼窩和上下顎。眼瞼、嘴唇等軟組織與虹膜顏色是推想。改外型時，用相同鏡位比對六種的全身輪廓、正面和斜側面，再拉近看眼皮有沒有貼合、張嘴和閉嘴時牙齒有沒有穿出嘴唇。

- 四種大動物：全部用程式算出來的，沒有用別人的模型。身形照實拍照片和骨架照片，肌肉、內臟的位置簡化過，叫聲是合成的。
  `node tools/animal_build.mjs [種類…]` → `animal/sk/<種類>.bin`。身形在 `tools/animal/kinds.mjs`、`body.mjs`，眼瞼、鼻頭、唇緣和鬍鬚在 `face.mjs`，顏色和毛長在 `paint.mjs`，骨頭、肌肉、內臟在 `inside.mjs`。
  用 `node tools/animal_check.mjs`（Node 22.15 以上）檢查每種動物一個步伐循環的 240 幀，確認骨架數值有效、著地期間的腳趾定位點與地面同步。
  改臉型時用固定鏡位比對正面、斜側面和側面。檢查北極熊的額頭與鼻背、水豚的口鼻和下顎、非洲象的眼窩與鼻根、黑猩猩的眉弓和雙頰。張嘴時從側面看嘴角有沒有露出背景，閉嘴時檢查內頰是否穿出。

## 資料來源

尺寸、引擎、車隊數量：zh.wikiversity.org「臺北客運」使用車種（固亞 108 台、弘鉅 79 台，累計登記）。
車高、車內零件位置是估計或照一般後置引擎低地板公車簡化的。
企鵝的走路和站著時的動作（轉頭、拍翅、抖身體、仰頭叫、理毛、低頭看、踏步、伸展）寫在 `penguin/moves.js`：六種各有自己的步頻和搖擺幅度。走路時企鵝留在原地，是地面、腳印和腳邊的東西往後退；皇帝和阿德利走一段會趴下來用肚子滑。

企鵝的身形在網頁裡還會再修一次（`penguin/species.js` 的 `settle`：肚子的羽毛垂到腳背、翅膀的弧度、屁股的羽毛包住尾巴根部），修完才照種類變形。頭和身體的短絨毛在 `penguin/fur.js`，是同一塊網格疊好幾層，越外層越稀，遠看時少畫幾層。寶寶是 `penguin/chick.js` 直接算出來的，六種各有自己的花紋（Blender 裡的舊寶寶不再使用）。

企鵝站的地方（地面、海、天空、遠山，還有照著牠的光）全部在 `penguin/env.js` 用著色器即時算，每一種地方一組顏色；腳邊的石頭、草、冰塊和寶寶的家在 `penguin/scene.js`。剝開、比身高時陸地環境會淡掉。潛水時換成 `penguin/water.js` 的水下散射光、波紋和氣泡。水色和明暗隨深度改變，羽毛上的光紋跟著水面移動。

`penguin/model.js` 用靜止時的座標固定羽紋，讓轉頭和踏步時的紋理跟著身體。腳掌著地高度依各種企鵝的腳踝、腳趾和爪尖位置計算。`penguin/moves.js` 的 GAIT 設定各自的展翅角度和划水速度。幼鳥的身形、嘴長和絨毛在 `penguin/chick.js` 調整。

企鵝的數字和來源寫在 `penguin/data.js` 最上面（2026-12-22 逐條查證）。另外五種的數字、來源、不一樣的介紹在 `penguin/kinds.js`。

五種企鵝和皇帝共用骨頭、內臟、羽片位置：身材比例在 `penguin/species.js`（網頁裡照比例變形），花紋、嘴型、腳色在 `tools/penguin_tones.py`，改了之後各跑一次 `Blender -b --python-exit-code 1 -P tools/penguin_species.py -- penguin/sk king`（king／gentoo／adelie／african／little，約 30 秒）輸出 `penguin/sk/<種類>/`；選到哪一種才下載哪一種。腳下的地和巢在 `penguin/scene.js`。換種類時從現在這隻逐點變成下一隻（`model.js` 的 `morphTo／morphStep／morphEnd`），高矮照真實比例，換矮的先縮小再拉近、換高的先退遠再長高（`vehicle.js` 的 `stepKind`）。如果重跑了 `penguin_export.py`，五種都要重跑（羽片順序要對得上）。

恐龍：數字和來源在 `dino/data.js` 最上面（2026-12-22 查證），各種不同的介紹在 `dino/kinds.js`。六種外皮的格子數一樣，換種類時逐點變過去；角、牙、骨板用長出來、縮回去的方式換。骨頭位置在 `dino/rig.js` 自己算（踩著地的腳固定不滑），動作在 `dino/moves.js`，皮膚的鱗片貼圖在 `dino/skin.js` 開頁時產生，植物、巢、翼龍、腳印在 `dino/scene.js`，地面和天空借用 `penguin/env.js`。葉子的形狀畫成一張小圖再貼，不要在著色器裡逐點算（電腦上一格會從 17 毫秒變成 48 毫秒）。

恐龍走路時，`dino/moves.js` 為每隻腳算出著地、承重、後蹬和回收的時機，`dino/tissue.js` 再依關節角度調整皮下肌肉和皮膚的輪廓。這些軟組織變化是動畫推想。鱗片固定在原始皮膚座標，彎曲時加深局部褶線。驗收時用同一鏡位慢放完整步伐，近看肩胛、大腿和腹側有沒有拉痕，拉遠檢查腳掌接地。切換六種再回到原來那隻，確認骨架權重和走路姿勢沒有改變。

四種大動物：各自一頁，做法一樣，都在 `animal/vehicle.js` 的 `makeAnimal(種類)`；「比大小」點到別隻就走進牠那一頁。數字和來源在 `animal/data.js` 最上面，各種不同的介紹在 `animal/kinds.js`。骨架在 `animal/rig.js`（四隻共用 43 根骨頭，承重時肩帶、髖部和肌肉輪廓跟著步伐變化），走路和絕招在 `animal/moves.js`，皮膚和毛在 `animal/skin.js`（一條帶子在著色器裡分成五根細毛；電腦 15 萬條、手機 5.2 萬條，大象只有百分之五），背景景深在 `animal/focus.js`，四種地方、水池、樹根、水滴在 `animal/scene.js`。直接開 `dist/peelback.inline.html#eleph` 時可以用 `__act('best', 1, 秒)` 停在絕招的某一刻，用來拍照比對。

## 注音

頁面上所有中文都要有注音。`tools/zhuyin.mjs` 從 `kit/`、`bus/`、`plane/` 的程式收集中文字串，繁轉簡後用 pinyin-pro 依詞判斷破音字，
再套 `customPinyin` 裡的台灣讀音修正表，轉成注音存到 `bus/zhuyin.json`。`tools/zhuyin-review.txt` 列出每一段的結果，
改了文字之後要看一遍。新增的文字只要寫在這幾個資料夾的 js 裡，重新 build 就會自動有注音。
注音橫排浮在字的上面（`.zc` / `.z`），右上角可以切成純中文或英文；英文的說明寫在各 `data.js` 最後的 EN 表。

## 柴油／電動

電動版的零件（馬達、車頂電池、車尾電池、控制器、充電口）在 `data.js` 標 `variant: 'ev'`，柴油專屬的標 `variant: 'diesel'`。
電動版的配置照一般低地板電動公車簡化，不是台北客運特定車型。

## 燈光

右上角的燈泡打開燈光面板：白天／晚上，加上每一組燈的開關。第一次開燈會自動變晚上。
- 模型裡的燈用 `mat.lamp(顏色, 平常亮度, 組名, 打開亮度)`；真的光源（車內燈、標誌燈）在 `userData.light` 寫組名。
- 每台車在 `vehicle.js` 的 `LIGHTS` 列出燈組（名字、念的話、圖示、閃的節奏 `blink`／`beacon`／`strobe`、開燈時鏡頭方向 `view`），
  `pools` 是照在地上的光斑。
- 畫面有環境遮蔽（縫隙的軟陰影）和光暈；白天光暈門檻很高，只有燈會發光。慢的裝置跑幾秒後會自動關掉環境遮蔽、降解析度。
