# 楓谷幫手

台服《新楓之谷：經典版》的規劃工具。

> **這不是 Artale，也不是 GMS Classic。**
> 本作是遊戲橘子代理（NEXON Korea 授權）、2026-07-29 上線，現為 **V003 薪火**（2026-12-17 開機）。
> V003：等級上限 **Lv.150**（四轉沒開，三轉延續）、試煉洞穴、殘暴炎魔、昏暗坑道。站上的輸入、計算都收到 Lv.150；
> 練功攻略、技能點法、必解任務只整理到 Lv.120，Lv.121 以上畫面照實寫「還在整理」（`src/lib/jobs.ts` 的 `PLANNED_LEVEL`，v3.38）。
> 怪物、道具資料還是 10/15 的上游版本（上游 10/21 後停更），所以怪物先只收到 Lv.120（`pipeline/build.mjs` 的 `RELEASE.monsterLevelCap`），等改用本機客戶端抽檔後再放開。
> V002 已在 2026/10/15 14:00 開機：三轉、Lv.120、新地區天空之城／冰原雪域（含廢棄礦坑前半部；試煉的洞穴、火山那段還擋著），
> 開放前畫面標的「**10/15 開放**」開機後不再標，那段程式 v0.46 拆掉了（開機當天排程被 GitHub 延誤，手動重新部署過一次，見 #128）。
> 之前就開放的：**楓之島、維多利亞島**（含奇幻村、螞蟻礦坑）。
> Artale 與 GMS Classic 是不同地區的產品，數值與內容不通用，本站不搬用它們的數字。

不是又一個資料查詢站。首頁先問你**職業跟等級**，然後直接回答「現在做什麼最划算」（效益＝經驗＋關鍵獎勵）：

- **現在去這裡**：一張主推大卡。等級在你職業的組隊任務範圍內就推組隊任務（附入口與打法；月妙、超綠。女神組隊任務 v2.59 起不推，效率太差）；
  否則推這個職業這個等級最好練的圖，職業差異會寫出來（例如僧侶只推群體治癒補得到的不死系圖、火毒避開抗火的怪）。
  比你職業能練的最高圖高 10 級以上時照實說「目前開放的練功圖最高到 Lv.N」（N 寫那張圖上最高等的怪，跟卡上的怪同一種寫法），主推圖就是最高那幾張才寫「……，這張已經是你能去最好的」；
  比你低 10 級以上的舊攻略圖排在遊戲資料後面（改版後台服有人在那個等級實際在練的段落除外，例如祭司 70～85 打殭屍）；能練的最高圖不比你高超過 5 級時排在舊攻略圖前面（高等級時舊攻略圖改當備案、遊戲資料排不出圖時就推它），
  比你高超過 5 級時排最後、也不當備案（備案都不比你高超過 5 級，沒有就不給）。出發的城鎮跟維多利亞島之間沒有傳送門（黃金海灘）時，路程後面直說「要搭船或搭車過去」；
  組隊任務剛過遊戲上限的那幾級（超綠 30 等）寫一行「超級綠水靈組隊任務只開放到 30 等。」。
  初心者到了轉職等級，大卡改列五個轉職教官（8–9 等標題寫「可以轉法師了」）。
- **先解這幾個任務**：一次就做完、而且划算的任務，有關鍵獎勵的一律排前面（桑那服、手套攻擊卷軸、永久戒指……），
  每個都寫約等於幾級經驗、第幾段／共幾段、去哪找 NPC。先顯示 5 個，其餘可以展開；要打或要收 200 以上的另外放「長線」
  （跟先解同一套條件：實際做得動、建議等級還沒過、值得做——有關鍵獎勵或經驗夠多；先解已經列的任務不算進長線）。離開楓之島之後不再列島上的任務，還在島上（8 等前）也不列維多利亞島的任務；同一條任務線不跳段——一定從第一段開始（第一段現在做不到就整條不列），碰到長線那種、還接不到的段就停在它前面（後面的段也不列），沒有經驗的段也算一段，NPC 跟「帶我去」用列出的第一段。只能選一條的任務（彼此的前置都寫「不能接過」對方，例如五條職業之路）不是一段接一段：合成一行寫「5 選 1」、經驗只算一條。初心者 8 等起一定列「有關轉職的指導」跟這一行（不看經驗夠不夠多）。
  切任務線的長線那種只看自己這條線（別的任務也要交同一道具不算，冒險家的戒指整條 +660,000）；關鍵獎勵要列到給它的那一段才寫，沒列到就只看經驗。
- **技能點哪個**：依等級算出你現在有幾點，對照主流點法，直接說「現在點 X 到 N」；點完還有剩點時照實說攻略怎麼建議。
- **能力值與裝備**：照主流點法直接給力敏智幸該點到多少（三轉還沒有自己的攻略就沿用二轉，並寫出來；三轉職業 70 等起總點數多 5 點——台服玩家 10/19、10/21 回報三轉完成多給 5 點，70 等 375、80 等 425，能力值卡、穿不穿得上的判斷、升級路線、傷害計算機的預設配點都照這個算，多的 5 點照點法分配）；現在穿得上、拿得到的最強武器跟去哪拿
  （商店、NPC 合成、哪隻怪會掉、哪個任務給；舊地區拿得到的先推，冰原雪域、天空之城的店跟 V002 的怪排後面，10/15 開放後也一樣；
  走得到就給「帶我去」），更強但能力值不夠的寫差幾點，幾等可以換下一把；要衝的卷軸列各成功率的效果，
  寫最好拿的那張去哪拿。點開看點法出處、其他點法、其他武器、全部卷軸跟玩家提醒。初心者只寫轉職前的配點說明。
  盜賊（刺客這條）跟法師在卡片上方可以切第二套點法（全幸、裝備法）：能力值、武器、衝卷照那套算，全幸另外列要湊的敏捷裝備；選了會記住（每個系別一份），升級路線照主推。法師選裝備法時，「看全部」的玩家提醒多「全智怎麼轉裝備法」：洗點（商城道具，要花真錢）跟不洗點兩種。

下面是 1→100 的升級路線，每一段都能點開看練功、技能、必解任務、先存材料（只算之後才要交的，這頁已經列的任務不算）。你在的那一段跟主推卡同一個答案（標籤；練功第一列就是卡上那張圖或組隊任務，範圍、組隊、來源都跟卡一樣），
練功清單一張圖一列；必解跟先解同一套規則：同一條任務線同一個標題、「共 N 段」都算整條線、不跳段；你在的那一段不再列先解已經列的段（先解跟你在的那一段不會算到同一段；其他段各自從第一段起算，同一段可能跟先解或別段重複出現）；
每一段的必解也從那條線的第一段開始，列到那段為止解鎖的段（只有你在的那段、先解列過的線接在先解後面），約幾級用接得到那條線的等級算。
29 個職業（一轉 5 職＋二轉 12 職＋三轉 12 職）都有；選了職業就代表已經是那一轉（二轉 30 等起、三轉 70 等（官方：完成二轉，到冰原雪域的長老公館）、一轉 10 等起、法師 8 等），
畫面不會出現「二轉 25 等」這種組合；等級輸入框跟標題永遠一致（超過上限改成上限並說一聲，手滑點到二轉點回來會改回原本的等級）。
按「帶我去」會給你一段一段的走法（寫左邊／右邊／上面的傳送門，不露代碼）；目的地本身是城鎮時從你上次選的起點出發，沒選過就先問你在哪個城鎮（附主要城鎮的按鈕，點一下就好）；
起點跟維多利亞島的城鎮之間沒有傳送門時，直說這段要自己搭船或搭車過去；初心者（可能還在楓之島）要去維多利亞島那邊時，
從船靠岸的維多利亞港排路線，並先提醒要搭船到維多利亞港（自己選了起點就不提醒）。

舊的單項工具（練功排行、可接任務、打寶、任務打包、拍賣買齊就能交的任務）跟怪物／道具／任務／技能圖鑑收在「查資料」（`/db`）。

「拍賣買齊就能交的任務」（`/plan/buy`，v1.13）：要交的道具全都能交易、不用打怪的任務，照經驗排，寫要交什麼、經驗、獎勵道具、NPC 商店有沒有賣（商店只列收楓幣、不限時的 NPC 店，活動店收別的幣不算）。

「衝卷模擬」（`/plan/scroll`，v1.23）：挑一件裝備、一張卷軸，一張表比「成功 1～N 張」各要準備多少（平均、九成機率、白衣補次數）；單價自己填，卷軸、裝備（開白衣再加白衣）都填了才算花費。
網址 `?eq=<裝備 id>&sc=<卷軸 id>`；查資料的卷軸卡、可衝裝備卡有入口。資料在 `public/data/scroll-sim.json`，由 `pipeline/build-gear.mjs`（`pipeline/lib/scroll-sim.mjs`）建置時產：

「未來視」（`/future`，v1.68）：一條時間軸（官方發佈會→下一版→殘暴炎魔→四轉），每站標官方／推估／猜測，直接掛現在該囤什麼。時間跟內容手動維護在 `src/lib/future/forecast.ts`（官方一有消息就改，`FORECAST_UPDATED` 跟著改；發佈會過了還沒更新、預估窗過了，頁面自己會講）；v3.40 起官方講定日期的站寫 `opensAt`，日期到了頁面自己把那站從「接下來」搬到「已開放」、「下一版」自己換成還沒到的第一站（`splitStations`、`nextStation`），開放後要換的說法寫 `openedWhy`、站上寫好的攻略放 `guides`；已開放的站不留別的版本的準備清單（`future.test.ts` 會擋）；材料數字由 `npm run data:future`（`pipeline/build-future.mjs`）從遊戲資料算成 `public/data/future.json`，每班資料更新都會重算。四轉任務現在的客戶端沒有，來源是快照 `data/future/fourth-job-snapshot.json`（1.15.2，`pipeline/snapshot-fourth-job.mjs`）。導覽列只在電腦版（手機放五顆會擠掉查資料），手機從首頁小卡、查資料進去。驗收 `scripts/verify/future-shot.mjs`。
`scrolls`（卷軸：成功率、爆裝率、加的數值、能衝的部位或專用裝備）、`white`（白衣）、`equips`（可衝卷的裝備與次數）。計算在 `src/lib/scroll-sim/`。
驗收：`npx vitest run src/lib/scroll-sim`；畫面用 `node scripts/verify/scroll-shot.mjs <網址，預設 http://localhost:9401> [輸出]`（埠 9402，沒過 exit 1，見 [scripts/verify/README.md](scripts/verify/README.md)）。

「地圖導航圖上指路」（`/go`，v2.10）：每一段把整張地圖畫面放大到出口附近，要走的傳送門畫橘圈＋「往 X」，角落小圖標出這一塊在整張地圖的哪裡；那句話寫在要走出去的那張圖上（「走最右邊的傳送門，往 海岸草叢Ⅰ」）。門的位置在 `public/data/go-doors.json`（`pipeline/lib/go-doors.mjs`，build 時從圖鑑抽：每張圖的範圍＋通往每個目的地的門座標），地圖畫面沿用 `public/assets/map_renders/`。沒有畫面或查不到門位置的段落只有文字＋「看小地圖」；NPC 傳送（傑夫）不畫圈。算術在 `src/lib/go-view.ts`，畫面在 `src/components/go/DoorView.tsx`。驗收：`node scripts/verify/go-door-shot.mjs <輸出> <網址>`（埠 9541）。設計：`docs/superpowers/specs/2026-11-12-go-door-view-design.md`。

「地圖＋NPC 圖鑑」（`/db/maps`、`/db/maps/<id>`、`/db/npcs`、`/db/npcs/<id>`，v1.24）：查資料的兩個分頁加單筆頁。地圖頁是整張地圖畫面，上面標怪物圓點（同時在場幾隻）、NPC、傳送門，下面列怪物、NPC、門通往；NPC 頁寫在哪、賣什麼（標參考舊版資料）、任務。只收已開放的地圖；資料在 `public/data/atlas-maps.json`、`atlas-index.json`、`npcs.json`，畫面圖在 `public/assets/map_renders/`。怪物卡、任務卡、`/go` 的「看這張圖」都連得進來。驗收：`node scripts/verify/atlas-shot.mjs <網址，預設 http://localhost:9303> [輸出]`（埠 9304，沒過 exit 1，見 [scripts/verify/README.md](scripts/verify/README.md)）。

「道具單獨頁」（`/db/items/<id>`，v1.54，11/05 拍板 A）：查得到來源的一般道具才出頁（規則 `src/lib/item-page.ts`，時裝、現金、查不到來源的不出），給搜尋引擎跟分享用；`?id=` 卡片行為不動。為了省 Cloudflare 檔案額度，建置時每頁只留 html（`trimHtmlOnlyPages`；v3.23 起任務、NPC 單獨頁也是），沒有預先載入用的檔，所以會連到 `/db` 單獨頁的地方一律用 `components/PageLink`（會自己換成一般連結），直接用 `next/link` 會 404；要多一種就加進 `src/lib/html-only.ts`。任務單獨頁的道具膠囊也連過去（v1.58，`itemPages`）；任務工具頁照舊留在工具裡。

地圖頁的標題跟開頭那段話（v1.51）：搜尋字有不少是「○○怎麼去」，所以路線寫在最前面（`mapRouteText`，跟 `/go` 同一套路線）。寫不出路線的圖（城鎮自己、走不到）標題不寫「怎麼去」。

任務單獨頁「一步一步怎麼解」（v1.91）：Search Console 看任務頁平均排 7～8 名、點擊率幾乎 0，所以把內容加深。全部從站上資料組（`src/lib/quest-steps.ts` 的 `questSteps`，畫面 `src/components/QuestSteps.tsx`，伺服器畫好）：去哪接（圖、NPC、等級、從最近城鎮的路線）→ 要打的怪（刷怪點最多的 3 張開放圖，`monsterMaps`）→ 要交的道具（哪些怪掉、常駐楓幣店、別的任務給）→ 回去交給誰 → 獎勵。沒資料的那步不寫、不補猜。路線用 `mapRoute`（`mapRouteText` 的完整版，多回傳傑夫門檻）：49 等以下（沒寫接取等級當 1 等）不推傑夫後面的路線跟練功圖，50 等以上要過傑夫的補「參考舊版資料」。NPC 單獨頁開頭也接同一套路線（NPC 在城鎮裡就不寫）。真資料測試 `quest-steps-real.test.ts` 擋缺字句子跟 49 等傑夫；`QUEST_STEP_STATS=1` 印每個任務幾步的分佈。v1.92：打怪那步不寫「同時幾隻」，只照多到少排（最多的圖是 A，其次 B、C）；NPC 在城鎮裡、寫不出路線的那步給一顆「帶我去」（`/go?to=<圖>`，傑夫後面、不是城鎮的不給）；單獨頁下面的任務卡用 `hide`（`coveredBlocks` 決定）藏掉步驟已經寫過的「要打的怪／要交的東西／完成後拿到」，任務對話照留，工具頁不傳 `hide`、畫面不變。

「紙娃娃」（`/plan/avatar`，v1.40）：換髮型（含髮色）、臉型（含瞳色）、膚色、12 類裝備＋點裝，分男女；動作、表情、翻面、隨機穿搭（可以鎖部位）、上一套、重置，跨類別搜尋、只看商城有賣，下載透明背景 PNG（4 倍）、分享連結。
不進導覽列，入口有兩個：查資料時裝卡、裝備卡（點裝、髮型、臉型、一般裝備）上的「穿上看看」（只給畫得出來的，規則在 `src/lib/avatar/linkable.ts`；打開卡片才載 `avatar.json`，清單與第一格不載）；紙娃娃按隨機穿搭時（v1.76）舞台用輪播那 15 張圖快速換人，新圖好了才定格、閃一下，至少演 0.4 秒；換單件照舊變淡加小圈圈，討厭動畫的人只寫換裝中。首頁的紙娃娃輪播（v1.71，取代 v1.41 的入口卡）：第一次來的人放最上面、存過角色的人放角色列下面；先產好的隨機穿搭一排慢慢走，點角色穿那套（`/plan/avatar?<穿搭>`），按「抽一套」到 `/plan/avatar?draw=1` 抽新的（不穿回這個分頁上次那套、男女各半、清鎖，換好後網址不留 `draw`）。圖放 `public/avatar-showcase`、穿搭在 `src/lib/avatar/showcase.json`，不向 maplestory.io 要圖；要換一批跑 `npm run avatar:showcase` 抽候選、用眼睛挑，再 `SHOWCASE_KEEP=編號,編號 npm run avatar:showcase` 放進去（用法在 `src/lib/avatar/showcase.gen.ts` 開頭）。
角色圖由瀏覽器向 maplestory.io 即時要（台服 TWMS 256，台服沒有的用日服 JMS 444 補），兩邊都畫不出來的照列、標「暫時看不到樣子」；道具清單、名字、小圖用我們自己的 `public/data/avatar.json`（見下面資料管線）。
網址只寫跟預設不一樣的，順序 `g,s,h,f,w,p,e,x`（`src/lib/avatar/outfit.ts`）：`g=1` 女（男不寫）、`s` 膚色（身體 id，2000 起）、`h` 髮型 id（個位數是髮色）、`f` 臉型 id（百位數是瞳色）、
`w` 身上的道具 id 用「.」接（有寫就只穿這幾件，`w=` 是全脫；沒寫是預設衣服）、`p` 動作（stand／walk／alert／jump／prone／sit）、`e` 表情（default／smile／wink／angry／cry／troubled／bewildered／love）、`x=1` 翻面；
`try=<id>` 是查資料進來用的：在那件的性別的預設角色身上穿上它（男女都能穿的看 `g`，沒寫就男），進來後網址改寫成上面那套（不多一筆瀏覽紀錄）。壞掉的參數各自退回預設，頁面照開。
開場隨機、回來穿離開時那套（v1.41）：舞台畫好就把這一套存進 `sessionStorage` 的 `avatar:last`（白 T 是空字串）。網址完全沒參數打開時：這個分頁第一次來（沒有 `avatar:last`）才隨機一套、清鎖；有就直接穿回那一套（不先畫白 T、不隨機、不清鎖），都不多一筆瀏覽紀錄。帶任何參數（`?g=1`、`?p=sit`、`?try=`）都不隨機；按「重置」回白 T、網址變空，同一頁不會再隨機，重新整理還是白 T。
換穿搭不打伺服器（v1.41）：`AvatarSim.tsx` 的 `go` 畫面先換（`shown`），網址用 `history.replaceState(null, …)` 換；`state` 一定要傳 `null`，傳 `window.history.state`（帶 `__NA`）Next 會直接放行、`useSearchParams` 不跟著變。畫面不等網址才接得住連點。
上一套（v1.41）：每換一套衣服、髮型、臉型、膚色記一步，最多 30 步，存 `sessionStorage` 的 `avatar:history`（重新整理還在、新分頁沒有，不進網址）。只記舞台真的畫過的：連按隨機時沒畫出來的不算一步。動作、表情、翻面不算一步，還原時留著現在的。帶穿搭的網址進來又跟 `avatar:last` 不一樣：那套記進去，按上一套回得去（已經是最上面一筆不重複記，重新整理同一套不記）。跟現在穿的一樣的那幾筆按的時候跳過，都一樣就變淡。純函式在 `src/lib/avatar/looks.ts`（`backLook`、`rememberLast`）。
鎖定（v1.41）：穿了什麼每張小卡有鎖頭，鎖住的部位按隨機不換；互斥照規則（鎖盾牌武器只挑單手、鎖雙手武器不配盾牌，見 `src/lib/avatar/random.ts`）。存 `sessionStorage` 的 `avatar:locks`，不進網址；按「重置」、換性別後那件穿不上被換掉、脫掉那一件、開場隨機（這個分頁第一次來）、帶 `try=` 進來都會解開；同一分頁回來穿回那套、分享連結落地不解開。
搜尋（v1.41）：不分類別，一次搜髮型、臉型、膚色、12 類裝備，目前分頁那一類排第一、其他照分頁順序，一類一個區頭（`data-group`）；分頁都不亮、色塊藏起來，寫「找到 N 件」；一次 40 個是全部加起來，「再看 40 個」接著列。搜尋時點穿了什麼的小卡：清掉搜尋、跳到那個分頁（本來就在那個分頁也一樣）。
商城價（v1.41）：`avatar.json` 的 `pr`（來自 items.json，點裝 587 件）。12 類裝備分頁跟搜尋時有「只看商城有賣」，開了格子名字下面寫「N 樂豆點」、旁邊寫件數；髮型、臉型、膚色沒價錢，這三頁（沒在搜尋時）沒有這顆鈕，搜尋時也不列它們。切分頁不重設，重新整理回到關著。
換裝（v1.41）：按過一次隨機之後，下一套先在背景要好第 0 格（`src/app/plan/avatar/useRandomDeck.ts`），再按直接換上；圖在快取裡完全不變淡。真的去要圖才開始算，150ms 還沒好才把舊圖淡到 0.45、中間出現大轉圈、按鈕字變「換裝中…」（照樣按得下去）。舞台照實際畫到的範圍擺，超大武器不被切。
分享連結（v1.41）：按「分享」複製的是 `/api/avatar/share?<穿搭>`（route 在 `src/app/api/avatar/share/route.ts`，邏輯在 `src/lib/avatar/share.ts`），貼到 LINE、Discord 才有預覽圖：
回一小頁 og 標籤（`og:image` 是 maplestory.io 第 0 格、`resize=6&renderMode=0`、動作表情翻面照這套；Facebook 不收 200px 以下的圖，預設角色 4 倍只有 172×272，6 倍 258×408；下載還是 4 倍），人打開馬上轉去 `/plan/avatar?<穿搭>`（`location.replace`＋`meta refresh`）；`x-robots-tag: noindex`、快取一天，`robots.txt` 開放這一條。
參數比一般網址多寫：`s,h,f,w` 一定寫（route 手上沒有資料檔，不讀 `avatar.json`、不連資料庫，不知道預設），再加 `j`＝這套裡要用日服畫的 id（髮型、臉型、日服裝備，用「.」接）。
route 把進來的當壞人：只認不超過 8 位的數字（壞的逐個丟）、`w` 最多 12 件、`p`、`e` 只認已知的鍵、`g` 只認 1，圖片網址跟開頁網址全由我們自己組；缺 `s,h,f` 就 302 到 `/plan/avatar`（有什麼帶什麼）。
按分享時順手向 maplestory.io 要一次那張圖（它第一次畫要好幾秒，先畫好爬蟲才不會等到逾時）。網址列手動複製的連結沒有預覽，照舊可以開。
Cloudflare 上這支算 Worker 請求，跟 API、測試機道具圖共用免費額度（一天 10 萬次）；DNS 切到 Cloudflare 之前，正式機這支跑在 Vercel（同一支 route，不用改）。
設計：`docs/superpowers/specs/2026-11-03-avatar-sim-design.md`、`docs/superpowers/specs/2026-11-04-avatar-polish-design.md`。驗收：`npx vitest run src/lib/avatar`、`node --test pipeline/lib/avatar.test.mjs`；畫面用 `node scripts/verify/avatar-shot.mjs <網址，預設 http://localhost:9381> [輸出]`（埠 9382，沒過 exit 1，見 [scripts/verify/README.md](scripts/verify/README.md)）。
「公會徽章」（`/plan/guild`，v1.81）：挑底圖 31 種、圖案 113 種（動物、植物、花紋、文字、其他）各 16 色，徽章即時預覽，隨機一個、下載 PNG（4 倍，不抹糊）、分享連結（手機系統分享，電腦複製網址）。圖從台服客戶端切：`python -E -P scripts/client/guild-mark.py`（用法在檔頭，需 UnityPy、numpy、Pillow），寫出 `public/assets/guild-mark/marks-<雜湊>.png` 圖集跟 `src/lib/guild-mark/marks.json` 索引；圖集檔名帶內容雜湊，`/assets/` 一年快取換檔名就會更新，所以不用動 `meta.json` 的 builtAt。入口兩個：首頁入口清單的「做公會徽章」（v1.97 前是輪播正下方一行小字）、紙娃娃頁副標下方「也可以做公會徽章」；不進導覽列。

