# 東京3D都市マップ：ID管理と CityMap API の設計（Phase 2.5）

この資料は、地図とゲーム本編（経済シミュレーション）をつなぐための設計です。地図側は試作として動いています。本編への統合は、Owner の承認後に行います。

## 1. 基本方針

- **正本はゲーム側に置きます。** 描画エンジンは状態を表示するだけです。所有者・施設の場所・建て替えなどの状態は、地図が持つ一時的なデータではありません。ゲームが持つ JSON（`CityState`）を地図に渡して表示します。
- **形とIDは分けます。** 描画モデル（`modelId`）は、デザイン（A/B/C）、詳細度（LOD）、建て替えによって変わります。所有権は敷地（`parcelId`）と経済主体（`entityId`）に付けます。そのため、見た目が変わっても所有権は失われません。
- **同じ設定なら、同じ街になります。** 地図の乱数は経済の乱数と別系統で、敷地の配置と ID は決定論的です。A/B/C のデザインを切り替えても、ページを再読み込みしても、配置と ID は同じです（テストで確認済み）。
- **お金は動かしません。** 売買・出店・建て替えの API は「見た目の反映」だけです。資金移動や会計処理は本編の経済エンジンが行います。地図 API に金額の引数はありません。

## 2. ID の種類

| ID | 例 | 何を表すか | 変わるとき |
|---|---|---|---|
| cityId | `tokyo` | 都市 | 変わらない |
| districtId | `tokyo:marunouchi` | 地区（7つのコア地区と接続地区） | 変わらない。サブエリア（`shinjuku-yokocho` など）は `subAreaId` として別に持つ |
| parcelId | `tokyo.marunouchi.p0006` | 土地（敷地） | レイアウト版（`layoutVersion`）が変わったときだけ。移行処理あり（後述） |
| buildingId | `B:tokyo.marunouchi.p0006:2` | その敷地に建っている物理的な建物 | 建て替え・建設開始で末尾の世代番号が1つ増える。古いIDは履歴に残る |
| facilityId | `hq`, `bank`, `store:0003` | ゲーム上の機能（本社・銀行・店舗など） | 変わらない。移転しても同じID |
| entityId | `ent.player`, `ent.rival.shinjuku` | 企業・個人などの経済主体（所有者・運営者） | 変わらない |
| modelId | `office@B:1x9k2a:f12` | 描画しているモデル（種類@デザイン:形の種:階数） | デザインの切り替え・建て替え・階数の変更で変わる。**同一性の判定には使わない** |

詳細度（LOD）を切り替えても、どの ID も変わりません。外形・位置・色も変わりません。構造に使う乱数はどの LOD でも同じだからです。

### 個人と企業の区別

自宅の所有者は `ent.player.person`（あなた個人）、本社や工場の所有者は `ent.player`（あなたの会社）です。主体を分けているので、地図の上でも個人の資産と企業の資産は混ざりません。

## 3. 状態（CityState）

```json
{
  "v": 1, "cityId": "tokyo", "layoutVersion": "tokyo-L2.5.1",
  "parcels": {
    "tokyo.nihonbashi.p0012": { "owner": "ent.player", "anchor": { "x": 131.5, "z": -88 } },
    "tokyo.marunouchi.p0018": { "type": "tower", "floors": 38, "gen": 2, "status": "construction", "anchor": { "x": -95, "z": 40 } },
    "tokyo.ginza.p0021": { "store": { "brand": "キャピタリア・カフェ", "color": "#1f7a5a", "open": true, "facilityId": "store:0001" }, "anchor": { "x": 118, "z": 66 } }
  },
  "facilities": {
    "hq": { "parcelId": "tokyo.shinjuku.p0026", "anchor": { "x": -213, "z": 53 } },
    "store:0001": { "parcelId": "tokyo.ginza.p0021", "def": { "id": "store:0001", "cat": "store", "entity": "ent.player" } }
  },
  "entities": { "ent.player": { "name": "あなたの会社", "rel": "self" } },
  "history": [ { "n": 7, "kind": "rebuild", "parcelId": "tokyo.marunouchi.p0018", "retired": "B:tokyo.marunouchi.p0018:1", "gen": 2 } ]
}
```

