# S.map：地図の保存データ（Phase 5C・B3、Phase 5E で容量不足時の保全を追加。隔離コピーのみ）

本編のセーブ（`stamp()` が作る JSON）の中に、地図専用の名前空間 `S.map` を置きます。**経済の正本は複製しません**（所有者・現金・借入・工事の進み具合・面積・価格は本編の `S` だけにあり、地図はそこから毎回計算します）。

- 実装：`bridge/patch-rev85.py` の `__mapc`（本編のページで動くコーディネータ。地図の iframe ではありません）
- 試験：`tests/qa5c.js`（G301〜G324）、`tests/qa5h.js` の H07（保存キー）、`tests/qa5e.js save`（E06〜E08：容量不足・同期失敗・旧セーブ）
- 対象は隔離コピー `dist/atlas-rev85-bridge.html` だけです。原本の rev85・main・配布版・Capitalism Tycoon Web には書きません。

## 1. 保存キー（実装から取得。H07 で照合）

隔離コピーの `SAVE_KEY` は、本編の名前に接尾辞 `__phase5cd_bridge_copy` を付けたものです。

| キー | 中身 | 書く人 |
|---|---|---|
| `atlas_capital_save_v1__phase5cd_bridge_copy` | セーブ本体（経済 `S` ＋ `S.map`） | 本編の `save()`（B3 で `__mapc.write` を経由） |
| `atlas_capital_save_v1__phase5cd_bridge_copy_bak` | 本編のバックアップ（起動時に正常なセーブを写す。本編の `boot()` の既存の仕組み） | 本編 |
| `atlas_capital_save_v1__phase5cd_bridge_copy_n` | 本編のセーブ回数カウンタ | 本編 |
| `atlas_capital_save_v1__phase5cd_bridge_copy_broken` | 読めなかったセーブの退避（本編の既存の仕組み） | 本編 |
| `atlas_capital_save_v1__phase5cd_bridge_copy_maprec` | **Phase 5E**：容量不足で地図をセーブ本体から外したときの、**同じ世代の地図の控え**（`{kind:'atlas-map-recovery', v:1, lineage, week, gen, mapHash, map}`）。次に地図ごと完全に保存できたときに消す | `__mapc.write` |
| `atlas_capital_save_v1__phase5cd_bridge_copy_mapmain` | 「地図をメイン画面に」の設定（`1` / なし）。端末ごとの表示設定 | 隔離コピーのオーバーレイ（5D） |
| `cityproto<STORE>` | 地図の表示設定（スタイル・時刻・ラベル・マーカー・アニメ） | 地図 iframe |
| `cityproto-fav<STORE>` | 地図のお気に入り施設 | 地図 iframe |

- デモ版・体験版のキー（`atlas_capital_demo_v1…`・`atlas_capital_save_v1_trial…`）にも同じ接尾辞が付きます。
- 地図の iframe は、本編接続モード（`econ=rev85bridge`）では `cityproto-state…`（地図の試作の経済）と `cityproto-ro-alloc…`（Phase 5 B0 の外部の割り当て表）を**読みも書きもしません**。割り当ては `S.map` だけです。旧 B0 の外部表は、seed や会社名が同じというだけでは取り込みません（OD5B-01、§3.3）。
- 消してよいのは上の隔離コピーのキーだけです。接尾辞のない `atlas_capital_save_v1` とその `_bak`・`_n`・`_broken`（本物のセーブ）は消さないでください。手順：ブラウザの開発ツールで `Object.keys(localStorage).filter(k => k.includes('__phase5cd_bridge_copy')).forEach(k => localStorage.removeItem(k))`。

## 2. 形（schemaVersion 1）

```jsonc
"map": {
  "schemaVersion": 1,
  "lineage": { "id": "<32 桁の 16 進>", "branch": "<16 桁>", "parent": "<16 桁> | null", "created": { "week": 0, "at": "ISO 時刻" } },
  "cities": { "tyo": { "layoutVersion": "tokyo-L4.0", "candHash": "<候補表のハッシュ>" } },
  "alloc": { "tyo": {
      "schema": "alloc/1", "mapCity": "tokyo", "layoutVersion": "tokyo-L4.0",
      "entries":  { "site:Ltyo0": { "state": "occupy", "cand": "tokyo.chiyoda.p0012", "parcels": ["…"], "devId": 3, "last": 41, "tier": 2, "into": null,
                                    "quarantine": { "reason": "…", "lastConfirmedWeek": 40, "econId": "dev:3" } /* 保留のときだけ */ } },
      "devLinks": { "3": "site:Ltyo0" },
      "history":  [ /* 任意の表示用履歴。新しい 1,000 件まで */ ]
  } },
  "saved": { "week": 41, "gen": 7 /* , "stale": { "week": 42, "gen": 9 }  Phase 5E：同期に失敗したまま保存したときだけ */ }
  /* 知らないフィールドは、読んだときのまま残して書き戻します */
}
```

