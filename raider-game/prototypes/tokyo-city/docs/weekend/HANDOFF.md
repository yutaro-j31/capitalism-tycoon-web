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

### 2026-12-05 01:50 JST

- **6A：Claude 自律ゲート通過・Owner 未承認**。判定の run `shots/v6a/runs/fast-2`（3,920 秒、259 項目・253/0/3/3、判定器 OK）。1 回目 `fast-1` は N08 の私の試験の書き方で失敗（記録、`docs/PHASE6A.md` §6）。`tokyo-city-phase6a.zip`（sha256 c0a24894…73c2）送付済み。
- 6A の全回帰の環境：スクラッチの `env6a.sh`（REV85・PREV_BRIDGE・PREV_MAP・PREV5E_BRIDGE・TOKYO_REF_MAP＝5F 地図 `ref5f-map.html`・PREV5F_BRIDGE＝5F 隔離コピー `ref5f-bridge.html`）。コンテナが作り直されたら 5F のビルドは `git worktree add <dir> 2504954` で作り直す。
- ZIP は `mkzip.sh`（スクラッチ）：`KEEP_IMG_RUNS="<判定 run>" bash mkzip.sh <repo> <name> <base commit> shots/<v> <map 名> <bridge 名> "<status>" "<QA>"`。

### 6B 結果（2026-12-04 20:14 UTC）

- **6B 香港：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE6B.md` §9）。fast-1 は qa5b-browser の B101 が負荷のもとで時間切れ（単独では 22 成功）→ 表示待ちを追加（判定は不変）→ fast-2 で COMPLETE REGRESSION OK（272 項目、失敗 0、74.3 分）。6A との差は全件分類済み（`shots/v6b/compare-6a-fast2.txt`）。

### 6C 進行状況（2026-12-04 20:45 UTC）

- 実装済み：ロンドンの地図（`profile-london.js`・`districts-london.js`・`assets-uk.js`・候補地 296 件・配線）、生成器の地区 `fallback`、世界地図のピンの重なり順（地図のある都市を上に）。詳細は `docs/PHASE6C.md`。
- 試験：`tests/qa6c.js`（Q01〜Q14）、runner の段 `qa6c`／`qa6c-long`、`docs/QA-MANIFEST-6C.json`（286 項目）。3 都市前提の試験の変更は PHASE6C §5。
- 全回帰 `shots/v6c/runs/fast-1` 実行中（20:43 UTC 開始、環境 `$S/env6c.sh`：PREV6B_BRIDGE `dea43d23…`、REF6B_MAP `37656bcc…`）。終わったら `node tests/qa-verify.js shots/v6c/runs/fast-1 --manifest docs/QA-MANIFEST-6C.json`、6B fast-2 との比較（`cmp-group.js`）、PHASE6C §7〜§9、README、HANDOFF-6C、ZIP。

### 2026-12-05 00:40 UTC：6C 完了

- **6C ロンドン：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE6C.md` §9）。完全回帰 `shots/v6c/runs/fast-3`：286 項目・280 成功・失敗 0・未実施 3・未確認 3。
- fast-1（デスクトップの三角形の予算超過）と fast-2（共通素材の変更で以前の都市の統計 `lodTris` が変わった）は記録して直した。ロンドンのデータと英国素材だけで調整。
- 6C の最終ビルドの写し：スクラッチの `ref6c-map.html`（`14bc3859…`）と `ref6c-bridge.html`（`de5b4516…`）＝ Phase 7 の比較の基準（REF_PREV_MAP／N08_BEFORE）。

### 2026-12-05 02:55 UTC：7a 完了

- **7a シカゴ＋ブエノスアイレス：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10）。完全回帰 `shots/v7/runs/7a-fast-1`：300 項目・294 成功・失敗 0・未実施 3・未確認 3（95.3 分）。6C との差 592 件を全件分類（`shots/v7/compare-6c-fast3.txt`）。
- 7a の最終ビルドの写し：スクラッチの `ref7a-map.html`（`59e97526…`）と `ref7a-bridge.html`（`2f5b7dba…`）＝ 7b の比較の基準（REF_PREV_MAP／PREV_BATCH_BRIDGE）。引き継ぎ `docs/HANDOFF-7A.md`。

### 2026-12-05 09:30 UTC：7b 完了