- 変更した敷地だけを記録します。記録がない敷地は、生成されたままの状態です。
- `anchor` はその敷地の中心座標です。レイアウトが変わったときに、これを使って新しい敷地に移行します。
- `history` には、取り壊した建物のIDとすべての変更を残します（上限500件）。
- 試作では、状態をブラウザの保存領域に置いています。本編ではセーブデータ側に持たせ、地図には `importState()` で渡す想定です。**地図のセーブ形式は本編のセーブデータとは独立しています。本編のセーブには触れていません。**

## 4. 移行処理（レイアウト版が変わるとき）

生成器を改良したり地区を描き直したりすると、敷地の分け方が変わり、`parcelId` が変わることがあります。そのため、移行は次の手順で明示的に行います。

1. 状態の `layoutVersion` が、地図の `layoutVersion` と違えば、`CE.migrateState()` を実行します。
2. 変更が記録された敷地と施設ごとに、`anchor` 座標を含む新しい敷地を探します。見つからなければ、25 m 以内で最も近い敷地を使います。
3. 移した敷地には `migratedFrom`（元の parcelId）を残し、移行の記録を `history` に追加します。
4. 置き場が見つからなかったものは消さずに `unplaced` として返し、ゲーム側の判断に任せます。

敷地の**分割・統合**も、同じ仕組みで扱う想定です。

- **分割**：元の `parcelId` を親として残し、子の敷地 `…p0012a` / `…p0012b` に所有権を引き継ぎます。
- **統合**：新しい ID を作り、元の2つの ID を `mergedFrom` に記録します。

この試作で実装しているのは座標による自動移行までです。分割・統合の操作 API は未実装です。

## 5. CityMap API（試作で動いているもの）

読み取り：

| 関数 | 内容 |
|---|---|
| `getCity()` | 都市ID、レイアウト版、地区一覧（7つのコア地区には `core: true`） |
| `getParcels({ districtId, type, owner })` / `getBuildings(...)` | 地区・種類・所有者で絞り込んだ建物の一覧（IDつき） |
| `getBuilding(id)` | parcelId・buildingId・facilityId のどれからでも引ける |
| `findFacilities({ districtId, cat, entityId })` | 地区別の施設検索 |
| `getDistrictStats()` | 地区ごとの敷地数・建ぺい率・高さの分布 |

反映（見た目だけ。お金は動きません）：

| 関数 | 地図の変化 |
|---|---|
| `setOwner(id, entityId)` / `transferProperty(id, entityId)` | 所有者が変わる。自社は金色、ライバルは赤のマーカー |
| `moveFacility('hq', parcelId)` | 本社が移転する。facilityId は同じまま、マーカーとパネルが新しい建物に移る |
| `openStore(parcelId, { brand, color, entityId })` | 店舗を出店する。店先に看板と日よけが付き、店舗マーカーが出る。戻り値は facilityId |
| `closeStore(facilityId)` | 閉店する。シャッターが下り、「閉店」バッジが出る |
| `rebuild(parcelId, { type, floors })` | 建て替える。buildingId の世代が1つ増える |
| `setConstruction(parcelId, true / false, { type, floors })` | 建設中の表示（足場・クレーン）、または完成した建物の表示 |
| `setVacancy(parcelId, 0..1)` | 空きテナント。「テナント募集」の垂れ幕と空室率バッジ |
| `focus(id)` | 建物にカメラを寄せてパネルを開く |
| `exportState()` / `importState(json)` / `resetState()` | 状態の受け渡し（移行処理を含む） |
| `onOpen(fn)` | パネルのボタンが押されたとき、本編の画面を開くためのコールバック。`fn(facilityId または buildingId, 機能名, { parcelId, buildingId })` |

