# 交換島 Exchange Island

政大國合處姐妹校的 3D 群島地圖。193 所學校站在實際所在的城市，點開看語言門檻、名額、出發學期。純靜態網站，沒有建置步驟，也不連任何後端。

## 跑起來

```bash
python3 -m http.server 8000      # 在專案根目錄
# 開 http://localhost:8000
```

不能直接雙擊 index.html（ES modules 需要網址）。放上任何靜態空間都可以，例如 GitHub Pages。

## 網址

| 網址 | 內容 |
| --- | --- |
| `#japan` | 某座島。代號見 `js/data/geo.js` 的 `k` |
| `#japan-11` | 某所學校。代號見 `js/data/schools.js` 的 `id` |
| `#list` | 找學校（搜尋、篩選、全部清單） |
| `#home` | 歡迎看板：怎麼用、圓盤顏色、清單提醒、資料來源 |
| `?kiosk` | 展場模式：閒置 60 秒開始自動巡島，193 所每一所都會走到，一輪約 28 分鐘。有人碰就停，下次從停下的地方接著走。`?kiosk=30` 改成 30 秒。不顯示對外連結 |
| `?lite` | 精簡模式，給比較慢的裝置。`?lite=0` 強制不用。沒寫就自動判斷，見「效能」 |
| `?glow` | 打開柔焦光暈（`js/world/glow.js`），供比較用。預設關 |
| `?party=0` | 關掉選校時的迎賓佈置。要整站關掉，把 `js/app/party.js` 開頭的 `ON` 改成 `false` |
| `?text` | 強制文字版，不載入 3D。沒有 WebGL 的裝置會自動走這裡 |
| `?debug` | 提供 `window.__app`，量效能用 |
| `?shot` | 截圖用：一次蓋完所有島，並提供 `window.__app`、`window.__frame()` |

## 換下一學期的資料

1. 新清單存成 `tools/school-list-115-2.csv` 這種檔名（學年與學期，欄位順序不變），舊的移走。再改 `tools/build_data.py` 開頭的 `CSV` 和 `TERM` 兩行。
2. 新學校在 `tools/places.txt` 對應的島（`@japan` 這種標題）底下加一行：`校名|緯度|經度|城市|城市英文`。英文校名取自清單，寫法要更正時加進 `tools/regions.py` 的 `EN_FIX`。
   清單出現新國家時：先在 `tools/regions.py` 的 `ZH` 加名稱、在那座島的 `c` 加國家，再取輪廓：`npm pack world-atlas`，解壓縮後 `python3 tools/pick_countries.py 解壓縮的資料夾`。
3. `pip install shapely pyproj numpy`，然後 `python3 tools/build_data.py`（約 1 到 2 分鐘），會重寫 `js/data/schools.js` 和 `js/data/geo.js`，這兩個檔不要手改。不屬於單一國家的方案（例如 UMAP）會放進 `OFFMAP`，只出現在「找學校」最下面。
4. `js/data/notes.js`：清單開頭的「重要提醒」、更新日期、聯絡信箱，照新清單改。校數或國家數變了，`index.html` 開頭的三處說明文字（`description`、`og:description`、`og:image:alt`）也要改。
5. `js/data/links.js`：學校代號會隨清單順序變動，國合處頁面編號與學校網址要重新核對。列表在 https://oic.nccu.edu.tw/ContractSchool ，這一期核對到什麼程度寫在該檔開頭。
6. 重做字型，新的中文字才不會掉成系統字。任何畫面上的文字改過都要做：

   ```bash
   pip install fonttools brotli
   npm install --prefix /tmp/fonts @expo-google-fonts/huninn @expo-google-fonts/fredoka      # OFL 授權
   F=/tmp/fonts/node_modules/@expo-google-fonts
   python3 tools/build_fonts.py $F/huninn/400Regular/Huninn_400Regular.ttf $F/fredoka/600SemiBold/Fredoka_600SemiBold.ttf
   ```
7. 跑一次「交件前檢查」。

## 加一棟代表建築

1. 找到看得清楚的照片和可信的出處（校方優先）。查不到就不做，那所學校會用地區小校舍。
2. 在 `js/models/heroes/` 對應地區的檔案加一筆，key 是學校中文名：`name`、`note`、`src`（出處網址）和 `build(k)`。`note` 不可以寫出處沒有的事。底座半徑 2，正面朝 +z，高度 3.5 到 5。
3. `python3 tools/build_heroes.py`，把文字匯出給看板用；再重做字型。
4. `python3 tools/check_views.py 1440x810 學校代號`，看有沒有被擋住。

