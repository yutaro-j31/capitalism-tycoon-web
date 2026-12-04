# 引き継ぎ：Phase 5E の終わり（次のチャット用）

次のフェーズ（Owner の判断のあと、Phase 6A）を新しいチャットで始めるときに、最初にこのファイルを読ませてください。

## 0. 新しいチャットに渡すもの

- このファイル（ブランチ名を伝えれば読めます）
- **添付の原本 rev85 の HTML**（sha256 `31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683`）。リポジトリには入っていません。受け取ったら sha256 を照合すること
- 次のフェーズの指示書と、`docs/OWNER-DECISIONS.md` の Phase 5E 1〜6 への Owner の回答

## 1. 場所

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）
- 試作のフォルダ：`raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（sha256 `6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`）、main、配布版、別ゲーム Capitalism Tycoon Web

## 2. 作り方と試験

```
python3 build.py                                    # → dist/tokyo-city.html（地図）
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html   # 隔離コピー
```

比較用の旧版（Phase 5C/5D、E04・E08・E09 に使う）：

```
git worktree add <dir> 38c63a8
cd <dir>/raider-game/prototypes/tokyo-city && python3 build.py && python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
# sha256：地図 7dd8911c…、隔離コピー 1cae4735…（docs/PHASE5D.md §7 と同じ）
```

試験（1 本ずつ。時間は今回の実測）：

```
export REV85=<添付 rev85.html> GAME=dist/atlas-rev85-bridge.html PREV_BRIDGE=<旧版の隔離コピー> PREV_MAP=<旧版の地図>
node tests/qa5e.js alloc ; node tests/qa5e.js look ; node tests/qa5e.js long ; node tests/qa5e.js save   # 約 14 分
node tests/qa5h.js all                                  # 約 6 分
node tests/qa5c.js all                                  # 約 7 分
node tests/qa5d.js all                                  # 約 8 分
OUT=<reg>/reg3/ node tests/qa3.js                       # 約 10 分
OUT=<reg>/ REG3=<reg>/reg3/qa-report.json node tests/qa4.js all    # 約 32 分
OUT=<reg>/qa5 REG=<reg> node tests/qa5.js all           # 約 2 分（qa3・qa4 のあとに。B0-26 が両方の結果を読む）
OUT=<reg>/qa5b REG=<reg> node tests/qa5b.js all         # 約 20 分（REG/BUILD.txt に最終ビルドの sha256 を先に書く）
```

- 試験は 1 本ずつ流すこと（SwiftShader の CPU の取り合いで時間の試験が落ちる）。バックグラウンドの上限は 2 時間
- `qa5b.js` の `openGame` は `GAME` を読み込み時に 1 回だけ読みます。同じプロセスで別の版を開くときは自分で開くこと（`qa5e.js` の `longRun` を参照）
- 今回の最終の結果は `shots/v5e/reg/`（`BUILD.txt` にビルドの sha256）

## 3. 状態

- 結果と仕様：`docs/PHASE5E.md`
- 保存の形（控えのキー・縮退・stale）：`docs/SAVE-MAP-SCHEMA.md`
- Owner の判断待ち：`docs/OWNER-DECISIONS.md` の Phase 5E 1〜6。**6（qa5c G301・G302・G324、qa5b A05b の期待条件）が出るまで Phase 5E の論理ゲートは保留**で、Phase 6A に入っていません
- 確かめていないこと：`docs/NOT-VERIFIED.txt`

## 4. 次のフェーズの前に気をつけること

- 予備用地を足すときは `src/profile-tokyo.js` の `reserveSites` に足し、生成時の検査（`reserveErrors`）が 0 件であること、第 1・2 層と既存の予備用地の候補がバイト単位で同じであること（`qa5e.js alloc` の E01）、描画の予算（`qa5e.js look` の E09 と qa3 の予算）を確かめる。予備用地は普通の区画の 10 倍の大きさがあるので、描画の負荷と LOD に効きます（今回 2 回直しました：`docs/PHASE5E.md` §1.2・§8）
- qa3 の東京タワーの近景は描画呼び出し 148（上限 150）で、余裕が少ないです
- 候補の一覧は `fixtures/map/tokyo-candidates.json`。`qa5.js` が書き直します（`candSet` などの項目は残すようにしました）
- Phase 6A の出発点（東京の固定箇所）：`docs/PHASE5E.md` §9