建物の見た目が変わる操作では、その敷地を含む 200 m 四方の区画だけを作り直します。作り直しは、詳細度3段階分と遠景のまとめ区画を合わせて行います。都市全体は作り直しません。

## 6. 検証したこと

自動テストで次を確認しました。

- **ダミー操作**：出店、本社移転、取得、建て替え（建設中から完成まで）、空室、ライバルによる取得、閉店。
- **状態が引き継がれること**：
  - A→C→B のデザイン切り替えの後も、状態が保たれること。
  - WebGL の描画コンテキストを失って復旧した後も、状態が保たれること。
  - ページを再読み込みした後も、状態が保たれること。
- **移行処理**：古いレイアウト版の ID で保存された状態を読み込み、座標をもとに移行できること。

結果は `shots/v25/qa-report.json` にあります。

---

# Phase 3 の追加：経済連携アダプター（bridge）と出来事（event）

## 役割の分担

```
 [経済（正本）]  rev85 の処理（将来）／ econ-mock.js（いまの試作）
      ▲ 意図（intent）               │ 出来事（events）と状態の写し（snapshot）
      │                              ▼
 [bridge = CE.EconAdapter]  request(intent) → { ok, error, events, applied }
      ▲                              │ CityMap.applyEvents(events)
      │ 操作要求                     ▼
 [ナビゲーションUI]            [地図（描画）]  所有・看板・店舗・建設中・施設の位置
```

- 地図からは、現金・株・借入を直接変えません。地図が出すのは**意図**だけです。取引の確定・権限・資金の確認は経済側が行います。
- **失敗したとき**（`ok: false`）は出来事を返さないので、景観も所有状態も変わりません。テストでは、資金不足の取得で地図と現金が変わらないことを確認しました。
- **出来事は `eventId` で一度だけ適用します。** 同じ出来事が2回届いても、再読み込みの後でも、二重には適用しません（適用済みのIDは `CityState.applied` に保存）。

## 意図（intent）

| kind | 引数 | 経済側の確認（試作） | 返す出来事 |
|---|---|---|---|
| `buyStock` / `sellStock` | companyId, shares | 現金、保有株数 | `trade`、50%を超えたら `companyAcquired` |
| `tob` | companyId | 「大株主」の段階、資金（プレミアム込み） | `trade`, `companyAcquired` |
| `borrow` / `repay` | amount / loanId | 銀行が使える段階か、融資枠、現金 | `loan` / `repaid` |
| `buyProperty` / `sellProperty` | parcelId, value / buyer | 不動産投資の段階（小物件は除く）、現金、保有 | `ownerChanged` |
| `openStore` / `closeStore` | parcelId / facilityId | 「経営者」、創業済み、資金 | `storeOpened` / `storeClosed` |
| `moveHQ` | parcelId | 創業済み、費用 | `hqMoved` |
| `redevelop` | parcelId, type, floors | 「経営者」、自社の物件、資金 | `constructionStarted`（2週後に `constructionCompleted`） |
| `setInvDept` | — | 「経営者」 | `deptOpened` |
| `nextWeek` | — | （試作の模擬操作） | `week`、完成した建物の `constructionCompleted` |

## 出来事（event）と地図の反映

すべての出来事は `{ eventId, type, week, ... }` という形です。