- **7b シドニー：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10）。完全回帰 `shots/v7/runs/7b-fast-3`：300 項目・294 成功・失敗 0・未実施 3・未確認 3（116.1 分）。7a との差 425 件を全件分類（`shots/v7/compare-7a-7b.txt`）。
- 7b-fast-1 はツールのバックグラウンドの上限（2 時間）で中断、7b-fast-2 は試験の補助関数 `openFnBtn` の待ち不足で B101/B104 失敗（記録して直した、判定は不変）。以後 runner は切り離して起動する。
- 7b の最終ビルドの写し：スクラッチの `ref7b-map.html`（`11c2c31d…`）と `ref7b-bridge.html`（`ae94be07…`）＝ 7c の比較の基準。引き継ぎ `docs/HANDOFF-7B.md`。

### 2026-12-05 14:15 UTC：7c 完了

- **7c 大阪：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10）。完全回帰 `shots/v7/runs/7c-fast-2`：300 項目・294 成功・失敗 0・未実施 3・未確認 3（126.6 分）。7b との差 430 件を全件分類（`shots/v7/compare-7b-7c.txt`）。
- 7c-fast-1 は qa4 の NAV のボタン待ち不足で中断（記録して直した、判定は不変）。
- 7c の最終ビルドの写し：スクラッチの `ref7c-map.html`（`b335954e…`）と `ref7c-bridge.html`（`69b74243…`）＝ 7d の比較の基準（env7d.sh を作る）。引き継ぎ `docs/HANDOFF-7C.md`。

### 2026-12-05 16:55 UTC：7d 完了

- **7d 札幌：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10）。完全回帰 `shots/v7/runs/7d-fast-1`：300 項目・294 成功・失敗 0・未実施 3・未確認 3（134.6 分）。7c との差 434 件を全件分類（`shots/v7/compare-7c-7d.txt`）。
- 7d の最終ビルドの写し：スクラッチの `ref7d-map.html`（`832d0e34…`）と `ref7d-bridge.html`（`9ddf3be9…`）＝ 7e の比較の基準（`env7e.sh`）。引き継ぎ `docs/HANDOFF-7D.md`。

### 2026-12-05 21:00 UTC：7e 完了

- **7e フランクフルト：Claude 自律ゲート通過・Owner 未承認**（`docs/PHASE7.md` §10）。完全回帰 `shots/v7/runs/7e-fast-2`：300 項目・294 成功・失敗 0・未実施 3・未確認 3（102.9 分）。7d との差 437 件を全件分類（`shots/v7/compare-7d-7e.txt`）。
- 7e-fast-1 は qa5b B101/B104（負荷のもとで 2 回目の地図タップが何も買わない）で NOT OK。`tapParcel` の選択待ち（補助だけ、判定は不変）で直した。
- 7e の最終ビルドの写し：スクラッチの `ref7e-map.html`（`b56dc4c9…`）と `ref7e-bridge.html`（`443b999d…`）＝ 7f の比較の基準（`env7f.sh`）。引き継ぎ `docs/HANDOFF-7E.md`。

### 2026-12-06 02:30 UTC：7f 完了

- パリ＋ソウル：Claude 自律ゲート通過・Owner 未承認（`shots/v7/runs/7f-fast-3`：300 項目・294/0/3/3、142.0 分、qa-verify OK）。詳細は `docs/PHASE7.md` §4f・§7.7・§10、`docs/HANDOFF-7F.md`。
- やり直しは 2 回。原因と直しは §5 に記録した：
  - 7f-fast-1：「地図のない都市」の確認先がパリのままだった → ラゴスに替えた。
  - 7f-fast-2：qa5e の BUG-01 の準備の幅が都市の増加で 300 文字を下回った → B を 2 週後に保存するようにした。
- 26 都市中 12 都市が実装済み。

### 次の作業（Phase 7g：サンフランシスコ＋ドバイ）— 2026-12-06 04:12 UTC 更新

- `7g-fast-1` は NOT OK で中断した。サンフランシスコの素材が型 `victorian` を登録し、ロンドン（UK の素材）の同名の型を上書きした。ロンドンの地図が変わり、qa6c Q03・Q12・Q13・Q14 が失敗した。qa6a N12 の newyork/ipad のタップも失敗しており、7g-fast-2 で再確認する。
- 型名を `sfvictorian` に直した（コミット 6713349）。`7g-fast-2` を 04:09 UTC に開始し、約 06:40 に終わる見込み。
- 終わったら次の 3 つを行う：
  - `node tests/qa-verify.js shots/v7/runs/7g-fast-2 --manifest docs/QA-MANIFEST-7G.json`
  - 7f との比較（`shots/v7/compare-7f-7g.txt`）
  - OK ならゲート（PHASE7 §7.8・§8・§10、HANDOFF-7G）、WEEKEND_FINAL_REPORT §3a、ZIP。
