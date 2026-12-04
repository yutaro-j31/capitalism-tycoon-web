# S.map：地図の保存データ（Phase 5C・B3、Phase 5E で容量不足時の保全を追加、Phase 5E.1 で最後に正常保存した世代の控えを壊さないよう修正、Phase 5E Fix2 で失敗の分類と段階の進め方を修正。隔離コピーのみ）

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
| `atlas_capital_save_v1__phase5cd_bridge_copy_maprec.<tx>` | **Phase 5E.1**：容量不足で地図をセーブ本体から外したときの、**その保存だけの地図の控え**。`<tx>` は保存ごとに `crypto.getRandomValues` で作る 16 桁の 16 進（経済の乱数 `S.rs`・`Math.random` は使わない）。中身 `{kind:'atlas-map-recovery', v:2, tx, saveKey, at, lineage, week, gen, mapHash, map}`。セーブ本体の印（`evicted.tx`）か `_bak` の印が指している間は**上書きも削除もしない**。どちらからも指されなくなった控えだけ、次のコミット（本体の保存の成功）の後に片付ける（§8） | `__mapc.write` |
| `atlas_capital_save_v1__phase5cd_bridge_copy_maprec` | **Phase 5E の旧形式（v1、単一キー）**：5E の版が書いた控え。5E.1 は**読むだけ**（`v` のない印が指すとき）で、本体も `_bak` も指さなくなってから片付ける。5E.1 はこのキーに書かない | 5E の `__mapc.write`（5E.1 は読む・片付けるだけ） |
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
| 前回が容量不足の退避保存だった・控えが同じ世代 | **Phase 5E／5E.1** `restored-from-recovery`：印が指す控え（5E.1 の印 `v:2` は `_maprec.<tx>`、5E の印は `_maprec`）が、tx・保存キー（5E.1 のみ）・lineage（id・branch）・週・世代 `gen`・`mapHash`（記録の値と、地図から計算し直した値の両方）のすべてで一致したときだけ、その地図を全部戻す（予約・統合の系譜・保留・過去の割り当て・未知のフィールドも）。控えが未同期（`saved.stale`）の保存のものなら、`status().loadedStale` と理由に出す。控えは本体と `_bak` のどちらからも指されなくなってから片付ける |
| 前回が容量不足の退避保存だった・控えがない／別の世代 | **Phase 5E** `degraded`（縮退）：別の世代の地図は混ぜない。地図は経済から仮に組み立てて表示するが、**セーブには書かず**、印（`evicted`）をそのまま残す。警告を出し、本人が「地図データを読み込む」（書き出した控えのファイル。同じ世代のときだけ受け付ける）か「経済から作り直す」（確認つき、失われたものは戻らないと明記）を選ぶまで待つ。Phase 5C/5D の `rebuilt-after-evict`（黙って作り直し）は廃止 |
| 前回の保存のときに同期が失敗していた（`saved.stale`） | **Phase 5E** `restored-stale`：最後に同期できた表として読み、今の経済から同期し直す |
| `schemaVersion` が新しい | `future`：経済は普通に読み込む。地図データは**書き換えず**、セーブにそのまま残す。警告を出す |
| 壊れている（型・サイズ 2MB 超・ID・参照・重複・循環・未知の区画など） | `quarantined`：経済は普通に読み込む。元の地図データはセーブに残したまま。警告を出し、書き出し（エクスポート）と、本人が確認したときだけ作り直し（`regenerated`） |

検証（`__atlasMap.validate`）は経済のチェックサムとは別に行います：`schemaVersion`、`lineage` の形、`cities`、`entries` のキー（`site:` / `prop:` ＋ 空白なし 64 文字まで）と状態、区画の数と文字列、同じレイアウトなら区画が実在するか、有限の数値、`into` の参照先、区画の重複、統合の循環、全体のサイズ。

## 5. 失敗したとき（G313/G320、Phase 5E の E06/E07）