| type | 地図の変化 |
|---|---|
| `ownerChanged` { parcelId, to, from } | 所有者が変わる。屋上の看板が新しい所有者のロゴになる。自社は金、ライバルは赤のマーカー |
| `companyAcquired` { entityId, parent } | 買収された会社が持つすべての建物の看板が、グループ（親会社）のロゴに変わる。ID は変わらない |
| `companyReleased` { entityId } | 看板が元の会社のロゴに戻る |
| `storeOpened` / `storeClosed` | 店先の看板と日よけが付く／シャッターが下りる。店舗マーカー |
| `hqMoved` { parcelId } | 本社の facilityId `hq` が新しい建物に移る |
| `constructionStarted` / `constructionCompleted` | 足場とクレーン（buildingId の世代が1つ増える）／完成した建物 |
| `vacancyChanged` { parcelId, ratio } | テナント募集の垂れ幕、空室率バッジ |
| `trade`, `loan`, `repaid`, `week`, `stageUp`, `deptOpened` | 地図は変わらない（上部の現金・純資産と通知だけを更新） |

## 追加した CityMap API

| 関数 | 内容 | 失敗時 |
|---|---|---|
| `applyEvents(events)` | 出来事を適用し、適用した eventId の一覧を返す | 不明な建物・施設を指す出来事は適用しない（記録もしない） |
| `setEntityParent(entityId, parentId)` | 経済主体の親会社を設定し、看板を変える | 未知の entityId は `false` |
| `getEntity(entityId)` | 経済主体（名前・ロゴ・親会社） | 未知なら `null` |
| `pickMode(fn)` | 次のタップで選んだ建物を `fn` に渡す（本社の移転先選びなど） | `pickMode(null)` で取り消し |
| `camera()` / `setCamera(cam, ms)` | カメラの読み取り・復元（世界地図からの再入場） | — |
| `frameSelection('bottom' / 'side')` | シートに隠れない位置へ、選んだ建物を寄せる | 選択がなければ何もしない |
| `selected` | 選択中の建物（IDつき） | なければ `null` |

既存の API（`setOwner`, `moveFacility`, `openStore`, `closeStore`, `rebuild`, `setConstruction`, `setVacancy`, `focus`, `exportState`, `importState`, `resetState`, `onOpen`）は、引数も戻り値も Phase 2.5 のまま変えていません。

## 状態の引き継ぎ（Phase 3 で確認したこと）

次の操作の後も、所有・看板・店舗・施設の位置・建設中の状態がそのまま残ることを、自動テストで確認しました。

- デザインの切り替え（A/B/C）
- 時間帯の切り替え（昼・夕・夜）
- 描画品質の切り替え
- 世界地図から東京に入り直す
- 描画コンテキストの喪失と復旧

不具合を1件見つけて直しました。状態を「元に戻す」または「読み込む」と、生成側が古い状態オブジェクトを参照し続け、その後の出店が地図に出ませんでした。生成側に「常にいまの状態を見る窓（`STATE_VIEW`）」を渡すようにしています。

テストの状態は、通常の遊びと別の保存キー（`-test`）に置きます。URL に `#qa` を付けた場合です。

# Phase 4 の追加：土地・建設・分筆統合

詳しくは `docs/LAND-LIFECYCLE.md`、経済とのつなぎ方は `docs/ECON-BRIDGE-PLAN.md`。

- CityState は version 2：`topo`（分筆・統合のログ）、`links`、`groups`、`builds`（着工ごとの建物世代）、`gens`（区画ごとの最大世代）、`tseq`（新しい区画番号）を追加。v1 のセーブは読み込み時に補い、`stateMigrated` を記録します。
- 区画 ID の意味は変えません。分筆・統合で生まれた区画は `<city>.<district>.t<n>`。退役した ID は `city.retired` に残り、再利用しません。
- 更地の `buildingId` は `null`（記録の id は `P:<parcelId>`）。建物 ID は `B:<parcelId>:<gen>`。
- 追加した API：`getParcel`、`getVacantParcels`、`canSplit`、`isAdjacent`、`previewPlan`、`clearPreview`、`preview`、`resync`、`landStages`、`rebuildStats`。
- `applyEvents` は landState を区画ごとの `rev` で判定し、まとめて 1 回だけ描き直します（変わったチャンクだけ）。拒否したものは `done.rejected` に返します。
