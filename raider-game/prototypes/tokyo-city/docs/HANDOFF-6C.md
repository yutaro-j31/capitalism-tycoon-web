# 引き継ぎ：Phase 6C（東京＋ニューヨーク＋香港＋ロンドン）

> 状態：**6C ロンドン Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE6C.md` §9、完全回帰 `shots/v6c/runs/fast-3`：286 項目・失敗 0）。

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 経済（rev85）のコードと値は 6C でも変えていません。東京・NY・香港の地図は 6B と同じ生成結果（qa6c Q02、生成器の統計 `lodTris` まで）

## 2. ビルド

```
python3 build.py                                    # dist/tokyo-city.html（4 都市を含む 1 ファイル。?city=newyork / hongkong / london）
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

ロンドンの候補地の固定ファイル `fixtures/map/london-candidates.json` は地図が出す候補と同一でなければなりません（Q03）。ロンドンの地図の形を変えたら地図から書き出して置き換えます（6C では未公開のため `london-L1.0` のまま作り直した。公開後に変えるときは版を上げる）。

**共通の素材（`assets-common.js` など）は、以前の都市の生成結果（統計の `lodTris` を含む）を変えるので触らない**（fast-2 の失敗、`docs/PHASE6C.md` §7）。都市ごとの調整はその都市のデータと地域の素材で行う。

## 3. 全回帰

```
export REV85=<添付 rev85.html>
export PREV_BRIDGE=… PREV_MAP=… PREV5E_BRIDGE=… TOKYO_REF_MAP=… PREV5F_BRIDGE=… PREV6A_BRIDGE=… REF6A_MAP=…   # 6B と同じ（docs/HANDOFF-6B.md）
export PREV6B_BRIDGE=<6B の dist/atlas-rev85-bridge.html（dea43d23…）>   # Q08：経済が 6B と同一
export REF6B_MAP=<6B の dist/tokyo-city.html（37656bcc…）>               # Q02：東京・NY・香港の生成結果の照合
node tests/qa-manifest-6c.js                                            # 回帰の前に manifest を書く
node tests/run-all.js --run shots/<新しいディレクトリ> --plan fast --manifest docs/QA-MANIFEST-6C.json
node tests/qa-verify.js shots/<そのディレクトリ> --manifest docs/QA-MANIFEST-6C.json
```

- qa6c は 2 つの手順：`qa6c`（Q01〜Q07・Q09〜Q14）と `qa6c-long`（Q08、5 seed × 520 週を 4 都市で）。
- 単独で：`node tests/qa6c.js map|look|game|ui|long|short|all`（`GAME`・`MAP`・`OUT` を指定）。
- 全回帰と別のブラウザ試験を並べて動かさない（同時ブラウザ 4 まで）。全回帰の間は src・tests を変えない。
- 6C の最終ビルド：地図 `14bc3859…`、bridge `de5b4516…`（Phase 7 の比較の基準）。

## 4. 切戻し

- 地図：ロンドンを外すには `build.py` の ORDER から `assets-uk.js`・`profile-london.js`・`districts-london.js` を外す（3 都市の生成結果は変わらない）。`nav.js` の世界地図のピンの順（地図のある都市を上に描く）はそのままでよい。
- 本編の隔離コピー：`bridge/patch-rev85.py` の `EXTRA_CITIES` から `('lon', 'london')` を外すと 6B と同じ 3 都市。6C のセーブの `S.map.cities.lon`・`S.map.alloc.lon` は知らない項目として残る。

## 5. 次

週末指示書 v3：4 都市の区分が終わったので Phase 7（rev85 の残り 22 都市）。小さな束（1〜数都市）で、都市ごとに調査にもとづくデータ、操作・割り当て・同期・セーブと復元・描画とメモリ・長期を確認する。ダミーの都市は作らない。4 都市の回帰を保つ。

残る課題（`docs/PHASE6C.md` §8）：ロンドンの JS ヒープ（東京の約 2.4 倍、SwiftShader）、デスクトップの三角形が予算の 2〜3% 下、セーブの大きさが都市ごとに約 1,000 文字ずつ増える。