| 失敗 | 動き |
|---|---|
| 容量超過（QuotaExceededError） | ①そのまま → ②任意の履歴だけを外して再試行（`lastWrite.map = 'full-history-trimmed'`） → ③**Phase 5E.1**：地図全体を**新しい控えのキー** `_maprec.<tx>` に書き、**読み戻して**中身が書いたものと同じで印と照合できることを確かめ、そのあとでセーブ本体の地図を `evicted` の印（`v:2`・`tx`・lineage・cities・週・世代・`mapHash`・控えの有無）に置き換えて経済を優先して保存。**セーブ本体の書き込みがコミット点**です。メモリの `S.map` は全体のまま（次の保存でまた全体を試す）。警告「別の保存場所に控えを書いた」。前の保存の控え・正常なバックアップ `_bak` には触れない |
| ③で控えが書けない／読み戻しで一致しない | その新しい控えだけ取り下げ（書けていれば）、経済だけを `recovery:'none'`・`tx:null` の印で保存。警告は「地図データは**保存できていません**。書き出してください」。`lastWrite.map = 'lost'`。この状態でページを閉じて開き直すと `degraded`（前の世代の控えを今の世代のものと取り違えない：E06d） |
| ③で控えは書けたが本体が容量超過 | 新しい控え（まだどこからも指されていない）だけ取り下げ、控えなしの経済のみ（`economy-only-no-copy`）を 1 回だけ試す。これも失敗すれば**前の本体と、それが指す控えはそのまま**（E06a・E06c・E06e）。本編の「保存に失敗」の警告。`lastWrite.previous` に残った前の保存（週・地図の形）を出す |
| ③で本体が拒否（SecurityError）・その他のエラー | 新しい控えだけ取り下げ、再試行しない。前の本体と控えはそのまま（E06b） |
| 最初の書き込みの拒否（SecurityError など） | 削ったり外したりして再試行はせず（容量の問題ではないため）、控えも書かず、何も消さない（E06b）。例外をそのまま本編に返し、本編の「保存に失敗」の警告を出す |
| 同期の失敗（`__mapcSync('save')` の例外） | **Phase 5E**：経済の保存は止めない。`__mapcPersist()` は直前の表を書くが、`saved` を今週にせず `stale` を付ける（§2）。次の同期が成功すれば普通に戻る |
| バックアップの失敗 | 本編の既存の処理のまま。地図は関与しない（試験では別々に確認） |

- 地図が「保存できた」と表示することはありません。保存の成否は本編の表示だけです。
- **経済の保存と地図の保存は別に報告します**（Phase 5E、5E.1 で拡張）：`__atlasMap.status().lastWrite` の `trade`（`applied-in-memory`：取引はメモリでは成立している）、`economy`（`saved` / `not-saved`）、`map`（`full` / `full-history-trimmed` / `recovery-copy` / `lost` / `kept-stub` / `not-written` / `none`）、`previous`（`replaced`、または保存に失敗したとき残った前の保存 `{kept, week, map, tx}`）、`tx`（この保存の控えのキー）、`cleanup`（片付けた／残した／削除に失敗した控えとその理由）、`tries`。`status()` には `recovered`・`stale`・`loadedStale`・`syncOk`・`synced` も出ます。
- **取引の成立と保存の成立は別です**。地図からの操作の結果（B1）は「取引成立」を返し、保存の結果は `lastWrite` に別に出ます。
- 合成の試験です：容量の上限は `localStorage.setItem` を試験で差し替えて作っています（キーごと・接頭辞ごとの上限、生成元全体の合計の上限、拒否、削除の拒否。単位は JavaScript の文字列長＝UTF-16 のコード単位で、置き換えでは古い値を引く：`tests/qa5e-quota.js` の冒頭）。実機の Safari の上限・自動削除は未確認（`docs/NOT-VERIFIED.txt`）。

## 6. ログの保持（OD5B-07）

- B2 の生ログは保存しません。メモリに、今の epoch の直近 52 ゲーム週、最大 10,000 件。週単位（1 週だけで上限を超えるときは操作単位）で捨て、操作の途中では切りません。捨てた範囲より前を求められたら `truncated` の欠落として全体を同期し直します。
- 地図の正しさに要る確定事実（売却竣工の建物、統合の吸収関係、確定した解放、会社消滅時の建物）は、生ログを捨てる前に `alloc` に反映します（`entries` の `state`・`into`・`quarantine`）。`history`（任意）を削っても、これらは消えません。
- 実測（G322：5 seed × 520 週・積極開発）は `docs/PHASE5C.md` の表にあります。

## 7. 旧版との互換（G317）

`S.map` を知らない原本の rev85（添付 `31de292d…`）で新しいセーブを読み込むと、経済は同じに読めて、`S.map` は消されずにそのまま残りました（実測、`docs/PHASE5C.md`）。ただし旧版はこれを更新しないので、旧版で進めたセーブを新しい版で開くと、地図は経済と照合し直します。逆向きの互換はこの実測の範囲を超えて約束しません。

## 8. Phase 5E.1：保存の状態遷移（控えの世代を壊さない）

**不具合（5E）**：控えのキーが 1 つ（`_maprec`）だったため、A を控えつきで保存したあと、B の保存で ③ に入ると B の控えが A の控えを上書きし、B の本体が失敗するとその控えを「成立しなかった保存の控え」として消していました。本体は A の印のまま、A の控えは消えるので、次の起動は `degraded`（`recovery-copy-missing`）になり、A の地図（統合の系譜・保留など）が失われました（修正前の再現：`shots/v5e1/p0-before/`、E06a・E06e）。同じ理由で、`_bak` が指していた控えも、次の完全な保存で消していました。

