# 引き継ぎ：Phase 7a（6 都市：東京＋NY＋香港＋ロンドン＋シカゴ＋ブエノスアイレス）

> 状態：**7a Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10、完全回帰 `shots/v7/runs/7a-fast-1`：300 項目・294 成功・失敗 0・未実施 3・未確認 3）。Phase 7 全体は未完（26 都市中 6 都市、§8）。

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 経済（rev85）のコードと値、共有の素材（`assets-common.js`）と生成器は 7a でも変えていない。前の 4 都市の地図は 6C と同じ生成結果（S02、統計の `lodTris` まで）

## 2. ビルド

```
python3 build.py
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

7a の最終ビルド：地図 `59e97526…a00d`、bridge `2f5b7dba…039c`（次の束の比較の基準：REF_PREV_MAP／PREV_BATCH_BRIDGE）。

都市の追加はデータだけで行う：`src/profile-<city>.js`・`src/districts-<city>.js`・地域素材（`TYPE_EXTRA` に新しい型名で登録）・`build.py` の ORDER・`profile-schema` の `CITY_ID_MAP`・`econ-rev85-readonly.js` の `GAME_TO_MAP`／`DISTRICT_ZONES`・`econ-mock.js`・`nav.js` の DCAM（地区 ID は全都市で重複しない）・`bridge/patch-rev85.py` の `EXTRA_CITIES`・`fixtures/map/<city>-candidates.json`（地図から書き出す）。

生成器の制約（`docs/PHASE7.md` §3）：区画は等方な二分割なので細長い区画は作れない。予備地 46（ind 14・com 12・res 20）は生成器の検査で選ぶ（公園のセルは不可）。東の `coast` が必要、川は 1 本で x=900 の前に海に届くこと。

## 3. 全回帰

```
export REV85=… PREV_BRIDGE=… PREV_MAP=… PREV5E_BRIDGE=… TOKYO_REF_MAP=… PREV5F_BRIDGE=… PREV6A_BRIDGE=… REF6A_MAP=… PREV6B_BRIDGE=… REF6B_MAP=…   # 6C と同じ
export PREV_BATCH_BRIDGE=<前の束の bridge>    # S08：経済が前の束と同一（7a では 6C の de5b4516…）
export REF_PREV_MAP=<前の束の地図>            # S02：前の都市の生成結果の照合（7a では 6C の 14bc3859…）
node tests/qa-manifest-7.js --base <前の manifest>   # 回帰の前に manifest を書く
node tests/run-all.js --run shots/v7/runs/<名前> --plan fast --manifest docs/QA-MANIFEST-7A.json
node tests/qa-verify.js shots/v7/runs/<名前> --manifest docs/QA-MANIFEST-7A.json
```

- qa7 は `qa7`（S01〜S07・S09〜S14）と `qa7-long`（S08、5 seed × 520 週）。
- 全回帰と別のブラウザ試験を並べない（同時ブラウザ 4 まで）。全回帰の間は src・tests を変えない。
- 時間：7a の高速計画で 95.3 分（6C の 67 分から、qa7-long 32 分が増えた分）。

## 4. 切戻し

- 地図：`build.py` の ORDER から `assets-chicago.js`・`profile-chicago.js`・`districts-chicago.js`（とブエノスアイレスの 3 ファイル）を外す。前の 4 都市の生成結果は変わらない。
- 本編の隔離コピー：`EXTRA_CITIES` から `('chi', 'chicago')`・`('bue', 'buenosaires')` を外すと 6C と同じ 4 都市。7a のセーブの `S.map.cities.chi/bue` は知らない項目として残る。

## 5. 次

Phase 7b：シドニー（下書きはスクラッチの `syd-wip/`。rev85 の用地 Lsyd* の確認、予備地、候補地、qa7 の累積化〔S01/S03/S12/S13 を Phase 7 の全都市で〕）。1 都市 2〜3 時間のため期限内に 22 都市は終わらない。Phase 8 には進まない。

残る課題（`docs/PHASE7.md` §9）：細長い区画が作れない、シカゴの支流、JS ヒープ 600 MB 前後（SwiftShader、実機は未確認）、セーブが都市ごとに約 1,000 文字ずつ増える。