- 07:00 UTC までに終わらない、または NOT OK なら、サンフランシスコとドバイは「一部」とする。最後に通過した状態は 7f（12 都市）。
- 06:00 UTC までに独立 ZIP（最終報告・STATE・HANDOFF・7f のビルド）を送る。07:00 に定期実行を OFF にする。

### （参考）Phase 7a の作業手順

1. スクラッチの下書き（`chi-wip/`・`bue-wip/`：プロファイル・地区・素材・配線スクリプト・qa7.js・qa-manifest-7.js）を src・tests に入れる（全回帰の間はしない）。
2. 都市ごとに予備地 46（ind 14・com 12・res 20）を生成器の検査で選び、候補の固定ファイルを地図から書き出す。本編の用地 Lchi0/Lchi2・Lbue0/Lbue2 の用途を確認。
3. qa7（S01〜S14）と manifest 7、runner の手順（qa7・qa7-long）。三角形とヒープはロンドンと同じ予算で確認（共通素材は変えない）。
4. 全回帰 → PHASE7.md → ZIP。22 都市すべては期限内に終わらない見込み：Phase 7 は都市ごとの状態（実装済み・一部・未着手）を一覧で報告する。

### （参考）6C の作業手順

1. 6B と同じ手順（`docs/HANDOFF-6B.md`、`docs/PHASE6B.md` §4）：`profile-london.js`・`districts-london.js`・必要なら `assets-uk.js`、`CITY_ID_MAP`（本編 rev85 のロンドンの都市 ID を確認）、`GAME_TO_MAP`／`DISTRICT_ZONES.london`、`EXTRA_CITIES`、候補地の固定ファイル、nav の DCAM、econ-mock の built。
2. 調査メモ（出典つき）：シティの不規則な中世の街路、ジョージアン期のスクエアと連棟住宅、テムズ川の蛇行、ドックランズ（旧西インド・ドック、カナリー・ワーフ）。正確な配置は断定しない。
3. 試験 `tests/qa6c.js`（qa6b と同じ形で 4 都市）。既存の「ロンドンは地図なし」前提の試験（qa6b P11 のロンドン、qa5b C02 の都市数など）を確認。
4. 4 都市後の回帰：4 都市の同期・非表示都市の同期・都市切替・資金と会計・決定性・セーブ容量。香港で増えた JS ヒープと保存時間も再計測。
5. 全回帰の間は他のブラウザ試験を動かさない。

### （参考）6B の作業手順


1. 都市の追加はデータで：`src/profile-hongkong.js`・`src/districts-hongkong.js`・地域素材（必要なら `src/assets-hk.js`、`CE.TYPE_EXTRA` に登録）・`build.py` の ORDER・`src/profile-schema.js` の `CITY_ID_MAP`（hongkong:'hkg' — 本編 rev85 の都市 ID を必ず確認）・`econ-rev85-readonly.js` の `GAME_TO_MAP`／`MAP_TO_GAME`／`DISTRICT_ZONES.hongkong`・`bridge/patch-rev85.py` の `EXTRA_CITIES`・`fixtures/map/hongkong-candidates.json`（地図から書き出す）・`nav.js` の DCAM・`econ-mock.js` の built。
2. 調査（ウェブで出典を確認して §2 に書く）：香港島北岸（中環・金鐘・灣仔・銅鑼灣）、ビクトリア・ハーバー、九龍（尖沙咀・旺角・油麻地）、急な斜面（ミッドレベル）、埋め立て地、高密度の住宅塔。正確な配置を断定しない。
3. 試験：`tests/qa6b.js`（qa6a と同じ形：地図の検査・東京と NY の生成結果が 6A と同一・候補の固定ファイル・3 都市の割り当て・保存／復元・6B より前のセーブ・経済が原本と同一・長期 5 seed × 520 週を 3 都市で・壊れた表・都市切替・2〜3 都市の比較 N12 相当）。既存の試験で「香港は地図なし」を前提にしたものを確認（qa5 B0-03 の `other-map-city` の数、qa5b C02 の built の数、qa5e E02c など）。qa5b C01 の記録 `unplacedTokyo` は東京以外の理由も除く（判定外の記録の直し、PHASE6A §6）。
4. manifest 6B（6A の 259 ＋ 新しい項目、run の前に作る）、全回帰（`--plan fast --manifest docs/QA-MANIFEST-6B.json`、比較ビルドに 6A の地図と隔離コピー）、PHASE6B.md、ゲート、ZIP。
5. **全回帰の間は、他のブラウザ試験を同じ機械で動かさない**。