| 項目 | 意味 | 経済の複製か |
|---|---|---|
| `lineage.id` | 1 つのゲームの系統。`crypto.getRandomValues` の 128 ビット。最初に 1 回だけ作り、改名・再読込・普通の保存・エクスポート/インポートでは変わらない | いいえ |
| `lineage.branch` / `parent` | 明示的に「別のゲームとして複製」したときだけ新しい branch（64 ビット）を作り、`parent` に元の branch を入れる | いいえ |
| `cities.<id>.layoutVersion` | 区画 ID の基準。違えば Phase 4 のアンカー移行。合わないものは理由つきで未配置（`anchor-missing`）。既存の配置は黙って動かさない | いいえ |
| `alloc.<id>.entries` | 経済のキー（`site:<用地 ID>` / `prop:<物件 ID>`）→ 候補・物理区画・状態（`reserve` / `occupy` / `retain` / `release` / `merged` / `quarantine` / `vanished`）、統合の吸収先 `into`、第 2 層の印 `tier` | いいえ（どこに描くかだけ） |
| `state: 'retain'` | 経済からは消えたが地図が残す建物（売却済みの竣工建物）。確定イベント（`completed-sold`）が出所 | いいえ |
| `state: 'quarantine'` / `'vanished'` ＋ `quarantine{reason, lastConfirmedWeek, econId}` | 理由が確定できない消失、会社消滅で建物が立っているもの。推測で解放しない。後の**確定**イベントだけが動かす | いいえ |
| `state: 'merged'` ＋ `into` | 統合で吸収された用地と吸収先 | いいえ |
| `alloc.<id>.history` | 表示用の任意の履歴。上限 1,000 件（OD5B-07）。容量不足では最初にここを削る | いいえ |
| `saved` | 割り当て表が最後に同期できた週と B2 の世代。**Phase 5E**：その保存の直前の同期が失敗していたら、`week`/`gen` は最後に同期できた時点のままにし、`stale: {week, gen}` に保存した時点を書く（古い表を今週の表として扱わない） | いいえ |
| `evicted` | 容量不足の保存のときだけ（`alloc` の代わり）：`{week, gen, reason:'quota', bytes, mapHash, recovery:'copy'\|'none'}`。`mapHash` は控えと照合するための、外した地図全体のハッシュ | いいえ |

**保存しないもの**：B2 の生ログ、カーソル（`epoch` / `rev`）、要求キャッシュ（`reqId`）、カメラ、描画品質、3D の物体。カーソルと epoch は実行時だけのもので、読み込み後は必ず本編の今の状態から全体を同期し直します（`gap: 'load'`）。

## 3. いつ書くか（§3.2 の順番）

本編の `stamp()` の最後を次の順にしました（`stamp()` は 1 回だけ実行。二重実行なし）。

1. 本編がこれまでどおり経済を確定する（`devPurge`・`snSyncAll` など、`stamp()` の既存の処理）
2. `__mapcSync('save')`：B2 の確定イベントをその時点まで消化し、割り当て表を更新する（地図を開いているか、WebGL が使えるかに関係なく、本編のページで実行）
3. `__mapcPersist()`：割り当て表を `S.map` に書く
4. `S.chk = finSig(S)`：本編のチェックサム（`S.map` を含めた JSON 全体に対して。経済のチェックサムの検証は弱めていません）
5. `JSON.stringify` → `__mapc.write(SAVE_KEY, …)`

このため、経済の操作と地図の割り当ては**常に同じ世代の JSON** に入ります。地図の iframe の `refresh` を待ちません（G318）。地図の処理が例外を出しても `__mapcSync` / `__mapcPersist` が受け止め、経済の保存は止めません（エラーは診断に記録）。週の自動進行・通常 UI・地図からの操作（B1）・エクスポート・バックアップは、すべて同じ `stamp()` を通ります。

## 4. 読み込み

| 状況 | 動き（`window.__atlasMap.status().mode`） |
|---|---|
| `S.map` がある・版が分かる | `restored`：保存した割り当て表を使い、今の経済と照合して続ける |
| `S.map` がない（旧 rev85 のセーブ） | `rebuilt-old-save`：経済から決定的に割り当て直す（同じ経済なら同じ結果。G301/G302）。lineage はこのとき 1 回だけ作る |
| `layoutVersion` が違う | `migrated`：アンカー（区画の中心点）で移行。合わないものは理由つき未配置 |
| 前回が容量不足の退避保存だった・控えが同じ世代 | **Phase 5E** `restored-from-recovery`：`_maprec` の控えが lineage（id・branch）・週・`mapHash` のすべてで印と一致したときだけ、その地図を全部戻す（予約・統合の系譜・保留・過去の割り当て・未知のフィールドも）。次の完全な保存で控えを消す |
| 前回が容量不足の退避保存だった・控えがない／別の世代 | **Phase 5E** `degraded`（縮退）：別の世代の地図は混ぜない。地図は経済から仮に組み立てて表示するが、**セーブには書かず**、印（`evicted`）をそのまま残す。警告を出し、本人が「地図データを読み込む」（書き出した控えのファイル。同じ世代のときだけ受け付ける）か「経済から作り直す」（確認つき、失われたものは戻らないと明記）を選ぶまで待つ。Phase 5C/5D の `rebuilt-after-evict`（黙って作り直し）は廃止 |
| 前回の保存のときに同期が失敗していた（`saved.stale`） | **Phase 5E** `restored-stale`：最後に同期できた表として読み、今の経済から同期し直す |
| `schemaVersion` が新しい | `future`：経済は普通に読み込む。地図データは**書き換えず**、セーブにそのまま残す。警告を出す |
| 壊れている（型・サイズ 2MB 超・ID・参照・重複・循環・未知の区画など） | `quarantined`：経済は普通に読み込む。元の地図データはセーブに残したまま。警告を出し、書き出し（エクスポート）と、本人が確認したときだけ作り直し（`regenerated`） |