**設計（5E.1）**：

1. 控えは保存ごとに別のキー `_maprec.<tx>`。既存の控えを上書きしない。
2. 順番：新しい控えを書く → 読み戻して照合 → セーブ本体を書く（**コミット点**）→ コミットできたときだけ片付け。
3. 片付け（コミットの後だけ）：本体の印と `_bak` の印が指す控えは残す。残りのうち、**同じ lineage id** の控えで、このページが書いたもの、または書かれてから 60 秒（`GRACE_MS`）を過ぎたものだけ消す。別の lineage・読めない記録・接頭辞が同じ未知のキー（`_maprec.zzz` など）・別スロットのキーは消さない。削除が失敗しても保存は成立し、次のコミットでやり直す。
4. 本体が書けなかったら、取り下げるのはこの保存で書いた新しい控えだけ。

| 強制終了した時点 | 次の起動で戻るもの（E06f で全境界を確認） |
|---|---|
| 新しい控えを書く前・書いた後（本体の前） | 前の本体＋前の控え＝**前の世代**（経済・地図とも）。新しい控えは孤児として残り、後のコミットで片付く |
| 本体を書いた後（片付けの前・後） | 新しい本体＋新しい控え＝**新しい世代** |

| 起動時の本体 | 読む控え | モード |
|---|---|---|
| 地図全体（`alloc`） | なし | `restored`（`stale` なら `restored-stale`） |
| 5E.1 の印 `{v:2, tx, recovery:'copy'}` | `_maprec.<tx>` | 照合が通れば `restored-from-recovery`、通らなければ `degraded`（控えは消さない） |
| 5E.1 の印 `{v:2, recovery:'none'}` | 読まない | `degraded`（`map-not-saved`） |
| 5E の印（`v` なし、`mapHash` あり） | `_maprec`（旧形式 v1） | 照合が通れば `restored-from-recovery`（`from: recovery-copy-v1`）、通らなければ `degraded` |
| 5C/5D の印（`mapHash` なし） | 読まない | `degraded` |
| `S.map` なし（旧 rev85） | — | `rebuilt-old-save` |

**移行**：5E の単一の控えは書き換えません（読むだけ）。そのため移行の失敗で旧データが壊れることはありません。5E の印を持つセーブを 5E.1 で保存し直すと、本体は新しい形になります。旧キーは `_bak`（起動時に本体を写す）が指している間は残り、どちらからも指されなくなったコミットで片付きます（E06h）。

**容量の代償**：控えを書く瞬間には、本体（前の世代）・前の世代の控え・`_bak` が指す控え・新しい控えが同時に置かれます。新しい控えを書くには、地図 1 つ分の空きが要ります（東京の地図の実測：120 週で約 3,900 文字、520 週で約 1.6 万文字、1,040 週（統合あり）で 2.3〜2.5 万文字。セーブ本体は 520 週で約 90〜97 万文字。qa5e E04/E05 の `mapBytes`・`saveBytes`）。生成元全体の上限で地図 1 つ分の空きもないときは、経済だけを保存し、地図は「保存できていない」と警告して書き出しを促します（E06g）。5E は控えを上書きしていたので、この空きは要りませんでしたが、その代わり前の世代を失うことがありました。

**複数タブ**：経済の本体は、rev85 と同じく最後に書いたタブが勝ちます（rev85 にタブ間の排他はありません）。**単一書き手が前提**です。そのうえで控えについては、他のタブが直前（60 秒以内）に書いた控えは片付けない、自分の古い控えと古い孤児は片付ける、最後にコミットした本体の世代が経済・地図とも戻る、を確かめています（E06l）。60 秒の猶予はタブ間の時刻のずれや、遅い端末での控えから本体までの時間がそれより短いことを前提にしています。

## 9. Phase 5E Fix2：失敗の分類と、次の段階へ進む条件

**不具合（5E.1）**

- **BUG-01**：次の段階へ進むかどうかを、試行ログ `tries` の**最後の行**で決めていました。控えつきの本体が容量不足で失敗すると、新しい控えを取り下げた行（`new-copy-taken-back`）がその後ろに入るので、「容量不足ではない」と読み違え、控えなしの経済のみの再試行（`economy-only-no-copy`）に進みませんでした。最後に投げる例外の種類も同じ行から決めていました。
- **BUG-02**：控えの書き込み・読み戻しが失敗したら、**理由を問わず**控えなしの経済のみを書いていました。書き込み拒否（SecurityError）・その他のエラー・読み戻しの検証失敗でも、容量不足と同じ扱いで B の経済だけが保存され、地図は失われていました。