## 換分享預覽圖

`python3 tools/build_share.py` 會用網站自己的畫面重做 `css/share.jpg`。
**網站位址確定後**，把 `index.html` 裡 `<meta property="og:image" content="css/share.jpg">` 這一行的 `content` 改成完整網址，例如 `https://網站位址/css/share.jpg`。多數平台不認相對路徑，不改就不會顯示圖片。

## 交件前檢查

需要 `pip install playwright pillow && playwright install chromium`。

| 指令 | 看什麼 |
| --- | --- |
| `python3 tools/check_visit.py` | 用一般訪客的方式走一遍：載入、登島、點學校、搜尋、返回、轉向、連點、展場、文字版 |
| `python3 tools/check_cards.py` | 每所學校看板上看得到的字，和 CSV 原文逐格比對 |
| `python3 tools/check_views.py`、`… 390x844` | 193 所校景：主角或藍鵲被擋、藍鵲踩空或卡在樓梯、橋上，東西貼在鏡頭前，鏡頭轉太斜，名牌壓到別棟或切字，佈置懸空、壓到圓盤或步道、擋到主角、藍鵲、階梯、鄰校大門，看得到不到六成、切邊、互疊、被按鈕蓋住 |
| `python3 tools/build_heroes.py --check` | 建築介紹是不是最新的 |

四支都要沒有錯誤。`?shot` 會一次蓋完所有島，很多問題只在分段載入時才會發生，所以 `check_visit.py` 不能省。

## 檔案

```
index.html            頁面骨架
css/                  樣式、看板花紋、圖示、分享預覽圖
js/main.js            進入點：網址、換畫面、文字版、展場模式。3D 舞台另外載入
js/app/stage.js       3D 舞台：分段蓋島、點選、畫面迴圈
js/app/frame.js       取景的算式，不依賴 three，載入中的輪廓圖和 3D 共用
js/app/shots.js       鏡頭構圖：全景、島、學校各從哪裡看，誰擋路、導覽員站哪
js/app/spot.js        選到學校時腳下的舞台燈圈
js/app/party.js       選到學校時旁邊的迎賓佈置：擺哪、彈出、收起（模型在 js/models/welcome.js）
js/app/lod.js         距離分級（見下）
js/app/simplify.js    自動產生低面數模型
js/app/pace.js        更新率與解析度調節、分段工作、什麼裝置算慢
js/app/tour.js        展場模式的自動巡島
js/ui/ui.js           看板外殼、工具列、地區按鈕、版面判斷
js/ui/card.js         學校看板
js/ui/list.js         學校清單與篩選
js/ui/welcome.js      歡迎看板
js/ui/sketch.js       載入中的島輪廓圖
js/ui/labels.js       地圖上的牌子
js/ui/search.js       搜尋、簡稱對照、篩選條件
js/ui/text.js         把清單原文整理成短句
js/ui/theme.js        各島代表色與圖示
js/world/             島、海、天空、光、材質、鏡頭（view.js）
js/models/            學校建築、地標、植物、導覽員
js/data/              資料（schools、geo、heroes 由工具產生；links、notes 人工核對）
tools/                產生：build_data（資料）、build_heroes（建築文字）、build_fonts（字型）、build_share（分享圖）、pick_countries（國界）
                      設定：regions（各島）、shapes（輪廓）、places.txt（城市）　檢查：check_visit、check_cards、check_views
vendor/               three.js r170
```

## 看板上的字從哪裡來

- `text.js` 只整理格式。學校看板下方的「清單上的完整說明」照原文列出，不改寫。
- 資格一律寫「出國時須為……」，因為清單上的年級是出國當時的年級，不是申請時的。
- 「116-1（2027 秋季）」是把學年換成西元：116 學年第 1 學期從 2027 年 8 月開始。
- 名額 0 會寫「沒有名額」。清單沒有的欄位寫「未列」，不要自己補。
- 「或」是二選一；「；」是清單分開列的兩項，意思由清單原文決定，不要改成「或」。
- 有分項或附加條件時，重點區會出現「另有條件」，點了捲到原文。
- 費用規定和多數學校不同的，直接顯示在重點區。
- 篩選的「我有」只比總分或級數。

## 效能