検証（`__atlasMap.validate`）は経済のチェックサムとは別に行います：`schemaVersion`、`lineage` の形、`cities`、`entries` のキー（`site:` / `prop:` ＋ 空白なし 64 文字まで）と状態、区画の数と文字列、同じレイアウトなら区画が実在するか、有限の数値、`into` の参照先、区画の重複、統合の循環、全体のサイズ。

## 5. 失敗したとき（G313/G320、Phase 5E の E06/E07）

| 失敗 | 動き |
|---|---|
| 容量超過（QuotaExceededError） | ①そのまま → ②任意の履歴だけを外して再試行 → ③**Phase 5E**：地図全体を控えのキー `_maprec` に先に書き、セーブ本体の地図を `evicted` の印（lineage・cities・週・世代・`mapHash`・控えの有無）に置き換えて経済を優先して保存。メモリの `S.map` は全体のまま（次の保存でまた全体を試す）。警告「別の保存場所に控えを書いた」。正常なバックアップ `_bak` は壊さない |
| ③で控えも書けない | 経済だけを保存し、警告は「地図データは**保存できていません**。書き出してください」（書き出しボタン。メモリの地図全体を控えの形で書き出す）。`lastWrite.map = 'lost'`。この状態でページを閉じて開き直すと `degraded` |
| ③で経済も書けない | 何も保存されないので、書いた控えも消す（成立しなかった保存の控えを残さない）。本編の「保存に失敗」の警告 |
| 書き込みの拒否（SecurityError など） | 削ったり外したりして再試行はしない（容量の問題ではないため）。例外をそのまま本編に返し、本編の「保存に失敗」の警告を出す |
| 同期の失敗（`__mapcSync('save')` の例外） | **Phase 5E**：経済の保存は止めない。`__mapcPersist()` は直前の表を書くが、`saved` を今週にせず `stale` を付ける（§2）。次の同期が成功すれば普通に戻る |
| バックアップの失敗 | 本編の既存の処理のまま。地図は関与しない（試験では別々に確認） |

- 地図が「保存できた」と表示することはありません。保存の成否は本編の表示だけです。
- **経済の保存と地図の保存は別に報告します**（Phase 5E）：`__atlasMap.status().lastWrite` の `economy`（`saved` / `not-saved`）と `map`（`full` / `recovery-copy` / `lost` / `kept-stub` / `not-written` / `none`）。`status()` には `recovery`・`recovered`・`syncOk`・`synced` も出ます。
- **取引の成立と保存の成立は別です**。地図からの操作の結果（B1）は「取引成立」を返し、保存の結果は `lastWrite` に別に出ます。
- 合成の試験です：容量の上限は `localStorage.setItem` を試験で差し替えて作っています。実機の Safari の上限・自動削除は未確認（`docs/NOT-VERIFIED.txt`）。

## 6. ログの保持（OD5B-07）

- B2 の生ログは保存しません。メモリに、今の epoch の直近 52 ゲーム週、最大 10,000 件。週単位（1 週だけで上限を超えるときは操作単位）で捨て、操作の途中では切りません。捨てた範囲より前を求められたら `truncated` の欠落として全体を同期し直します。
- 地図の正しさに要る確定事実（売却竣工の建物、統合の吸収関係、確定した解放、会社消滅時の建物）は、生ログを捨てる前に `alloc` に反映します（`entries` の `state`・`into`・`quarantine`）。`history`（任意）を削っても、これらは消えません。
- 実測（G322：5 seed × 520 週・積極開発）は `docs/PHASE5C.md` の表にあります。

## 7. 旧版との互換（G317）

`S.map` を知らない原本の rev85（添付 `31de292d…`）で新しいセーブを読み込むと、経済は同じに読めて、`S.map` は消されずにそのまま残りました（実測、`docs/PHASE5C.md`）。ただし旧版はこれを更新しないので、旧版で進めたセーブを新しい版で開くと、地図は経済と照合し直します。逆向きの互換はこの実測の範囲を超えて約束しません。
