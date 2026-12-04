# Phase 6B：香港（3 都市目）— 作業中

> 状態：**作業中**（ゲートは未判定）。週末の自律開発指示書 v3 により、6A の自律ゲート通過（`docs/PHASE6A.md` §7）の後に着手。

## 1. 方針

- 都市の追加はデータで行う（6A と同じ手順：プロファイル・地区・地域の素材・候補地の固定ファイル・`GAME_TO_MAP`／`DISTRICT_ZONES`・`EXTRA_CITIES`）。都市ごとの経済の分岐・セーブ形式の変更は増やさない。
- 本編 rev85 の都市 ID は `hkg`（`src/econ-mock.js` の都市表、`CE.CITY_ID_MAP` の `qa-hk`）。
- 東京・NY の生成結果は 6A と全記録一致でなければならない（6A の地図 `b00f7817…` と比べる）。

## 2. 香港の街の作り方（根拠）— 調査メモ

2026-12-05 にウェブで確認した事実と、地図での扱い（正確な配置は断定しない。地図の縮尺に合わせて圧縮・再構成する）：

- 平地が乏しく、ビクトリア・ハーバーの両岸（香港島北岸と九龍）の埋め立て地と、山すその細い帯に市街地が集まる。急な北向きの斜面（ビクトリア・ピーク）のふもとに早くから街ができた。高密度・高層の形は、この地形の制約から来ている。
  - 地図：南に急な山（香港島）、北に港（海）、その北にもう一つの市街（九龍）。島の北岸は埋め立ての直線的な海岸線。
- ミッドレベル（半山區）は山腹の住宅地で、中環と山腹をエスカレーターと歩道の仕組みがつなぐ。
  - 地図：中環の南の斜面に高層住宅の帯。
- 唐樓（tong lau）：1 階が店、上が住まいの店舗併用住宅。南中国・東南アジアの shophouse の一種で、香港では 1840 年ごろ〜1960 年ごろに建てられた。1950 年代末から大きな建物に置き換わり、1980 年代半ば以降の不動産ブームで多くが取り壊された。旺角の上海街に保存された一群がある。
  - 地図：九龍（油麻地・旺角）に、細い間口の中低層の唐樓を独自にモデル化（第三者の絵や模型は写さない）。
- 埋め立て地の北部には大規模な住宅団地、南の山腹の上部にも住宅地がある。
  - 地図：九龍の外側に高層の団地群（独自モデル）。

未確認（今回の検索で出典を得ていない）：公営住宅の団地の形、葵青のコンテナ港、各地区の密度の数値。これらは「一般に知られた性格」として使う場合も未確認と明記する。

出典（確認日 2026-12-05）：
- Hong Kong Planning Department, Planning and Urban Design for a Liveable High-Density City（Hong Kong 2030+）https://pland.gov.hk/file/planning_studies/comp_s/hk2030plus/document/Planning%20and%20Urban%20Design%20for%20a%20Liveable%20High-Density%20City_Eng.pdf
- TU Delft repository（香港の埋め立てに関する論文）https://repository.tudelft.nl/file/File_c279b816-2fe4-412b-82b1-8a2ce3f667f5?preview=1
- HKU Scholars Hub（1996 年の章、埋め立て地と山腹の住宅団地）https://hub.hku.hk/bitstream/10722/340856/1/content.pdf
- TUM, euphorigenic landscapes（中環〜ミッドレベルのエスカレーター）https://arc.ed.tum.de/fileadmin/w00cgv/lareg/05_Publications/euphorigenic_landscapes/honkong_kuo.pdf
- Designing Buildings Wiki, The Hong Kong shophouse https://www.designingbuildings.co.uk/wiki/The_Hong_Kong_shophouse
- Wikipedia, Nos. 600–626 Shanghai Street https://en.wikipedia.org/wiki/Nos._600%E2%80%93626_Shanghai_Street

## 3. 設計（実装前のメモ。生成器の既存の機能だけを使う）

座標は 6A と同じ（m、+x 東、+z 南。画面の北＝−z）。生成器が持つもの：東の水際 `coast`（[z, x]、東が水）、西の水際 `coastW`（6A）、横切る川 `river`（pts [x, z]、幅 w、遊歩道）、`islands`（水の中の陸の矩形）、`terrain`（矩形の中の `band`／`hills`、縁で高さ 0、`step`・`fineFrom`）、`roads`（v／h、`a`・`b` に 'coast'／'coastW'）、`curves`、`parks`、`plazas`、`ports`（`edge: 'island'`）、`rails`、`reserveSites`（cell、zone、look）。

- **ビクトリア・ハーバー**：`river` を港として使う（z ≈ 0 を東西に、幅 w ≈ 140、遊歩道あり）。北が九龍、南が香港島。
- **西・東**：`coastW` を x ≈ −700（西の海、港の入口）、`coast` を x ≈ 900（鯉魚門〜九龍湾の側）。
- **香港島**：北岸の埋め立ての帯 z ≈ 70〜260（中環・金鐘・灣仔・銅鑼灣を西から東へ）、その南に `terrain`（`band`：山すそ z ≈ 220 から上り、ミッドレベルの帯 h ≈ 15〜30、ピーク h ≈ 50〜60。縁で 0 なので南端は外へ）。山の上の方は建てない（公園／緑地扱い：`parks` の大きな矩形で覆う）。
- **九龍**：z ≈ −90〜−700。尖沙咀（港沿い、商業・ホテル）、油麻地・旺角（唐樓の密集、細い街区）、その北・西に住宅団地、西の港沿い（x ≈ −600〜−400）に工業・物流（コンテナ港は未確認なので「物流ヤード」として一般的に）。
- **道路**：香港島の北岸を東西に走る幹線（干諾道〜告士打道に相当、`h` を `coastW`〜`coast`）、皇后大道（`curves`、山すそに沿う）、九龍の南北の幹線（彌敦道に相当、`v`）と東西の数本。左側通行（`style.drive: 'left'`、東京と同じ）。
- **地区**（`districts-hongkong.js`）：central（超高層の金融街）、admiralty（官庁・ホテル）、wanchai（住商混在の高層）、causewaybay（商業・百貨店）、midlevels（斜面の高層住宅、`res`）、tst（商業・ホテル）、mongkok（唐樓と商業、`res`／`com`）、estates（団地、`res`）、westkowloon（物流・工業、`ind`）。
- **素材**（`assets-hk.js`、`CE.TYPE_EXTRA` に登録、6A の `assets-usa.js` と同じ形）：`tonglau`（4〜7 階、1 階の店・張り出したバルコニー・突き出した看板）、`pencil`（細長い高層住宅、30〜50 階、十字形の平面）、`estate`（団地の板状・十字形の住棟、25〜40 階）。看板は独自の形と色だけ（文字や実在の店名を写さない）。
- **大規模予備地（tier 3）**：九龍の計画範囲の外の街区（北・西）を NY と同じ手順で総当たり（生成器の検査）して選ぶ。rev85 の用途の比（商業 1/4・住宅 1/2・工業 1/4）を目安に。
- **地区×用途**（`DISTRICT_ZONES.hongkong`、Owner 承認の対象）：central・admiralty・tst は com 0、causewaybay は com 0、wanchai は com 1・res 1、midlevels・estates は res 0、mongkok は res 0・com 1、westkowloon は ind 0・com 2。
- **カメラ**（`nav.js` の DCAM）：各地区の中心。
- 実在のランドマーク（中銀タワー・IFC など）は置かない（6A と同じ扱い、Owner 判断）。

## 4. 予定

`docs/weekend/HANDOFF.md`「次の作業（6B：香港）」を参照。