「萬聖節任務攻略」（`/event/halloween`，v1.19）：2026 萬聖節「雪原的面具祭典」1～3 章任務照順序（分頁籤切章，預設開最新開放的那章，`#ch1`～`#ch3` 直接開那章）、每日任務、要打的怪去哪張圖打，可以打勾（存在這支裝置的 localStorage）。內容寫死在 `src/lib/halloween.ts`；使用者實玩更正過的事實（第三章行李在冰面Ⅰ積雪、粉末打星光精靈）由測試釘住，這活動道具的 dm 不可信。v1.86 起不在導覽列，收進攻略專區 `/guides`（卡片過了 11/11 23:59 不拿掉、改寫「活動已結束」）；首頁角色列下面的入口卡活動期間才有，過了自動不出現，頁面留著。v3.40：頁首過了 11/11 寫「活動已結束（11/11）」，下面接現在進行中的活動（沒有就導去攻略專區）；首頁那個位置改成讀攻略文的活動日期，列現在進行中的活動（見「一般攻略文」的 `eventStart`／`eventEnd`）。
能不能交易看上游道具的 `trade`（`unlimited` 而且沒有 `quest` 標記——上游把任務道具也標成 unlimited，遊戲裡其實不能交易），
查的是任務原本要的那個編號（同名道具併成一筆時，各編號的狀態在 `tradeVariants`）。建置時 `pipeline/lib/buy-quests.mjs` 挑好寫進 `public/data/buy-quests.json`，
`verify.mjs` 擋數量不合理、有要打怪的。拍賣價格沒有資料，不寫花費。

v1.14（10/24 第二輪拍板「全優化」）：篩選加「全部地區」下拉、「前面也不用打怪」（整串前置都是交拍賣買得到的或只找人對話；按過「我做完了」的前置不算）；
卡片加「我做完了」（按了先留在畫面上，下次進來才不列）、有前置的寫「連前面一起做：共 N 段、合計經驗、合計要交」、
職業限定獎勵有填職業只列拿得到的（上游 job 碼第 0～5 位＝初心者、劍士、法師、弓箭手、盜賊、海盜）、上游沒名字的寫「名字不明的卷軸」、
單一道具 200 個以上提醒拍賣可能要分幾次、回報 NPC 不同人多一格、全部 NPC 商店都有賣才寫總價、「帶我去」選過起點就優先寫起點城鎮裡的店（看地圖編號去掉最後三碼，不看 nearest-town：那是死亡後回去的城鎮）；
先畫 20 張、按「還有 N 個任務」展開。首頁「出發前，先解這 N 個任務」下面加入口。「我做完了」按鈕抽成 `src/components/DoneButton.tsx`（任務圖鑑共用）。

## 資料來源

| 內容 | 來源 | 更新方式 |
|---|---|---|
| 怪物數值、掉落、道具、任務、技能（中文） | 遊戲客戶端資產匯出 | 每天排程比對版本，有變就自動重建 |
| 刷怪點與回生秒數 | 台服客戶端（上游 `maps-data.js` 的刷怪點，必要檔）；客戶端沒有刷怪資料的地圖才用 v83 | 跟遊戲資料一起更新 |
| 上游沒給的技能每一級數值（目前只有衝鋒） | 台服客戶端（`data/client/skills.json`，用 `scripts/client/` 從本機客戶端抽） | 人工；客戶端改版、重建時級數對不上才重抽 |
| 上游某一版漏抽的技能欄位（2.0.0 起：熟練度等 30 個技能） | 前一版站上的數值（`data/upstream-fallback/skills.json`），說明對得上才補 | 人工；要換「前一版」照 `pipeline/snapshot-skill-values.mjs` 開頭重產 |
| 傳送門連線、地圖英文名、世界地圖區域 | v83 `Map.wz` XML 匯出 | 凍結版本，已進版控，不需重抓 |
| 小地圖圖檔 | maplestory.io | 一次性抓取，已進版控 |
| 地圖頁的地圖畫面圖（`public/assets/map_renders/`，v1.24） | 上游資料庫的地圖畫面圖（`fetch-artale` 取回，`pipeline/build-map-renders.mjs` 轉 webp） | 跟遊戲資料一起更新 |
| 各職業點法、練功點、必解任務、升級經驗表 | 玩家攻略整理（巴哈姆特經典版板、波波攻略島、楓錄等），每條附出處 | 人工研究，放在 `data/guides/` |

### 玩家攻略（`data/guides/`）

點法、練功點、必解任務這些客戶端資料裡沒有，是從玩家攻略整理的（2026-10-03 研究）。
2026-10-19 依改版後查核更新過一次（技能說明換成經典版數字、三轉流程、殭屍練功點、女神組隊），報告在 `docs/superpowers/specs/2026-10-19-v002-guides-update-design.md`。
2026-10-22 依改版後第二次查核更新（女神組隊一場經驗、祭司殭屍與時空門、獵人猴森Ⅱ、遊俠騎士龍騎士暗殺者補板上說法、艾利傑有影片），報告在 `docs/superpowers/specs/2026-10-22-guides-followup-design.md`。
每一條都記了出處網址，以及是「台服實測」「社群整理」還是「舊版經驗」，畫面上照實標。

- 攻略寫的地圖、怪物、技能對不上遊戲資料時，**以遊戲資料為準**：`pipeline/build-guides.mjs` 會拿掉對不上的 id 並印出來。
- 練功列的怪要真的出在那張圖（或那列寫到的其他圖），出怪以台服客戶端為準（`monsters.json` 的 `sp`；完全沒有 `sp` 的首領才看 `maps`）：`build-guides` 丟掉對不上的怪，文字寫「地圖（怪）」對不上的也列警告，在 GitHub Actions 上寫進執行摘要。沒有地圖的列、組隊任務（關卡裡的怪是任務叫出來的，刷怪表沒有）不判斷。
- `pipeline/guides-research.test.mjs` 拿研究檔比出怪快照 `data/guides/spawn-audit.json`，不比最新資料：資料自動更新不動研究檔也不動快照，不會因為改版誤紅，也不會擋更新 PR。真的是遊戲改了：對過研究檔之後 `npm run data:spawn-audit` 更新快照。寫「石巨人系」是整類，寫「石巨人」就是那一隻。
- 找不到可靠攻略的等級段（例如火毒巫師 42 以上、槍手 50 以上、各職業 70 以上大多很薄）照實寫「還沒有玩家攻略」，
  下面只放遊戲資料推算的地圖，不硬補。研究時查到的狀況記在 `gaps`，畫面上會顯示。
- 升級經驗表取自楓錄練等計算機，與 PTT 流傳表、Artale Tools 經典表交叉比對過，只有 Lv.73 兩說（記在 `conflicts`）。
- **改了 `public/data` 的資料，`meta.json` 的 `builtAt` 要一起改**：資料網址帶這個版本號、快取一年，沒改的話來過的人會一直拿到舊的，新訪客跟無頭驗收看不出來（v1.48、v1.59、v1.60 都漏過，v1.61 補）。重建後不要把 `meta.json` 還原。PR 的「單元測試」會擋（`scripts/check-data-version.mjs`），開 PR 前可以先跑 `node scripts/check-data-version.mjs origin/dev`，新增的檔不算（沒有舊快取）。`gear`、`scroll-sim`、`avatar`、`speed-names` 每次回伺服器確認，不用版本號（`cache-headers.mjs`）。
- 攻略檔有自己的版本號（`public/data/guides/common.json` 的 `builtAt`），跟遊戲資料分開更新、分開快取。
- 必解任務的關鍵獎勵寫在 `quests-exp.json` 各條的 `reward`（`label` 給畫面看、`items` 是遊戲道具 id，用來放圖；
  任何等級都有用的標 `permanent: true`，例如冒險家的戒指——其他任務過了建議等級就不再列在先解，這種不會）；
  主流點法點完的剩點建議寫在 `spLeftover`。
  `verified` 多一種 `data`：只有遊戲資料、還沒有玩家回報（V002 的艾利傑、雪毛怪人），畫面標「遊戲資料」。
- 組隊任務表在 `pq.json`（入口地圖、對應的遊戲任務、比對字）；各職業打它的等級範圍由 build 從攻略的組隊段落整理，
  再裁進遊戲任務的等級限制（例：第一次同行 21–30 等）——超出的裁掉、整段在外的拿掉，build 會逐筆列出來。
  每筆可以帶 `why`（大卡上的一句說明，會檢查用字）；`guide`（懶人包圖解）有才放「看打法」，沒有就不放（例：女神組隊任務沒有懶人包）。`noRoute: true`＝我的路線不推（主推卡、升級路線都不放；職業頁、攻略文照舊）。
- 研究檔會上畫面的文字（含技能點法每一步的備註）不准帶內部筆記：地圖編號、站內用語與研究檔欄位名（`notWorth`）、屬性代碼、
  玩家 ID（小寫開頭帶 3 位以上數字的英數串，像 `w851228w`；英數暱稱接冒號的署名，像「HSZERO：」）、一串網址（網址放出處欄位）。
  `npm run data:guides` 會檢查，有一筆就失敗並列出位置。練功段落、整條點法上的 `note` 是研究備註，不上畫面，不檢查。

### 為什麼地圖資料不用 maplestory.io

一開始是用的，後來實測發現它的傳送門資料殘缺：3878 張地圖只解得出 1054 條有向邊，
真正的出口大量序列化成 `null`，從弓箭手村出發只走得到 21 張圖。改用 v83 的 `Map.wz` XML 之後，
5841 張地圖、7091 條傳送門邊，而且附帶 `mobTime` 回生秒數——連練功效率都不用再靠估值。

### 為什麼出怪改用台服客戶端

2026-10-05 有玩家在畫面上看到「冰獨眼獸洞穴Ⅱ 出赤龍」——台服實際是冰獨眼獸、青龍、魔龍。
比對下去，197 張練功圖有 110 張的 v83 出怪跟台服經典版客戶端對不上（經典版重做過不少地圖）。
上游資料帶著台服每個刷怪點的位置與回生秒數，所以刷怪改用它，上游沒有刷怪資料的圖才退回 v83；
`verify.mjs` 用冰獨眼獸洞穴Ⅱ當回歸檢查，已開放地圖用台服出怪的張數掉到 180 以下（現在 207）也會紅燈。傳送門也有約 50 張圖不一致（多半是同圖傳送點），之後另外處理。

只收客戶端自己的刷怪點：上游另外標了 `source` 的（`monsterBook` 從怪物圖鑑推回來、`tmsv113` 是台服舊版主程式補的）沒有座標，不算。
同一隻怪在同一張圖有好幾個刷怪點、回生秒數不一樣時，**逐點合成等效秒數**（每個點每秒回生 1 ÷ 秒數 隻，加總後換回秒數），
寫得比預設 7 秒還快的照 7 秒算。之前取最大值，三號線2號車庫 12 個點只有 1 個寫 1 秒，整張圖被當成每秒重生、效率灌水 7 倍；
第1軍營則因為 1 個點寫 9 秒，整張圖被低估。

### 只收錄已開放的內容

客戶端資產包含還沒開放的東西（神木村、玩具城、四轉技能、Lv.180 的怪都在裡面）。
一張地圖要**同時**符合兩個條件才算已開放：

1. **有中文名**——沒有中文名的圖玩家在遊戲裡找不到。
2. **所在地區列在 `RELEASE.mapRegions`**（`pipeline/build.mjs`）。

開服時只看第 1 點就夠，客戶端只替已開放的地圖附中文名；但客戶端會在改版前先替下一批地區
補上中文名（1.15 就先放了冰原雪域、廢礦的中文名，當時官方還沒開放），所以多了第 2 點把關：
地區還沒正式開放，地圖就算已經有中文名也不收。`verify.mjs` 會拿各地區的代表地圖檢查，
沒開放的地區漏進來就紅燈；建置時被擋下的地區會印出來，也記在 `meta.json` 的 `heldBackRegions`。

反過來也有缺口：地區開放了，但城鎮自己的名字客戶端還沒補上（天空之城、冰原雪域這兩座城鎮
本身一直是「未命名地圖」）。這種情況改查 `pipeline/lib/map-names.mjs` 的官方地名補缺表
（`officialName`，只收官方公告過、附出處的地名），客戶端一有名字就自動換掉；沒公告過的
沒名字城鎮照舊不編、誠實留白。

傳送門圖的底是 v83，建置時會拿台服客戶端對一次（`pipeline/lib/tw-doors.mjs`）：台服沒有的門拿掉（v83 的弓箭手村東部小山有門往可疑的山丘，台服沒有），
台服有門名但沒寫通到哪的留著、門名加 `unsure:`，導航不講方向。拿掉之後沒有別張圖走得進去的記 `maps.json` 的 `ne`：導航、地圖頁寫「台服目前找不到入口」，練功、打寶不推。
建置會列出拿掉跟不確定的門，`verify.mjs` 擋「導航用到台服沒有的門」。

傳送門資料裡沒有門、要找 NPC 送過去的路（冰雪峽谷Ⅱ最上面的傑夫送到尖銳的絕壁Ⅰ）收在
`pipeline/lib/npc-warps.mjs`：NPC 真的在台服客戶端那張圖上才接、每筆附出處；帶我去那一步寫
「跟上一張圖最上面的傑夫說話，他會送你進來」。台服查不到的等級門檻照舊版標（傑夫 50 等，寫「參考舊版資料」），
49 等以下的主推、計算機推薦、升級路線的「去」、打怪練功頁都不給這段後面的 16 張圖（尖銳的絕壁到廢棄礦坑Ⅳ）；
沒載傳送門圖的頁面看 `maps.json` 的 `g`（要幾等才走得到，建置時從傳送門圖算）。
`verify.mjs` 會檢查已開放的練功圖都有城鎮走得到（組隊任務關卡這種傳送門本來就走不到的另外列出來）、
NPC 傳送的等級門檻沒有被同兩張圖的真門蓋掉。

限時活動店（2026-10-15 起上游的萬聖節行商人，`sourceFile: halloween2026`，雪原的面具祭典現場、到 11/11 23:59）：
`pipeline/lib/shops.mjs` 把不是楓幣也不是樂豆點的幣別記在 `items.json` `sp` 的 `u`（萬聖節硬幣）、限時說明的結束時間記在 `e`；
道具卡「哪裡買得到」寫真的幣別、標「活動限定・到 11/11」、排在常駐的店後面，**過了結束時間畫面自己不列**（不用等資料重建，v1.15）。
讀不出結束日的限時店不列。「去哪拿」（`gear.mjs` 的 `shopSources`）、拍賣買齊任務（`buy-quests.mjs` 的 `isMesoShop`）、
`price`（`shopPrice`）只算常駐的楓幣店，活動店都不算。

V002 這次才放行的地圖（冰原雪域、廢礦區，以及上面補缺的天空之城、冰原雪域兩座城鎮本身）在 `maps.json`
多帶一個 `o` 欄位（開放日 `"2026-10-15"`）。開放前前端用它標「10/15 開放」，開放後那些程式已經拆掉（v0.46）；
`o` 留著是因為裝備推薦還在用：掉落怪挑一張不是 V002 的地圖來顯示、兩把武器數值完全一樣時先推不是只有 V002 才拿得到的、
「去哪拿」先推舊地區拿得到的（`closestSource`）。

V003 薪火（2026-12-17 開機）現況：等級上限 Lv.150、開放到三轉（V002 是 Lv.120）。`RELEASE.levelCap` 是 150；
怪物另外用 `RELEASE.monsterLevelCap: 120` 擋著（上游資料停在 10/15，Lv.140 的殘暴炎魔是改版前的數值、混沌殘暴炎魔還沒開放），
換成 12/17 之後的客戶端資料後拿掉。

| 地圖 | 狀態 |
|---|---|
| 奇幻村、螞蟻礦坑、弓箭手訓練場、墮落城市、天空之城、冰原雪域、廢礦區 | 已開放 |
| 玩具城、神木村 | 未開放 |

管線同時會濾掉只在未開放地圖出現的怪、超過等級上限的怪物與任務、以及三轉以上的職業與技能。
官方開放新內容時要改的地方：`pipeline/build.mjs` 的 `RELEASE`（`levelCap`、`maxAdvancementOrder`、
`regions`、`mapRegions`）、`src/lib/jobs.ts` 的 `LEVEL_CAP`，以及 `pipeline/verify.mjs` 裡跟開放範圍綁在一起的數量門檻。

不用其他版本的中文名回填：那些版本改版過、地圖被重做，套過來會給錯地名
（同一個編號在台服現行版是「瑪亞的家」，在經典版是「弓箭手村民宅」）。

### 刻意不提供的東西

- **掉落機率**：官方沒公開，客戶端資料裡也沒有。與其編一個數字，不如回答「哪張圖同時掉最多你要的、怪有多密」。
- **每小時經驗**：取決於玩家的清怪速度，我們不知道。給的是可查證的事實（一輪清完的經驗、刷怪點數、回生秒數）與據此換算的相對指數。
- **跨大陸的走法**：楓之谷跨大陸要搭船或計程車，那不是傳送門。遇到跨區會直說「這段自己搭車」（從楓之島出發寫「搭船」），
  再列出走得到目的地的城鎮讓你重排，不編路線。目的地在楓之島、起點不在時不叫人搭車（離開楓之島就回不去），只說「楓之島跟維多利亞島之間沒有傳送門。」

## 開發

```bash
npm install
npm run dev
```

資料檔（`public/data/*.json`）已進版控，clone 下來就能跑，不用先抓資料。

### 資料管線

```bash
npm run data:artale   # 取得 Artale 資料（本機抽檔優先，否則同步上游）
npm run data:v83      # 抽 v83 地圖（下載 90MB XML，只有第一次或要更新版本才跑）
npm run data:build    # 正規化成前端要用的檔案
npm run data:verify   # 產出檢查，壞掉會 exit 1
npm run data:guides   # 把 data/guides/ 的玩家攻略編成前端用的檔案（會對遊戲資料驗 id）
npm run data:all      # 以上全跑
```

改版差異檔（`public/data/patches/<版本>.json`＋`index.json`，v1.94）：上游完整 clone 到 `data/cache/upstream-history`（`git clone --filter=blob:none`）後跑 `node pipeline/backfill-patches.mjs --upstream data/cache/upstream-history`，每一版用現在的程式重建、相鄰兩版比對（一版約 30 秒）；只比兩份已建好的資料用 `node pipeline/build-patch.mjs --old <舊> --new <新> --out public/data/patches --version <新版> --prev <舊版> --base <舊 commit> --head <新 commit> --date <YYYY-MM-DD>`。
資料自動更新（`data-refresh.yml`）有重建時，在 `build.mjs` 之後跑 `node pipeline/refresh-patch.mjs --upstream data/cache/upstream-history --head <data/cache/upstream 的 HEAD>`：只重算目前這一版（跟前一個不同版號比，口徑同回填，邏輯共用 `pipeline/lib/patch-run.mjs`），歷史由近到遠逐步放大區間找前一版（找不到就印一行跳過；其他任何錯印 `::warning::`、結束碼 0、`public/data/patches` 不動，不擋資料更新）；本機約 10 秒。clone 包 `timeout 300`、refresh-patch 包 `timeout 600`，卡住也只是 warning。這次合併「新增」了 `public/data/patches/<版本>.json`（新版本，同版修正不算）、main 上 `src/content/patches/<版本>.md` 還沒寫，notify 會開 issue「新版本 <版本> 要寫改版重點」（同標題開過就不再開，關掉的也算）。

#### 紙娃娃的道具清單（`public/data/avatar.json`，v1.40）

`npm run data:gear`（`pipeline/build-gear.mjs`，邏輯在 `pipeline/lib/avatar.mjs`）從 `items.json` 產生：膚色 8 種、髮型（同一款不同髮色併一筆）、臉型（同一款不同瞳色併一筆）、
12 類裝備＋點裝（帽子、套服、上衣、褲裙、鞋子、手套、披風、武器、眼飾、臉飾、耳環、盾牌），每筆記性別、是不是點裝、雙手武器，還有 maplestory.io 從台服或日服畫得出來；
商城賣單件的記 `pr`（樂豆點，多個價錢取最低；整組、楓幣店、活動店不算），`verify.mjs` 擋件數不能低於 `MIN_SHOP_PRICED`（防上游改版 `sp` 漏抽）。

畫不畫得出來看凍結檔 `data/raw/msio-avatar.json`（進版控）：maplestory.io 遇到沒有的道具會默默不畫、照回 200，所以先比對它台服 TWMS 256、日服 JMS 444 的道具清單存起來，排程不打 maplestory.io。
上游加了新點裝（`verify.mjs` 會印有幾件沒比對過）就手動 `node pipeline/fetch-msio-avatar.mjs`，再重跑 `npm run data:gear`。
**注意**：`data:gear` 同時會重寫 `public/data/gear.json`，那份要讀 `data/raw/artale.json`（git 忽略、`npm run data:artale` 產生）；
本機沒有這個檔就跑 `data:gear`，`gear.json` 會少掉 NPC 合成來源（只印一行警告、不會失敗）。先跑 `npm run data:artale`，或者只提交 `avatar.json`、把 `gear.json` 還原（`git checkout -- public/data/gear.json`）。
沒比對過的新道具前端照樣列、標「暫時看不到樣子」；「畫得出來的比例 ≥ 0.9」只算比對過的（裝備看 id、髮型臉型看那款 8 個顏色有沒有比對過，`avatarCoverage`），
上游一次加再多新點裝，每日資料更新也不會因此卡住。

#### 用自己電腦上的客戶端資料（優先來源）

把從 `maplestory_classic.zip` 抽出來的 JSON 放成 `data/raw/artale.local.json`，
`data:artale` 就會改用它，不再同步上游。格式就是 `data/raw/artale.json` 的結構
（`metadata`、`monsters`、`items`、`quests`、`skills`…，也就是上游六個資料檔併起來的樣子）。

#### 客戶端技能數值（`data/client/skills.json`）

上游 `skills-data.js` 有幾個多級技能每一級只有文字、沒有數值。衝鋒 5001005 的文字只寫 MP 跟秒數，樣板卻說還加移動速度、跳躍力——
台服經典版客戶端裡有每一級的 `x`（移動速度）、`y`（跳躍力），2026-10-08 抽出來放進 `data/client/skills.json`，
`buildSkills` 在上游沒有數值時改用它（`pipeline/lib/skill-text.mjs` 的 `clientLevels`；上游有數值就用上游的，級數對不上就重建失敗）。
魔力淨化 2000000 客戶端也只有每一級同一句說明、沒有數字，卡片照實寫「沒有每一級的數字」。

