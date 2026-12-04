# 引き継ぎ：Phase 5E.1 の終わり（次のチャット用）

次のフェーズ（Owner が Phase 5E.1 の再提出物をレビューして判断したあと）を新しいチャットで始めるときに、最初にこのファイルを読ませてください。`docs/HANDOFF-5E.md` の内容（作り方・旧版の作り方・試験の順番）は今も有効で、ここには 5E.1 で変わったことだけを書きます。

## 0. 新しいチャットに渡すもの

- このファイルと `docs/HANDOFF-5E.md`（ブランチ名を伝えれば読めます）
- **添付の原本 rev85 の HTML**（sha256 `31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683`）。リポジトリには入っていません
- 次のフェーズの指示書と、`docs/OWNER-DECISIONS.md` の「Phase 5E.1：Owner に確認をお願いしたいこと」1〜3 への回答

## 1. 場所と状態

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、試作 `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、原本 rev85（`31de292d…1683`）、main、配布版、別ゲーム Capitalism Tycoon Web
- 結果：`docs/PHASE5E-FIX1.md`。最終の試験ログ：`shots/v5e1/reg/`（`BUILD.txt` にビルドの sha256）。修正前の P0 の再現：`shots/v5e1/p0-before/`
- Claude の判断は「Phase 5E 論理ゲート再承認候補」まで。NY（Phase 6A）・Phase 5F・Muse 由来のコードは**未着手**です

## 2. 5E.1 で変わったこと

- `bridge/patch-rev85.py` の `__mapc`：地図の控えを保存ごとの別キー `SAVE_KEY + '_maprec.' + tx` にし、控え → 読み戻し → 本体（コミット点）→ 片付けの順にした。5E の単一キー `_maprec` は読むだけ（`docs/SAVE-MAP-SCHEMA.md` §8）
- 試験：`tests/qa5e-quota.js`（E06a〜E06l、`node tests/qa5e.js quota` で単独、`save` で E06〜E08 と一緒）。qa5c の G301・G302・G324 と新しい G324b、qa5b の A05b を指示書 §4 のとおりに変更
- 地図（`dist/tokyo-city.html`）は 5E と同じバイト列（`b04b056a…`）。変わったのは隔離コピー（`dist/atlas-rev85-bridge.html`）だけ

## 3. 試験で新しく要るもの

```
export PREV5E_BRIDGE=<Phase 5E の隔離コピー（sha256 0589cedc…）>   # E06h（5E の単一控えの移行）。無ければ E06h は「未実施」
# 作り方：git worktree add <dir> c993bc9 ; cd <dir>/raider-game/prototypes/tokyo-city ; python3 build.py ;
#         python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html
```

修正前の P0 の再現をやり直すとき：`GAME=<5E の隔離コピー> OUT=<dir> node tests/qa5e.js quota`（E06a・E06e などが失敗するのが期待どおり）。

G324・G324b は git から `38c63a8`（5C/5D の最終）と `e9c59c7` の旧アダプタ・旧候補を読みます。浅いクローンなどでそれが読めないときは「未実施」になり、成功にはなりません。

## 4. 次のフェーズの前に気をつけること

- 控えを書くには地図 1 つ分の空きが要ります（`docs/SAVE-MAP-SCHEMA.md` §8 の「容量の代償」）。都市を増やして地図が大きくなると、この空きも大きくなります。NY を足すときは E06g と同じ測り方で、地図の大きさと空きの関係を測ってください
- 控えのキーを増やす・名前を変えるときは、E06j（他のキーを壊さない）と E06h（旧データ）を必ず流すこと
- qa3 の東京タワーの近景の描画呼び出し 148（上限 150）は 5E のまま余裕が少ないです
- 5F（速度）の内訳は `docs/PHASE5E-FIX1.md` §7。高速化の変更はしていません
