# 引き継ぎ：Phase 5F（QA 高速化）の終わり

## 1. 場所と保護対象

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、フォルダ `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`、リポジトリ外）、main、配布版
- 製品のビルドは Fix2 と同じ：地図 `b04b056a…fc10`、隔離コピー `1ea2c836…ad77`

## 2. ビルド

```
python3 build.py
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

比較用の旧ビルド 3 種（E04・E08・E09・F2 対照に使う）は `docs/HANDOFF-5E-FIX2.md` の手順で git worktree から作る（38c63a8＝Phase 5C/5D、5E 提出、059ebf8＝Fix1）。

## 3. 全回帰

```
export REV85=<添付 rev85.html> PREV_BRIDGE=<5C/5D の隔離コピー> PREV_MAP=<5C/5D の地図> PREV5E_BRIDGE=<5E の隔離コピー>
node tests/run-all.js --run shots/<新しいディレクトリ> --plan fast      # 約 50 分（4 vCPU）
node tests/run-all.js --run shots/<新しいディレクトリ> --plan serial    # 約 115 分、Fix2 と同じ順・1 本ずつ
node tests/run-all.js --run shots/<dir> --plan serial --tests tests-fix2 --no-verify   # Fix2 の原版スクリプトそのもの
```

- 終了コード 0 ＝ 完全回帰（247 項目、241/0/3/3）。それ以外は `<dir>/verdict.json` の `problems`。
- `--only qa5h,qa5c` のような部分実行は完全回帰に数えない（終了コード 3）。
- 2 つの run の記録値を比べる：`node tests/qa-compare.js <runA> <runB>`（説明のつかない差があれば終了コード 1）。
- コアが 4 より少ない環境では `serial` を使う。fast の同時ブラウザ数を増やすと、壁時計に依存する B109・F2-03 などが誤って落ちる（`docs/PHASE5F.md` §5）。

## 4. 切戻し

- 試験の変更をすべて戻す：`--tests tests-fix2` で Fix2 の原版を実行できる（製品コードは 5F で変わっていない）。
- 個別の suite の並列化をやめる：`QA_JOBS` は既定 1。fast プランを使わず `--plan serial` にする。

## 5. 証跡

`shots/v5f/`：`runs/base-serial-1`（基準）、`runs/fast-trial-1`（過負荷で失敗した試行、保存）、`runs/fast-trial-2`・`runs/fast-final-3`（fast の全回帰、最終判定は fast-final-3）、`runs/fast-final-2`（無効：6A の試験を並べた）、`controls/`（F2 の Fix1／Fix2 対照、反復）、`compare/`（記録値と画像の比較）。PNG はリポジトリ外（ZIP にだけ入る）。

## 6. 次

週末指示書 v3 により、5F の自律ゲートを通過したら Phase 6A（NY・2 都市）。出発点は `docs/NY-SPEC-GAP.md` と `docs/PHASE5E.md` §9。