重抽（要有本機客戶端，在 Windows 跑）：

```bash
node scripts/client/decomp.mjs "D:/屁哥/maplestory_classic/Maplestory_Classic_Data/StreamingAssets/aa/w/json_ea789eaaa37ed8ffb144c59e8ca8d456.bundle" "$TEMP/skills.bin"
node scripts/client/wzjs.mjs "$TEMP/skills.bin" 500 skill/5001005/level
```

- `decomp.mjs` 解 UnityFS＋LZ4 bundle；`wzjs.mjs <解好的檔> <物件名> [路徑]` 印出客戶端的 WZJS 資料樹（技能 id 開頭幾碼就是物件名：500＝海盜一轉，初心者技能在 `000` 而且補零成 7 碼）；`listobj.mjs` 列出 bundle 裡的物件。
- 核對方法：`wzjs.mjs … 000 skill/0001000/level` 的嫩寶丟擲術要是 MP 3／5／7、固定傷害 10／25／40（跟上游一樣）。
- bundle 檔名每次客戶端改版可能會變：找 `aa/w/json_*.bundle` 裡有 `WZJS` 物件「500」的那一包。
- **所需技能**（`data/client/skill-req.json`，v0.80）：客戶端每個技能底下的 `req` 寫「所需技能 id → 等級」。遊戲說明裡的所需技能有 20 個名字寫錯
  （劍技專精＝精準之劍、斧頭專精＝精準之斧、鐵瓜錘專精＝精準之棍、槍大師＝精準之槍、精準之矛大師＝精準之矛、HP回復力提升＝生命淨化、HP增加量提升＝生命擴展、
  劍士的恢復術＝生命恢復、憤怒＝激勵、龍之血＝龍之魂、快速之箭＝快速之弓、復仇者＝風魔手裏劍、楓幣爆炸＝楓幣炸彈；客戶端說明原文就是這樣寫，不是上游抄錯），
  `buildSkills` 的 `linkPrereqs` 照這份的 id 接連結、名字換成正式名稱（要跟說明寫的等級一樣、同一條職業線才接）。重抽：
  `node scripts/client/skill-req.mjs "$TEMP/skills.bin"`（同一個解好的檔，只收經典版有的職業，2026-10-08 是 73 個技能）。
  建置時還接不上的會印「[skills] 所需技能接不上連結的：N 個」，v0.80 起是 0 個。
- **任務接取條件「身上不能有」**（`data/client/quest-start-none.json`，v1.15）：客戶端任務的接取條件（WZJS 物件 `Check` 的 `<任務 id>/0/item`）
  有些道具沒寫 `count`＝要 0 個＝身上不能有（瑪亞愛情象徵：已經有愛情象徵就接不到；尋找皺摺的紙片：紙片弄丟了才接得到），上游一律補成 1，
  站上原本寫成「身上要有」。`buildQuests` 照這份把那幾件搬到 `startNone`，任務卡寫「身上不能有：」（`pipeline/lib/quest-fields.mjs`）。重抽：
  `node scripts/client/decomp.mjs "D:/屁哥/maplestory_classic/Maplestory_Classic_Data/StreamingAssets/aa/w/json_d0204d274fe26485ef82614de81bd4d4.bundle" "$TEMP/quest.bin"`
  → `node scripts/client/quest-start-none.mjs "$TEMP/quest.bin"`（2026-10-24 用 1.15.3 客戶端抽，站上改到 14 個任務）。
  客戶端比上游舊時（10/15 改版加的任務不在 1.15.3 裡），建置印「[quests] 要道具才接得到、客戶端沒有這個任務的：N 個」，那幾個照上游寫「身上要有」，
  10/24 是 6 個（3048、3050、3104、1119、3079、3069）：遊戲更新客戶端後重抽、重建就會一起對上。
- 同一包的 `Act` 是任務的獎勵／扣除：`<任務 id>/1/money` 是負的＝交任務時要付（流浪煉金術師的新技術 -1,000,000）。任務卡的獎勵那行只寫正的楓幣，
  要付的寫在「要交的東西」底下（`rewardSummary`、`payText`，跟 /plan/buy 同一句「另外要付 N 楓幣」；沒有要交的道具寫「要付 N 楓幣」）。

#### 客戶端抽檔現況（2027-01-02，v3.41）：3.0.1 客戶端的檔頭被加密，抽不出來

**結論：12/17「V003 薪火」之後的怪物、地圖、道具、任務，現在沒有來源可以補。** 上游 `morrisrrrrrrr-svg` 停在 10/15 的 2.0.0（10/21 後沒再更新），
原本打算改用這台 Mac 上的客戶端（`~/Games/MapleStoryClassic`，12/24 更新，catalog 檔名 `json_catalog_3.0.1.bin`）自己抽，卡在下面這件事。

看到的證據（都是唯讀統計，指令 `npm run client:check` 重現）：

- `aa/w/` 底下 38 個 `.bundle`（遊戲資料 `json_*` 17 個，加上 atlas、spritesheet、sound、default…全部）開頭 4 個位元組都是 `a4 ac ef 29`，不是 `UnityFS`；
  `scripts/client/decomp.mjs` 以前直接丟 `not UnityFS`，v3.41 起改成講清楚原因。
- 接著兩個整數：大檔都是 `4096`、`4112`；小檔 `json_430887…`（1,196 bytes）是 `1099`、`1104`；`default_…`（700 bytes）是 `604`、`608`。
  第二個數字都是 16 的倍數、比第一個多 1～16，那一段的亂度 7.96 bits/byte → 原本檔案最前面的 4,096 個位元組（UnityFS 檔頭＋區塊表）被區塊加密。
- 上面「客戶端技能數值」那一節寫的 10/08、10/24 兩次抽檔（在 Windows 跑，10/24 那次是 1.15.3 客戶端）當時還是 `UnityFS`，是之後的客戶端才加的。

**這是遊戲方刻意加的保護，`scripts/client/` 的工具不解密、也不繞過檔頭去掃後面的內容。** 要不要做那件事是使用者的決定（法律與帳號風險要先評估），不是排程或哪個 session 自己決定。

現在站上怎麼處理（v3.38）：

- 等級上限照官方改成 Lv.150，輸入、計算都收；Lv.121 以上的練功圖、點法、必解任務畫面寫「還在整理」（`src/lib/jobs.ts` 的 `PLANNED_LEVEL`）。
- 怪物只收到 Lv.120（`pipeline/build.mjs` 的 `RELEASE.monsterLevelCap`）：10/15 資料裡 Lv.140 的殘暴炎魔是改版前的數值、混沌殘暴炎魔還沒開放，不放上站。
- `/updates` 最新還是 2.0.0：沒有新資料就比不出差異，`src/content/patches/` 不寫沒有依據的版本。
- `data-refresh.yml` 每天兩次只比對上游，上游沒動就「沒變、跳過」；它不會自己發現遊戲改版了（官網公告由 `announce-watch.yml` 另外通知）。

**客戶端改版後的流程**（在這台 Mac）：

```bash
# 1. 先把遊戲更新到最新，再看抽不抽得出來（只讀每個 bundle 前 12 個位元組）
npm run client:check                       # 預設找 ~/Games/MapleStoryClassic；別的位置：npm run client:check -- "<客戶端資料夾>"
```

- **結束碼 1（現在是這個）**：檔頭被加密，到此為止。改版內容只能照官方公告、遊戲內截圖人工整理成攻略文（`src/content/guides/`），資料庫不動。
- **結束碼 0（哪天恢復成 UnityFS）**：照「客戶端技能數值」那一節用 `decomp.mjs` → `wzjs.mjs` 抽。
  把抽出來的東西合成 `data/raw/artale.local.json`（`pipeline/fetch-artale.mjs` 有這個檔就不讀上游）的那支腳本**還沒寫**——
  要先讀得到 3.0.1 的 WZJS 才對得出欄位（上游的欄位長相在 `pipeline/lib/upstream.mjs`，怪物掉落機率客戶端沒有、照實不寫）。寫好之後：

```bash
npm run data:all          # 重建＋檢查（data:verify）
npm test                  # 全部測試
npm run verify:db -- <測試機網址>   # 查資料四頁（合進 dev、測試機建好之後）
```

  同一個 PR 要做的：`RELEASE.monsterLevelCap` 拿掉、還沒開放的（混沌殘暴炎魔）另外列名單擋、`src/content/patches/<版本>.md` 照差異檔寫四行重點、PR 進 `dev`。
  抽出來的原始檔（解開的 bundle 幾百 MB）不進版控，只 commit 建置要用的結果，跟 `data/raw/artale.json` 一樣。

還缺什麼才能把資料補到 12/17 之後（擇一）：上游恢復更新；遊戲方把檔頭改回來；或使用者決定另找來源。

#### 上游漏抽的技能欄位（`data/upstream-fallback/skills.json`，v1.00）

2026-10-15 上游 2.0.0（V002）抽檔漏了熟練度 `#M` 等欄位：站上 36 個技能整列數值不見（全職業的精準系、法師全部攻擊魔法、楓幣炸彈、虎咆哮、龍咆哮…），
說明直接留著「熟練度#M%」，攻擊範圍的 `#rb` 還被當成顏色碼 `#r` 切掉、剩一個「b」。傷害計算機要熟練度算最低傷害、要魔攻，整個算錯——
當天 #129 合進正式機後用 #131 退回 1.15.2，管線補好才重新刷新。

`buildSkills` 先過 `pipeline/lib/skill-fallback.mjs` 的 `fillLostFields`：每一級的說明照樣板拆開，每個代號的位置是數字、沒換掉的代號（`#M`）或被切掉的「b」。
- 說明看得到的數字全部是前一版這一級有的數字（這一版沒改這個技能）：看不到的欄位用前一版補，說明的代號換成數字（2.0.0：30 個）
- 有前一版沒有的數字（這一版改了，例：龍咆哮 10 級間隔 3→4 秒、神聖祈禱持續時間每級 +1 秒）：只收說明看得到的數字，看不到的留空、不拿舊的猜（2.0.0：3 個）
- 說明對不上樣板、級數不同：不動

建置印 `[skills] 上游漏抽的欄位用前一版補：N 個`、`上游漏抽、這一版改了數字，只照說明讀：N 個`。前一版（`data/upstream-fallback/skills.json`）是 2.0.0 合進來前的 main（`1b5a57a1`，skills-data.js 1.15.1）的站上數值，
要換用 `node pipeline/snapshot-skill-values.mjs <舊 skills.json> <舊 meta.json>`（檔案開頭有完整用法）。
`verify.mjs` 的「傷害計算機要的技能數值沒有少（熟練度、攻擊力、魔攻）」：前一版每一級都有這三個欄位的技能，這一版也要每一級都有，補不回來就擋下自動更新。
2.0.0 還補不回來、卡片不放效果行的（不編）：盾防精通×2、強化盾（代號從 `#x` 改名 `#xSubHun`、沒數值）、極速詠唱×2（`#absX`）、神聖祈禱、致命暗襲（這版改了數字，隊員經驗、額外殺傷力看不到）。

天空之城、冰原雪域的店內圖（天空之城武器店、冰原雪域雜貨店…）2.0.0 起商店資料有名字，「哪裡買得到」「去哪拿」改指到這幾張圖；
它們沒中文名、本來沒有開放日，會被當成舊地區（狼牙又改推冰原雪域斯考特）。`buildMaps` 讓沒中文名、回城城鎮有開放日的圖跟著城鎮標（2.0.0 補 35 張，上面都沒有怪）。

技能圖示：上游 `assets/skills/1006.png`（向下跳躍）、`9001.png`（木妖的弱點攻擊）是壞的（綠色雜訊）。
同步會整個覆蓋（還會刪掉）`public/assets/skills`，所以 1006 的正確圖示另外放在 `public/skill-icons/1006.png`
（從皇家騎士團版同一個技能的 `10001006.png` 複製；初心者技能 1000～1005、1007、1009 兩版的圖檔逐位元組一樣），
`src/lib/data.ts` 的 `skillImage` 換網址（技能頁、路線的技能條都走它）；9001 找不到可靠的圖，技能頁就不放（`skill-view.ts` 的 `skillIcon`）。

#### 上游的資料格式

上游 repo 的資料是六個給網頁直接載入的檔案，每個都是一行 `window.名稱 = {JSON};`：

| 檔案 | 內容 | 管線是否必要 |
|---|---|---|
| `data.js`（`MS_DROP_DB`） | 怪物、掉落 | 必要 |
| `items-data.js`（`MS_ITEM_DB`，約 40MB） | 道具與來源 | 必要 |
| `quests-data.js`（`MS_QUEST_DB`） | 任務 | 必要 |
| `skills-data.js`（`MS_SKILL_DB`） | 技能 | 必要 |
| `maps-data.js`（`MS_MAP_DB`） | 地圖（台服每張圖的刷怪點與回生秒數） | 必要 |
| `worldmaps-data.js`（`MS_WORLD_MAP_DB`） | 世界地圖 | 選用 |

`pipeline/lib/upstream.mjs` 把它們當 JSON 讀（不執行）、併成一份。各檔的版本不一定相同，
整份資料的版本取最新產生的那個檔，各檔版本留在 `meta.json` 的 `parts`。
2026-08-05 以前上游 repo 裡還有一份合併好的 `drops.json`，之後被移出版控，
排程因此連續失敗到 2026-10-03 才修好。

圖檔只同步前端用得到的四個目錄（`items`、`monster_frames`、`npcs`、`skills`）；
上游 `assets` 已經超過 500MB（整張地圖渲染圖就 342MB），整包鏡像會撐爆 repo 與部署。

Windows 本機沒有 rsync，圖檔同步（`syncAssets`）跑不了：本機刷新上游要另外照 `pipeline/lib/assets.mjs` 的規則（只收四個目錄最上層的 `.png`、`.json`，捷徑與子資料夾不收）鏡像圖檔（2026-10-22 刷新時用暫存腳本做過）。

上游借用別隻怪的圖時（變形雪吉拉 6300001 用 6300000.png），建置會補一張 `<id>.png`（`pipeline/lib/monster-frames.mjs`；放在建置、不放在同步，才不會被下一次鏡像洗掉），`verify.mjs` 的「每隻怪物都有圖」擋沒有圖的怪。

推上 `main` 之後 GitHub Actions 會自動重建並部署。

## 自動更新

`.github/workflows/data-refresh.yml`：

- 每天兩次（台灣時間 08:20、20:20）比對上游有沒有變，有變才重建。比兩樣：
  **上游六個資料檔的內容雜湊**（取上游時算的 `data/raw/artale.json` 的 `metadata.contentHash`，對上網站 `public/data/meta.json` 的 `dataHash`；
  每個檔的 sha256 留在 `metadata.parts[檔名].sha256`，整份的雜湊是依 `UPSTREAM_PARTS` 順序把各檔雜湊串起來再 sha256，算法在 `pipeline/lib/upstream.mjs`，
  換行先統一成 LF 再算，Windows 本機重建跟 CI 才是同一個值），跟上游的產生時間 `generatedAt`（六個檔裡最新的那個）。
  **為什麼要比內容**：上游作者手動修資料不會改 `generatedAt`——2026-10-16、10-17、10-21 三次都是，只比時間的排程一次都沒抓到。
  規則：勾了 `force` 就重建；兩邊都有雜湊時，雜湊不同**或**產生時間不同都重建（時間照舊算，不會比以前少抓）；
  任一邊沒有雜湊（舊的 `meta.json`、本機抽檔 `artale.local.json` 不經過上游讀檔，`dataHash` 是 `null`）就照舊只比產生時間，不會白白重建。
  執行紀錄會寫是「產生時間變了」還是「檔案內容變了」。雜湊要進資料分支名、commit 與 PR 標題（前 8 碼，上游只改資料、時間沒變時才不會跟上一次撞名），
  所以一律先用 `^[0-9a-f]{64}$` 擋過才用（`pipeline/lib/data-refresh-check.test.mjs` 真的用 bash 跑比對那兩步，`data-refresh-workflow.test.mjs`、`data-refresh-publish.test.mjs` 鎖住寫法）
- 頁尾與首頁說明的「資料更新」日期寫**我們抓上游資料的時間**（`meta.json` 的 `ingest.fetchedAt`，換成台灣時間寫到分；`src/lib/format.ts` 的 `dataSyncedText`），不寫上游的產生時間 `generatedAt`——上游只改內容時它不會動，日期會停在舊的。沒有抓資料時間（舊的 `meta.json`）才退回產生時間。「資料從哪來」頁的「資料產生時間」仍是上游的產生時間
- `data/raw/artale.local.json` 或 `pipeline/` 有異動時立即重建
- 重建後重編玩家攻略（遊戲資料變了，攻略裡的 id 要重新驗）、跑 `verify.mjs`，再拿新資料跑**全套測試**（跟 PR 的「單元測試」同一套：pipeline 的 `node --test`＋vitest 全部；
  2026-10-15 以前只跑首頁那一支，上游 2.0.0 漏抽熟練度、計算機算錯照樣合進正式機（#129），10/16 使用者選 5 改成全套），其中首頁每個職業 × 等級那支
  （`src/lib/__tests__/now-plan-realdata.test.ts`：主推都有、組隊任務在遊戲等級限制內、帶我去走得到、封頂提示不自相矛盾、
  封頂寫的等級不比卡上的怪低、多升一級主推圖不會掉超過 10 級、長線沒有做不動的任務、先解沒有同名兩行、互相排斥的任務不會算成一段接一段、初心者 8 等起有選職業那兩行、
  升級路線你在的那一段跟主推卡同一個答案（標籤，練功第一列的地圖、範圍、組隊、來源）、看打法連得到懶人包的段落、
  備案不比玩家高超過 5 級、還在楓之島 8 等前的初心者先解沒有維多利亞島的任務、先解跟每一段必解的每一列段都連在一起而且 NPC 是列出的第一段的、
  同一段不會同時在先解跟你在的那段必解、你在的那段只接在先解那串的下一段、先解每一列從那條線的第一段開始、寫了關鍵獎勵的列有列到給它的那一段、
  冒險家的戒指在先解是整條線、每一段必解的每一列從第一段開始或接在先解那列後面、同一個任務不會同時算在先解跟長線、
  先存著的材料不會只來自這頁已經列的任務），都通過才開 PR、自動合併；合併進 `main` 觸發 Vercel 部署
- 寫入權限只在最後開 PR 那一步：取上游、重建、檢查、`next build` 在 `refresh` job，只能讀 repo、checkout 不留 token
  （這裡跑 npm、讀第三方上游的資料，萬一哪個被動了手腳也拿不到寫入權限），重建好的 `public/data`、`public/assets` 存成 artifact（留一天）。
  開 PR、合併在 `publish` job（唯一有 `contents: write`、`pull-requests: write` 的），`refresh` 全過、真的重建了、不是 dry-run 才跑：
  下載 artifact 換進 `public/`，commit、推資料分支、開 PR、`--admin` 合進 `main`。`publish` 不跑 npm、不跑 `pipeline/` 的程式，
  artifact 只當資料收：只能有 `data`、`assets` 兩個資料夾，裡面只能是 png、json（跟 `pipeline/lib/assets.mjs` 的白名單一樣），
  `meta.json` 只當文字讀（`require` 找不到檔時會改載 `meta.json.js`、資料夾裡的 `index.js`，等於執行 artifact 帶來的程式），不對就失敗、不動 `public/`。
  隱藏檔、連結在正常上傳時就會被丟掉、換成檔案內容，`publish` 再擋一次是防 `refresh` 被動了手腳、自己做的 artifact——
  所以 `public/data`、`public/assets` 裡不要放要進版控的隱藏檔（上傳時被丟掉，`publish` 會當成刪除）。
  上一輪推了資料分支、卻在開 PR 或合併時失敗（或手動 Re-run）：推之前先刪掉同名的舊分支（它開著的 PR 會跟著關），不用人工清。
  `pipeline/lib/data-refresh-workflow.test.mjs` 鎖住：只有 `publish` 有寫入權限、每個 job 都寫明權限、`refresh` 的 checkout 不留 token、
  會推分支或開／合 PR 的指令只能在 `publish`、`publish` 不跑 npm、不用 `require` 讀 artifact、白名單跟 `assets.mjs` 一樣；
  `pipeline/lib/data-refresh-publish.test.mjs` 把開 PR 那段 bash 拿出來真的跑（本機 bare repo 當 origin、`gh` 換成假的），
  確認壞掉的 artifact（`meta.json.js`、`.html`、多的資料夾、隱藏檔、連結）、太長的版本字串都在推之前擋下、不會被執行
- 上游的怪物屬性抗性出現認不得的寫法時，重建直接失敗、不開 PR，錯誤訊息寫出是哪隻怪
  （以前認不得的寫法默默取首字母存，怪物卡又把認不得的代碼原樣印出來，才會寫出「冰 r」）：
  到 `pipeline/lib/elemental.mjs` 補對照、`src/lib/format.ts` 補字（新的抗性種類也看 `src/lib/job-rules.ts` 要不要算進去）再重建。
  上游整個屬性欄位不見、每隻怪的抗性被清空時，`verify.mjs` 的「怪物有屬性抗性資料」會紅
- 上游的 `generatedAt` 只收 ISO 時間格式（例如 `2026-09-24T11:25:10+08:00`，`Z`、1～9 位小數秒也行），有寫但格式不對就在「取得 Artale 資料」直接失敗、不開 PR，
  錯誤訊息寫是上游哪個檔（例如 `items-data.js`）：這個字串會拿去比對版本、寫進 PR 標題，`Date.parse` 連 `Oct 5 2026 10:00 ("; echo X; echo ")` 都當成日期。
  上游真的換了時間格式：到 `pipeline/lib/upstream.mjs` 放寬 `ISO_STAMP`（只加需要的寫法，引號、反引號、`$`、括號、分號、換行一律不收）再重建；
  版本字串換了寫法，下一輪會當成上游更新、重建並自動合進正式機一次。
  workflow 的 `run:` 裡也一律不直接寫 `${{ }}`（那是先把字串貼進指令再跑），上游來的字串、手動觸發的輸入都用 `env:` 傳，
  `pipeline/lib/data-refresh-workflow.test.mjs` 會掃 `.github/workflows/` 每個檔來擋
- 上游的 `gameVersion` 只收 `1.15.2` 這種 2～4 段數字（每段最多 4 位；上游 1.13.1～1.15.2 一直是三段），
  `generatedAtText`（例如 `2026-09-24 11:25:10 GMT+8`）不限格式，但最多 64 字、不能有換行與控制字元；六個檔都檢查，
  有寫但不合格就在「取得 Artale 資料」直接失敗、不開 PR，錯誤訊息寫是上游哪個檔。版本會寫進 PR 標題（GitHub 上限 256 字，
  太長開不出 PR，那時資料分支已經推上去了）與 commit 訊息，兩個都會印進執行紀錄（換行後面寫 `::指令::` 會被 Actions 當成指令）。
  上游真的換了版本號寫法：到 `pipeline/lib/upstream.mjs` 放寬 `GAME_VERSION` 再重建。
  `publish` 開分支前會再擋一次（遊戲版本只收英數與 `.+-`、32 字內，上游版本只收英數與 `.:+-`、40 字內）：本機抽檔不經過 `upstream.mjs`
