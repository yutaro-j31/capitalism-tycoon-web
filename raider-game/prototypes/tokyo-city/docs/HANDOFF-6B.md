# 引き継ぎ：Phase 6B（東京＋ニューヨーク＋香港）

> 状態：**6B 香港 Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE6B.md` §9、完全回帰 `shots/v6b/runs/fast-2`：272 項目・失敗 0）。

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 経済（rev85）のコードと値は 6B でも変えていません。東京と NY の地図は 6A と同じ生成結果（qa6b P02）

## 2. ビルド

```
python3 build.py                                    # dist/tokyo-city.html（東京・NY・香港を含む 1 ファイル。?city=newyork / ?city=hongkong）
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

香港の候補地の固定ファイル `fixtures/map/hongkong-candidates.json` は地図が出す候補と同一でなければなりません（P03）。香港の地図の形を変えたら、地図から書き出して置き換え、`layoutVersion`／候補の版を上げます。

## 3. 全回帰

```
export REV85=<添付 rev85.html>
export PREV_BRIDGE=… PREV_MAP=… PREV5E_BRIDGE=… TOKYO_REF_MAP=… PREV5F_BRIDGE=…   # 6A と同じ（docs/HANDOFF-6A.md）
export PREV6A_BRIDGE=<6A の dist/atlas-rev85-bridge.html（6f7a1f6a…）>   # P08：経済が 6A と同一
export REF6A_MAP=<6A の dist/tokyo-city.html（b00f7817…）>               # P02：東京と NY の生成結果の照合
node tests/qa-manifest-6b.js                                            # 回帰の前に manifest を書く
node tests/run-all.js --run shots/<新しいディレクトリ> --plan fast --manifest docs/QA-MANIFEST-6B.json
```

- qa6b は 2 つの手順：`qa6b`（P01〜P07・P09〜P13）と `qa6b-long`（P08、5 seed × 520 週を 3 都市で）。
- 単独で：`node tests/qa6b.js map|look|game|ui|long|short|all`（`GAME`・`MAP`・`OUT` を指定）。
- 全回帰と別のブラウザ試験を並べて動かさない（同時ブラウザ 4 まで）。

## 4. 切戻し

- 地図：香港を外すには `build.py` の ORDER から `assets-hk.js`・`profile-hongkong.js`・`districts-hongkong.js` を外す（東京・NY の生成結果は変わらない）。
- 本編の隔離コピー：`bridge/patch-rev85.py` の `EXTRA_CITIES` から `('hkg', 'hongkong')` を外すと 6A と同じ 2 都市。6B のセーブの `S.map.cities.hkg`・`S.map.alloc.hkg` は知らない項目として残る。

## 5. 次

週末指示書 v3：6B の自律ゲートを通過したら 6C（ロンドン）。都市の追加はデータで行い、都市ごとの経済の分岐・セーブ形式の変更を増やさない。4 都市後に 4 都市の同期・非表示都市の同期・都市切替・資金と会計・決定性・セーブ容量の回帰をしてから Phase 7。

残る課題（`docs/PHASE6B.md` §8）：香港の JS ヒープ（東京の約 2 倍、SwiftShader）と最大ズームの三角形（予算に近い）、3 都市での保存時間の増加。4 都市目で再計測する。
