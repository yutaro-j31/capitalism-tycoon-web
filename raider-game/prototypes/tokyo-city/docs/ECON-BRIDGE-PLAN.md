# 経済ブリッジの計画（地図 ↔ 本編 rev85）— Phase 4

**原則：マップはゲームの入口であり、経済活動の結果を描く世界です。経済状態の第二の正本ではありません。**

## 1. いまの形（試作）

```
 地図（CityMap） ──intent──▶ ブリッジ（CE.EconAdapter） ──▶ 経済モック（MockGame + econ-dev.js）
        ▲                                                          │
        └──────────── events（landState ほか、rev つき）◀───────────┘
        └──────────── snapshot（resync 用）◀──────────────────────┘
```

- 地図が送るのは**意図**（intent）だけです：`devBuy` `devPlan` `devStart` `devMerge`、QA の `qa*`、`nextWeek` など。
- 経済が判定し、成功したときだけイベントを返します。**失敗した要求は経済も地図も変えません**（`request()` は `{ok:false}` を返し、イベントは空）。
- 地図はイベントを描くだけです。金額はイベントの `amount` などの表示用の値で、地図が計算し直すことはありません。

## 2. 本編につなぐ手順（B1 以降は Owner の承認が必要。B1〜B4 の詳しい設計は `docs/BRIDGE-B1-B4.md`）

| 段階 | やること | 本編への変更 |
|---|---|---|
| B0 | 本編を読み取り専用のまま、snapshot（`S.sites` / `S.devp` / `S.props`）を地図の形に変換するアダプタを作る — **Phase 5 で実装済み**（`src/econ-rev85-readonly.js`、`?econ=rev85ro`、`docs/B0-ADAPTER.md`） | なし |
| B1 | 本編の `devBuy` / `devStart` / `devMerge` を、本編の画面と同じ引数で呼ぶ intent 変換を作る（本編の関数はそのまま） | 呼び出し口の追加だけ（要承認） |
| B2 | 本編の週処理（`devStep`）の結果から landState を作る（状態の差分から生成。rev は本編のセーブに持たせる） | セーブ項目の追加（要承認・移行が必要） |
| B3 | 用地と地図の区画の割り当てを本編のセーブに保存（`site.parcels`） | セーブ項目の追加（要承認） |
| B4 | 地図の操作を本編の画面の入口として有効化（NAV-MAP の「未接続」を順に接続） | UI の追加 |

## 3. 守ること

- 本編の経済ルール・乱数・会計・個人/法人資金の分離を変えない。
- 通常プレイのセーブを変えない（地図のセーブは別のキー `cityproto-state*`）。
- 地図がない旧セーブでも既定の地図を作る（LAND-21）。
- 地図側の失敗（描画できない区画など）は経済に戻さない。resync で揃える（LAND-23）。
- 本編の関数を呼んだと誤解させない：試作の画面にはすべて「試作」「QA」を表示する。

## 4. イベントの形

```js
{ eventId: 'mk-123', type: 'landState', rev: 42, cause: 'devStart',
  siteId: 'Ltyomarunouchi_p0010', parcels: ['tokyo.marunouchi.p0010'],
  phase: 'build', owner: 'ent.player', devId: 1, kind: 'office', gfa: 11827, cost: 65.05,
  progress: 0.31, ready: 3, buildingOwner: null, part: null, merged: null }
```

- `rev` は経済が採番し、増える一方。地図は区画ごとに最後の rev を覚えます。
- `gen`（建物の世代）は地図が `devId:着工週` から決めます。同じ着工の再送は同じ世代、新しい着工は新しい世代です。