- 上游圖檔只收四個目錄最上層的 `.png`（前端載的圖）跟 `.json`（上游附的 `summary.json`）；`.svg`、`.html` 這類網頁檔放上正式機網域，
  有人點開就會用我們網站的身分跑上游寫的腳本，所以白名單以外的檔、子資料夾、捷徑（symlink）一律不收，網站裡原本混進來的也清掉
  （`pipeline/lib/assets.mjs`）。上游把 `assets` 或其中一個目錄換成捷徑時「取得 Artale 資料」直接失敗、不開 PR。
  前端要載新的圖檔格式就到 `ASSET_EXTENSIONS` 加（`pipeline/lib/assets.test.mjs` 會檢查前端用到的副檔名都在白名單裡）
- 任何一步失敗（`refresh` 的取得上游、重建、`verify.mjs`、全套測試、`next build`，`publish` 的下載 artifact、開 PR 合併），
  接在後面的 `notify` job 會開一張 issue（label `資料更新失敗`、指派給 repo 擁有者），寫哪一步失敗、上游版本、網站目前的資料版本
  （兩邊都有內容雜湊時寫成「時間（內容 前 8 碼）」：上游只改內容、產生時間沒變，時間會一樣，靠雜湊才看得出版本不同）、
  失敗那個 job 的執行紀錄連結、那一步錯誤訊息的最後 30 行（兩個 job 的結果怎麼併成一個：`pipeline/lib/refresh-issue.mjs` 的 `overallResult`）。
  已經有開著的就不另開：同樣的失敗（同一步、同一個上游版本，版本含內容雜湊，所以兩次不同的內容改動算不同的版本）只更新那張內文的「最後一次失敗」那行（時間、卡在哪一步、連續第幾次；
  改內文不發通知，壞著沒修也不會每 12 小時吵一次），失敗的步驟或上游版本變了才在那張留言；之後成功一次就自動留言並關掉。
  `refresh` 最多跑 30 分鐘、`publish` 最多 15 分鐘（`timeout-minutes`；平常 `refresh` 連完整重建、存 artifact 1～2 分鐘，`publish` 約 20 秒），卡住被 GitHub 中止也算失敗、一樣開 issue，寫是哪一步被中止
  （中止的結果是 cancelled，notify 看有沒有主要步驟跑到一半來分辨）；一步都沒跑（GitHub 沒派到機器）、或只有收尾步驟被中止不通知，
  下一輪會再跑；手動取消整個執行時 notify 不會跑。
  程式在 `pipeline/notify-refresh.mjs`（內容與判斷在 `pipeline/lib/refresh-issue.mjs`）；
  想先看某一次執行會發出什麼內容，用檔案開頭寫的 `PRINT_ONLY=true` 在本機預覽（只讀，不會開 issue）
- 通知管不到的一種情況：公開 repo 60 天沒有任何活動，GitHub 會自動停用排程（notify 也就不會跑），要到 Actions 頁面重新啟用
- 也可以手動觸發，勾 `force` 可略過版本比對。**只有從 `main` 觸發、`dry_run`、`simulate_failure` 都沒勾，才會跑到最後直接合進 `main`（正式機）**；
  從其他分支觸發一律當 dry-run（開 PR 那步的資料分支是從觸發的分支切出來的，忘了勾 dry_run 會把整條分支沒審過的程式一起合進正式機）
- dry-run 擋三道：`publish` 整個 job 不跑（job 的 `if` 讀不到 `env`，條件照抄開頭的 `DRY_RUN`，測試會比對兩邊一樣）、
  開 PR 那步的步驟條件、步驟裡在開分支與推之前再擋一次。`refresh` 照跑、照存 artifact，所以 dry-run 驗得到建置與存檔，驗不到 `publish`
- 要測失敗通知本身：手動觸發勾 `dry_run`（照跑但不開 PR、不合併、不推資料分支，通知寫到 label `資料更新失敗-測試` 那張，碰不到正式那張）；
  勾 `simulate_failure` 會在比對版本之後故意失敗一次（只勾它也算 dry-run）；測完再跑一次只勾 `dry_run` 的，成功就會把測試那張關掉

Vercel 這端接的是 GitHub 整合（production branch = `main`），
所以資料 commit 進 `main` 之後不需要另外下指令。
注意別在本機用還沒 `git pull` 的工作樹跑 `vercel deploy --prod`，那會把新的部署蓋回舊資料。

## 搬到 Cloudflare（v1.33，11/05 正式網域切過去）

Vercel 免費方案不能商用（要放 AdSense），Pro 一個月 US$20；改放 Cloudflare 免費方案（11/02 使用者拍板方案 A：整站靜態）。
**11/05 起 `maplehelper.tw` 由 Cloudflare 回應**（切換紀錄、退回方法在這段最後）。Vercel 專案跟網域綁定還留著當退路，`next build` 的行為沒變。

- **整站靜態輸出**：`npm run build:cf`（`scripts/cf/build.mjs`）設 `CF_STATIC=1` 跑 `next build`，輸出到 `out/`。
  `src/app/api` 建置時暫時搬到 `.cf-stash/`（靜態輸出收不了 API），建完一定搬回；型別檢查這時跳過，交給 PR 的「建置」。
  快取規則在 `cache-headers.mjs`（Vercel 的 `headers()` 跟 Cloudflare 的 `out/_headers` 共用一份）。
- **API**：`cf/worker.ts` 直接 import `src/app/api` 的 route handler（同一份程式），只有 `/api/*`、`/assets/items/*` 會跑進 Worker，
  其他全是靜態檔（不算 Worker 請求次數）。網路位址從 `cf-connecting-ip` 換成 handler 讀的 `x-forwarded-for`。
- **道具圖拆出去**：免費方案一個 Worker 版本最多 20,000 檔，道具圖約 1.7 萬張放另一個只有靜態檔的 Worker（`cf/items.wrangler.jsonc`，
  檔案在 `.cf-items/`），網址不變。測試機經 service binding 轉；正式網域要加路由 `maplehelper.tw/assets/items/*` 直接打那個 Worker
  （路由的 Worker 比自訂網域先跑），不然每張圖都算一次 Worker 請求（免費一天 10 萬次）。11/02 量到 `out/` 15,743 檔，超過 19,500 建置會失敗。12/22 是 19,478 檔，v3.23 任務、NPC 頁只留 html 後約 15,970 檔；練功場的圖（`public/arena`）跟道具圖一起放道具那支 Worker（`/arena/*`）。
- **每頁自己的分享預覽圖（v2.31）**：全站預設 `public/og.jpg`（AI 重畫的菇菇村＋真的怪、紙娃娃，底圖 `scripts/og/bg.jpg`）。
  單筆資料頁、職業頁、改版頁、攻略專區、`withOpenGraph` 包的工具頁，`og:image` 指 `/og/<頁面路徑>.jpg`（`src/lib/seo.ts` 的 `ogImages`）；
  攻略文照舊用自己的主圖。`npm run build:cf` 建完、道具圖搬走前跑 `scripts/og/build-og.mjs`：掃 `out/` 每頁 html 的 og 標籤，
  照那頁的標題、說明畫卡片，配那筆資料的遊戲圖（怪、NPC、道具、技能、地圖；任務用接任務的 NPC），字型是 `scripts/og/fonts` 的思源黑體（OFL）。
  約 3,600 張放第三個只有靜態檔的 Worker（`cf/og.wrangler.jsonc`，`maplehelper-og`／`maplehelper-og-dev`，檔案在 `.cf-og/`），
  主站 Worker 經 service binding `OG` 轉（`/og/*` 先跑 Worker）。只有分享、爬蟲會抓，不另外開路由。
  單獨產：`node scripts/og/build-og.mjs out`。改卡片版面看 `cf/og.test.ts`。
- **環境**：`wrangler.jsonc` 預設是正式機 `maplehelper`（`APP_ENV=production`），`--env dev` 是測試機 `maplehelper-dev`（`APP_ENV=preview`）。
  `speedEnv()` 先看 `APP_ENV` 再看 `VERCEL_ENV`，練功測速／野王的資料照環境分開；`NEXT_PUBLIC_VERCEL_ENV` 也改從 `APP_ENV` 來（名字先沿用）。
- **秘密**：`DATABASE_URL`、`SPEED_SALT`，用 `npx wrangler secret put <名稱> [--env dev]` 設，不進版控。
  贊助（v2.22）另外五個：`ECPAY_MERCHANT_ID`、`ECPAY_HASH_KEY`、`ECPAY_HASH_IV`、`LINEPAY_CHANNEL_ID`、`LINEPAY_CHANNEL_SECRET`。
  測試機放沙盒（綠界公開測試商店 3002607、LINE Pay 沙盒 `~/.ecpay-secrets/_linepay-sandbox.json`），正式機放正式（`~/.ecpay-secrets/pipicards.json` 的 `payment`、`linepay`，跟姓名學同一組商店）；
  用 `node -e` 讀 JSON 直接 pipe 進 `wrangler secret put`，不印。`APP_ENV=production` 才打兩家正式網址，其他打沙盒。
  付款流程：`/support` 表單 POST `/api/donate/ecpay`（回自動送出頁到綠界 AIO）或 `/api/donate/linepay`（v3 request 拿付款網址 303 過去）；
  綠界背景通知 `/api/donate/ecpay/notify` 驗章回 `1|OK`、付完導回 `/api/donate/ecpay/result`；LINE Pay 導回 `/api/donate/linepay/confirm` 打 confirm 才扣款。v2.24：confirm 失敗（付完重新整理、按上一頁又送一次）就查付款紀錄 `GET /v3/payments?transactionId=`，查得到算付好；導回 `/support` 帶 `?status=…&method=…`；兩個付款端點同一個位址一分鐘最多 5 次——v2.25 起用 Cloudflare 限流綁定 `DONATE_LIMITER`（`wrangler.jsonc` 的 `ratelimits`、`cf/worker.ts` 的 `donateBlocked`；v2.24 放 Worker 記憶體，測試機連按 7 次都過，因為請求分到不同 isolate）。
  都回 `/support?status=thanks|issued|cancel|failed`。不存資料庫，對帳看兩家後台。
  資料庫 11/03 使用者拍板**重建、舊的（Vercel 整合的 Neon）捨棄**：新 Neon 專案 `cold-river-55616355`（新加坡 `aws-ap-southeast-1`，`npx neon claim create` 建的，
  11/03 已認領進使用者的 Neon 帳號）。測試機用 `main` 分支、正式機用 `production` 分支（v1.38 開的，各自一份資料，測試機寫壞也碰不到正式機）；
  表第一次呼叫 API 自動建，`env` 欄位照舊分環境。連線字串用 `npx neon@latest connection-string <分支> --project-id cold-river-55616355 --pooled` 抓，直接 pipe 進 `wrangler secret put`、不印。
  正式機的 `SPEED_SALT` 是新產的（舊資料捨棄，不用跟 Vercel 那把一樣）。
- **Claude Code 的 Neon 工具**（v1.35）：`.mcp.json` 接 Neon MCP（`https://mcp.neon.tech/mcp`，OAuth，第一次用時跳 Neon 登入，檔案裡沒有金鑰）；
  `.claude/skills/neon/` 是 Neon 官方 agent skill（`skills-lock.json` 記來源與雜湊，`neon skills status`／`neon skills update -y` 檢查更新；裝的時候要 Node 22.20 以上）。
- **搜尋引擎**：測試機（`APP_ENV` 不是 production）的 `_headers` 整站加 `X-Robots-Tag: noindex`。
- **安全標頭（v3.37）**：`cache-headers.mjs` 的 `SECURITY_HEADERS`，三個 Worker 的 `_headers` 整站都帶：`Strict-Transport-Security: max-age=31536000`、
  `X-Content-Type-Options: nosniff`、`Referrer-Policy: strict-origin-when-cross-origin`、`X-Frame-Options: SAMEORIGIN`。
  **沒有放 Content-Security-Policy**：站上有 GA、AdSense、YouTube 內嵌、綠界／LINE Pay 導頁，整套 CSP 寫錯一條就擋掉其中一樣，要加得一樣一樣測。
  `Referrer-Policy` 不能改成 `no-referrer`（YouTube 內嵌沒收到來源網域會拒播）。`/api/*` 是 Worker 自己回的，不吃 `_headers`：v3.47 起 `cf/worker.ts` 在出口讀同一份 `SECURITY_HEADERS` 補上
  （成功、錯誤、405、轉址、贊助限流的 303 都帶；route 自己設過的同名標頭不動）。route 丟出沒接住的例外時是 Cloudflare 自己的錯誤頁，不經過這裡。
- **檔名固定的圖的快取（v3.37）**：沒寫規則的路徑 Cloudflare 預設 `max-age=0`，回訪每張都回伺服器問。現在 `public/` 最上層每個資料夾都有規則
  （`cf/headers.test.ts` 會擋新資料夾沒寫）：影片封面、職業頭像、小地圖、分頁圖示等一天內直接用、七天內先用舊的再背景問；
  練功場網址帶 `?v=<雜湊>` 的圖（地圖、怪、角色、特效）一年；攻略文的圖見「職業×等級攻略文」那節。要馬上換圖就換檔名或加 `?v=`。
- **字型（v3.49）**：英文、數字用 Inter（`next/font`，7 個檔），**中文用裝置內建的字**：iPhone／Mac 是蘋方、Windows 是微軟正黑、Android 是內建的 Noto。
  堆疊在 `src/app/globals.css` 的 `--font-sans`。v3.49 以前下載 Noto Sans TC（108 個檔，每頁抓 0.8–1.9MB，佔整頁 48–68%）。
  蘋方最粗只到半粗，`font-black`、`font-extrabold` 的標題在蘋果裝置上比以前細一點。
  畫布出的圖（練功場成績卡跟傷害數字、改名卡、楓葉行事曆）字型字串是寫死的，要點名 `"PingFang TC"`、`"Microsoft JhengHei"`（`perf-weight.test.ts` 會擋），
  只寫 `sans-serif` 有的裝置會挑到日文或簡體字形。分享預覽圖（`/og/*`）是建置時用 `scripts/og/fonts` 的思源黑體畫的，不受影響。
- **品牌圖（v3.37）**：導覽列楓葉畫 30×30，用 `public/assets/brand/emblem-128.webp`（128×128、16KB，原檔對半平均，網址在 `src/lib/brand.gen.json`），
  不再載 256×256 的 `public/brand-emblem.png`（125KB；原檔留著給影片片頭、驗收腳本）。首頁角色列還沒選職業時的頭像（60×60）也用這張，
  3 倍螢幕才另外抓 `emblem-256.webp`（53KB，v3.46；v3.37 漏了這顆，第一次來的人首頁兩張都抓）。分頁圖示 `src/app/favicon.ico`、`icon.png`、
  `apple-icon.png` 是 256 色調色盤 PNG（77／78／69KB → 27／25／23KB）。楓葉重畫或換圖示後跑 `node scripts/brand-icons.mjs`。
- **練功場開場卡片不等資料（v3.50）**：`/plan/arena` 最大的一塊內容是開場那行「60 秒打死幾隻…？」，以前要等程式、六個資料檔、職業攻略、
  地圖（476KB）都到齊才畫，手機 Lighthouse 把這些全算進 LCP（約 11 秒、74 分）。現在第一次來的人會看到的字建置時就算好
  （`src/lib/arena/opening.ts` 的 `firstOpening`，跟瀏覽器同一套函式）寫進 html，卡片在 `page.tsx` 的 Suspense 外面（`plan/arena/Opening.tsx` 的
  `OpeningSpot`）；資料到齊後 `Arena` 用 `<Opening>` 把真的內容送到同一批節點，字沒變就不重畫。**不要把卡片搬回 Suspense 裡面或 `Stage` 裡面**：
  瀏覽器接手時節點會整塊換掉，LCP 又被算到資料載完之後。存過角色／練功場／計算機設定、網址帶職業或朋友成績的人，html 裡的行內程式先標
  `data-arena-mine`，那份預設的字（`data-first`）藏著、位置留著，等自己的資料到了才顯示；站內換頁進來的一律先藏。
  資料還沒到時卡片的按鈕寫「練功場準備中…」、不能按；分數列跟右上角按鈕也先畫（`ArenaLoading`）。
- **單筆資料頁不給收錄**（v2.85，11/29 AdSense 第二次以「缺乏價值的內容」退件，拍板 A 只留文章跟工具）：`/db/<類別>/<編號>` 全部
  `noindex, follow`（`src/lib/seo.ts` 的 `DETAIL_ROBOTS`）、`sitemap.xml` 不列；頁面照常能看、站內照常連。sitemap 只剩攻略、職業、工具、清單頁。
  v2.43 那支量字數藏薄頁的 `scripts/cf/thin-pages.mjs` 已拿掉。測試：`src/lib/__tests__/db-noindex.test.ts`。
- **部署**：`npm run deploy:cf:dev`（測試機）／`npm run deploy:cf`（正式機），先道具圖、預覽圖再網頁（網頁綁了另外兩個，第一次部署它們要先在）。
  **測試機自動部署（v1.36，11/03 接好）**：Cloudflare Workers Builds 連 GitHub，`dev` 有新 commit 就建（跟 Vercel 一樣誰推的都算，資料自動更新用 github.token 推的也會建）。
  設定在 Cloudflare 後台 `maplehelper-dev` → Settings → Builds：分支 `dev`、Build `npm run build:cf`、Deploy `npm run deploy:cf:dev`、
  建置變數 `APP_ENV=preview`、`NODE_VERSION=22`；「Builds for Preview branches」關掉（不然 fx-data、price-data 也會建）。
  **坑（v1.37）**：Workers Builds 會用 `WRANGLER_CI_*` 環境變數把建置裡每次 `wrangler deploy` 的名字都改成 `maplehelper-dev`，
  道具圖那次被當成整個測試機部署、秘密跟著消失（11/03 第一次自動部署）。`scripts/cf/deploy.mjs` 部署道具圖時拿掉這些變數；
  部署完 `npx wrangler secret list --env dev` 要看得到 `DATABASE_URL`、`SPEED_SALT`。建置約 10 分鐘（部署道具圖占大半）。
  wrangler 登入的 token 沒有 Workers Builds 權限，API 改不到這些設定，只能後台改。
  **正式機（v1.38 建、v1.39 接自動部署，11/03）**：`maplehelper`＋`maplehelper-items`，網址 https://maplehelper.pipicards.workers.dev。
  `main` 有新 commit 就建（跟 Vercel 正式機同一個觸發點）：後台 `maplehelper` → Settings → Builds，分支 `main`、Build `npm run build:cf`、
  Deploy `npm run deploy:cf`、變數 `APP_ENV=production`、`NODE_VERSION=22`、Preview builds 關掉。11/03 #194 合進 main 第一次自動建成功、秘密還在、cf-shot 13/13。
  手動部署：`APP_ENV=production npm run build:cf && npm run deploy:cf`。這個網址沒加 noindex，但每頁 canonical 都指 `https://maplehelper.tw`，搜尋引擎會算在正式網域；切完網域把 workers.dev 網址關掉。
- **本機跑**：`npm run build:cf` 後 `npx wrangler dev -c wrangler.jsonc -c cf/items.wrangler.jsonc -c cf/og.wrangler.jsonc --env dev --port 8791`（`.claude/launch.json` 的 `cf-local`）；
  驗收 `node scripts/verify/cf-shot.mjs`（埠 9493）＋`node scripts/verify/speed-shot.mjs <輸出> http://localhost:8791`。
- **正式網域切換（11/05 完成）**：網域註冊留在 Vercel（剛買 60 天內不能轉，Cloudflare 也不賣 .tw），只換名稱伺服器。
  - 00:34 在 Vercel 網域頁改成 `kelly.ns.cloudflare.com`、`vasilii.ns.cloudflare.com`，01:04 開始由 Cloudflare 回應。
  - Cloudflare 上的設定：主網域、www 的 A 紀錄（代理，IP 只是占位，實際都進 Worker）、Search Console TXT；路由 `maplehelper.tw/*` → `maplehelper`、`maplehelper.tw/assets/items/*` → `maplehelper-items`；轉址規則 `http*://www.maplehelper.tw/*` → `https://maplehelper.tw/${2}`（301，帶查詢字串）。用路由不用自訂網域，網域一生效流量就進來。
  - 驗收：cf-shot 13/13、憑證有效。道具圖有繞過主 Worker：對 `maplehelper` 開 `wrangler tail` 同時打圖跟 API，API 記到 3 筆、圖 0 筆。
  - 退回：Vercel 網域頁按「Restore Original Nameservers」（回 `ns1`／`ns2.vercel-dns.com`），要等名稱伺服器傳開（這次約 30 分鐘，TWNIC 那層 TTL 6 小時）。Vercel 的網域綁定拿掉之前都能退。
  - 還沒收尾：拿掉 Vercel 專案的網域綁定（不動註冊、自動續約）、正式機 `workers_dev: false`。
- **切完量到的速度（11/05 01:10，同一台電腦、同一條網路）**：首頁第一個位元組 Cloudflare 多在 1.18～1.31 秒（9 次中 2 次 0.48～0.57 秒），直連 Vercel 0.08～0.18 秒（4 次）。Chrome 實際開一次：第一個位元組 571ms、第一次畫面 1508ms、載完 1940ms。
  `/cdn-cgi/trace` 跟回應的 `cf-ray` 機房換來換去：SJC、ARN、DUS、PDX，都不在亞洲（`loc=TW`）。這台電腦是中華電信（AS3462），01:30 再量一次是 0.63～0.76 秒、SJC。
- **其他網路（11/05 用 Globalping 的台灣節點，`country: TW`，10 個節點各打首頁 2 次）**：中華電信 2 個節點都走 SJC，來回 126～130ms、回應 157～196ms；其他 6 個走 TPE 的節點（AS4780、AS17809、AS9678、AS61112、AS208223、Google）來回多在個位數到 24ms，回應多在 33～66ms（偶有 223、239ms）；另外 2 個走 HKG（47～57ms，其中 1 個 502～589ms）。Vercel 同節點來回都在 8ms 內。
  所以慢的主要是中華電信，不是整個台灣。這些節點是機房跟固網，不是真的手機；台灣大、手機網路還沒量到。回應時間不含 TLS 握手，跟 curl 的第一個位元組不能直接比。
- **切之前量的機房**：11/04 從台灣量，`*.workers.dev` 走聖荷西（`/cdn-cgi/trace` 寫 `colo=SJC`，連線約 160ms），同一時間 `*.pages.dev`、`www.cloudflare.com` 走台北（TPE）；Vercel 走香港（hkg1，連線約 30ms）。
  還沒預先載入的換頁比 Vercel 慢：P2「查資料 → 練功地圖排行」連跑 4 次，Cloudflare 478～728ms、Vercel 90～924ms（中位數 608 對 214）。P4、P6 差距小（中位數 283 對 269、39 對 26），第一格內容兩邊都對。機房距離是最可能的原因，還沒單獨驗證。
  自訂網域會走哪個機房 workers.dev 量不出來，所以切完又重量一次（上一條）。
