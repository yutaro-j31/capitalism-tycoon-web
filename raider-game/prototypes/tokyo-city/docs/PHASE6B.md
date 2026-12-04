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

## 3. 予定（未着手の項目を含む）

`docs/weekend/HANDOFF.md`「次の作業（6B：香港）」を参照。
