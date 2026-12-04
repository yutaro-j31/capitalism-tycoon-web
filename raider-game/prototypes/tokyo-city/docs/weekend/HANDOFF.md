# 週末自律開発（2026-12-04 21:00 ≤ JST < 2026-12-06 16:00）— 引継ぎ

Owner の指示書 `Capital_Story_Claude_Weekend_Autonomous_Development_v3.md`（2026-12-04 受領、リポジトリには入れていない：このリポジトリは公開設定のため）による期間限定の委任。
各フェーズの合格は「Claude 自律ゲート通過・Owner 未承認」。main・`raider-game/index.html`・配布版・他系統ブランチは変更しない。

## 運用（実際の設定）

- 書き手は 1 つ：手動で使っていたクラウドセッション（session_012UeVMYhqnaFw2a5ugQ4hby）に定期実行を結び付け、毎時 07 分に同じ会話を再開する。新しいセッションを毎回作る方式にしなかった理由：原本 rev85 がこのセッションの添付にしかなく、公開リポジトリには置けないため、新しい clone ではビルドも QA もできない。
- 同じセッションへの起動は、前のターンが動いている間は待たされる（割り込まない）。ブランチに書くのはこのセッションだけ。
- ブランチ：`claude/new-session-l5qfhl`（PR なし、force push なし）。
- 各起動の最初に：(1) 時刻（UTC 2026-12-06 07:00 以降なら GitHub に触れず、定期実行を OFF にして終了）、(2) モデル（Opus 5.5 でなければ開発を進めず、その旨を記録）、(3) `docs/weekend/STATE.json` と `git status`、(4) 動いているバックグラウンド QA の有無（あれば止めない・重ねない）。
- 10〜15 分を目安に commit / push、STATE と本書を更新。

## コンテナが作り直された場合

`/root/.claude/uploads/…/cd350819-rev85-attached.html`（sha256 31de292d…1683）が無ければ、ビルドと QA は「未確認（原本なし）」として止め、原本を必要としない作業（文書、調査、設計）だけを進める。比較用の旧ビルドは `docs/HANDOFF-5E-FIX2.md` の手順で git worktree から作り直す（原本が要る）。

## 現在地

`docs/weekend/STATE.json` を参照。Phase 5F の詳細は `docs/PHASE5F.md`（作成中）と下の「次の作業」。

### Phase 5F ここまで（2026-12-04 20:30 JST）

- 基準：Fix2 の原版スクリプト（`tests-fix2/`）を直列で実行 → 6,938 秒、247 項目・241 成功・0 失敗・未実施 3・未確認 3（`shots/v5f/runs/base-serial-1`）。
- 実装済み：runner（`tests/run-all.js`）、完全回帰の判定器と自己試験（20/20）、manifest（247/247 で判定呼び出しを特定）、2 つの run の全記録値の比較（Fix2 提出時の run と基準 run：21,172 値一致、1,513 値は理由つきの揮発値、説明のつかない差 0）、独立ケースの並走（既定 `QA_JOBS=1` は原版と同じ順序）。
- 分かったこと：直列でも平均 1.56 コアを使っており、4 コアでの理論上の短縮は約 2.5 倍（約 45 分）まで。qa4 の PERF-01 は 1 ページで 1,622 秒かかる単一の試験で、依存の鎖（qa3 → qa4 → qa5）の下限になる。30 分は届かない見込み。
- 高速プランの初回試行（`shots/v5f/runs/fast-trial-1`、3 レーン）：同時実行が多すぎて各試験が 2 倍以上遅くなった。対策として依存の鎖以外のレーンの CPU 優先度を下げる指定（nice）を runner に追加済み（未試行）。

### 2026-12-04 22:30 JST の状態

- 5F：fast-trial-2 は完全回帰（241/0/3/3、49.8 分、説明のつかない差 0）。fast-final-2 は私が 6A の試験を並べて動かしたため無効（F2-03 失敗）。何も並べずに fast-final-3 を実行中。
- F2-03 の原因を特定（rev85 の 2 秒ごとのセーブ再試行と、試験の別往復の読み取りの競合）。試験の修正は 6A の系統に入れた（5F の試験ファイルは不変）。
- 6A：作業用の git worktree（スクラッチ内 `wt6a`）で実装し、ブランチに push 済み。NY の地図（プロファイル・地区・USA の素材・予備地 46）、2 都市のコーディネータ、都市切替、`tests/qa6a.js`、`docs/PHASE6A.md`（下書き）。

### 2026-12-04 22:36 JST

- 6A の試験を指示書 §4 に合わせて追加：N08 を東京の E04 と同じ設計（5 seed × 52/156/520 週）で両都市に、経済は 5F の隔離コピーと全時点で比較（`PREV5F_BRIDGE`）。N12（2 都市の比較：iPhone／iPad／デスクトップの画面サイズでロード・描画予算・メモリ・タッチ操作、SwiftShader の値）。runner は `qa6a`（短い試験）と `qa6a-long`（N08）の 2 手順。`docs/HANDOFF-6A.md`。いずれも未実行（5F の全回帰の最中なので）。

### 2026-12-04 23:45 JST

- **5F：Claude 自律ゲート通過・Owner 未承認**。最終判定の run `shots/v5f/runs/fast-final-3`（3,165 秒、241/0/3/3、判定器 OK）。`tokyo-city-phase5f.zip`（sha256 e3f5736b…b024）を送付済み。
- 6A を本体の作業ツリーに取り込み（スクラッチの `wt6a` はもう使わない）、ビルド（地図 `b00f7817…`、隔離コピー `6f7a1f6a…`）。6A の manifest（`docs/QA-MANIFEST-6A.json`、259 項目＝5F の 247 ＋ N01〜N12、全回帰の前に作成）。全回帰 `shots/v6a/runs/fast-1` を実行中（比較ビルドの環境はスクラッチの `env6a.sh`）。

### 次の作業

1. `shots/v6a/runs/fast-1` が終わったら：判定（runner の verdict、`node tests/qa-verify.js shots/v6a/runs/fast-1 --manifest docs/QA-MANIFEST-6A.json`）、`node tests/qa-compare.js shots/v5f/runs/fast-final-3 shots/v6a/runs/fast-1`（変えた 4 件の試験と NY のための差だけのはず）、PHASE6A §7、6A ゲート、ZIP。
2. 6A を通ったら 6B（香港）。
3. **全回帰の間は、他のブラウザ試験を同じ機械で動かさない**。