- **預先載入的檔案（11/04 真機量過，`scripts/verify/cf-segments.mjs`）**：測試機、正式機（workers.dev）都沒有 404，換頁整頁重載 0 次。測試機 648 個 `.txt` 請求：200 共 544 個、307 共 104 個；`check-first-frame` 7 項全過。
  已預先載入的換頁跟 Vercel 差不多（`/jobs/110` ↔ 當時的文章網址 `/jobs/110/31-50`，現在是 `/guides/berserker-31-50`：Cloudflare 28～123ms、Vercel 33～120ms）。
  - **只有 Windows 建置才 404**：Next 16.3 匯出時用 `path.relative` 取路徑，Windows 拿到反斜線，程式只把 `/` 換成點，檔案變成 `__next.guide/__PAGE__.txt`（Linux 是 `__next.guide.__PAGE__.txt`，瀏覽器要的是這個）。Workers Builds 是 Linux 所以沒事；**別從 Windows 手動 `npm run deploy:cf`**，本機靜態伺服器看到的 404 也是這個原因。
  - **動態路由多繞一次**：`__next.jobs.$d$id.__PAGE__.txt` 這種檔名，Cloudflare 會 307 轉到 `%24` 寫法才回 200，多一次來回（curl 冷連線 10 次中位數約 0.99 秒對 0.79 秒）。都是背景預先載入，上面量到的換頁沒有變慢，先不處理。

## 楓幣匯率收集

