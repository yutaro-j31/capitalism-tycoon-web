# 引き継ぎ：Phase 7e（10 都市：7d の 9 都市＋フランクフルト）

> 状態：**7e Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10、完全回帰 `shots/v7/runs/7e-fast-2`：300 項目・294 成功・失敗 0・未実施 3・未確認 3）。Phase 7 全体は未完（26 都市中 10 都市、§8）。

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 経済（rev85）のコードと値、共有の素材（`assets-common.js`）と生成器は 7e でも変えていない。前の 9 都市の地図は 7d と同じ生成結果（S02、統計の `lodTris` まで）

## 2. ビルド

```
python3 build.py
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

7e の最終ビルド：地図 `b56dc4c9…03f8`、bridge `443b999d…5bd0`（次の束の比較の基準：REF_PREV_MAP／PREV_BATCH_BRIDGE）。

都市の追加はデータだけで行う：`src/profile-<city>.js`・`src/districts-<city>.js`・地域素材（`TYPE_EXTRA` に新しい型名で登録）・`build.py` の ORDER・`profile-schema` の `CITY_ID_MAP`・`econ-rev85-readonly.js` の `GAME_TO_MAP`／`DISTRICT_ZONES`・`econ-mock.js`・`nav.js` の DCAM（地区 ID は全都市で重複しない）・`bridge/patch-rev85.py` の `EXTRA_CITIES`・`fixtures/map/<city>-candidates.json`（地図から書き出す）。

生成器の制約（`docs/PHASE7.md` §3）：区画は等方な二分割なので細長い区画は作れない。予備地 46（ind 14・com 12・res 20）は生成器の検査で選ぶ（公園のセルは不可）。東の `coast` が必要、川は 1 本で x=900 の前に海に届くこと。

## 3. 全回帰

```
export REV85=… PREV_BRIDGE=… PREV_MAP=… PREV5E_BRIDGE=… TOKYO_REF_MAP=… PREV5F_BRIDGE=… PREV6A_BRIDGE=… REF6A_MAP=… PREV6B_BRIDGE=… REF6B_MAP=…   # 6C と同じ
export PREV_BATCH_BRIDGE=<前の束の bridge>    # S08：経済が前の束と同一（7e では 7d の 9ddf3be9…）
export REF_PREV_MAP=<前の束の地図>            # S02：前の都市の生成結果の照合（7e では 7d の 832d0e34…）
node tests/qa-manifest-7.js --base <前の manifest>   # 回帰の前に manifest を書く
node tests/run-all.js --run shots/v7/runs/<名前> --plan fast --manifest docs/QA-MANIFEST-7E.json
node tests/qa-verify.js shots/v7/runs/<名前> --manifest docs/QA-MANIFEST-7E.json
```

- qa7 は `qa7`（S01〜S07・S09〜S14）と `qa7-long`（S08、5 seed × 520 週）。
- 全回帰と別のブラウザ試験を並べない（同時ブラウザ 4 まで）。全回帰の間は src・tests を変えない。
- 時間：7e の高速計画で 102.9 分（7d は 134.6 分：S08 の短縮）。ツールのバックグラウンドの上限（2 時間）に近いので、runner は `setsid nohup … & disown` で切り離して起動し、終了は別の待機で確かめる（7b-fast-1 はツールの上限で中断した）。
- qa7 は累積：S01・S03・S12・S13 は Phase 7 の全都市、S04〜S10 はその束の都市、S02 は前の全都市。新しい都市は `tests/qa7.js` の `P7` と `BATCH` に足す。qa5b C02 の未制作都市の数も合わせる。

## 4. 切戻し

- 7e：ORDER から `assets-de.js`・`assets-frankfurt.js`・`profile-frankfurt.js`・`districts-frankfurt.js` を外し、`EXTRA_CITIES` から `('fra', 'frankfurt')` を外すと 7d と同じ 9 都市。

- 7d：ORDER から `assets-sapporo.js`・`profile-sapporo.js`・`districts-sapporo.js` を外し、`EXTRA_CITIES` から `('spk', 'sapporo')` を外すと 7c と同じ 8 都市。

- 7c：ORDER から `assets-osaka.js`・`profile-osaka.js`・`districts-osaka.js` を外し、`EXTRA_CITIES` から `('osa', 'osaka')` を外すと 7b と同じ 7 都市。

- 7b：ORDER から `assets-au.js`・`profile-sydney.js`・`districts-sydney.js` を外し、`EXTRA_CITIES` から `('syd', 'sydney')` を外すと 7a と同じ 6 都市。


- 地図：`build.py` の ORDER から `assets-chicago.js`・`profile-chicago.js`・`districts-chicago.js`（とブエノスアイレスの 3 ファイル）を外す。前の 4 都市の生成結果は変わらない。
- 本編の隔離コピー：`EXTRA_CITIES` から `('chi', 'chicago')`・`('bue', 'buenosaires')` を外すと 6C と同じ 4 都市。7a のセーブの `S.map.cities.chi/bue` は知らない項目として残る。

## 5. 次

Phase 7f：パリ（下書きはスクラッチの `par-wip/`：プロファイル・地区〔中心は高さ 37 m、ラ・デファンスは西の端〕・フランスの素材 `assets-fr.js`〔haussmann・parisold〕・エッフェル塔とノートルダム `assets-paris.js`・apply.py。調査メモは `docs/PHASE7.md` §2）。rev85 の用地 Lpar* の確認、予備地（probe r00）、候補地、三角形とらしさ、qa7 に par、C02 を 11 都市に。その次は 7g：ソウル（`sel-wip/`、同じ形）。最後の全回帰は 2026-12-06 03:30 UTC までに始める。

残る課題（`docs/PHASE7.md` §9）：細長い区画が作れない、シカゴの支流、JS ヒープ（フランクフルトは 790〜920 MB、SwiftShader、実機は未確認）、セーブが都市ごとに約 1,000〜1,250 文字ずつ増える、qa5b B101 の負荷のもとでのタップ（補助の待ち方を 2 度直した）。名古屋（川の位置が未確認）・福岡（那珂川が南北：生成器で描けない）は後回し。
