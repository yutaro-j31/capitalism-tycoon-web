# 引き継ぎ：Phase 5C/5D の終わり（次のチャット用）

> **Phase 5E のあとは `docs/HANDOFF-5E.md` を読んでください。** このファイルは Phase 5C/5D の終わりの記録として残しています。

次のフェーズを新しいチャットで始めるときに、最初にこのファイルを読ませてください。

## 0. 新しいチャットに渡すもの

- このファイル（リポジトリにあるので、ブランチ名を伝えれば読めます）
- **添付の原本 rev85 の HTML**（sha256 `31de292d8fc14c87784cbccd96ccf2077e9f3374189cf657714dccb8d77a1683`）。リポジトリには入っていません。隔離コピーはこれから作るので、無いと試験を流せません。受け取ったら sha256 を照合すること
- 次のフェーズの仕様書
- 参考：`tokyo-city-phase5c-5d.zip`（結果・画像・QA JSON。作り直せるので必須ではない）

## 1. 場所

- リポジトリ `yutaro-j31/capitalism-tycoon-web`、ブランチ `claude/gallant-brown-xuzplh`（PR なし）
- 試作のフォルダ：`raider-game/prototypes/tokyo-city`
- 変えてはいけないもの：`raider-game/index.html`（sha256 `6d7cb406…9023`）、添付の原本 rev85（`31de292d…1683`）、main、配布版、別ゲーム Capitalism Tycoon Web

## 2. 作り方と試験

```
python3 build.py                                    # → dist/tokyo-city.html（地図）
python3 bridge/patch-rev85.py <添付 rev85.html> dist/tokyo-city.html dist/atlas-rev85-bridge.html   # 隔離コピー
GAME=dist/atlas-rev85-bridge.html REV85=<添付 rev85.html> node tests/qa5h.js all   # H01〜H08（約 18 分）
GAME=… REV85=… node tests/qa5c.js all                # G301〜G324（約 12 分）
GAME=… node tests/qa5d.js all                        # G401〜G413（約 20 分）
GAME=… REV85=… REG=<qa3/4/5 の結果> node tests/qa5b.js all   # 5B の回帰（約 21 分）
OUT=<dir>/reg3/ node tests/qa3.js                    # 約 23 分
OUT=<dir>/ REG3=<dir>/reg3/qa-report.json node tests/qa4.js all   # 約 90 分
OUT=<dir>/qa5 REG=<dir> node tests/qa5.js all        # 約 5 分
```

- 試験は 1 本ずつ流すこと。並行に流すと SwiftShader（CPU で WebGL を描く）の取り合いで時間の試験が落ちます（qa3 の「ロック中の機能を検索から開く」で確認済み）
- 長い試験はバックグラウンドの上限（2 時間）に注意。全部を 1 つのジョブでつなぐと止められます

## 3. 状態

- 結果：`docs/PHASE5C.md` §7、`docs/PHASE5D.md` §7
- 保存の形：`docs/SAVE-MAP-SCHEMA.md`
- Owner の判断と、お願いしていること：`docs/OWNER-DECISIONS.md` §2（大規模用地の追加エリア、地図をメイン画面にの扱い、実機の計測、Phase 6 の着手）
- 確かめていないこと：`docs/NOT-VERIFIED.txt`

## 4. 次のフェーズの前に気をつけること

- 正式統合は Phase 8。それまで本編の原本には入れない
- 海外展開（NY）は Owner の判断待ち（`docs/NY-SPEC-GAP.md`）
- 東京の長期プレイでは 3,600〜7,400㎡ の用地が地図に収まらない（G322：28 件中 15 件が未配置）。追加エリアの承認があれば、第 1・2 層の ID を変えずに第 3 層として足す
- 地図からの要求は epoch・rev・世代（gen）を添える。本編の操作のたびに地図を自動更新する（`window.__b5notify`）。これを外すと本編のタブのあとの地図のタップが一度断られる
- 試験の手順で変えたこと（地図のボタンは当たり判定を確かめてからフレーム内のクリック、パネルのスクロール、待ち時間を条件待ちに）は各試験のコメントと `docs/PHASE5D.md` §7 に記録