`.github/workflows/fx-collect.yml`（workflow「楓幣匯率收集」）每 2 小時（台灣 00:55 起，v2.00 起由 Cloudflare 準時叫，見下一節）抓一次參考站
[maple-classic-wiki.pages.dev/price](https://maple-classic-wiki.pages.dev/price) 的 `data/price.json`——它每 2 小時整理一次
8591《新楓之谷：經典版》公開掛單的雪吉拉市價（排除代練與引流單、MAD 去離群、最便宜四分之一的中位數）。
比 `fx-data` 新的市價接進孤兒分支 **`fx-data`**（參考站只留最近 60 筆，這裡存全部），重算最新一筆與每日 K 棒。
設計：`docs/superpowers/specs/2026-10-13-meso-fx-design.md`（「10/14 改版」那節）。

- **頁面**：`/price/fx`（「楓幣匯率」：雪吉拉 1 億楓幣多少台幣、每天走勢）。驗收截圖：`node scripts/verify/fx-shot.mjs <輸出> <網址>`。
- **不直接抓 8591**：它的服務條款禁止爬蟲，2026-10-13 實測也會擋老實寫身分的程式（403），使用者 10/14 拍板不繞過。
- **不吃部署額度**：`fx-data` 自己帶 `vercel.json` 關掉部署，根目錄 `vercel.json` 也擋 `fx-data`、`price-data`（拍賣查價的資料分支）。
  頁面直接讀 raw.githubusercontent.com，資料更新不用部署。
- **每日匯率（給拍賣查價工具）**：https://raw.githubusercontent.com/clarkher/maplestory-tool/fx-data/fx/scania/daily.json
  ——`days[]` 每天一筆，`close`＝1 億楓幣幾元（當天最後一筆），`closeMesoPerNtd`＝1 元換幾萬楓幣，
  `listings`＝當天最後一次記到的雪吉拉掛單數（沒記到是 null）。
- **程式**：`pipeline/fx/collect.mjs`（進入點）、`pipeline/fx/lib/*.mjs`（純函式，`node --test "pipeline/fx/lib/*.test.mjs"`）。
  本機試跑：`node pipeline/fx/collect.mjs <空資料夾> <輸出資料夾>`。
- **手動跑**：`gh workflow run fx-collect.yml --ref <分支>`（workflow 要先在 main 上才叫得動）；main、dev 以外的分支要加 `-f write=true` 才會推上 `fx-data`。
- **失敗通知**：參考站抓不到或格式變了、推不上 `fx-data`、或參考站 12 小時以上沒更新，開 issue（label「匯率收集失敗」）；恢復正常自動關。
- **手動補一筆**（參考站停更時的備援）：到 [Actions 頁面](https://github.com/clarkher/maplestory-tool/actions/workflows/fx-collect.yml) 按 Run workflow（分支 main），在「手動補一筆」填 100 元換幾萬楓幣（10～2000）；
  或 `gh workflow run fx-collect.yml --ref main -f manual=300`。有填的話參考站抓不到也不算失敗，會在 `ref-samples.jsonl` 接一筆 `{ t: 現在, ask100, src: "manual" }`（要比最後一筆新才接；
  填錯格式 workflow 會紅並說明）。每日 K 棒照算，`daily.json` 的 `days[].source` 變成 `ref`／`manual`／`mixed`（給拍賣查價讀 `close` 不受影響）；
  最新一筆是手動的，`latest.json` 的 `src` 是 `manual`、沒有掛單數與價位分布，頁面更新時間那行寫「手動輸入」、當天讀數標「含手動輸入」。
  「匯率收集失敗」的 issue 內文也寫了這個做法。

## 排程叫醒鐘、官網公告追蹤（v2.00，11/10 拍板 1A 2A）

**什麼資料多久抓一次**（11/10 盤點）：

| 資料 | 多久 | 誰叫 |
|---|---|---|
| 上游遊戲資料（查資料、路線、計算機、任務、攻略文、改版整理） | 每天 2 次 | GitHub 排程（`data-refresh.yml`）。上游改動集中在改版那幾天，晚幾小時沒關係 |
| 楓幣匯率 | 每 2 小時 | **Cloudflare**（GitHub 排程留著當備援） |
| 官網公告 | 每天 2 次（08:10、20:10） | **Cloudflare**（GitHub 排程 09:40、21:40 當備援） |
| 每日影片 | 每天 21:30 | **Cloudflare**（GitHub 排程當備援；11/18 那班 GitHub 晚了 8 小時） |
| v83 地圖、舊版商店、maplestory.io 紙娃娃圖、本機客戶端字串 | 不排程 | 凍結版；客戶端更新時手動重抽 |

- **為什麼要 Cloudflare 叫**：GitHub 自己的 schedule 會延遲、會整個跳過。`fx-collect` 寫每 2 小時，10/29～11/09 實際一天只跑 3～5 次。
  `cf/cron.ts`（Worker `maplehelper-cron`）用 Cron Triggers 準時打 GitHub `workflow_dispatch`（分支 main），工作照舊在 GitHub Actions 跑。
  時間表在 `cf/cron.wrangler.jsonc`，跟 `cf/cron.ts` 的 `JOBS` 要一致（測試比對）。
- **部署**：`npx wrangler deploy -c cf/cron.wrangler.jsonc`（只有一支小程式，不用 build，Windows 也可以）。
  權杖：`npx wrangler secret put GH_DISPATCH_TOKEN -c cf/cron.wrangler.jsonc`，要能對這個 repo 觸發 workflow（fine-grained 權杖勾 Actions: Read and write）。
  沒設權杖每次排程都會記成失敗（Cloudflare 後台 Workers → maplehelper-cron → 記錄看得到）。
- **官網公告追蹤**：`.github/workflows/announce-watch.yml` → `pipeline/announce/watch.mjs`。打官網公告列表 API（`FindBulletin`），
  新公告在「官網公告追蹤」issue（label「官方公告」，一直開著）留言：哪一類（維護／改版、活動、商城外觀、其他）、網站哪裡要看。
  **不自動改網站**。制裁公告不通知。看過的公告 id 記在 issue 內文最後的註解（最多 300 個）；第一次跑只開 issue 不留言。
  分類規則在 `pipeline/announce/lib/bulletin.mjs`（`node --test pipeline/announce/lib/bulletin.test.mjs`）。
  本機試跑：`DRY_RUN=true GH_TOKEN=$(gh auth token --user clarkher) node pipeline/announce/watch.mjs`。main 以外的分支一律 dry-run。
- **官網公告做片**（v2.22）：`.github/workflows/announce-video.yml` → `pipeline/video/run.mjs`，接在「官網公告追蹤」成功跑完後面。
  新公告是活動、商城外觀、改版／更新（維護、開機、關機、制裁不做）就自動做快報片：正片 1920×1080 `main.mp4`＋Shorts 1080×1920 `shorts.mp4`，
  用使用者的複製聲（Inworld）配音、轉文字驗音；片裡每個數字日期都要在公告內文、官方圖抄字找得到，對不到整句拿掉；畫面上一律阿拉伯數字。
  放 GitHub prerelease（tag `video-<公告id>`，標題「待審｜…」，另有 `cover.png`、`youtube.txt` 標題說明欄），在追蹤 issue 留言附封面圖跟下載連結，**使用者看完自己上傳 YouTube**。
  失敗下一班再試，每則最多 3 次（第 3 次才留言說原因；只有標題沒內文的一次就放棄）；公告超過 7 天不補做。做完／失敗次數記在 issue 內文 `<!-- video:... -->`。
  手動做一則（不留言、不改 issue 狀態）：`gh workflow run announce-video.yml -f bulletin_id=<id>`；本機出片：`node pipeline/video/make.mjs <id> --out <資料夾>`（要 ffmpeg）。
  Actions secrets：`AZURE_OPENAI_KEY`（Azure officialpmswedencentral，寫稿、讀圖、轉文字）、`INWORLD_API_KEY`（配音）。
  **自動上傳 YouTube**（v2.24，v2.27 起直接公開）：有 `YT_CLIENT_ID`、`YT_CLIENT_SECRET`、`YT_REFRESH_TOKEN` 就把正片＋Shorts 直接公開傳到楓谷幫手頻道（@maplehelpertw），留言附觀看與 YouTube 工作室連結，失敗不擋發布頁。Google Cloud 專案 `maplehelper-youtube`（clark042007@gmail.com，OAuth 已發布正式版，refresh token 不會 7 天過期）。坑：官方文件說沒過 YouTube 稽核的 API 專案上傳會被鎖私人，11/13 實測沒被鎖（被鎖就送稽核，草稿 `docs/youtube/2026-11-13-api-audit-draft.md`）；頻道沒做電話驗證前不能自訂封面（封面失敗只記 log）。重新授權：`~/.youtube-maplehelper-client.json` 跑一次本機 OAuth 換 refresh token 再 `gh secret set YT_REFRESH_TOKEN`。設計：`docs/superpowers/specs/2026-11-13-announce-video-design.md`。
- **每日影片**（v2.35，11/17 使用者「一天至少 2 長片 6 短片」）：`.github/workflows/daily-video.yml`（每天台灣 21:30）→ `pipeline/video/daily.mjs`，做隔天那批：「在哪打」（怪物頁）、「怎麼去」（地圖導航）各 1 集正片＋短影音、各 1 個只做短影音（v2.42（11/19 使用者「公告優先，每日縮量」）：YouTube 一天大約只給傳 10 支（11/19 撞到 uploadLimitExceeded），縮成 2 長 4 短（一天 6 支），留 4 支給官網公告片），排程隔天 09:00～21:00 公開，再開 PR 把這批加進官網影片區（`src/lib/videos.ts`，base dev）。**v3.39 起 PR 自己合**：`addToSite` 先檢查（`siteProblems`：id 11 碼、不重複、每支有封面、原本有的集數都在、`videos.ts` 載得進來），過了就 `gh pr merge --squash --admin` 合進 dev、刪分支，測試機當晚就有；標題跟 commit 用「video:」開頭、不佔版號。合不進去這班紅燈、PR 留著，下一班從最新的 dev 開、把卡著的每日影片 PR（分支 `feat/daily-videos-*`）的集數跟封面一起帶進來，合完關掉舊 PR——最多只會有一個開著。**正式機還是要等 dev release 到 main**。（以前只開不合、每個 PR 各佔一個版號又都改同一個位置，12/6～1/2 堆了 23 個，v3.36 一次補回 112 集，其中 20 集是 v2.97、v3.02 手動併的時候掉的。）
  稿子跟畫面都從正式站那一頁來（`series/shoot.mjs` 開無頭 Chrome 讀 `main` 的字、截卡片；`series/facts.mjs` 照字產稿，不用 LLM 寫）；題目順序 `series/topics.mjs`（怪物照被幾張練功圖推薦、地圖照練功效率，出發點＝最近的城鎮，路線超過 8 段的跳過）；做過的從頻道說明欄 `utm_campaign=mob-<id>／go-<id>` 認，不另外存狀態；同一天重跑看 `made.json` 跳過傳好的時段。
  本機做一個題目：`node pipeline/video/series/make.mjs mob-210100 [--shorts-only] --out <資料夾>`；看明天會挑哪些：`node pipeline/video/daily.mjs --dry-run`。11/17 實測一天傳 10 支（電話驗證後）沒碰到上限。坑：Actions 用 `GITHUB_TOKEN` 開的 PR 不會自動跑「測試」，要手動合。
  v2.38：排程晚到隔天清晨也做當天（往回推 12 小時算日期），公開時間已過的直接公開；配音點數／額度用完（402、429）整班停下來，**一支都沒做出來就紅燈**（11/18、11/19 Inworld 點數用完卻顯示成功）。配音點數用完要到 Inworld 後台加值，加完 `gh workflow run daily-video.yml` 補跑。 v2.39（11/19 使用者「先換別的 AI 聲音」）：Inworld 回 402 就自動改用 Gemini（`gemini-3.8-flash-tts`、聲音 Puck，`pipeline/video/lib/voice.mjs`），同一次執行之後都用 Gemini、不會一支片兩種聲音；加值後下一次自動回到使用者的聲音。`TTS_PROVIDER=gemini` 可直接指定。公告片、每日影片都吃這條（Actions secret `GEMINI_API_KEY`）。 **v2.48 起備援改 GPT**（11/20 使用者嫌 Gemini 難聽、11/21 泰里片 Gemini 把「用台灣口音…只念內容」指令念進片裡）：402 改用 `gpt-4o-mini-tts` 聲音 shimmer、語速 1.15，口音放 `instructions` 不跟要念的字混；驗音聽到原文沒有的「口音／語氣／只念內容」就重念。`TTS_PROVIDER=gpt` 可直接指定，Actions secret `OPENAI_API_KEY`。同版公告片也做手機版／Beta／搶先體驗（`pick.mjs`）。 v2.49：手動重做公告片（`announce-video.yml` 帶 `bulletin_id` 只建 release 不上傳）驗過聲音後，用 `gh workflow run announce-video.yml -f upload_release=<id> -f hide=<舊片id,...>` 把同一份 release 公開上傳、舊片改私人（不刪）。 v2.40（11/19 使用者「紙娃娃捏好看的、多種一點；封面用這一集最重要的」）：片裡站的角色改用 `pipeline/video/cast`（30 套同系列點裝湊成整套、淺膚色、睜眼；`npm run video:cast` 抽候選、`CAST_KEEP=編號 npm run video:cast` 放進去，說明在 `src/lib/avatar/video-cast.gen.ts`；首頁輪播不動）。封面 `pipeline/video/lib/cover.mjs`：公告＝第一張官方圖、在哪打＝怪物圖、怎麼去＝目的地整張地圖畫面，左邊大標題、左下一個角色，無頭 Chrome 截 1280×720；做不出來才退回正片第 1.5 秒。 **v2.64**：地圖名有半形角括號（組隊訓練場<獎金地點>），YouTube 標題、說明都不收，刺菇菇 11/23～11/25 每班被退 `invalidDescription`、後面的題目全停（第一支有傳成就顯示成功，沒人發現）→ `youtubeText` 一律換全形；一支的標題／說明被退改換下一個題目、後面照做（傳片上限、額度、登入失效才整班停），有任何一支沒做成整班紅燈；`--dry-run`（Actions 的 dry_run）改成真的讀頁面寫稿、檢查標題跟說明合不合規，不配音不上傳。 **v2.69**：YouTube 上傳清單換頁會重疊、擠掉幾支（11/25 頻道 73 支只讀到 68 支），漏的題目被當沒做過而重做（藍寶、紅寶、地鐵一號線[地區03]、地鐵二號線[地區02]、森林迷宮V 各重做一次）→ `channelVideos` 不重複支數不到總數就換一頁幾支再讀補齊，另外把官網影片區 `src/lib/videos.ts` 已經有的題目也算做過。 **v3.42**：那五題各做了兩次，站上同一題出現兩支 → 只留後來正片＋短影音都有的那支（YouTube 上的片沒動）；`addToSite` 遇到站上已經有的題目不再列第二支，`videos.test.ts` 鎖「同一題只列一次」；「做過的題目」除了這台機器上的 `videos.ts` 也讀 dev 上的那份（`siteLists`）——排程跑的是 main，每日影片先合進 dev、release 才到 main，只看 main 那份擋不住最近幾天的。 **v2.65**：「怎麼去」先用 `graph.json` 算段數、只留 2～8 段的（11/25 前 6 個候選全是 15～21 段，兩個時段都空），候選不再只拿前 6 個；時段空著、官網 PR 沒開成也紅燈；同一個時段做片失敗 6 個就放棄。同一晚會跑兩班（Cloudflare 21:30＋GitHub 備援晚幾小時），第二班從頻道每支片的 `status.publishAt`／公開日＋題目種類＋有沒有正片認出那天哪些時段已經有片、只補缺的，都有了就綠燈收工；影片區分支接著加、不再 `push -f`，PR 已經開著就只補說明（11/23、11/24 第一班的 4 筆被第二班蓋掉）。

## 野王計時

`/plan/boss`（v1.86 起從查資料的「排行與規劃」進去，導覽列沒有這顆）：打死野王就按一下，算每個頻道下一次大概什麼時候出，快出了排前面；可以開房間跟隊友一起記。設計：`docs/superpowers/specs/2026-10-29-boss-timer-design.md`。

- **重生時間的來源**：台服玩家實測（波波攻略島統計等），整理在 `docs/research/2026-10-29-boss-timer.md`。
  **不用客戶端的 mobTime**：客戶端蘑菇王寫 1800 秒，玩家實測是 45～60 分，照客戶端算會差很多。
- **隊友房間**：6 碼房號、24 小時有效；存在 Neon 的 `boss_rooms`、`boss_events`、`boss_presence`、`boss_intervals` 四張表。
  沒設 `DATABASE_URL`（本機、預覽）時房間功能不出現，個人模式（記在自己瀏覽器）照用。
  同一個位址 10 分鐘最多開 5 間房間（`ROOM_CREATES_PER_10MIN`，`boss_rooms.ip_hash`），超過回 429；記事件跟回報間隔合計一分鐘 30 次。
- **提醒**：最短重生前 3 分鐘響一次；響過的記在 `localStorage` 的 `ms-boss:fired`（只留紀錄還在的），重新整理不會再響。
- **導覽列**（v1.86）：手機只放 我的路線、攻略、地圖導航、查資料；電腦版另有算傷害、練功測速、楓幣匯率、未來視。攻略（`/guides` 攻略專區）在 /guide、/guides/*、/jobs、/event 都亮；「帶我去」只在導覽列跟 /go 頁標題改叫地圖導航，卡片上的「帶我去」按鈕照舊；野王計時收進查資料。量放不放得下：`scripts/verify/nav-fit.mjs`。
- **回收間隔**：把大家回報的「打死到下次出現」間隔收回來修正預估，只收 10 分～6 小時的值，同一隻王 20 筆以上才顯示，兩台伺服器合算。
  `GET /api/boss/intervals` 回 `Cache-Control: public, s-maxage=600, stale-while-revalidate=3600`（出錯不快取）。
- **第一屏的「各野王重生時間」表**（v1.90）：GA 看到 ChatGPT 帶進來的人平均 2 秒就走，第一屏直接給答案。
  表在 `src/app/plan/boss/RespawnTable.tsx`（伺服器元件，不跑 JavaScript 也讀得到），由 `page.tsx` 傳進 `BossTimer` 放在標題下面，計時器行為不變。
  文字都從 `src/lib/boss/respawn-table.ts` 來（只讀 `data/boss/respawn.json`；`statsUntil` 是統計截止日）：卡片上那行、表格、頁面 description 開頭那句、`/llms.txt` 的「野王重生時間」段共用。
  只有 1 筆實測的寫「實測只有 N 筆」、一筆都沒有寫「還沒有台服實測」，不寫分鐘。更新實測數字只改 `respawn.json`，測試會檢查表上的數字跟檔案一致。

## 廣告（v1.77）

11/06 拍板手動版位：只放單筆資料頁（`SeoPage` 最底下）跟攻略文（中段＋最底下），工具頁不放，AdSense 後台不開自動廣告。

- **程式**：`src/lib/ads.ts`、`src/components/AdSlot.tsx`。沒有編號什麼都不畫，有編號第一格就留固定高度（手機 280、電腦 250）。
- **接上去的順序**：① 已完成（v1.87）：發布商編號 `ca-pub-6594936757296433` 寫在 `PUBLISHER_ID`（全站多一個驗證用的 meta），`public/ads.txt` 跟它一致，11/09 把 maplehelper.tw 加進 AdSense 送審 ② 審核過、開好版位，填 `AD_UNITS` ③ 跑 `page-cls.mjs --all` 量有廣告時的跳動。
- **只有 maplehelper.tw 真的載廣告**：測試機看得到框，看不到廣告，驗收不會灌假曝光。不要點自己的廣告。
- **本機看框**：`.env.local` 寫 `NEXT_PUBLIC_AD_UNIT_DETAIL`、`NEXT_PUBLIC_AD_UNIT_ARTICLE`，隨便填；`NEXT_PUBLIC_ADSENSE_CLIENT=` 填空字串會整個關掉。

## 技術

Next.js 16（App Router，全站靜態）、React 19、Tailwind CSS 4、TypeScript。
資料是編譯期產生的靜態 JSON，用到才載；攻略每個職業一檔，首頁只載自己職業的那份。

```bash
npm test   # 管線測試（node:test）＋ 路線規劃邏輯測試（vitest）
```

**沒有 `npm run lint`（v3.42 拿掉）**：原本是 `next lint`，Next 16 已經把這個指令拿掉，跑了只會回「Invalid project directory provided」，repo 也一直沒有 eslint 設定。
改用 eslint CLI 要裝 `eslint-config-next`，它要求 TypeScript `<6.1.0`，這個專案用 TypeScript 7，裝不起來（`npm install -D eslint eslint-config-next` 回 ERESOLVE）；硬裝也保證不了解析得對，還會叫我們改一批既有寫法。
所以先拿掉壞的指令，不留一個跑不動的。型別跟語法照舊由 `next build` 把關（PR 的「測試 / 建置」會跑），只想快速檢查型別跑 `npx tsc --noEmit -p .`。`eslint-config-next` 支援 TypeScript 7 之後再接回來。
程式裡的 `eslint-disable` 註解先留著，接回來時用得到。

**套件安全通報（v3.42）**：`npm audit --omit=dev`（會跟著網站出去的套件）要是 0。`next` 升到 16.5.3 之後是 0。
開發用的還剩 `wrangler` 帶的 `ws`（只有本機 `wrangler dev` 會用到，不進網站）：要升 `wrangler` 到 4.177 以上才會消，`wrangler` 是故意鎖版本的部署工具，要升另外開一版驗部署。

開 PR（進 `dev` 或 `main`）和合進 `dev` 之後，GitHub Actions 會自動跑 `npm test`、`next build`，再在同一台機器上開站、
用無頭 Chrome 量換頁第一格（`scripts/verify/check-first-frame.mjs`，`.github/workflows/test.yml`），
結果在 PR 頁面下面的檢查「測試 / 單元測試」「測試 / 建置」「測試 / 第一格」，紅燈點進去看是哪一步；第一格沒過時截圖跟紀錄在
那次執行的 artifact。資料自動更新開的 PR 不會觸發（那條自己有跑檢查）。

### IndexNow：正式機部署完通知 Bing（v1.90）

ChatGPT 查網路主要靠 Bing；IndexNow 讓 Bing（跟 Yandex 等）不用等自己來爬，部署完就知道有哪些網址。

- **金鑰**：`scripts/indexnow-key.mjs` 的 `INDEXNOW_KEY`，檔案 `public/<金鑰>.txt`（內容只有金鑰、不換行；換金鑰兩個一起改，`pipeline/lib/indexnow.test.mjs` 會擋）。金鑰本來就是公開的。
- **腳本**：`scripts/indexnow.mjs`（檔頭有用法）。讀正式機 `https://maplehelper.tw/sitemap.xml`，只留 `https://maplehelper.tw` 的網址，一批最多 10,000 筆 POST 到 `https://api.indexnow.org/indexnow`。
  - `node scripts/indexnow.mjs --dry-run`：只印筆數、批數、正式機金鑰檔狀態，不送（11/09 正式機 3,635 筆、1 批）。`--sitemap out/sitemap.xml` 改讀本機建置產出。
  - 真送之前一定先確認金鑰檔回 200 而且內容對（還沒上正式機時送出會被拒 403），不對就失敗、不送。
- **自動跑**：`.github/workflows/indexnow.yml`（workflow「IndexNow 通知」），main 有新 commit 時觸發，用 `--wait-deploy <sha>`：
  等那顆 commit 的 check-run「Workers Builds: maplehelper」成功（正式機部署完，最多等 25 分鐘；失敗、取消就不送），再等金鑰檔、送出。
  權限只有 `contents: read`、`checks: read`。dev（測試機）不觸發，測試機不送。
  資料自動更新用 github.token 推進 main 的 commit 不會觸發（GitHub 的限制），等下一次合併一起送，或到 Actions 頁面按 Run workflow（分支 main）。
  **workflow 檔要上 main 之後才會跑**，第一次跑的那次就是金鑰檔第一次上正式機（等部署那步會等它）。

### 搜尋引擎跟 AI 看得到的東西（v1.21）

- **單筆靜態頁**：`/db/monsters/<id>`、`/db/quests/<id>`、`/db/skills/<id>`、`/jobs/<職業>`，建置時從 `public/data` 讀（`src/lib/static-data.ts`）
  先畫好，不跑 JavaScript 也讀得到。開頭那段話在 `src/lib/seo.ts`，只用資料裡有的欄位組句子。查資料清單、卡片照舊用 `?id=`。
- **固定頁清單**：`src/lib/site-pages.ts`，`sitemap.xml` 跟 `/llms.txt`（給 AI 讀的網站說明）共用；**新增頁面要加在這裡**。
- **RSS 訂閱檔**（v2.23）：`/feed.xml`（`src/app/feed.xml/route.ts`＋`src/lib/feed.ts`），自動列職業攻略文、一般攻略文、改版整理，新的在前、最多 50 篇、有主圖帶 `media:content`。Google App 的「追蹤」網站靠它把新文章推到追蹤者的 Google 探索；`layout.tsx` 的 `<head>` 有 `<link rel="alternate">` 讓每一頁都找得到。
- **傷害計算機的問答**（v2.55）：`src/app/plan/damage/DamageFaq.tsx`，伺服器就畫好，放在計算機下面、`Suspense` 外面。計算機要等程式，伺服器正文本來只有 41 字。`Shell` 的 `min-h-dvh` 不能拿掉（讀取中很短，問答會先在畫面裡再被推走）。
- **robots**：明列 AI 爬蟲（GPTBot、ClaudeBot、PerplexityBot…）允許，`/api/` 不給爬（只開 `/api/avatar/share`，紙娃娃分享連結要給爬蟲讀 og 標籤；爬蟲取最長規則，那頁自己回 `x-robots-tag: noindex`）。
- **結構化資料**：全站 WebSite 放 `<body>`（`<head>` 的 script 會被 `scroll-behavior.test.ts` 當程式跑），單筆頁另有麵包屑跟 WebPage。
- 查資料四頁讀取時伺服器先畫標題（`DbFallback`，標題字在 `src/lib/db-heads.ts`）。
- 圖檔網址在 `src/lib/asset-paths.ts`：`data.ts` 是 `"use client"`，伺服器頁不能呼叫它的函式。
- 站內入口（v1.24）：怪物、任務、技能卡片最底下「開成單獨一頁（方便分享）」（`DetailCard` 的 `pageHref`，沒名字的怪不給）；`/guide` 出處上面列 29 個 `/jobs/<職業>`（`page.tsx` 從攻略檔讀職業傳進去）。道具沒有單獨頁。

- 正式網域（v1.28）：`https://maplehelper.tw`（Vercel 買的、DNS 在 Vercel；`www` 在 Vercel 專案設定 308 轉主網域）。`SITE_URL` 在 `src/lib/seo.ts`；舊正式機 `maplestory-tool-three.vercel.app` 由 `next.config.mjs` 的 `redirects` 整站 301 過去（只認那個 host，測試機、分支預覽不轉）。
- 全站標題（v1.42，拍板 A）：模板 `%s｜楓之谷經典版｜楓谷幫手`（`TITLE_TEMPLATE`，`src/lib/seo.ts`），各頁自己的標題不要再寫經典版。
- Google Search Console：網域資源 `sc-domain:maplehelper.tw`，驗證用的 TXT 記錄在 Vercel DNS（刪了驗證會掉）；網站地圖提交 `https://maplehelper.tw/sitemap.xml`。

### 職業×等級攻略文（`/guides/<英文職業>-<起>-<迄>`，v1.43，v1.49 換網址）

一篇講一個職業一段等級去哪練、幾下打死、幾等不 MISS。規格在 `docs/superpowers/specs/2026-11-04-job-articles-design.md`。

- **網址（v1.49）**：`/guides/priest-31-50`，英文職業名在 `src/lib/job-article.ts` 的 `JOB_SLUGS`（站上 29 職加 232，不重複，測試有驗）；路由 `src/app/guides/[slug]/page.tsx`。`/jobs/<職業>` 職業頁網址不動。舊網址沒上過正式機，不做轉址。
- **範圍**：一轉 10～30；二轉 31～50、51～70；三轉 71～90、91～120（`articleRanges`）。不做每 10 等一篇。v1.86（11/09 使用者照推薦）推翻「不開總表、不進導覽列」：導覽列「攻略」進 `/guides` 攻略專區，列活動攻略、1–30 懶人包、組隊圖解、全部分等級攻略文（清單元件 `ArticleList` 跟 /guide 共用），麵包屑頭都改「攻略」連專區。
- **門檻**：這個範圍至少 2 張不同地圖、來源不是舊版、地圖不是 null 的練功段；三轉把接它的二轉攻略也算（`articleEligible`，寫這段時 53 個範圍過 35 個，資料更新會變）。沒過的不要寫。
- **檔案**：文字放 `src/data/job-articles/<職業>-<起>-<迄>.json`，沒有檔案就沒有頁面；職業頁「分等級攻略」、首頁主推卡下面「你這段等級的攻略」（v1.85，存過角色才有，`articleFor`）、`/guide` 的「各職業攻略」清單（頁頂一行跳過去）、`sitemap.xml`、`/llms.txt` 都照這個資料夾自動列（`staticArticleEntries`）。`/guides` 是攻略專區（v1.86，`src/app/guides/page.tsx`，給 Google 收，清單同樣照這個資料夾）。**`next build` 的 Cloudflare 靜態輸出要求至少一篇**：資料夾全空時 `/guides/[slug]` 會報 missing `generateStaticParams`。
- **數字不寫死**：表用傷害計算機同一套算（`buildCalcTable`，`src/lib/job-article.ts`：預設角色換上文章 `gear` 的武器、`statCap` 的配點，招式照那把重挑，`gear` 可寫 `skill` 指定；僧侶 31～70 例外固定群體治癒、只列不死系、範圍 3 隻；王級怪不列）。文字要引用數字用代號 `{{hits:怪物id}}`（幾下打死；僧侶是範圍 3 隻那一欄）、`{{hitsOne:怪物id}}`（僧侶打 1 隻那一欄，表上排在同一級的範圍欄後面，等級才由低到高）、`{{hitLv:怪物id}}`（幾等不 MISS，範圍內打不中會換成「超過 N」，後面寫「等」）、`{{def:怪物id}}`（防禦），資料更新就跟著變。
- **指定等級的下數（v1.44）**：`{{hits:怪物id@等級#武器id}}`、`{{hitsOne:怪物id@等級#武器id}}`，用那一級的預設角色、預設技能等級、**文字寫的那把武器**算；一定要寫 `#武器id`，等級拿不到或點數不夠穿就報錯。等級要在文章範圍內，怪不用在表上；僧侶打不是不死系算不出來，會報錯。
- **平均下數（v1.50）**：`{{hits}}` 跟計算機畫面一樣，是平均傷害**無條件進位**（1.45 跟 1.15 都寫 2），不能拿來比。要比誰快誰慢用這四個，都一定要寫 `@等級#武器id`、都進 `assumes.pinned`（存畫面上的值）：`{{avg:怪物id@等級#武器id}}` 平均幾下（一位小數，`1.5`，後面寫「下」）、`{{oneShot:…}}` 一下打死機率（整數含 %，`78%`；沒到必死不會寫 100%，有機會不會寫 0%）、`{{killTime:…}}` 打死一隻平均秒數（含出手時間，兩位小數，`0.81`，後面寫「秒」）、`{{xp10:…}}` 不停手不找怪 10 分鐘的經驗上限（`約 3.1 萬`、`約 8,600`）。群體治癒沒寫隻數照表的 3 隻，打 1 隻寫 `{{avg:怪物id@等級#武器id*1}}`（`*1`～`*5`，別的技能寫了會報錯；`xp10` 範圍內每隻都算，跟計算機同一條）。算法 `killStats`（`src/lib/damage.ts`），不用亂數；傷害範圍、爆擊率、一次幾下、出手時間都是 `computeGroup` 算的，每下在範圍裡均勻、每下各擲一次爆擊，**全部打中、MISS 不算**（命中不到門檻的 `article:show` 會列）。測試 `src/lib/__tests__/job-article-avg.test.ts` 用 Monte Carlo 對照，差 2% 內。`article:show` 最後一段印表上每隻怪四個代號的寫法跟值，照抄改等級、武器。
- **表印平均（v1.50）**：計算表「幾下打死」印該級平均下數一位小數（僧侶兩欄都是，`row.avg`、`row.avgOne`），假設行多一句「平均值；計算機畫面會進位成整數」。`row.hits`、`row.hitsOne` 還在，給 `assumes` 跟 `{{hits}}` 用。計算機本身不動。
- **比較句防呆（v1.50，`hitComparisonProblems`）**：同一句（以「。」切）有比較字眼（贏、輸、一樣、打平、差、少、多、快、慢、省、才值得、追平、不虧、比；「至少」「大多」「比較」這種拿掉）又有 2 個以上 `{{hits`、`{{hitsOne`，或寫死的「3 下」「兩下」「一下死」「少一下」就擋；有「贏、輸、一樣、打平、差不多、省、才值得、追平、不虧、比」時 1 個代號也擋（「跟那把一樣 `{{hits}}` 下」是查核抓到最多的句型）。「看一下」「第二下」「2～3 下」「差一下」不算。改用 `{{avg}}` 或 `{{killTime}}`。
- **其他資料代號（v1.44）**：`{{acc:等級#武器id}}` 命中、`{{exp:怪物id}}` 每隻經驗、`{{spawn:怪物id@地圖id}}` 那張圖刷幾隻、`{{weapon:武器id}}` 武器名、`{{req:武器id:DEX}}` 能力需求、`{{price:武器id}}` 店價（25 萬、37.5 萬）、`{{spd:武器id}}` 出手速度、`{{map:地圖id}}` 圖名。**內文（來源標題以外）打字的完整圖名、武器名直接擋**，因為只有走代號才查得到關掉、拿掉；`{{map:}}` 提到的圖也要開放。遊戲資料（`game`）的句子寫「N 隻」要用 `spawn`。
- **文字的值一變就算壞（v1.44）**：`assumes.pinned` 是文字用到的資料代號的值（`article:show` 自動算，取代舊的 `hitsAt`），`assumes.relies` 是理由靠的值、手列 key（例：`spd:1332012`、`exp:3230100`，值由 `article:show` 填）。含「經驗」又在比較的句子，提到的怪會自動補 `exp:`。不看先後，一變這篇就下架。寫法：在檔案寫 `"assumes": {"relies": {"spd:1332012": null}}`，跑 `article:show`，整包貼回。
- **配點上限（v1.44，v1.52 表也套）**：文章寫 `"statCap": {"DEX": 60}`（刺客、俠盜敏捷停 60），表、代號（`{{hits:…@等級#武器id}}`、`{{avg}}`、`{{xp10}}` 這些）、表下的計算機連結（帶 `str`、`dex`、`int`、`luk`）都照這個點法算，多的點數回主屬性，所以文字不用再解釋「表是誰的數字」。
- **每級拿哪把（v1.52）**：文章必寫 `"gear": [{"from": 31, "to": 35, "weapon": 1472004}, {"from": 36, "to": 50, "weapon": 1332012}]`，要連續蓋滿整段，寫的是文字主推的那把。表印範圍裡 3 個等級（`tableLevels`：31～50 是 35、40、45，`row.avgs` 跟 `table.columns` 對齊），每欄照 `gear` 跟 `statCap` 算、招式照那把重挑，幾等不 MISS 也照每一級自己的武器算；表上方寫拿哪把放哪招（`tableGearLine`）。拿不到、那一級穿不上、精準技能沒點到，防呆擋；表算的每一把結論都要講到（`job-article-gear.test.ts` 擋）。取代 v1.44 的 `weaponTypes`：那個照預設排序挑武器，常挑到文章沒推薦的那把，讀者對不上。
- **招式與招式等級（v1.67）**：`gear` 可再寫 `skill`、`skillLevel`（文章配點跟站上預設不同時，例如龍騎士 81～90 算滿級龍咆哮）；`{{avg:怪@等級#武器*3}}` 的 `*N` 指定打幾隻，有寫就不套 `gear` 的招式。
- **「帶我去」要走得到（v1.67）**：結論的 `go`、步驟的 `map` 都要 `/go` 算得出路線（測試「結論按鈕、步驟卡帶去的圖都走得到」）。組隊任務裡面的圖走不到：步驟寫 `"go": 103000000` 帶去入口，只能填 `PQ_ENTRANCES`（月妙、超綠、女神，測試會跟 `guides/common.json` 對）。結論的 `go` 填入口不用這張圖在練功段。
- **職業名含武器名、資料過時（v1.67）**：名稱防呆不把職業名裡的字當武器（「神槍手」不算提到槍）。研究檔 `notOpenYet` 寫的圖要是其實已開放，防呆照開放清單放行，先查資料不要改文章閃掉。
- **結論（v1.44）**：`answer` 每條可多寫 `from`、`to`（這條講哪幾級）、`go`（地圖 id，畫面多一個「帶我去 XX」，連結跟步驟卡同一種，地圖要存在且已開放）。第一條要從範圍開頭講起、所有條合起來涵蓋每一級、寫了 `from`、`to` 的文字裡要看得到（`31～35`，同一級寫 `50 等`）、每條 70 字內（`ANSWER_MAX`，換完代號算）。`go` 要在這個職業攻略的練功段（同系列算，攻略寫螞蟻洞Ⅰ，文章可以帶去螞蟻洞Ⅲ），還要是同段的主推步驟；不是主推的條目標 `alt: true`，畫面寫「備案：」。主推步驟要涵蓋整段（只有備案的等級擋，訊息列出缺哪幾級），步驟的怪要真的刷在那張圖。僧侶 31～70 主推只准不死系，結論跟步驟都查。所有文章都走這套，沒有待改名單。
- **連到計算機（v1.44）**：表下「開計算機改成自己的數值」是 `/plan/damage?job=&level=&weapon=&skill=&targets=`（`articleDamageHref`、`damageLinkHref`、`parseDamageLink`、`applyDamageLink`），帶表上那把武器、那招、僧侶的範圍隻數，打開跟表一模一樣，玩家再自己改。計算機用 `useSearchParams` 讀（包在 `<Suspense>`），站內點連結、按導覽列回 `/plan/damage` 都會跟著網址走；只讀不存，使用者存的角色不變。驗收 `scripts/verify/article-calc-link.mjs`。
- **「幾等不 MISS」**：每一級照文章 `gear` 那把算，從那一級到範圍結束每一級都必中才算。這是必中線，不是打不打得到：寫「超過 N 等」是到 N 等還會有 MISS。
- **怪名走代號**：`{{mob:完整怪名}}`，玩家講一整個家族用 `{{mobs:獨角獅}}`（要有怪的名字含這幾個字）。查不到就擋；直接打字的怪名、3 個字以上的部分怪名也擋（地圖名裡的不算）。資料裡完全沒有的字機器看不到，所以尚未開放地區的怪不寫名字，寫地區。
- **文字的前提（`assumes`）**：文字裡寫死的東西（拿哪把武器、幾級技能、哪幾隻打不中、誰比誰快）靠這包比對。內容是 `article:table` 印的 `assumes`，整包貼進文章檔。武器、彈藥、技能、命中不一樣，或幾下打死、幾等不 MISS 的先後變了，這篇就算壞；數字小動、先後沒變放行（代號會跟著變）。
- **資料更新打壞文章**：只拿掉那一篇（頁面、職業頁連結、網站地圖都不列，`staticJobArticleCheck`），其他照常更新；`data-refresh.yml` 的全套測試不跑 `job-article.test.ts`，另外跑 `npm run article:check`，有壞的開一張 issue「攻略文跟新資料對不上」。開發時 `job-article.test.ts` 照紅。只拿得掉不是全部：Cloudflare 靜態輸出至少要留一篇（見上）。
- **來源等級每一條都要標**：`tw` 台服回報、`community` 社群整理、`legacy` 舊版路線、`calc` 站上計算、`game` 遊戲資料（客戶端數值、技能說明；**店價、商店地點是舊版資料，標 `legacy` 或寫「舊版店價」，不算遊戲資料**）、`official` 官方公告。步驟可以用前五種（v1.49 起可標 `calc`、`game`，不能標 `official`）。標籤照實際來源標：主推是站上算的就標 `calc`，不要因為路線舊就寫舊版路線。
- **命中的算法**：法師魔法命中＝智力÷10＋幸運÷10；物理＝敏捷×0.8＋幸運×0.5＋命中被動（`characterAccuracy`），都是舊版玩家整理、裝備上的命中不算，畫面照實寫。
- **加一篇**：
  1. `npm run --silent article:table -- 230 31 50` 看計算表、假設、這個範圍的攻略列、能用的出處（`scripts/job-article-table.mjs`，看 `eligible` 是不是 true）。
  2. 照格式寫檔（型別是 `JobArticle`）：`title`（不寫經典版，模板會補；23 字內，後面的「楓之谷經典版」才不會被搜尋結果截掉）、`description`（150 字內）、`published`、`updated`（YYYY-MM-DD）、`persona`（`name`、`line`）、`heroAlt`（主圖替代文字）、`answer`（2～4 條，每條標來源等級）、`intro`、`steps`（`from`、`to`、`kind`、`map`、`mobs`、`title`、`text`、`tag`，不是主推標 `alt: true`）、`sections`（`heading`＋`paragraphs`／`items`，每條 `text`、`tag`；講該解哪些任務的段落標 `topic: "quests"`、講技能點怎麼點的標 `topic: "skills"`，每篇兩種都要有，手機上這兩種不收合、必解排前面，結論框有連結直接跳過去，其他段落只剩標題）、`sources`（`label`、`url`）、`assumes`（`article:table` 印的整包貼上）。
  3. `npm run article:show 110 31 50` 看換完代號的完整文字、表、假設、該貼的 `assumes`、防呆結果（`scripts/job-article-show.mjs`）。寫了 `gear` 時 `article:table` 也會照它算。
  4. `npx vitest run src/lib/__tests__/job-article.test.ts`：掃資料夾全部真檔跑 `validateArticle`。擋的東西：地圖要有中文名、怪要在資料裡、地圖要在這個職業的攻略練功段、尚未開放的圖、出處要在攻略來源或官方 `beanfun.com`、範圍要過門檻、標題不寫經典版、標題 23 字內、emoji、內文（來源網址不算）寫真實品牌或「私服」（`BANNED_WORDS`，對外寫「參考舊版資料」）、日期是未來、代號換不掉、怪名查不到或直接打字、每條要標來源等級、`assumes` 對不上、僧侶 31～70 主推要有不死系。
- **Google Discover 規格（v1.49）**：目標是被 Discover 收錄（大圖預覽、圖寬至少 1200、16:9、不要 logo 或字多的圖、og:image／schema 指定圖）。
  - 全站 `SITE_ROBOTS`（`seo.ts`）輸出 `max-image-preview:large`。
  - 每篇 `og:image`、`twitter:image` 用 `hero.jpg` 絕對網址（`articleHeroPath`），`twitter:card` 是 `summary_large_image`，`og:type` 是 `article`，帶 `article:published_time`、`article:modified_time`。主圖還沒進清單時退回全站 `/og.jpg`，不指到不存在的檔案。
  - Article JSON-LD（`articleLd`，`seo.ts`）：作者、發布者都是 Organization「楓谷幫手」＋`SITE_URL`，**虛構寫手不准填進去**。跟其他 JSON-LD 一樣由 `SeoPage` 放在 body，不放 head。
  - 文章日期只讀 `published`、`updated`（YYYY-MM-DD，必填，不能是未來）：畫面、og、JSON-LD、`sitemap.xml` 的 lastmod 都是，不用 `staticModified`；og、JSON-LD 加台灣時區（`taiwanDateTime`，`T00:00:00+08:00`），不然搜尋引擎照自己時區讀可能差一天。真的改了文字才動 `updated`。`published` 手寫，晚幾天才上正式機要改成實際上線日。`sitemap.xml` 該篇有主圖才列 `images`。資料版本那句放在計算表那段（「依遊戲資料 X 計算。」），不帶日期。
- **寫手與聲明（v1.49，使用者拍板）**：文章必填 `persona: { name, line }`，`name` 是個性當名字（毒舌奶媽），`line` 是一句自介。寫手是虛構角色。署名區塊在標題、主圖下、結論框上（`Byline`，`JobArticleView.tsx`），內容：站名、發布／更新日期；「本篇寫手：<name>」＋ `line` ＋小頭像；聲明兩句照寫，不准改字：「寫手是站上虛構的角色，數字和來源都查得到。」「文章由 AI 協助整理，計算數字由站上算出，玩家回報都有標明。主圖和路線卡背景由 AI 繪製。」手機 390 寬的第一屏要看得到結論框開頭。
- **放圖（v1.49，版面 B1：頂部大圖；路線卡右側小圖）**：
  - 檔案放 `public/assets/guides/<slug>/`：`hero.webp`（寬至少 1200、16:9）、`hero.jpg`（同一張，給 og）、`author.webp`（小頭像，顯示 24px）、`<地圖id>.webp`（路線卡圖）。
  - 清單 `src/data/job-articles/images.gen.json`，形狀 `{ "<slug>": { hero:{w,h}, author:{w,h}, steps:{ "<地圖id>":{w,h} } } }`，由圖片腳本產生；頁面只畫清單裡有的圖（不用 onerror 藏圖，`staticArticleImages`、`articleImages`）。這個檔不是文章，`parseArticleFile` 會跳過。
  - 主圖在 H1 之後，手機整欄寬，電腦版（`md` 起）跟署名並排佔 6 成（整欄的話 1280 寬圖就 597 高，筆電第一屏看不到結論框）；`aspect-video`、`fetchPriority="high"`、不 lazy，替代文字是文章的 `heroAlt`（必填，要寫主推步驟的圖跟那一步的怪，`{{map:}}`、`{{mob:}}`，防呆有查）。
  - 路線卡圖：文字右側 `float-right`、寬 42%（手機也一樣，文字繞圖；電腦版 28%，不然圖比字高一大截）、圓角、lazy、帶尺寸，同一張圖連寫兩步只放第一步（獵人），替代文字程式組「<職業>在<地圖名>打<第一隻怪>」（`stepImageAlt`）；`image-rendering: pixelated`。**來源要是真的像素圖（格子粗的原始像素）**：11/04 用同一張地圖在顯示寬 137px、3 倍螢幕比過，來源 160、240、480、1024 寬（都是 160 格放大）加 `pixelated` 都清楚，拿掉就糊；細緻的 1024 寬圖加 `pixelated` 細線會碎（藤蔓變一點一點），這種圖不適合放這格。
  - **產圖腳本 `npm run article:images`（`scripts/job-article-images.mjs`，用法在檔頭）**：讀文章 `steps`，每張圖（含備案）一張路線卡，真地圖＋真怪＋紙娃娃角色，地圖透明處墊 AI 背景，400×225 原始像素不放大（頁面 pixelated 顯示，畫面跟檔案先放大一樣，19 張從 2.5MB 變 0.5MB）；主圖是把合成底稿丟 AI 重繪（1536×864）；小頭像 96×96 素底。可重跑：主圖原檔在 `data/cache/guide-images/`（gitignore），`public/` 已有就不重畫，要重畫用 `--regen-hero --ai`（一定真的打 AI，不看快取；沒加 `--ai` 列出來停下，舊圖不動）；背景存 `data/guide-backdrops/`（進版控，地圖透明處墊這張）。缺 AI 圖又沒加 `--ai` 會列出來停下，不會偷花錢。
  - 站位用地圖 JSON 的真落腳線（maplestory.io GMS/83 的 `footholds`，render 的位移用落腳線校正），所以不會飄空或站進牆；挑到不好看的地方用腳本 `ARTICLES` 的 `cards` 指定平台。角色用 `renderMode=4`（腳在圖正中間），`flipX` 在這個模式不可靠，腳本自己翻。
  - 新文章要在腳本加：寫手外觀 `PERSONAS`（鍵是 `persona.name`）、武器與主圖構圖 `ARTICLES`（武器要是文章寫到的）、新地圖的背景主題 `BACKDROP_OF`、新怪的外觀 `HERO_MOB_LOOK`。腳本會查項目在 `avatar.json`、每件拿掉要真的少東西（maplestory.io 缺圖只會默默不畫）。跑完每張都要用眼睛看。
  - 防呆 `src/lib/__tests__/job-article-images.test.ts`（`articleImageProblems`）：每篇的主圖、小頭像、每個非備案步驟的圖都要在清單裡，清單列的檔案要真的在，主圖寬至少 1200、比例 16:9；真檔尺寸要跟清單一樣、大小不超過上限（`hero` 300KB、路線卡 200KB），手動換圖沒更新清單也擋得到。缺圖不會讓文章下架，只擋合併。
  - 快取（`cache-headers.mjs`）：`/assets/` 是一年 immutable，但 `/assets/guides/` 檔名固定、重畫就蓋掉原檔，不能放一年；換圖不用改檔名。
    v3.37 起不再每次回伺服器確認：10 分鐘內直接用，之後一天內先畫手上那張、背景去問（`max-age=600, stale-while-revalidate=86400`）。
    **換圖後自己驗收要強制重新整理**（或開無痕），不然 10 分鐘內會看到舊圖。
- **伺服器頁的坑**：`src/lib/job-article.ts`、`static-data.ts` 一路 import 不能碰 `"use client"` 的模組，伺服器拿到的是假值（`LEVEL_CAP` 曾經從 `profile.ts` 來，會算成 NaN，所以搬到 `jobs.ts`），測試有掃。

### 攻略專區、一般攻略文（v1.88，11/09 使用者選 A 雜誌式）

- **`/guides` 雜誌式列表**（`src/app/guides/GuidesHub.tsx`）：最新一篇大圖在最上面，下面圖上字下的卡片（手機一欄、電腦三欄），分類（`GUIDE_CATEGORIES`：職業攻略、轉職、組隊任務、新手入門、活動，沒有文章的分類不出按鈕）跟標籤（`GUIDE_TAG_FILTERS`）可以篩，兩個都要對上。最下面照舊「依職業看」（`ArticleList`）。
- **卡片來源** `staticGuideCards()`（`src/lib/static-data.ts`），三種合在一起照日期新到舊：職業×等級攻略文（`jobArticleCard`，標籤：職業群、職業、幾轉、等級段）、一般攻略文（下面）、站上本來就有的攻略頁（`src/lib/guide-pages.ts` 的 `GUIDE_PAGES`：萬聖節、1–30 懶人包、月妙、超綠）。**要加新類型**：一般文章丟 .md；新頁面加進 `GUIDE_PAGES`；新分類加進 `GUIDE_CATEGORIES`。篩選程式（`guide-catalog.ts`）只放瀏覽器要的，`GUIDE_PAGES` 會拉進活動跟懶人包資料，只在伺服器讀。
- **一般攻略文**：`src/content/guides/<slug>.md` → `/guides/<slug>`（跟職業攻略文同一個路由，`[slug]/page.tsx` 先找 .md 再找職業文），sitemap、llms.txt 自動列。開頭 `---` 設定區：`title`、`description`、`category`、`tags`（逗號分）、`published`、`updated`（YYYY-MM-DD）、`heroAlt`。**活動文（v3.40）再寫 `eventStart`、`eventEnd`**（YYYY-MM-DD，台灣時間；`eventEnd` 是最後一天，攻略寫「到 1/7 23:59」就填 `2027-01-07`；日期照內文或官方公告，查不到就不寫）：卡片上那行寫狀態＋活動期間（「進行中 1/1～1/7」「已結束 12/17～12/30」，還有「還沒開始」「今天最後一天」；v3.45 起不寫文章日期，活動結束後補內容不會讓卡片看起來還在辦）、`/guides` 把進行中的活動排最前、萬聖節頁結束後導去進行中的活動，都照這兩個欄位，時間到了畫面自己換。另外寫 `eventName`（短名）＋`eventHint`（一句這篇幫你解決什麼，兩個要一起寫）的，活動期間會出現在首頁入口清單最上面（最多 2 個、快結束的排前，沒有進行中的就不出現；那一列寫「到 1/7」）。規則在 `src/lib/guide-events.ts`，分類是「活動」的文章沒寫日期、`RELATED_RULES` 的 `until` 跟活動結束對不上，`guide-events.test.ts` 會紅。只認 `##`／`###`、段落、清單、表格、`>` 引言框、`![圖](路徑)`、`---`、`**粗體**`、`[連結](網址)`；`<!-- 註解 -->` 不上頁面；第一行 `#` 大標拿掉（頁面自己畫）。主圖放 `public/assets/guides/<slug>/hero.webp`＋`hero.jpg`（1536×864）。
- **資料來源標籤**（v2.28）：一般攻略文行內寫 `{{src:game}}`／`{{src:calc}}`／`{{src:legacy}}` 畫成「遊戲資料」「站上計算」「參考舊版資料」（顏色跟職業攻略文同一套）。文章連 `/db/` 單獨頁（道具、任務、怪物、NPC、地圖、技能）的都要真的有那頁，測試擋。
- **程式產表格的攻略文**（v2.28，系列任務 `quest-line-<第一個任務 id>`、地區懶人包 `quests-<maple-island|victoria|el-nath>`、職業配點 `skill-build-<二轉英文>`）：表格在 md 的 `<!-- gen:<key> -->`～`<!-- /gen -->` 之間，由 `src/lib/guide-gen/` 從 public/data 產；外面是人寫的字。`npm run guide:gen` 全部重產（資料更新後跑；沒重產 `guide-gen.test.ts` 會紅），`npm run guide:gen -- new quest-line 3053`／`new quests victoria`／`new skill-build 130` 建新文章骨架（`<!-- 寫 -->` 的地方要寫完，測試擋）。系列收錄：一般任務用前置串起來 5 個以上，或在 `QUEST_LINE_EXTRA`（有人搜的短系列）；配點照 `mainBuild` 那套（跟首頁升級路線同一套），舊版點法自動標「參考舊版資料」。
- **互導索引＋延伸閱讀（v2.19）**：職業攻略文結論框上面「<職業>這條線」等級條（照職業線自動接），所有攻略文文末「看完這篇，接著看」＝下一段大卡（職業文）＋3 張相關。相關照 `src/lib/guide-related.ts` 的 `RELATED_RULES`（等級範圍、排序、活動結束日）自動挑；**新的 .md 文章或 `GUIDE_PAGES` 新頁一定要在 `RELATED_RULES` 登記**，不然 `guide-related.test.ts` 紅。要手動指定：.md 設定區 `related: /guides/a, /guide`、職業文 JSON `"related": [...]`，排在自動的前面。
- **防呆**（`guideProblems`，建置時有錯直接失敗）：**標題、內文都要寫「楓之谷經典版」**（11/09 使用者規則，職業攻略文也一樣，`job-article.ts` 的檢查）、日期格式、文章裡的圖都要存在。測試 `guide-markdown.test.ts` 另驗主圖在、站內 `/guides/` 連結連得到、專區每張卡標題都有「楓之谷經典版」。
- **卡片主圖**：`scripts/guide-card-heroes.mjs` 產 `GUIDE_PAGES` 跟一般文章的 16:9 主圖（用法寫在檔案開頭）。
- **卡片小圖（v3.37）**：列表卡片只畫 300 多 px 寬，原本每張都載 1536×864 的主圖（200–294KB，`/guides` 手機一頁光圖 2.4MB）。
  `scripts/guide-card-thumbs.mjs` 每張主圖另外產 384、768 寬兩張（1536 的 1/4、1/2），放 `public/assets/guide-cards/<slug>.<主圖雜湊前 8 碼>-<寬>.webp`；
  卡片（`/guides` 大圖跟卡片牆、文末「接著看」）用 `srcset`＋`sizes` 讓瀏覽器挑（`cardSrcSet`，清單裡留著主圖 1536，3 倍螢幕、桌機大圖不會變糊），文章頁照舊用 `hero.webp`。
  檔名帶主圖雜湊所以吃 `/assets/` 一年長快取。小圖用「對半平均」縮（`scripts/box-shrink.mjs`）：瀏覽器把大圖畫小本來就是先做 1/2、1/4 的版本再微調，
  存的就是那兩張，畫出來跟載主圖一樣；**不要換成 lanczos 之類的縮法或別的寬度**（會比原本銳利，等於改畫面）。
  **產主圖的兩支腳本存完會自己重產小圖；手動換 `hero.webp` 要跑 `node scripts/guide-card-thumbs.mjs`**，
  沒跑那張卡片照舊載主圖（`cardThumbs` 對不上雜湊就不給），`perf-weight.test.ts` 會擋合併。一張主圖多 2 檔，算在主站 19,500 檔上限裡。

### GA 事件（v1.32）

GA4 資源「楓谷幫手 maplehelper.tw」，追蹤 ID `G-B0T3VGC7F2`（`src/lib/analytics.ts`）。`GoogleAnalytics` 元件畫面出來後才載，**只有正式網域載**；測試機、分支預覽、本機網址加 `?ga_debug=1` 才載（帶 `debug_mode`，在 GA「管理 → DebugView」看）。新增、改名事件要一起改這張表。

**網址不送 `#` 後面（v2.44）**：`bootGa` 先 `set page_location`（網域＋路徑＋查詢字串）再 `config`，站內換頁（pushState／replaceState／上一頁／改 #）都重設；名字變怪物的分享結果放在 `#r=`，送進 GA 會外洩寫的名字。

| 事件 | 什麼時候送 | 參數 |
|---|---|---|
| `profile_set` | 存角色（拉等級停 1.5 秒才送一次） | `job`（職業名）、`level`、`level_band`（1-10、11-20…） |
| `calc_result` | 傷害計算機玩家自己改過設定（停 1.5 秒）；衝卷模擬選好裝備＋卷軸；楓葉衝卷規劃器換武器或衝法 | `tool`（damage／scroll／leaf），damage 帶 `job`、`level`、`level_band`、`monster`；scroll 帶 `equip`、`scroll`；leaf 帶 `weapon`、`strategy`（pick／s70／s100） |
| `db_search` | 查資料搜尋框停 1.5 秒 | `db`（怪物／任務…頁標題）、`query` |
| `db_open` | 查資料從清單點開一筆 | `db`、`id`、`name` |
| `detail_page_click` | 查資料卡片底下點「看完整刷怪點與相關任務」這類連到單獨頁那行（v2.08） | `from`（db/monsters…）、`page`（在哪一頁點）、`to`（點去哪，不帶 `?`）、`label`（連結字） |
| `tool_click` | 單獨頁（怪物、任務、職業、攻略文…）底下那顆連到工具的按鈕（v2.08） | 同上 |
| `speed_read` | 練功測速開始分享後第一次讀到狀態列 | — |
| `speed_save` | 練功測速一段存上伺服器 | `job`、`level`、`level_band`、`map`、`minutes`、`ranked` |
| `boss_room_create` | 野王計時開房間 | — |
| `boss_room_join` | 加入房間 | `via`（code 打代碼／link 點連結） |
| `avatar_download` | 紙娃娃按「下載」 | `gender`（男／女） |
| `avatar_showcase_click` | 首頁紙娃娃輪播：點角色、按「抽一套」、右邊那格「去簽名」；入口清單點「做公會徽章」 | `target`（look 點角色／draw 抽一套／rename 名字變怪物（v2.53）／arena 練功場（v3.21）／guild 做公會徽章，v1.97 起在入口清單） |
| `guild_download` | 公會徽章按「下載」 | — |
| `guild_random` | 公會徽章按「隨機一個」 | — |
| `donate_click` | 贊助（v2.22）：頁尾「贊助楓谷幫手」、攻略文結尾小卡「贊助」（進 /support）；/support 按付款按鈕 | `placement`（footer／guide_end／support_page）、`method`（ecpay／linepay；page＝只是進 /support）。轉換率＝`method` 是 ecpay／linepay 的次數 ÷ 同期間工作階段；有沒有真的付錢 GA 量不到，看綠界／LINE Pay 後台，報數字兩個分開寫 |
| `donate_paid` | 贊助付完導回 /support（v2.24）：綠界付好或 ATM／超商取號、LINE Pay 確認成功；送完就把網址的 `?status=` 拿掉，重新整理不會重送 | `status`（thanks＝付完／issued＝取號了還沒繳）、`method`（ecpay／linepay／unknown）。「點了 → 真的付」＝`donate_paid` ÷ `donate_click`（method 是 ecpay／linepay）；網址可以手打，數字跟綠界／LINE Pay 後台對過才當真 |
| `video_play` | 影片區（v2.32）：/videos 或攻略專區那排短影音，按封面開始播 | `kind`（main 正片／shorts 短影音）、`id`（YouTube id）、`page`（videos／guides） |
| `rename_start` | 名字變怪物（v2.44）：NPC 問要不要登錄名冊時按「接受」 | — |
| `rename_result` | 名字變怪物自己寫的那輪演完、出結果（點分享連結看別人那輪不送） | `result`（怪物 id；配不出來是 `poop`）、`score`（像度 0–99） |
| `rename_share` | 名字變怪物按分享那幾顆之一（v2.60 起攤開、多一顆大的；v2.74 起大顆是影片） | `via`（video 大顆發影片到社群、電腦跟 App 內建瀏覽器是下載影片（v2.74 前是第二排的存影片）／send 傳連結給朋友（v2.74 前是大顆；錄不了影片的手機還是大顆）／link 複製連結／image 存圖）。v2.74 前後的 video、send 位置不一樣，不要直接比；有沒有真的發出去量不到 |
| `arena_gear` | 練功場（v3.21）改了裝備數值、技能、怪（停 1.5 秒） | `job`、`level`、`level_band`、`monster` |
| `arena_start` | 練功場開始一場 | `job`、`level`、`level_band`、`skill`、`monster`（怪物 id）、`look`（default 預設／mine 自己的紙娃娃／random 隨機） |
| `arena_finish` | 練功場打完 60 秒、出成績卡。「開打 → 打完」＝`arena_finish` ÷ `arena_start` | `job`、`level`、`level_band`、`monster`、`kills`、`damage` |
| `arena_share` | 練功場成績卡按「傳給朋友」「存成圖」（手機系統分享要真的送出才算） | `method`（share／copy_link／image_share、image_download 存成圖，v3.24）、`job`、`level`、`level_band` |
| `share` | 野王計時複製房間連結、練功測速複製／下載分享圖、紙娃娃、公會徽章分享 | `page`（boss／speed／avatar／guild）、`method`（野王計時、紙娃娃、公會徽章 copy_link 複製連結；紙娃娃、公會徽章 share 系統分享（只有手機、平板；電腦一律 copy_link）；練功測速 copy_image／download_image） |

外連點擊、捲動、網頁瀏覽（含查資料 `?id=` 換網址）由 GA「加強型評估」自動收，不另外埋。

**自己人不算（v2.08）**：在自己的瀏覽器開一次 `https://maplehelper.tw/?ga_off=1`，這台這個瀏覽器之後都不送（記在 localStorage `ms-ga-off`；`?ga_off=0` 解除，清網站資料也會解除）；手機、別的瀏覽器要各開一次。無頭 Chrome 驗收（`navigator.webdriver`）一律不送，要測事件就帶 `?ga_debug=1`。

### 查資料頁驗收（改查資料四頁之後跑）

`/db/items`、`/db/monsters`、`/db/quests`、`/db/skills` 的捲動、展開、收起、按返回、記住搜尋篩選、自動載入（接到 600 筆換成按鈕）、
搜尋框的「×」、桌機右邊那一欄黏住、卡片裡連到同一頁另一筆（任務「要先完成」）不跳回頁面頂端、卡片裡的「路線」讀螢幕軟體念出地圖名（任務卡念 NPC 名字，地圖開放時加地名），單元測試測不到真的畫面，用 `scripts/verify-db.mjs` 開無頭 Chrome 實際點一遍（手機 375×812、桌機 1280×800），
逐格量捲動位置，並開關「減少動態效果」各跑一次。
順便驗全站的兩件事：`H` 開頭的段＝手指往下滑時導覽列收起來、網站自己捲時不收，回到頂端、換頁（新頁面的標題不被蓋住）、
鍵盤移到導覽列、手指收起後用觸控板或滾輪往上捲都會出來，桌機滾輪不收；`X` 開頭＝搜尋框的「×」、手機按 Enter 收起鍵盤（電腦按 Enter 不動），以及打寶「自己找」提示字舉的例子都搜得到。
道具頁的篩選（v0.55 起）：`G` 開頭的段＝搜職業名（法師）時清單分兩組小標、選了種類後整頁重新整理種類還在、
「〇〇能用」「現在就能穿」兩顆標籤的規則（只能開一顆、點開著的那顆就關、開了切到「裝備」、換分類就關）。
任務頁（v0.58 起）：`G2`＝「只看我現在接得到的」清單中間的小標照快過期、剛解鎖、隨時可以補的順序（快過期看 Lv.10 法師：上游 2.0.0 拿掉蘑菇王國後，Lv.35 槍騎兵沒有快過期的任務），任務卡的「我做完了」
（按了卡片還在、收起後那一列不見、整頁重新整理後還是不列、桌機的小字不再寫「要先做」），清單不列「開發測試用」。
位置也逐格量（±1px）：開著卡片打勾、取消打勾，卡片裡的按鈕跟清單順序都不動（任務 2204，有別的任務要先做它，打勾後它們會想跳到它前面）；
清單很下面（第 70 列以後）的任務打勾，卡片留在那一列下面、那一列跟按鈕不動、載出來的筆數不被收回 60 筆，
收起後（這時清單才重排）原本接在後面的那一列放到導覽列下方，最後一列收起就看前一列、不跳回清單開頭；
怪物資料載不到（驗收時擋掉 `monsters.json`）時，清單照列、沒有建議等級，不是整頁寫載入失敗。
任務前置（v1.60 起）：`Q1`＝前置照上游的狀態分：任務卡「要先完成／要進行中／不能接過」三行（幫助拉爾 2160、戰士之路 2077、特製烤鰻魚的秘密 2021、再次收集妖精的號角 3104、不明人士 2190）、
單獨頁寫名字不寫編號、「接得到的」小字寫「要先接」、巨居蟹的祭品或戰士之路打勾後接不到的不列、拍賣買齊就能交也寫「要先接」。分法在 `pipeline/lib/quest-fields.mjs` 的 `splitPreQuests`。
怪物頁（v0.60 起）：`G3`＝「適合我練的」「包含低 5 級」兩顆標籤手機 375、360 寬都在同一排、只能開一顆、點開著的就關，開了標籤下面小字寫等級範圍（`Lv.30–40`，僧侶再接職業規則），
清單的等級範圍、順序、筆數、小字（`Lv.35 · 經驗 405`）照 `monsters.json` 另外算，整頁重新整理後標籤還開著，僧侶開包含低 5 級照玩家的 35 級算職業規則（不是範圍下緣的 30 級）；
「連沒有名字的怪一起列」只在資料真的有沒名字的怪（`un`）時才出現（現在一隻都沒有，所以不出現）。
技能頁（v0.71 起）：`S1`＝遊戲資料沒有分等級數值的技能（`skills.json` 沒有 `levels`：19 個坐騎、實用的速度激發等 4 個道具技能；宇宙衝鋒、宇宙光束 v0.78 起到期不列）點開不會整頁掛掉——
從清單點魔女掃把 1019、直接打開 `?id=8000`（實用的速度激發），卡片寫「遊戲資料沒有這個技能每一級的數值」、沒有數值表。
上游 2.0.0 起神匠之魂、怪物騎乘、肥肥／木妖／綠水靈的弱點攻擊有 `levels`（1 級、沒有數值）：只有 1 級，沒有「每一級」可講，卡片只列說明（`?id=1003`、`?id=9000`）。
`S2`（v0.74 起）＝技能卡不露出 `#mpCon` 這種樣板代號：效果那一行有代號的改寫「滿級效果（N 級）：滿級那一級的遊戲原文」；
好幾級、但遊戲資料沒有數值的技能（上游 2.0.0 補上數值後只剩蓄能激發；槍連擊、隱身術 20 級都改列數字），一級一列放每一級的遊戲原文（手機 375 寬會換行、不用左右滑）；
整列沒數值放原文那條現在沒有技能走到，留給 `skill-view.test.ts`；魔力淨化 16 級原文都一樣，照實寫沒有每一級的數字；說明尾巴上游殘留的「#」拿掉。
直接打開蓄能激發 5110001（手機、桌機）、槍連擊 1311001、隱身術 4001003（手機 375、360 寬）、魔力淨化 2000000、劍氣縱橫 1001005 看。
卡片要列什麼在 `src/lib/skill-view.ts`，`skill-view.test.ts` 拿 `skills.json` 每個技能都算一次；
每一級的原文只留卡片用得到的（`skills.json` 的 `levelText`，規則在 `pipeline/lib/skill-text.mjs`）；資料自動更新也會擋：`pipeline/verify.mjs` 查技能卡上的字（說明、效果、每一級的原文）沒有「#」，有就不合併。
`S3`（v0.78 起，使用者「全修」的 12 項）＝存了角色、沒自己選過職業時技能頁先篩你這一轉的職業（選過「全部職業」就照你選的，重新整理也一樣）；
說明開頭不再重複「[最高等級：N]」、尾巴的「所需技能」另外一行、找得到的做成連結（點了留在技能頁、卡片換成那一筆）；表頭補單位（%、秒）；
「你 Lv.45：點數夠把這招點滿」「二轉到現在有 7 點，扣掉所需技能 3 點，這招最多到第 4 級」並標橘那一列（先扣同一轉所需技能要花的點數；還不夠就寫還差幾點、不標；只有自己職業線上、已經轉到的那一轉）；
表格放得下時表頭黏住（手機在「收起」那一列下面、桌機在右邊那一欄頂端）；一級一列的原文把跟上一級不一樣的數字加粗；
衝鋒用台服客戶端的每一級數值；向下跳躍的壞圖示換成皇家騎士團版同一張、木妖的弱點攻擊不放圖；19 個坐騎的韓文說明不列；2009 年就到期的 4 個活動技能不列。
寫死：角色 Lv.45 狂戰士（「還沒點滿」暫時換 Lv.32 槍騎兵看神聖之火 1301007、「點數不夠付所需技能」換 Lv.30 狂戰士看快速之劍 1101004）、劍氣縱橫 1001005→魔天一擊 1001004、魔靈彈 2001004、蓄能激發 5110001、衝鋒 5001005、向下跳躍 1006、木妖的弱點攻擊 9001、雪吉拉騎士 1018、宇宙衝鋒 1014。
v0.80 加：所需技能照台服客戶端的 req 接（遊戲說明寫錯的「劍技專精」換成正式名稱精準之劍、連得過去；終極之劍 1100002→精準之劍 1100000），
寫「需求技能：」的 13 個也拆成另一行、點得到第幾級連所需技能的所需技能一起扣（天使祝福 2301004 × Lv.35 僧侶：16 點扣 10 點、第 6 級）。

```bash
npm run dev                     # 另開一個終端機先把網站起起來
npm run verify:db               # 驗 http://localhost:3000
npm run verify:db -- https://maplestory-tool-git-dev-clarkhers-projects.vercel.app   # 驗測試機
```

- 每一項印 `PASS`／`FAIL`，有一項沒過就 exit 1；截圖和 `results.json` 預設寫到系統暫存資料夾的
  `maplebook-verify-db/<這次的時間>`，網址後面再給一個資料夾就改寫到那裡（別寫進 repo 裡）。
- 要 Node 22 以上（用到內建的 WebSocket），還要有 Chrome（或 Edge、Chromium），找不到時用環境變數 `CHROME_PATH` 指定。
- 每次用乾淨的瀏覽器資料、DevTools 的埠由 Chrome 自己挑、輸出資料夾每次分開，幾個一起跑不會撞。
- 按返回、下一頁用 DevTools 按瀏覽器的返回鍵（`Page.navigateToHistoryEntry`），不是頁面自己呼叫 `history.back()`。
- 手指用 DevTools 的 `Input.dispatchTouchEvent` 一格一格送（按下、移動、放開），畫面會真的捲；
  `Input.synthesizeScrollGesture` 在無頭 Chrome 只送出按下、放開，畫面不會捲，別用。頁面裡的 `element.click()` 不算手指。
- 一段出錯（例如找不到按鈕）只記那一段失敗，後面照跑；每一段從乾淨的搜尋、篩選開始。
- 只跑某幾段：`VERIFY_ONLY=N10,N13 npm run verify:db -- <網址>`（寫段名，一組的像「M1–M5」寫 M1 也行）。
- 逐格量位置的項目在電腦很忙時會偶發紅：跑驗收的同時解大檔、多支 session 搶 CPU，量過 M4「收起時沒有先閃」多一格（2026-11-05）。先單跑那一段（`VERIFY_ONLY=M1`）；當時單跑連 8 次、CPU 降速 4 倍 6 倍各 4 次都過，不是慢手機會閃。跑全套時別同時做耗 CPU 的事。
- 裡面寫死了幾筆資料（綠水靈、白狼人、幼黑格里芬 6230401、道具 1302020、任務 2203／2202、任務 29509、任務 2204、技能 1019／8000／1003／9000／1311001／4001003／2000000／1001005／1001004／1101004／1301007／2001004／5110001／5001005／1006／9001／1018／1014，G2、G3 的角色是 Lv.35 槍騎兵，G2 快過期那幾項用 Lv.10 法師，G3 另外用 Lv.35 僧侶），遊戲資料改版後對不上會 FAIL 並寫原因，換 id 就好。
- 驗測試機（正式建置）約 4 分鐘；本機 dev server 約 10 分鐘，第一次開某一頁要先編譯，可以先在瀏覽器把四頁各開一次（還有 `/plan/farm`、`/go`、`/guide`）。
  跑的時候別改程式：dev server 熱更新會重新載入頁面，檢查會亂掉。
- 改了查資料頁的行為，要一起改或加這裡的檢查。
- 重新整理、離站再返回回到原位，是全站的 `src/lib/reload-scroll.ts` 在放。v0.62 起開著卡片也一樣，不再跳回卡片頂端；
  卡片搬家（重新整理後清單只剩前 60 筆）時，DbBrowser 叫它跟著挪。M18、M20 在驗這段。
  離站再返回要關返回快取才量得到，用 `scripts/verify/reload-all.mjs`。

### 練功測速（`/plan/speed`，v0.95；v1.10 改）

玩家分享遊戲視窗，頁面每秒讀一張畫面，算 10 分鐘經驗、升級還要多久，並列出這張圖的怪物、掉寶跟實測排行。
設計與逐題拍板：`docs/superpowers/specs/2026-10-13-practice-speed-design.md`。

- 認畫面全在瀏覽器（`src/lib/speed/`），畫面不上傳；只有存一筆紀錄時才把角色 ID（有填的話）、等級、職業、地圖、經驗、組隊設定送到 `/api/speed/runs`；
  事後補填加倍券是 `PATCH` 同一支（存的時候伺服器回的 id＋一次性 token，資料庫只存 token 的雜湊，一天內有效）。
  另外，地圖認出來（或玩家點選）之後，頁面會向 `/api/speed/board?map=<地圖 id>` 要排行，那張圖的 id 會送到我們的伺服器（只有 id，沒有畫面）。
- **大家的實測（v2.79，使用者 11/26 選 A＋1）**：頁面一進來（電腦、手機都有）抓 `/api/speed/overview`，每張有排行紀錄的圖一列（幾筆、幾筆有加倍、等級範圍、最新日期、單練最快那筆），
  點一張再抓那張圖的 `/api/speed/board`。數字一律是扣掉加倍券的還原值，有開的旁邊標「加倍 1.5 倍・8 分」（排行兩支 API 都帶 `couponMult`、`couponMin`）。總覽不選角色 ID、位址雜湊，快取 5 分鐘。
- **組隊是玩家自己填的**，不從畫面認（使用者 10/13 拍板）：勾「組隊」、填其他隊員的等級（最多 5 人）、選誰打怪；每張怪物卡多一行「組隊每隻」，
  並用你量到的經驗回推全隊 10 分鐘打幾隻。公式出處是 Artale 組隊經驗計算機（頁面寫 2026-08-08 實機驗證），**台服沒驗證**，畫面最下面也這樣標，並寫「沒算祈禱、經驗卷」；
  `src/lib/speed/party-exp.ts` 的註解另外列了活動、多人一起打的輸出比例、怪物等級差懲罰也沒算（一隻怪假設只有一個人打）。
- **角色 ID、加倍券（v1.10，使用者 10/20）**：角色 ID 不從畫面認、也不存在電腦裡（一個人會練很多隻）：按「分享遊戲畫面」先跳對話框問要不要填，可勾「下次不要再問我」（記在 `ms-speed` 的 `askId`），
  控制卡上「角色」那行可以再填、改。**沒填也照存**（以前沒 ID 就不送），排行寫「匿名玩家」，沒 ID 的用網路位址雜湊（每天換）分組、同一個位址同一天只留最好一筆。
  一段存好就跳「上一段有開加倍券嗎？」：倍率預設 1.5（1.10～3.00）、其中幾分鐘有開預設整段；真實 10 分鐘經驗＝經驗 ÷（沒開的分鐘＋有開的分鐘 × 倍率）× 10，排行照它排；
  先當沒開存、回答了再改同一筆，所以沒回答的照原始速度上排行。
- **排行掛名規則（隱私 B）**：「上榜那一筆」跟「這個角色最新的一筆」都勾公開才顯示角色 ID，其他一律「匿名玩家」。
  沒登入，任何人都能拿別人的角色 ID 送一筆；這樣別人只能把你藏起來、不能幫你翻開。
- **字形樣板**：`src/lib/speed/glyphs.json`（EXP 那行的數字）、`public/data/speed-names.json`（職業、街道、地圖名），只存縮成格子的特徵、不存字型本身。
  EXP 那行用**遊戲自己的點陣字**（`src/lib/speed/status-font.ts`，從客戶端 `UI/StatusBar/number` 抽的，v1.05），照 1～2 倍縮放、不同對齊各模擬一份；
  只重產數字樣板：`npx vitest run -c vitest.gen.config.ts -t "產 glyphs.json"`（不用字型）。v1.05 以前數字樣板是微軟正黑體，1、3、5 會認錯，經驗幾乎都讀不出來。
  `public/data/maps.json` 多了新地圖名，要在 Windows 上重跑 `npm run speed:glyphs`（職業要微軟正黑體 `C:/Windows/Fonts/msjh.ttc`、地圖名要微軟正黑體粗體 `msjhbd.ttc`；CI 不跑產樣板），
  沒重跑的話 `read-map.test.ts`「maps.json 每張有中文名的圖，地圖名跟街道名都有樣板」會紅（10/15 新地圖就是這樣漏掉 21 張練功圖，v1.10 補）；資料自動更新時跳過這一項（`data-refresh.yml` 設 `SPEED_NAMES_MAY_LAG`，Linux 產不了樣板，不能卡住道具、怪物的更新），下一個進 dev 的 PR 會紅、提醒去重產。
- **快捷鍵數量**（v1.22）：右下角快捷鍵 8 格（`src/lib/speed/quickslot.ts`）。找法是在狀態列上方、畫面右邊 35% 找那圈白框（146×75×縮放、欄縫列縫是暗的），
  格子位置照白框推。數字用**客戶端的道具數量字**（`src/lib/speed/quickslot-font.ts`，客戶端 `UI/Basic/ItemNo` 的 0～9，跟狀態列是不同套），
  用「應該多亮」跟實際亮度的相關係數比，整個字跟四個半邊都要像；讀不準（像字又不夠像、只有半個字）整格回 null，不回少幾位的數。
  最右欄的第 5 位會壓在白框上：第 5 位置整個字像、或左半邊像，就整格回 null（不再回前 4 位）。
  重抽字形：`python -E -P scripts/client/quickslot-font.py > src/lib/speed/quickslot-font.ts`（要 `pip install --user UnityPy`）。
  基準截圖只有 0、1、2、4、7、9，3、5、6、8 用 `paintSlotCount`（`__tests__/fixture.ts`）畫進格子驗，1～2 倍縮放都測。
- **練功測速補齊**（v1.22，spec：`docs/superpowers/specs/2026-10-29-speed-live-extras-design.md`，左欄版面 C：組隊 → 控制 → 經驗 → 楓幣收益 → 跟我之前比）：
  - **經驗曲線**（`src/lib/speed/curve.ts`、`ExpCard.tsx`）：每分鐘一根長條，左邊寫已經過完的分鐘數；正在進行的那一分鐘畫淡一點、**不拿來判斷「掉很多」**；某一分鐘比平常少很多會標「可能死了或在補藥」。每次按開始分享就重設。
  - **低血提醒**（`src/lib/speed/hp.ts`）：讀狀態列 HP 條**紅色的長度**當比例，低於 30% 響一次，回到 50% 以上才再裝上（`LOW_HP`、`RESET_HP`）；讀不到不變。控制卡上的低血提醒開關（`ms-speed` 的 `lowHp`，預設關）開著才響；
    按「分享遊戲畫面」時順便解鎖聲音（瀏覽器自動播放規則）。
  - **快捷鍵讀取**（`src/lib/speed/read-extras.ts`）：在 Worker 裡**每 3 秒**讀一次（2.5 倍縮放讀一次要 400ms，不能每秒讀）；找格子照狀態列的縮放（`quickslot.ts`），
    數字字形從客戶端 `UI/Basic/ItemNo` 抽（上一條），第 5 位糊掉整格回 null。連續讀不到一陣子，楓幣收益卡才寫「讀不到快捷鍵：把快捷鍵打開、不要擋到」。
  - **藥水**（`potions.ts`）：每格圖示（16×16）跟消耗品的圖比（藥水、食物、狀態消耗、特殊消耗，`POTION_GROUPS`；另加箭矢、飛鏢、子彈、傳送卷軸 `NON_POTION_GROUPS`，認出來就整格跳過、不算錢不列），距離 ≤ 13 且跟最近的「不同圖」差 ≥ 8（`POTION_MAX_DISTANCE`、`POTION_MIN_GAP`）才認；
    圖長得一樣的（藍色藥水／藍色濃縮藥水）整組一起認，名字寫「A或B」。**連兩次讀到一樣的數量才採用**；一次少超過 50 視為讀錯，同一個值連續出現才當真的重新補貨基準。
    格子換了別的道具，舊道具已經算到的用量照道具留著（`gone`），不會丟。價格＝常駐楓幣店的最低價（排除現金、活動幣別、限時店，`potionPriceFn`）；同一組裡價格不同就不寫楓幣。
    **藥水錢要完整才寫**（`live-view.ts` 的 `mesoCells`）：這段不到 1 分鐘、還沒讀到快捷鍵、同一組價格不同、或這段讀不完整（`potionsOnRead`／`potionSummary` 的 `incomplete`：讀到過之後快捷鍵連續讀不到 10 秒以上（擋一下不算）、這段開始或藥水參考圖載好（取晚的）之後超過 10 秒才第一次讀到、認不出的格子數量確定變少、數字一次跳太多有一段沒算到；認不出但數量不變或變多不算）
    → 「藥水」「撿到」兩格都寫「—」，淨賺照算；藥水清單下面只寫一行原因（讀不完整：「有幾格沒讀到，藥水錢跟撿到算不出來」，不然是價格分不出的那句）。補過藥另外提醒「楓幣只供參考」。
    每 10 分鐘用量跟 10 分鐘經驗同一個基準（最後一次經驗變動 − 開始，`potionMinutes`）。藥水參考圖還沒載好（`poolReady` 是 false）的那幾次不算讀到。
  - **楓幣手填**：玩家填「開始時楓幣」「現在楓幣」，離開欄位或按 Enter 才算填好（`commitMeso`）。淨賺＝（現在 − 開始）÷ 經過分鐘 × 10，撿到＝淨賺 + 這 10 分鐘的藥水錢（`meso.ts` 的 `mesoRates`，不到 1 分鐘不算）；
    開始楓幣再改，時間**保留第一次填的那一刻**，數字沒變不重記；換新的一段時，只清掉填的時間早於上一段收掉的時間的格子（`mesoForNewSegment`）。
  - **楓幣自動讀還沒開**。TODO：等使用者貼一張**道具欄開著的無損 PNG**，才抽道具欄上的楓幣數字樣板（現在沒有這張圖，不猜）。
  - **跟我之前比**（`records.ts`、`CompareCard.tsx`）：每段認得出地圖、算得出 10 分鐘經驗的，記在這台電腦的 `localStorage` 鍵 `ms-speed:records`，**最多 50 筆、不上傳**。
    卡片拿這段跟同一隻角色（沒填 ID 就是同一個職業）在別張圖最好的幾筆比。
  - **分享圖**（`share-image.ts`、`ShareDialog.tsx`）：按「產生分享圖」跳對話框，用 canvas 畫 1200×630 的 S1 版面：標題一行（職業 Lv・地圖・日期）、10 分鐘經驗（大字）、
    「每 10 分鐘淨賺」（算不出來就換「這段拿到」）、升級還要、這張圖第一隻怪、右下「楓谷幫手・練功測速」；**沒有曲線、沒有跟之前比，不放角色 ID**。
    這段停了，淨賺用那段存的時候記下的數字（跟經驗同一段）。顏色**固定白天紙張**（`SHARE_COLORS`，照抄 `globals.css` 白天的值、有測試對），深色主題下畫出來也一樣。字型等用到的字都載好才畫；可複製圖片或下載。
- **小地圖標題**（v1.10）：小地圖的寬度跟著地圖走，「地圖」按鈕貼右緣、地圖名靠左（緊接在地圖圖示後面）。地圖名的範圍從按鈕下面的面板條往左走到面板左緣、跳過圖示框才開始讀
  （以前從按鈕往左只看 35px，只有很窄的小地圖讀得到，2026-10-20 使用者「地圖全部都沒有抓到」）。遊戲的標題是粗體白字＋右下 1 格陰影，讀的時候抓白字，樣板也照這個畫法產（13px）；
  無損的基準截圖直接認出森林迷宮Ⅲ，放大過的視窗第一候選是對的、要點一次（點過的長相記在這台電腦）。
- **大解析度**（v1.07）：遊戲開 1920×1080 以上時狀態列不放大、置中，左右是場景。找狀態列是在一整列裡找「連續三段寬度差不多、靠很近、
  開頭紅／藍／黃綠」的 HP、MP、EXP，不是從最左邊數前三段（以前左邊的亮色磚地會被當成 HP、MP，2026-10-18 使用者在天空之城一直認不到）。
  下面兩成有一大片藍天、紅色場景時，從色點最多的列開始一列一列試。測試用 `onScene` 把基準截圖的狀態列貼到 1920×1080～3840×2160 的磚地上。
- **讀得到的視窗大小**（v1.05 量的，11 組經驗×每個倍率）：原尺寸、1.2～2.5 倍全部讀得到；1.05～1.15 倍約 8～9 成讀得到
  （字跟字中間 1 格的空隙被抹掉黏在一起、% 的細斜線被認成數字），比原尺寸小的更少。讀不到的那張丟掉、頁面請玩家把視窗放大，
  **不會讀錯**（`read-frame.test.ts`「讀不到可以，讀錯不行」）。還不知道等級時 % 一定要認得出來才算（`parseExp`），防止起步就鎖錯等級。
- **資料庫**：Vercel 專案頁 Storage → Create Database → Neon（免費方案），Vercel 自動放 `DATABASE_URL`（本機不用設）。
  表在第一次呼叫 API 時自動建（`src/lib/speed/server/db.ts`，`CREATE … IF NOT EXISTS`；v1.10 加 `ALTER`：`char_id` 可以是 NULL、加 `coupon_mult`／`coupon_min`／`edit_hash`，不跑 DELETE）。
  唯一會改舊資料的是補填加倍券的 `PATCH`：只改那一筆的加倍券跟回推出來的欄位，要 token 對得上、一天內。
  沒設 `DATABASE_URL` 時頁面照樣能量，存的時候寫「排行還沒開」。
- **`SPEED_SALT` 正式機上線前一定要設**（Vercel 專案設定的環境變數，隨便一串別人猜不到的字）：網路位址雜湊用它加鹽，沒設就用原始碼裡的預設值，
  有心人拿原始碼反推得出位址。見 `src/app/api/speed/runs/route.ts` 的 TODO。
- **環境分開**：排行只看同一個環境（`VERCEL_ENV`：`production`／`preview`／`development`），測試機的資料不會出現在正式機。
- **正式機上線前的檢查**（Neon 建好、測試機＝preview 部署之後做；本機沒有資料庫，這幾項只能在測試機驗）。
  下面 1～3 用同一支指令送 POST（**在 Git Bash 貼**；PowerShell 的引號規則不同，會壞）。三個參數：測試機網址、一次送幾個、隊友等級陣列（單練 `'[]'`、組隊 `'[44]'`）：
  ```bash
  node -e 'const [url,count,mates]=process.argv.slice(1);const body={mapId:105040303,mapName:"森林迷宮III",level:46,job:220,charId:"預檢測試",isPublic:false,partyLevels:JSON.parse(mates),partyHitter:0,mode:"auto",startedAt:new Date(Date.now()-3600e3).toISOString(),durationSec:600,expGained:5000,levelUps:0,deaths:0,clientVer:"v0.95"};Promise.all(Array.from({length:Number(count)},()=>fetch(url+"/api/speed/runs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}).then(r=>r.status))).then(s=>console.log(s.sort().join(" ")))' <測試機網址> <次數> '<隊友等級陣列>'
  ```
  它送的 body（欄位見 `src/lib/speed/server/rules.ts` 的 `RunPayload`）會進排行：`durationSec` 要 ≥ 600（`RANK_MIN_SEC`，不到 10 分鐘的伺服器收、但 `ranked` 是 false，榜上不會有）、有地圖 id、經驗在這張圖的上限內（`expGained:5000` 遠低於上限）。
  1. 在測試機各存一筆單練（`<網址> 1 '[]'`）、一筆組隊（`<網址> 1 '[44]'`），都要回 `200`。從頁面存也行，但一段要 **≥ 10 分鐘**：5～10 分鐘的會存，只是「上一段」那行寫「存好了。不到 10 分鐘，不列排行。」，排行上不會有，第 2 步就會看起來像壞了。
  2. 打開 `/api/speed/board?map=105040303`（森林迷宮III；別的圖換 id）：`solo`、`party` 各看得到那一筆；`isPublic` 沒勾的 `name` 是 `null`。再打開正式機的同一支，要看不到測試機的資料。
     這支回應有 5 分鐘的 CDN 快取（`s-maxage=300`），剛存完馬上看可能是舊的（頁面裡的排行也一樣）：網址後面隨便加個參數（`&t=1`、`&t=2`…）就會繞過。
  3. 等**超過 1 分鐘**，讓前兩步存的 2 筆掉出「一分鐘」的計算範圍（同一個位址一分鐘最多存 6 筆），再從同一個位址同時送 20 個（`<網址> 20 '[]'`）：要剛好 **6 個 200、14 個 429**。
     這會在測試機再留下 6 筆測試紀錄，不會進正式排行，也不能刪——不對線上資料庫跑 DELETE。
  4. 確認正式機設了 `SPEED_SALT`。
- 驗收：`npx vitest run src/lib/speed`；畫面用 `node scripts/verify/speed-shot.mjs [輸出] [網址，預設 http://localhost:3095]`（埠 9391，沒過 exit 1；
  做什麼見 [scripts/verify/README.md](scripts/verify/README.md)「練功測速」）。

### 其他畫面驗收腳本（`scripts/verify/`）

換頁第一格、按返回的位置、重新整理、邊框顏色、卡片截圖這些單元測試量不到的，用 `scripts/verify/` 的無頭 Chrome 腳本實際量。
每支驗什麼、怎麼跑、輸出什麼、已知的坑，見 [scripts/verify/README.md](scripts/verify/README.md)。
