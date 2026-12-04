# 引き継ぎ：Phase 5E Fix2 の終わり（次のチャット用）

次のフェーズ（Owner が Fix2 の再提出物をレビューして判断したあと）を新しいチャットで始めるときに、最初にこのファイルを読ませてください。`docs/HANDOFF-5E.md`（作り方・旧版の作り方・試験の順番）と `docs/HANDOFF-5E-FIX1.md`（5E.1 で変わったこと）は今も有効で、ここには Fix2 で変わったことだけを書きます。

## 0. 新しいチャットに渡すもの

- このファイル、`docs/HANDOFF-5E-FIX1.md`、`docs/HANDOFF-5E.md`（ブランチ名を伝えれば読めます）
- **添付の原本 rev85 の HTML**（sha256 `31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683`）。リポジトリには入っていません
- 次のフェーズの指示書と、`docs/OWNER-DECISIONS.md` の「Phase 5E Fix2：Owner に確認をお願いしたいこと」1〜4 への回答

## 1. 場所と状態

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/new-session-l5qfhl`（PR なし）、試作 `raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（`6d7cb406…9023`）、原本 rev85（`31de292d…1683`）、main、配布版、別ゲーム Capitalism Tycoon Web、Muse 版、Codex 版
- 結果：`docs/PHASE5E-FIX2.md`。最終の試験ログ：`shots/v5e2/reg/`（`BUILD.txt` にビルドの sha256）。修正前（Fix1 のビルド）での F2 の実行：`shots/v5e2/fix1-before/`
- Claude の判断は「Phase 5E 論理ゲート再承認候補」まで。Phase 5F、NY（Phase 6A）、正式統合は**未着手**です

## 2. Fix2 で変わったこと

- `bridge/patch-rev85.py` の `__mapc.write()`：保存の失敗の原因（`fail`）と、新しい控えの取り下げの記録を分けた。次の段階へ進むのは容量不足のときだけ。分類は SecurityError を先に見る。`lastWrite` に `failure`・`error`・`newCopy`。失敗時の帯 `not-saved`。`cleanup()` は `v` が 2 以外の控えを消さない（`docs/SAVE-MAP-SCHEMA.md` §9）
- 試験：`tests/qa5e-quota.js` に F2-01〜F2-12（E06a〜E06l の後ろで実行。`node tests/qa5e.js quota` で E06a〜l と F2、`save` で E06〜E08 と一緒）。注入点に「本体の種類（控えを名指しする印／しない印／履歴を削った本体）」「読み戻し（getItem）」を追加
- 地図（`dist/tokyo-city.html`）は Fix1・5E と同じバイト列（`b04b056a…`）。変わったのは隔離コピー（`dist/atlas-rev85-bridge.html`）だけ

## 3. 試験で気をつけること

- 本編は保存に失敗すると 2 秒ごとに再試行します。失敗を起こす規則を回数つき（`n`）にすると、再試行が別の結果になって試験が不安定になります。F2 の規則は回数なしです
- 本編の `save()` は例外を受けて `false` を返します。`write()` が投げた例外の名前は `__atlasMap.status().lastWrite.error` で見ます
- `__atlas.step()` は保存しません。画面の「1週進める」は `step(); save()` を続けて実行するので、失敗を仕掛ける前に保存されてしまいます（F2・E06 は `__atlas.step()` を使う）
- F2-01 の origin 総量の上限は、B の経済が A より大きいこと（控えつきの本体の増分 `d` が 0 より十分大きいこと）が前提です。窓が 300 文字より狭いと試験は `window too small` で**失敗**します（成功にはなりません）。出発点のセーブ（`rich(p, 2468, 120)`）を変えるときは実測し直してください
- 修正前の再現：`QA_ONLY=F2 GAME=<Fix1 の隔離コピー（3e46b7c2…）> OUT=<dir> node tests/qa5e.js quota`（12 件とも失敗が期待どおり。Fix1 の作り方：`git worktree add <dir> 059ebf8` → `build.py` → `bridge/patch-rev85.py`）

## 4. 次のフェーズの前に気をつけること

- 正式統合の前に決めること：同じセーブを 2 つのタブで同時に開いたことの検知・警告・ロック（OD5E2-03）
- 控えの形式を増やすとき：旧版が新しい印を見たときの動き（`docs/OWNER-DECISIONS.md` Fix2 の 3）を E06h と同じ形で試験に加えること
- `docs/HANDOFF-5E-FIX1.md` §4（控えに要る空き、qa3 の描画呼び出しの余裕）はそのままです
- 5F（速度）の候補は `docs/PHASE5E-FIX2.md` §7。高速化の変更はしていません
