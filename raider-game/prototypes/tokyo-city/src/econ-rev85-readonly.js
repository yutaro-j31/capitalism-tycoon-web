/* =====================================================================
   B0 — rev85 READ-ONLY ADAPTER (Phase 5A)
   Turns a read-only snapshot of the game's development state
   (S.sites / S.devp / S.props, plus week, owners, unlocks) into what the
   map draws, and places each economy entity on a map parcel by a fixed,
   deterministic rule. Nothing here writes to the game:
     - it never calls sitesEnsure, devBuy, devStart, devMerge, devStep,
       sellProp, step or any other game function;
     - it never draws a random number (no Math.random, no game RNG);
     - it never changes its input (every function works on copies, and
       tests check the input hash before and after).
   Economy IDs are the canonical keys. The map only keeps an EXTERNAL
   allocation table (economy key -> candidate parcels) beside the game.
   Pure JS: runs in the page (CE.Rev85RO) and in Node (module.exports).
   ===================================================================== */
'use strict';
(function (root) {
  const VERSION = 'b0-3'; /* b0-3 (Phase 5E): one pass over all tiers, preferred band before tier */
  const SCHEMA = 'rev85ro/1';
  /* explicit city-ID table (never guessed from names). Phase 6A: Tokyo and New York have a map; Phase 6B: Hong Kong; Phase 6C: London. */
  const GAME_TO_MAP = { tyo: 'tokyo', nyc: 'newyork', hkg: 'hongkong', lon: 'london', chi: 'chicago', bue: 'buenosaires', syd: 'sydney', osa: 'osaka', spk: 'sapporo', fra: 'frankfurt', par: 'paris', sel: 'seoul', sfo: 'sanfrancisco', dxb: 'dubai' }, MAP_TO_GAME = { tokyo: 'tyo', newyork: 'nyc', hongkong: 'hkg', london: 'lon', chicago: 'chi', buenosaires: 'bue', sydney: 'syd', osaka: 'osa', sapporo: 'spk', frankfurt: 'fra', paris: 'par', seoul: 'sel', sanfrancisco: 'sfo', dubai: 'dxb' };
  const ZONE_N = { com: '商業地', res: '住宅地', ind: '工業地' };
  /* which map districts can host which rev85 zoning, with a preference rank (0 = best). Unlisted = not compatible.
     Owner-approvable table (docs/B0-ADAPTER.md §3). */
  const DISTRICT_ZONE = {
    marunouchi: { com: 0 }, nihonbashi: { com: 0 }, ginza: { com: 0 }, shibuya: { com: 0 }, shinjuku: { com: 0 }, minato: { com: 0, res: 2 },
    shitamachi: { com: 1, res: 1 }, oshiage: { com: 1, res: 1, ind: 2 }, tama: { res: 0, com: 2 }, bay: { ind: 0, com: 2 },
  };
  /* Phase 6A: the same table per map city (Owner-approvable, docs/PHASE6A.md §4). Tokyo's is the table above, unchanged. */
  const DISTRICT_ZONES = {
    tokyo: DISTRICT_ZONE,
    newyork: { midtown: { com: 0 }, downtown: { com: 0 }, village: { com: 1, res: 1 }, uws: { res: 0, com: 2 }, ues: { res: 0, com: 2 },
      waterfront: { ind: 0, com: 2 }, brooklyn: { res: 0, com: 1 }, lic: { ind: 0, com: 1 } },
    /* Phase 6B (Owner-approvable, docs/PHASE6B.md §4) */
    hongkong: { central: { com: 0 }, admiralty: { com: 0 }, wanchai: { com: 1, res: 1 }, causewaybay: { com: 0 }, midlevels: { res: 0 },
      tst: { com: 0 }, mongkok: { res: 0, com: 1 }, estates: { res: 0, com: 1 }, kowloonbay: { ind: 0, com: 1 }, westkowloon: { ind: 0, com: 2 } },
    /* Phase 6C (Owner-approvable, docs/PHASE6C.md §4) */
    london: { city: { com: 0 }, canarywharf: { com: 0 }, westend: { com: 0 }, mayfair: { com: 0, res: 1 }, bloomsbury: { res: 0, com: 1 },
      southbank: { com: 1, res: 1 }, eastend: { res: 0, com: 1, ind: 1 }, docklands: { res: 0, com: 1 }, eastind: { ind: 0, com: 2 },
      westres: { res: 0 }, northres: { res: 0 }, southres: { res: 0, com: 2 } },
    /* Phase 7 (Owner-approvable, docs/PHASE7.md §3) */
    chicago: { loop: { com: 0 }, rivernorth: { com: 0, res: 1 }, streeterville: { res: 0, com: 1 }, goldcoast: { res: 0 }, westloop: { com: 0, ind: 1 },
      southloop: { res: 0, com: 1 }, northwest: { res: 0, com: 2 }, westside: { res: 0, ind: 2 }, southind: { ind: 0, com: 2 }, bungalownorth: { res: 0 }, bungalowwest: { res: 0 }, bungalowsouth: { res: 0, com: 2 } },
    buenosaires: { puertomadero: { com: 0, res: 1 }, microcentro: { com: 0 }, recoleta: { res: 0, com: 1 }, monserrat: { com: 0, res: 1 }, santelmo: { res: 0, com: 2 },
      laboca: { res: 0, ind: 1 }, barracas: { ind: 0 }, balvanera: { res: 0, com: 1 }, palermo: { res: 0, com: 1 }, westba: { res: 0 }, avellaneda: { ind: 0, res: 1 } },
    sydney: { therocks: { com: 0 }, sydcbd: { com: 0 }, northsydney: { com: 0, res: 1 }, pyrmont: { res: 0, com: 1, ind: 2 }, paddington: { res: 0, com: 2 },
      eastsub: { res: 0 }, sydsouth: { ind: 0, com: 2 }, innerwest: { res: 0, com: 2 }, northshore: { res: 0 } },
    osaka: { nakanoshima: { com: 0 }, umeda: { com: 0 }, semba: { com: 0 }, minami: { com: 0 }, tenma: { res: 0, com: 1 }, uemachi: { res: 0 },
      bayside: { ind: 0, com: 2 }, fukushima: { res: 0, com: 1, ind: 2 }, abeno: { res: 0, com: 1 }, kitaku: { res: 0 } },
    sapporo: { sapekimae: { com: 0 }, sapodori: { com: 0 }, saptanuki: { com: 0 }, susukino: { com: 0 }, saphigashi: { res: 0, ind: 1, com: 2 },
      maruyama: { res: 0, com: 1 }, sapnaebo: { ind: 0, com: 2 }, sapkita: { res: 0 }, nakajima: { res: 0, com: 1 } },
    frankfurt: { fraaltstadt: { com: 0 }, frabanken: { com: 0 }, frainnen: { com: 0 }, frawestend: { res: 0, com: 1 }, framesse: { com: 0, res: 1 },
      fraosthafen: { ind: 0, com: 2 }, fraaltsachs: { com: 0, res: 1 }, franordend: { res: 0 }, fraostend: { res: 0, ind: 1, com: 2 }, frasachsen: { res: 0, com: 1 } },
    paris: { pardefense: { com: 0 }, paropera: { com: 0 }, parmarais: { com: 0, res: 1 }, parlatin: { com: 0, res: 1 }, parseptieme: { res: 0, com: 1 },
      parseizieme: { res: 0 }, parplaine: { ind: 0, com: 2 }, parnord: { res: 0, com: 1 }, parest: { res: 0, com: 1 }, parsud: { res: 0, com: 1 } },
    seoul: { seljongno: { com: 0 }, selbukchon: { res: 0, com: 1 }, selmyeong: { com: 0 }, selyongsan: { res: 0, com: 1 }, selyeouido: { com: 0 },
      selgangnam: { com: 0, res: 1 }, selguro: { ind: 0, com: 2 }, selmapo: { res: 0, com: 1 }, selgangbuk: { res: 0, com: 1 }, selsouth: { res: 0, com: 1 } },
    sanfrancisco: { sffidi: { com: 0 }, sfsoma: { com: 0, ind: 1, res: 2 }, sfchinatown: { com: 0, res: 1 }, sfunionsq: { com: 0 }, sfcivic: { com: 0, res: 1 },
      sfnorthbeach: { res: 0, com: 1 }, sfwestadd: { res: 0 }, sfmission: { res: 0, com: 1 }, sfdogpatch: { ind: 0, com: 2 }, sfmarina: { res: 0 }, sfsunset: { res: 0 }, sfsouth: { res: 0 } },
    dubai: { dxbfahidi: { com: 0, res: 1 }, dxbszr: { com: 0 }, dxbdowntown: { com: 0, res: 1 }, dxbbizbay: { com: 0, res: 1 }, dxbburdubai: { res: 0, com: 1 },
      dxbdeira: { com: 0, res: 1 }, dxbsatwa: { res: 0, com: 1 }, dxbjumeirah: { res: 0 }, dxbalquoz: { ind: 0, com: 2 } },
  };
  /* B0 proposal: the drawn area may be from 1/4 to 4x the economy's area. Outside that the entity is unplaced.
     The economy's area, price, FAR and schedule are never changed (only reported beside the drawing). */
  const DEFAULT_TOL = 4;          /* OD5-01: absolute area range 1/4-4x */
  const PREF_BAND = 2;            /* OD5-01: preferred band 1/2-2x (wins over district rank) */
  const MAX_ASPECT = 8;           /* OD5-01 hard shape limit (long side / short side): the 6 m deep bay lots (8:1) stay usable; the 96x6 m two-lot strips (16:1) do not */

  /* ---------- helpers ---------- */
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  function stable(v) { /* canonical JSON: sorted keys, so the same data always gives the same text */
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
    return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  function hash(v) { /* two FNV-1a 32-bit lanes -> 16 hex digits (identity check, not security) */
    const s = typeof v === 'string' ? v : stable(v); let a = 0x811c9dc5, b = 0x9747b28c;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x5bd1e995) >>> 0; b ^= b >>> 15; }
    return ('0000000' + a.toString(16)).slice(-8) + ('0000000' + (b >>> 0).toString(16)).slice(-8);
  }
  const num = (v, d) => typeof v === 'number' && isFinite(v) ? v : d;
  const siteOrder = id => { const m = /^L([a-z]{3})(\d+)$/.exec(String(id || '')); return m ? [m[1], +m[2]] : ['~', 0]; };
  const keyOrder = key => { /* stable economy order: sites by city then counter k; finished buildings by devId; anything else last by text */
    const [kind, id] = String(key).split(':'); if (kind === 'site') { const [c, k] = siteOrder(id); return [0, c, k, id]; }
    if (kind === 'prop') return [1, '', +String(id).replace(/^D/, '') || 0, id]; return [2, '', 0, String(key)]; };
  const cmpKey = (x, y) => { const a = keyOrder(x), b = keyOrder(y); for (let i = 0; i < 4; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; };

  /* ---------- 1. snapshot: what the game would hand over (read only) ----------
     extract() only READS S (a deep copy of the fields below). `meta` carries values the game computes with its own
     functions (unlock flags, quotes, owner names) — the caller reads them; the adapter never calls the game. */
  function extract(S, meta) {
    meta = meta || {}; if (!isObj(S)) return null;
    const cos = Array.isArray(S.cos) ? S.cos : [];
    return {
      schema: SCHEMA, adapter: VERSION, source: meta.source || null,
      week: S.week, seed: S.seed, fmt: S.fmt, stage: S.stage, company: S.company,
      player: { cash: S.player ? S.player.cash : null, freeCash: meta.freeCash != null ? meta.freeCash : null },
      unlock: { inv: !!(S.dept && S.dept.inv && S.dept.inv.on), realty: meta.realty != null ? !!meta.realty : null },
      cos: cos.map(c => ({ id: c.id, name: (meta.names && meta.names[c.id]) || c.n || c.name || null, ctrl: c.ctrl === 'P' ? 'P' : null, dev: !!(c.ops && c.ops.type === 'dev'), city: c.city || null })),
      sites: clone(S.sites || []), devp: clone(S.devp || []),
      props: clone((S.props || []).filter(p => p && (p.dev || /^D\d+$/.test(String(p.id))))),
      siteW: clone(S.siteW || {}), siteK: clone(S.siteK || {}), devSeq: S.devSeq || 0,
      quotes: meta.quotes ? clone(meta.quotes) : null,
    };
  }

  /* ---------- 2. normalize: snapshot -> display model (pure) ---------- */
  function validate(snap) {
    if (snap == null) return 'snapshot-missing';
    if (!isObj(snap)) return 'snapshot-not-object';
    if (snap.schema && snap.schema !== SCHEMA) return 'schema-unknown:' + snap.schema;
    if (typeof snap.week !== 'number' || !isFinite(snap.week) || snap.week < 0) return 'week-invalid';
    for (const k of ['sites', 'devp', 'props']) if (snap[k] != null && !Array.isArray(snap[k])) return k + '-not-array';
    return null;
  }
  function ownerOf(snap, k) {
    if (k == null) return { id: null, role: 'none', name: null };
    if (k === 'P') return { id: 'P', role: 'player', name: (snap.company || '自社') + '（本社）' };
    const c = (snap.cos || []).find(x => x.id === k);
    if (!c) return { id: k, role: 'missing', name: null };
    return { id: k, role: c.ctrl === 'P' ? 'controlled' : 'other', name: c.name || k };
  }
  function siteView(s) { return s ? { id: s.id, city: s.city, k: s.k, n: s.n, zone: s.zone, area: num(s.area, null), far: num(s.far, null), risky: !!s.risky, pxm2: num(s.pxm2, null) } : null; }
  /* halt: rev85 keeps p.st='build' while halted. The CURRENT halt is p.haltNeed != null (set when a week could not be paid,
     cleared to null on the next paid week). p.halt is the cumulative count of halted weeks and is never used to decide it. */
  function projectPhase(p) {
    if (p.st === 'dd') return 'dd'; if (p.st === 'land') return 'land';
    if (p.st === 'build') return p.haltNeed != null ? 'halt' : 'build';
    return 'unknown';
  }
  function normalize(snap, opts) {
    opts = opts || {}; const inHash = hash(snap === undefined ? null : snap);
    const err = validate(snap); if (err) return { ok: false, error: err, inputHash: inHash, entities: [], warnings: [] };
    const warnings = [], entities = [], seen = new Set(), week = snap.week;
    const add = e => { if (seen.has(e.key)) { warnings.push({ code: 'duplicate-key', key: e.key }); return; } seen.add(e.key); entities.push(e); };
    for (const s of snap.sites || []) {
      if (!s || !s.id) { warnings.push({ code: 'site-without-id' }); continue; }
      add({ key: 'site:' + s.id, kind: 'listing', econ: { siteId: s.id }, city: s.city, mapCity: GAME_TO_MAP[s.city] || null, phase: 'none', listed: true,
        owner: ownerOf(snap, null), site: siteView(s), quote: snap.quotes && snap.quotes.sites ? num(snap.quotes.sites[s.id], null) : null });
    }
    for (const p of snap.devp || []) {
      if (!p || p.id == null || !p.site || !p.site.id) { warnings.push({ code: 'project-without-site', devId: p && p.id }); continue; }
      const ph = projectPhase(p), cost = num(p.cost, 0), spent = num(p.spent, 0);
      if (ph === 'unknown') warnings.push({ code: 'project-state-unknown', devId: p.id, st: p.st });
      add({ key: 'site:' + p.site.id, kind: 'project', econ: { siteId: p.site.id, devId: p.id }, city: p.site.city, mapCity: GAME_TO_MAP[p.site.city] || null,
        phase: ph, listed: false, owner: ownerOf(snap, p.own), site: siteView(p.site), merged: p.merged || 0,
        land: num(p.land, null), ready: num(p.ready, null),
        plan: p.st === 'build' ? { kind: p.kind, grade: p.grade, gfa: num(p.gfa, null), cost, how: p.how, pre: num(p.pre, 0), opm: p.opm || null } : null,
        progress: p.st === 'build' && cost > 0 ? Math.max(0, Math.min(1, spent / cost)) : 0, spent,
        schedule: p.st === 'build' ? { w0: num(p.w0, null), done: num(p.done, null), weeks: num(p.wks, null), weeksLeft: Math.max(0, num(p.done, week) - week) } : null,
        halt: { now: ph === 'halt', need: p.haltNeed != null ? p.haltNeed : null, lastWeek: num(p.haltW, null), weeksTotal: num(p.halt, 0) },
        hidden: { fraudScheduled: p.fraud != null } /* the game keeps this secret from the player: never shown on screen */ });
    }
    for (const q of snap.props || []) {
      const m = /^D(\d+)$/.exec(String(q && q.id)); if (!m) continue; const devId = +m[1];
      add({ key: 'prop:' + q.id, kind: 'building', econ: { propId: q.id, devId }, city: q.city, mapCity: GAME_TO_MAP[q.city] || null,
        phase: q.own ? 'done' : 'sold', listed: false, owner: ownerOf(snap, q.own || null), building: { kind: q.kind, name: q.name, gfa: num(q.gfa, null), landArea: num(q.land, null), grade: q.grade || null, everOwned: !!q.everOwned, uc: !!q.uc } });
    }
    entities.sort((a, b) => cmpKey(a.key, b.key));
    const out = { ok: true, adapter: VERSION, inputHash: inHash, week, seed: snap.seed, stage: snap.stage, entities, warnings,
      player: { cash: snap.player ? snap.player.cash : null }, unlock: clone(snap.unlock || {}), owners: (snap.cos || []).map(c => ({ id: c.id, name: c.name, role: c.ctrl === 'P' ? 'controlled' : 'other' })),
      unknownFields: Object.keys(snap).filter(k => !KNOWN.has(k)) };
    return out;
  }
  const KNOWN = new Set(['schema', 'adapter', 'source', 'week', 'seed', 'fmt', 'stage', 'company', 'player', 'unlock', 'cos', 'sites', 'devp', 'props', 'siteW', 'siteK', 'devSeq', 'quotes']);

  /* ---------- 3. what happened between two snapshots (confirmed vs inferred vs unknown) ----------
     A single snapshot cannot tell why something is gone; two consecutive snapshots allow inference from the data rev85
     itself keeps. Only a game-side event (B2 hook) would make these CONFIRMED; see docs/B0-ADAPTER.md §5. */
  function diff(prevSnap, nextSnap) {
    const out = [];
    if (validate(prevSnap) || validate(nextSnap)) return { ok: false, error: 'invalid-snapshot', events: out };
    const nP = new Map((nextSnap.devp || []).map(p => [p.id, p])), nS = new Set((nextSnap.sites || []).map(s => s.id));
    const nProps = new Map((nextSnap.props || []).map(q => [q.id, q])), nCos = new Set((nextSnap.cos || []).map(c => c.id));
    for (const s of prevSnap.sites || []) if (!nS.has(s.id)) {
      const p = (nextSnap.devp || []).find(x => x.site && x.site.id === s.id);
      if (p) out.push({ key: 'site:' + s.id, what: 'acquired', confidence: 'confirmed', basis: 'the same site id is now a project (devp ' + p.id + ')', devId: p.id, owner: p.own });
      else out.push({ key: 'site:' + s.id, what: 'listing-gone', confidence: 'unknown', basis: 'not in sites and no project holds it (bought and lost in the same interval, or removed)' });
    }
    for (const p of prevSnap.devp || []) {
      const q = nProps.get('D' + p.id), now = nP.get(p.id), key = 'site:' + p.site.id, wk = nextSnap.week;
      if (now) { if (p.site.id !== now.site.id) out.push({ key, what: 'site-changed', confidence: 'confirmed', devId: p.id }); continue; }
      if (q) { out.push({ key, what: 'completed-hold', confidence: 'confirmed', basis: 'props has D' + p.id, devId: p.id, propId: q.id, owner: q.own }); continue; }
      const mergedInto = (nextSnap.devp || []).find(a => a.own === p.own && a.site && a.site.city === p.site.city && a.site.zone === p.site.zone && (a.merged || 0) > (((prevSnap.devp || []).find(x => x.id === a.id) || {}).merged || 0));
      const prevA = mergedInto && (prevSnap.devp || []).find(x => x.id === mergedInto.id);
      if (p.own !== 'P' && !nCos.has(p.own)) out.push({ key, what: 'company-gone', confidence: 'inferred', basis: 'owner ' + p.own + ' is no longer in S.cos (rev85 devPurge drops its land and buildings)', devId: p.id });
      else if (p.fraud != null && wk >= p.fraud) out.push({ key, what: 'fraud', confidence: 'inferred', basis: 'p.fraud=' + p.fraud + ' has been reached (rev85 removes the project that week)', devId: p.id });
      else if (p.st === 'build' && p.how === 'sell' && wk >= num(p.done, Infinity)) out.push({ key, what: 'completed-sold', confidence: 'inferred', basis: 'how=sell and the completion week ' + p.done + ' has passed; rev85 adds no S.props entry and records no buyer', devId: p.id });
      else if (mergedInto && prevA && p.st === 'land' && Math.abs((mergedInto.land || 0) - ((prevA.land || 0) + (p.land || 0))) < 1e-6) out.push({ key, what: 'merged', confidence: 'inferred', basis: 'project ' + mergedInto.id + ' gained this land (land ' + prevA.land + ' + ' + p.land + ') and its merged count rose', devId: p.id, into: 'site:' + mergedInto.site.id, intoDevId: mergedInto.id });
      else if (p.st === 'build' && p.how === 'sell') out.push({ key, what: 'completed-sold-or-other', confidence: 'unknown', basis: 'gone before its completion week; cause not in the data', devId: p.id });
      else out.push({ key, what: 'gone', confidence: 'unknown', basis: 'no rule in the snapshot explains it (liquidation, assembly by a third party, or several weeks apart)', devId: p.id });
    }
    for (const q of prevSnap.props || []) {
      const m = /^D(\d+)$/.exec(String(q.id)); if (!m) continue; const n = nProps.get(q.id);
      if (!n) out.push({ key: 'prop:' + q.id, what: 'prop-gone', confidence: 'unknown', basis: 'the building record is gone' });
      else if (q.own && !n.own) out.push({ key: 'prop:' + q.id, what: 'sold-after-completion', confidence: 'inferred', basis: 'own went to null (rev85 sellProp); the buyer is not recorded', propId: q.id });
      else if (q.own && n.own && q.own !== n.own) out.push({ key: 'prop:' + q.id, what: 'owner-changed', confidence: 'inferred', from: q.own, to: n.own, propId: q.id });
    }
    return { ok: true, events: out };
  }

  /* ---------- 4. deterministic allocation: economy entity -> map candidate ----------
     candidates: [{ id, parcels:[parcelId..], area, frontage, depth, district, zone|null, heightCap, kind }]
     table (external, beside the game save): { schema, mapCity, layoutVersion, entries: { key: { cand, parcels, state, devId, propId, since, last } }, devLinks: { devId: key }, history: [] }
     States: reserve (listed site), occupy (held / project / own building), retain (building stands, owner gone or sold),
     release (parcels free again), merged (held by another project as a group), vanished (gone, cause unknown: kept blocked). */
  function emptyTable(mapCity, layoutVersion) { return { schema: 'alloc/1', mapCity, layoutVersion: layoutVersion || null, entries: {}, devLinks: {}, history: [] }; }
  function zoneRank(c, zone, DZ) { DZ = DZ || DISTRICT_ZONE; if (c.zone) return c.zone === zone ? (DZ[c.district] && DZ[c.district][zone] != null ? DZ[c.district][zone] : 0) : null; const t = DZ[c.district]; return t && t[zone] != null ? t[zone] : null; }
  function score(c, site, DZ) {
    const rank = zoneRank(c, site.zone, DZ), ratio = c.area / Math.max(1, site.area), areaFit = Math.abs(Math.log(ratio));
    const floors = c.heightCap ? Math.max(1, Math.floor((c.heightCap - 6) / 4)) : 60, farCap = floors * 0.6, farPen = site.far > farCap ? (site.far - farCap) / site.far : 0;
    const aspect = Math.max(c.frontage, c.depth) / Math.max(1, Math.min(c.frontage, c.depth)), shapePen = Math.max(0, aspect - 3) * 0.1, frontPen = c.frontage < 10 ? (10 - c.frontage) * 0.05 : 0;
    /* OD5-01 order (lexicographic, written down in docs/LAND-ALLOCATION-B02.md):
       1 hard constraints (checked by the caller)  2 inside the preferred band 1/2-2x  3 district rank  4 |ln ratio|
       5 FAR shortfall + shape + frontage  6 candidate id (caller) -- so a closer area beats a better district rank only across the band edge */
    const band = ratio <= PREF_BAND && ratio >= 1 / PREF_BAND ? 0 : 1;
    return { rank, ratio, aspect, band, areaFit, soft: farPen * 5 + shapePen + frontPen, key: [band, rank, areaFit, farPen * 5 + shapePen + frontPen], total: band * 1e4 + rank * 100 + areaFit * 10 + farPen * 5 + shapePen + frontPen };
  }
  /* a candidate's tier: 1 when absent, otherwise a positive integer (tier 3 = Phase 5E reserve sites; a future tier 4 needs no code change). Anything else is ignored. */
  const tierOf = c => c.tier == null ? 1 : Number.isInteger(c.tier) && c.tier >= 1 ? c.tier : null;
  const cmpScore = (a, b) => { for (let i = 0; i < a.key.length; i++) { const d = a.key[i] - b.key[i]; if (Math.abs(d) > 1e-12) return d; } return 0; };
  /* OD5-05: an event only RELEASES parcels when the game confirmed it (B2 hook) AND the current state agrees (the entity is gone).
     Inferred / unknown causes put the entry in quarantine: parcels stay blocked, never released by a timer. */
  const QUAR_STATES = new Set(['quarantine', 'vanished']);
  function decideGone(ent, v) {
    if (!v) return { st: 'quarantine', reason: 'unknown' };
    if (v.what === 'merged') return { st: 'merged' };
    if (v.what === 'completed-sold') return { st: 'retain' };
    const conf = v.confidence === 'confirmed';
    if (v.what === 'fraud') return conf ? { st: 'release' } : { st: 'quarantine', reason: 'fraud-inferred' };
    if (v.what === 'company-gone' || v.what === 'liquidated') {
      if (!conf) return { st: 'quarantine', reason: v.what + '-inferred' };
      /* the company is gone, but a started building is not demolished by that alone */
      return v.st === 'land' || v.st === 'dd' ? { st: 'release' } : { st: 'quarantine', reason: v.what + '-building-stands' };
    }
    return { st: 'quarantine', reason: v.what || 'unknown' };
  }
  const pickEvent = list => list.find(v => v.confidence === 'confirmed') || list[0] || null;
  function allocate(model, candidates, table, opts) {
    opts = opts || {}; const tol = num(opts.tolerance, DEFAULT_TOL), mapCity = opts.mapCity || 'tokyo', gameCity = MAP_TO_GAME[mapCity], DZ = DISTRICT_ZONES[mapCity] || {};
    const T = table ? clone(table) : emptyTable(mapCity, opts.layoutVersion);
    if (T.mapCity !== mapCity) return { ok: false, error: 'table-city-mismatch', table: T };
    const cands = (candidates || []).slice().sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0), byId = new Map(cands.map(c => [c.id, c]));
    const placements = [], unplaced = [], stats = [], events = opts.events || [];
    const ents = (model.entities || []).slice();
    /* a finished building takes the key of the site it was built on, when the table saw the project */
    for (const e of ents) if (e.kind === 'building') { const k = T.devLinks[e.econ.devId]; if (k) { e.siteKey = k; } }
    const keyOf = e => e.siteKey || e.key;
    for (const e of ents) if (e.kind === 'project') T.devLinks[e.econ.devId] = e.key;
    const present = new Map(ents.map(e => [keyOf(e), e]));
    const used = new Map(); /* parcelId -> key */
    const block = (key, ent) => { for (const q of ent.parcels) used.set(q, key); };
    const stateFor = e => e.kind === 'listing' ? 'reserve' : e.phase === 'sold' ? 'retain' : 'occupy';
    /* (a) entries already in the table: same position, or unplaced on conflict (never moved, never overwritten) */
    for (const key of Object.keys(T.entries).sort(cmpKey)) {
      const ent = T.entries[key], e = present.get(key);
      if (!e) continue;
      const c = byId.get(ent.cand), clash = ent.parcels.find(q => used.has(q));
      if (ent.state === 'release' && (!c || clash)) continue; /* released earlier and its parcels are gone: placed afresh in (c) */
      if (ent.state === 'release' || QUAR_STATES.has(ent.state) || ent.state === 'merged') T.history.push({ week: model.week, key, from: ent.state, to: stateFor(e), cause: 'reappeared' });
      if (!c || clash || c.parcels.join('+') !== ent.parcels.join('+')) { unplaced.push({ key, reason: !c ? 'anchor-missing' : 'anchor-conflict', detail: !c ? 'saved candidate ' + ent.cand + ' is not on this layout' : clash ? 'parcel ' + clash + ' already used by ' + used.get(clash) : 'parcels differ from the saved ones', entity: brief(e), saved: clone(ent) }); ent.conflict = true; continue; }
      delete ent.conflict; delete ent.quarantine; delete ent.into; ent.state = stateFor(e); ent.last = model.week; if (e.econ.devId != null) ent.devId = e.econ.devId; if (e.econ.propId) ent.propId = e.econ.propId; block(key, ent); placements.push(place(key, e, c, ent));
    }
    /* (b) table entries whose entity is gone: decide what the parcels do */
    const evLists = new Map(); for (const v of events) { if (!evLists.has(v.key)) evLists.set(v.key, []); evLists.get(v.key).push(v); }
    const evByKey = new Map([...evLists].map(([k, l]) => [k, pickEvent(l)]));
    for (const key of Object.keys(T.entries).sort(cmpKey)) {
      const ent = T.entries[key]; if (present.has(key) || ent.conflict) continue;
      if (['release'].includes(ent.state)) continue;
      const v = evByKey.get(key);
      let st = ent.state, d = null;
      if (ent.state === 'merged' || ent.state === 'retain') { /* stays as it was */ }
      else if (QUAR_STATES.has(ent.state)) { if (v && v.confidence === 'confirmed') { d = decideGone(ent, v); st = d.st; } else st = 'quarantine'; } /* only a later CONFIRMED event moves it out */
      else { d = decideGone(ent, v); st = d.st; }
      if (st !== ent.state) T.history.push({ week: model.week, key, from: ent.state, to: st, cause: v ? v.what + '/' + v.confidence : 'unknown' });
      if (v) ent.cause = { what: v.what, confidence: v.confidence }; else if (!ent.cause) ent.cause = { what: 'unknown', confidence: 'unknown' };
      if (st === 'quarantine' && (!ent.quarantine || ent.state !== 'quarantine')) ent.quarantine = { reason: (d && d.reason) || (ent.quarantine && ent.quarantine.reason) || 'unknown', lastConfirmedWeek: ent.last, econId: ent.devId != null ? 'dev:' + ent.devId : ent.propId ? 'prop:' + ent.propId : key, parcels: ent.parcels.slice(), since: model.week };
      if (st !== 'quarantine') delete ent.quarantine;
      ent.state = st;
      if (st === 'merged' && v) ent.into = v.into;
      if (st !== 'release') for (const q of ent.parcels) if (!used.has(q)) used.set(q, key);
    }
    /* (c) new entities, in stable economy order */
    for (const e of ents) {
      const key = keyOf(e); if (T.entries[key] && T.entries[key].state !== 'release') continue; /* placed above, in conflict, or held */
      if (e.city !== gameCity) { unplaced.push({ key, reason: GAME_TO_MAP[e.city] ? 'other-map-city' : 'city-not-built', detail: 'rev85 city ' + e.city + (GAME_TO_MAP[e.city] ? '' : ' has no map yet'), entity: brief(e) }); continue; }
      const site = e.site || (e.building ? { zone: zoneOfKind(e.building.kind), area: e.building.landArea, far: 0 } : null);
      if (!site || !site.zone || !site.area) { unplaced.push({ key, reason: 'no-site-data', detail: 'a building with no recorded site (seen first after completion)', entity: brief(e) }); continue; }
      let best = null, nZone = 0, nFree = 0, nHard = 0, nTier = 0;
      /* Phase 5E (fixes OD5B-04's tier loop, which let ANY tier-1 fit win over a tier-2 fit inside the preferred band, and never
         looked at tier 3+): every tier is searched in one pass, whatever the order of the list. Hard constraints first (zone, free
         parcels, road access, shape, absolute band), then the OD5-01 order -- preferred band, district rank, |ln ratio|, FAR + shape +
         frontage -- and only then the tier (a lower tier wins a tie), then the candidate id. */
      for (const c of cands) { const tier = tierOf(c); if (tier == null) { nTier++; continue; }
        if (zoneRank(c, site.zone, DZ) == null) continue; nZone++;
        if (c.parcels.some(q => used.has(q))) continue; nFree++;
        const s = score(c, site, DZ); s.key.push(tier);
        if (!(c.frontage > 0) || s.aspect > MAX_ASPECT) { nHard++; continue; } /* hard: road access and shape */
        if (s.ratio > tol || s.ratio < 1 / tol) continue;
        const k = best ? cmpScore(s, best.s) : -1;
        if (!best || k < 0 || (k === 0 && c.id < best.c.id)) best = { c, s, tier };
      }
      if (!best) { unplaced.push({ key, reason: !nZone ? 'no-zone-candidate' : !nFree ? 'pool-exhausted' : nHard === nFree ? 'no-road-or-shape' : 'area-out-of-tolerance', detail: `${ZONE_N[site.zone] || site.zone} ${Math.round(site.area)}m²: ${nZone} compatible, ${nFree} free, ${nHard} fail road/shape, tolerance 1/${tol}–${tol}x` + (nTier ? `, ${nTier} with an invalid tier ignored` : ''), entity: brief(e) }); continue; }
      const ent = { cand: best.c.id, ...(best.tier > 1 ? { tier: best.tier } : {}), parcels: best.c.parcels.slice(), band: best.s.band ? 'outside-preferred' : 'preferred', state: stateFor(e), since: model.week, last: model.week, devId: e.econ.devId != null ? e.econ.devId : null, propId: e.econ.propId || null, fromBuilding: e.kind === 'building' && !e.siteKey ? true : undefined };
      if (T.entries[key]) T.history.push({ week: model.week, key, from: 'release', to: ent.state, cause: 'reassigned' });
      T.entries[key] = ent; block(key, ent); placements.push(place(key, e, best.c, ent));
    }
    /* groups: a project that absorbed others keeps their parcels as one group (no land is invented between them) */
    /* transitive (OD5-02): C merged into B, then B into A -> A's group has B and C. Each merged entry belongs to exactly one root, so no parcel is counted twice. */
    const rootOf = k => { const seen = new Set(); let x = k; while (T.entries[x] && T.entries[x].state === 'merged' && T.entries[x].into && !seen.has(x)) { seen.add(x); x = T.entries[x].into; } return x; };
    const byRoot = new Map(); for (const k of Object.keys(T.entries).sort(cmpKey)) { const v = T.entries[k]; if (v.state !== 'merged') continue; const r = rootOf(k); if (!byRoot.has(r)) byRoot.set(r, []); byRoot.get(r).push({ key: k, parcels: v.parcels.slice() }); }
    for (const p of placements) { const g = byRoot.get(p.key); if (g && g.length) p.group = g; }
    /* diagnostics only (no effect on where anything goes). Phase 5E: a project that absorbed others is drawn on its own lot plus the group's lots,
       so its drawn area includes them (before, only its own lot was counted and a merged project looked far below the band) */
    for (const p of placements) { const c = byId.get(p.cand), ea = p.econArea, ga = (p.group || []).reduce((s, g) => { const e = T.entries[g.key], gc = e && byId.get(e.cand); return s + (gc ? gc.area : 0); }, 0), da = c.area + ga;
      stats.push({ key: p.key, cand: p.cand, econArea: ea, drawnArea: da, ...(ga ? { ownArea: c.area, groupArea: ga } : {}), ratio: ea ? +(da / ea).toFixed(3) : null, inBand: ea ? da / ea <= PREF_BAND && da / ea >= 1 / PREF_BAND : null }); }
    const held = Object.entries(T.entries).filter(([k, v]) => !present.has(k) && !v.conflict).map(([k, v]) => ({ key: k, state: v.state, cause: v.cause || null, parcels: v.parcels.slice(), into: v.into || null, root: v.state === 'merged' ? rootOf(k) : null, quarantine: v.quarantine ? clone(v.quarantine) : null }));
    return { ok: true, table: T, placements, unplaced, held, stats, tolerance: tol };
  }
  const zoneOfKind = k => ({ office: 'com', retail: 'com', hotel: 'com', tower: 'com', mixed: 'com', lab: 'com', medical: 'com', arena: 'com', resi: 'res', apt: 'res', house: 'res', care: 'res', logi: 'ind', factory: 'ind', dc: 'ind', solar: 'ind' })[k] || null;
  const brief = e => ({ key: e.key, kind: e.kind, phase: e.phase, city: e.city, name: e.site ? e.site.n : e.building ? e.building.name : null, area: e.site ? e.site.area : e.building ? e.building.landArea : null, zone: e.site ? e.site.zone : null, owner: e.owner ? e.owner.role : null, devId: e.econ.devId != null ? e.econ.devId : null });
  function place(key, e, c, ent) { return { key, cand: c.id, parcels: c.parcels.slice(), entity: e, econArea: e.site ? e.site.area : e.building ? e.building.landArea : null, state: ent.state }; }

  /* ---------- 5. map land snapshot (for CityMap.resync) ---------- */
  const OWNER_ENT = o => !o || !o.id ? null : o.role === 'player' ? 'ent.player' : 'rev85.co:' + o.id;
  function landSnapshot(model, alloc, kinds) {
    const sites = [], names = kinds || {};
    for (const p of alloc.placements) {
      const e = p.entity, parcels = p.parcels.concat(...(p.group || []).map(g => g.parcels));
      const base = { siteId: p.key, parcels, zone: e.site ? e.site.zone : zoneOfKind(e.building && e.building.kind), area: e.site ? e.site.area : e.building ? e.building.landArea : null, far: e.site ? e.site.far : null, week: model.week, devId: e.econ.devId != null ? e.econ.devId : null, cause: 'rev85-snapshot' };
      if (e.kind === 'listing') sites.push(Object.assign(base, { phase: 'none', listed: true, owner: null, priceMock: e.quote }));
      else if (e.kind === 'project') sites.push(Object.assign(base, { phase: e.phase, listed: false, owner: OWNER_ENT(e.owner), ready: e.ready, merged: e.merged,
        kind: e.plan ? e.plan.kind : null, kindName: e.plan ? (names[e.plan.kind] || e.plan.kind) : null, grade: e.plan ? e.plan.grade : null, gfa: e.plan ? e.plan.gfa : null, cost: e.plan ? e.plan.cost : null, spent: e.spent,
        progress: e.progress, doneWeek: e.schedule ? e.schedule.done : null, weeks: e.schedule ? e.schedule.weeks : null, how: e.plan ? e.plan.how : null, halt: e.halt.weeksTotal, buildKey: e.plan ? 'rev85:D' + e.econ.devId : null }));
      else sites.push(Object.assign(base, { phase: e.phase, listed: false, owner: e.phase === 'done' ? OWNER_ENT(e.owner) : null, buildingOwner: e.phase === 'done' ? OWNER_ENT(e.owner) : null, propId: e.econ.propId,
        kind: e.building.kind, kindName: names[e.building.kind] || e.building.kind, gfa: e.building.gfa, progress: 1, buildKey: 'rev85:D' + e.econ.devId }));
    }
    /* a completed-and-sold building (how=sell) leaves no record in rev85; the table keeps it standing with no owner */
    for (const [key, v] of Object.entries(alloc.table.entries)) if (v.state === 'retain' && !alloc.placements.some(p => p.key === key) && v.lastBuild)
      sites.push({ siteId: key, parcels: v.parcels.slice(), phase: 'sold', listed: false, owner: null, buildingOwner: null, kind: v.lastBuild.kind, kindName: names[v.lastBuild.kind] || v.lastBuild.kind, gfa: v.lastBuild.gfa, progress: 1, buildKey: 'rev85:D' + v.devId, week: model.week, devId: v.devId, cause: 'rev85-sold-no-record' });
    /* FIX-04/H08: a company that is gone (or a liquidation) leaves its construction site / building standing on the map: nothing is demolished on the
       map's own authority. Drawn from the last state the game showed (a stopped site with no owner, or a building with no owner); the parcels stay blocked. */
    for (const [key, v] of Object.entries(alloc.table.entries)) if (v.state === 'quarantine' && v.quarantine && /-building-stands$/.test(v.quarantine.reason || '') && !alloc.placements.some(p => p.key === key) && v.lastBuild) {
      const lb = v.lastBuild, done = lb.phase === 'done';
      sites.push({ siteId: key, parcels: v.parcels.slice(), phase: done ? 'sold' : 'halt', listed: false, owner: null, buildingOwner: null, kind: lb.kind, kindName: names[lb.kind] || lb.kind, gfa: lb.gfa,
        progress: done ? 1 : (lb.progress != null ? lb.progress : 0), halt: 1, buildKey: 'rev85:D' + v.devId, week: model.week, devId: v.devId, cause: v.quarantine.reason, standing: true }); }
    return { landRev: model.week + 1, sites };
  }
  /* remember what a project was going to build, so a building sold at completion (no record left in rev85) can still be drawn */
  function rememberBuilds(alloc) { for (const p of alloc.placements) { const e = p.entity, ent = alloc.table.entries[p.key]; if (!ent) continue; if (e.kind === 'project' && e.plan) ent.lastBuild = { kind: e.plan.kind, gfa: e.plan.gfa, how: e.plan.how, phase: e.phase, progress: e.progress }; else if (e.kind === 'building' && e.building) ent.lastBuild = { kind: e.building.kind, gfa: e.building.gfa, how: 'hold', phase: 'done', progress: 1 }; } return alloc; }

  /* ---------- 6. one call: snapshot (+ previous) -> everything the map needs ---------- */
  function run(snap, candidates, table, opts) {
    opts = opts || {}; const model = normalize(snap, opts); if (!model.ok) return { ok: false, error: model.error, model, table: table || null };
    /* inferred events from the snapshot diff, plus CONFIRMED events from the game (B2 hooks, mapped by the bridge session); a confirmed one wins for the same key */
    const events = (opts.prevSnap ? (diff(opts.prevSnap, snap).events || []) : []).concat(opts.confirmed || []);
    const alloc = rememberBuilds(allocate(model, candidates, table, Object.assign({}, opts, { events })));
    if (!alloc.ok) return { ok: false, error: alloc.error, model, table: table || null };
    return { ok: true, model, events, alloc, land: landSnapshot(model, alloc, opts.kindNames) };
  }

  /* B2 hook -> adapter event (confidence 'confirmed'). Shared by the game-side map coordinator (Phase 5C) and the map:
     only the events that decide what parcels do are mapped; everything else is drawn from the current state. */
  function mapConfirmed(evs) {
    const out = [];
    for (const e of evs || []) {
      const k = e.siteId != null ? 'site:' + e.siteId : null;
      if (e.type === 'fraud' && k) out.push({ key: k, what: 'fraud', confidence: 'confirmed', devId: e.devId, rev: e.rev, basis: 'B2 hook fraud' });
      else if ((e.type === 'company-gone' || e.type === 'liquidated') && k) out.push({ key: k, what: e.type, confidence: 'confirmed', devId: e.devId, st: e.st, rev: e.rev, basis: 'B2 hook ' + e.type + (e.via ? ' via ' + e.via : '') });
      else if (e.type === 'merged' && e.absorbedSiteId != null) out.push({ key: 'site:' + e.absorbedSiteId, what: 'merged', confidence: 'confirmed', devId: e.absorbedId, into: 'site:' + e.siteId, intoDevId: e.devId, rev: e.rev, basis: 'B2 hook merged' });
      else if (e.type === 'completed-sold' && k) out.push({ key: k, what: 'completed-sold', confidence: 'confirmed', devId: e.devId, rev: e.rev, basis: 'B2 hook completed-sold' });
    }
    return out;
  }

  const API = { VERSION, SCHEMA, GAME_TO_MAP, MAP_TO_GAME, DISTRICT_ZONE, DISTRICT_ZONES, DEFAULT_TOL, PREF_BAND, MAX_ASPECT, decideGone, stable, hash, extract, normalize, diff, allocate, landSnapshot, run, emptyTable, zoneOfKind, mapConfirmed, ownerEntity: OWNER_ENT };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  if (typeof CE !== 'undefined') CE.Rev85RO = API; /* the map's namespace is a top-level const, not a window property */
  if (root) root.__Rev85RO = API;
})(typeof window !== 'undefined' ? window : globalThis);