| 畫面（1440x810） | 每幀三角形上限 | 繪製次數上限 |
| --- | --- | --- |
| 全景 | 75 萬，含重畫陰影 | 250 |
| 一座島、一所學校 | 40 萬，含重畫陰影 | 250 |

**量法**：開 `?debug`，等島都蓋好，把鏡頭移到要量的畫面，在主控台輸入 `__app.stats()`。會列出「平常」和「重畫陰影」兩種幀。
不要直接看 `renderer.info.render`，three 在畫完陰影後會把計數歸零，數字會少算。

- 植物、圓盤等 `InstancedMesh`：蓋島時由 `Pool` 收走，全部島共用。依畫面大小分三級，畫面外不畫。想自備低面數造型，中景放 `geometry.userData.mid`、遠景放 `mesh.userData.far`；遠景幾何標 `userData.none = true` 就整種不畫。
- 學校建築：`Campus` 只在靠近時用完整模型，其餘每座島合併成一個網格。模型端照常回傳 `Mesh` 或 `Group` 即可。
- 地標與地形：`Props` 對面數多、有頂點色的網格自動做三級。
- 不在畫面裡的島整座不畫；不在畫面裡的校舍也不會送出面數。
- 遠處植物與校舍的影子由 `Shade` 用簡單圓塊代替。
- 不想被收走或替換的物件：`userData.live = true`（會動的實例），`userData.noLod = true`（不做低面數版）。
- 蓋島分成小段，每段約 12 毫秒：`islandSteps(R)`、`decorateSteps(R, group)` 這種產生器，每個 `yield` 都可以讓畫面先更新。
- 載入中如果畫一幀超過 50 毫秒，會少畫幾幀，把時間留給蓋島。
- 正在看的島優先蓋；直式畫面先蓋這一洲的。
- 幀率掉到 40 以下會自動降解析度，恢復後升回來；沒人操作時降到每秒 30、再到 16 幀。

**精簡模式**少畫什麼：解析度上限 1 倍、模型提早換成簡化版、鏡頭移動時不重算影子、海面少兩層波紋。什麼時候自動開（門檻寫在 `js/app/pace.js` 開頭的 `WEAK`、`SLOW`）：

- 開場：處理器 2 核以下、記憶體 2 GB 以下，或沒有顯示卡（軟體繪圖）。
- 執行中：解析度已經降到最低，一幀的中位數還是超過 40 毫秒，連續 3 次。

## 介面規則

- 寬高比 20:21 以下，或寬 700px 以下算直式：全景一次看一洲，看板從底部拉出。高度不到 520px 的橫式手機另有一套緊湊版面（`body.short`）。
- 大螢幕整體放大：介面依視窗大小算出 `--zoom`，尺寸都照 1x 寫就好。
- 看板蓋住多少，`ui.pad()` 就告訴鏡頭多少，主角會落在剩下區域的中央。
- 選到學校時，`shots.js` 的 `angle` 會在幾個方位和俯角裡挑沒被擋住的；高地貼在鏡頭前也會扣分。還是擋路、貼在鏡頭前、或緊貼在正後方的鄰居和地標先收起來。鏡頭最多轉 30 度，再斜房子會像歪掉。
- 迎賓佈置每座島有 6 組，選到學校時才放，離開就收。要和主角在同一塊陸地，看得清楚，不切邊、不互疊，不擋主角、藍鵲、階梯和鄰校大門，同一側最多兩組。放不下先換位置、再縮小，還是不行就少放，有些學校一組都沒有。手機和精簡模式最多 3 組。
- 導覽的藍鵲站在圓盤外一步遠的平地（`perch`）；擋在牠前面的樹和小物會收起來，真的沒地方站就飛在主角旁邊。
- 牌子放不下就先不顯示，拉近後會補出來；指到清單上的學校時，那一棟會亮起來、名牌一定出現。看學校時只留主角、前後一站和滑鼠指到的，不可以壓到別棟；看整座島時最多蓋住別棟三成。
- 校名一律完整顯示，太長就縮小字或分行，不用刪節號。
- 地標名稱是配角，平常沒有底色。
- 沒有代表建築的學校不放介紹，直接進資訊，不要用流水號或空話填。
- 文字用咖啡色 `--ink`，不要直接在亮色上放白字，對比不夠。觸控目標至少 44px。
- 系統開了「減少動態效果」時：不播進場、不飛行、不自動巡島，畫面靜止時不重畫。
- 程式一行不超過 200 個字元。