**設計（Fix2）**

1. **分類**（`kind()`）：`SecurityError`（名前または code 18）を**最初**に見る → `QuotaExceededError`／`NS_ERROR_DOM_QUOTA_REACHED`／code 22・1014 → メッセージに拒否の語 → 最後に、名前が汎用（`Error`・`DOMException`・空）のときだけメッセージの quota の語。拒否のメッセージに quota の語があっても容量不足にしません。
2. **原因と後処理を分ける**：この保存の失敗は変数 `fail = {stage, kind, message}` が持ちます。`fail` を書き換えるのは「本体の書き込み」「新しい控えの書き込み」「新しい控えの読み戻しの照合」の 3 つだけです。新しい控えの取り下げは `tries` と `newCopy` に記録するだけで、`fail` にも、次の段階の判断にも、投げる例外の種類にも使いません（試行ログの行を読んで判断する作りをやめた理由：ログは後から行が増えるので、行の位置に意味を持たせると後処理 1 行で判断が変わる）。
3. **進むのは `fail.kind === 'quota'` のときだけ**。`refused`・`error`・`verify` はその場で止め、前のセーブをそのまま残します。
4. `obj.map` と履歴の一時的な差し替えは `try/finally` で必ず戻します。

| 段階（`tries` のラベル） | 失敗が容量不足 | 失敗がそれ以外（拒否・その他・検証） |
|---|---|---|
| `full` | 履歴があれば `history-trimmed`、なければ控えの経路へ | 停止 |
| `history-trimmed` | 履歴を戻して控えの経路へ | 停止（履歴は記憶上に戻す） |
| `recovery-copy`（書き込み） | 控えなしの経済のみ `economy-only`（印 `recovery:'none'`） | 停止。何も書かれていない |
| `recovery-copy`（読み戻しの照合。失敗は `verify`） | — | 停止。確認できなかった新しい控えだけ取り下げ |
| `economy-only`（控えつきの印） | 新しい控えを取り下げ、控えなしの `economy-only-no-copy` を 1 回だけ再試行 | 停止。新しい控えを取り下げ |
| `economy-only`／`economy-only-no-copy`（控えなしの印） | 停止 | 停止 |

- 再試行は、取り下げが失敗していても行います。再試行で書く印は控えを名指ししない（`tx:null`、`recovery:'none'`）ので、残った控えが B の地図として読まれることはありません。残った控えは `lastWrite.newCopy.orphan` に記録し、後のコミットの片付け（このページが書いた控え、または 60 秒を過ぎた同じ lineage の孤児）で消えます。
- 停止したときは、ストレージの本体・既存の控え・`_bak` に触りません（消すのはこの保存で書いた新しい控えだけ）。
- 本体が書けたあとの片付けの失敗は、保存の成否を変えません（`lastWrite.cleanup.failed` に別に記録）。

**記録**（`__atlasMap.status().lastWrite`、Fix2 で増えた欄）

| 欄 | 中身 |
|---|---|
| `failure` | 失敗したときだけ `{stage, kind, message}`。`stage` は上の表のラベル（読み戻しは `recovery-copy-verify`）、`kind` は `quota`／`refused`／`error`／`verify` |
| `error` | 投げた例外の `{name, message}`。名前は `quota`→`QuotaExceededError`、`refused`→`SecurityError`、`verify`→`MapCopyVerifyError`、`error`→`Error`（rev85 の `save()` が受けて「セーブに失敗しました」を出す） |
| `newCopy` | この保存で作ろうとした控えの `{key, written, verified, takenBack, takeBackError, orphan}`。原因とは別の欄 |

既存の欄（`trade`＝取引は記憶上で成立、`economy`＝本体、`map`＝地図、`previous`＝ストレージに残る前のセーブ、`tries`、`cleanup`）の意味は 5E.1 のままです。

**表示**：保存に失敗したとき（地図が通常の状態のとき）は、警告の帯 `not-saved` に原因（空き不足／書き込み拒否／控えを読み戻せない／書き込みエラー）と「保存されているのは前回のセーブ（N 週）のまま」を出します。次に保存が成立したら消えます。縮退・隔離・未来版の帯があるときは置き換えません（その場合も本編の「セーブに失敗しました」と `lastWrite` は出ます）。

**片付けの保守的な扱いを 1 つ追加**：`_maprec.<tx>` の記録で `v` が 2 でないもの（この版が書かない版）は、lineage が同じでも消しません（`unknown-version`）。F2-12 で、未来版の印をつけた同じ lineage の控えがコミット後の片付けで消えるのを見つけたためです。
