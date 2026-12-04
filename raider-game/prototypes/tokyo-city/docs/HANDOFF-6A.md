# 引き継ぎ：Phase 6A（東京＋ニューヨーク）

> 状態はゲートの判定（`docs/PHASE6A.md` §7）に従います。判定前は「作業中」です。

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 経済（rev85）のコードと値は 6A でも変えていません。地図の東京は 5F と同じ生成結果（qa6a N02）

## 2. ビルド

```
python3 build.py                                    # dist/tokyo-city.html（東京と NY の両方を含む 1 ファイル。NY は ?city=newyork）
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

NY の候補地の固定ファイル `fixtures/map/newyork-candidates.json` は地図が出す候補と同一でなければなりません（N03）。NY の地図の形を変えたら、地図から書き出して置き換え、`layoutVersion`／候補の版を上げます。

## 3. 全回帰

```
export REV85=<添付 rev85.html>
export PREV_BRIDGE=<5C/5D の隔離コピー> PREV_MAP=<5C/5D の地図> PREV5E_BRIDGE=<5E の隔離コピー>   # 5F と同じ（docs/HANDOFF-5F.md）
export TOKYO_REF_MAP=<5F の dist/tokyo-city.html（b04b056a…fc10）>   # N02：東京の生成結果の照合
export PREV5F_BRIDGE=<5F の dist/atlas-rev85-bridge.html（1ea2c836…ad77）>   # N08：経済が 5F と同一
node tests/run-all.js --run shots/<新しいディレクトリ> --plan fast
```

- qa6a は 2 つの手順：`qa6a`（N01〜N07・N09〜N12）と `qa6a-long`（N08、5 seed × 520 週を両都市で）。
- 単独で：`node tests/qa6a.js map|look|game|ui|long|short|all`（`GAME`・`MAP`・`OUT` を指定）。`N08_SEEDS`・`N08_WEEKS` は短い確認用（判定には既定値を使う）。
- 全回帰と別のブラウザ試験を並べて動かさない（同時ブラウザ 4 まで、`docs/PHASE5F.md` §5。5F の fast-final-2 はこれを破って F2-03 が落ちた）。

## 4. 切戻し

- 地図：NY を外すには `build.py` の ORDER から `assets-usa.js`・`profile-newyork.js`・`districts-newyork.js` を外す（東京の生成結果は変わらない）。
- 本編の隔離コピー：`bridge/patch-rev85.py` の `EXTRA_CITIES` を空にすると、コーディネータは東京だけ（5F と同じ動き）。6A のセーブの `S.map.cities.nyc`・`S.map.alloc.nyc` は知らない項目として残る。

## 5. 次

週末指示書 v3：6A の自律ゲートを通過したら 6B（香港）。都市の追加はデータ（プロファイル・地区・候補地・`DISTRICT_ZONES`・`EXTRA_CITIES`）で行い、都市ごとの経済の分岐・セーブ形式の変更を増やさない。
