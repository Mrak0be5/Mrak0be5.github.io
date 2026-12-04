"use strict";
// Spider Invasion · дашборд. Данные — снимок data.json (tools/fetch.py): Adjust, AppLovin MAX, AppMetrica.

const GP = {
  url: "https://play.google.com/store/apps/details?id=com.pulsegames.spiderinvasion",
  icon: "https://play-lh.googleusercontent.com/jInC35mB2OSo2ZIH_UefiY8bzQTqkyxYKJ2JE4gTapsxAwJD85f90BdfC_eRnmnCcbBoJgi3mgpZTSinamh0QQ",
  shots: ["nD0T7xlSXdfbe7g-0NbIIyv9umNe38zek18GQYDCRLPYE1L1KrFCZMJ5zrdYV1h6NbW3bIsErcxxU0KnwXWXYvQ",
    "g3slxO83LoHN2ndj5LTk3HHtedzFOD71vrGSH1-VLicI2zVRM_N50vCT3omdPUnYUwOCyt88zjyNQIFqwdWolA",
    "kbLFSx9qc4g6rb6Swe5sFPy27ElZ6oTX2McjHnKuGEW46AQ36uSadMdYpPmOBxgMM5AxgffUrpzo6yvEu0lhtz0",
    "L8VWmtEmKP8949k73AQtObB5LpmSEdVoxM_oHZpuDNS2jRgaL7eYGbXmub1HKUlHkj2BfCdS9xsvmVAKz1vbBQ",
    "2_AMxXl1DOecagdKFZKDx3zYA9RjCpLFx6VzHaUQugIoU84eSUA0gqTK0ttDH8Ebm2w_930zGN0pJLbTu0_LDA",
    "z_jav_wGrHlZObNtliRW7J7RFurSaOj4zy5cQOuekcBI-RzyesLOE0FStQ_wSraYm_X5sFzgjBe-6DieSX6Hfhc",
    "h3BxhRwT1Yl-QBrY5Ku9-TjuCitdpMIDxzAp5I31gvuxqVy8awah4vFSKB2jAUnK0r1qVAY5tG8jP19vBNpd-ec",
    "R662-8dGCiTKy3QD4z6NI-Q3VZXi38b4Dm7W0_J6tS8aifwGadtnSic310RetmYEd7QHCS6fgUAoyi1Zs1DcNQ"
  ].map(id => "https://play-lh.googleusercontent.com/" + id + "=h520")
};

const MET = {
  playtime: { tab: "Время в игре (PlayTime)", title: "Время в игре на игрока (PlayTime)", field: "time_spent", per: true, k: 1 / 60, unit: "мин", sfx: " мин", dec: 2, totalUnit: "мин всего" },
  sessions: { tab: "Сессии / игрок (Sessions)", title: "Сессии на игрока (Sessions)", field: "sessions", per: true, k: 1, unit: "сессий", dec: 2, totalUnit: "сессий всего" },
  retention: { tab: "Возврат игроков (Retention)", title: "Возврат игроков (Retention)", ret: true, unit: "%" },
  adrev: { tab: "Выручка от рекламы / игрок (Ad Revenue)", title: "Выручка от рекламы на игрока (Ad Revenue, ARPU)", field: "ad_revenue", per: true, k: 1, money: true, dec: 3, unit: "USD" },
  adtotal: { tab: "Выручка от рекламы · всего", title: "Выручка от рекламы · всего (Ad Revenue)", field: "ad_revenue", per: false, k: 1, money: true, dec: 2, unit: "USD" },
};

const PUBLIC_FROM = "2026-11-21";
const S = {
  tab: "cohorts", from: null, to: null, source: "all", campaign: "all",
  metric: "playtime", group: "date", days: 7, mode: "cum", amMetric: "ret", amSource: "all",
  onlyActive: true, mkSub: "campaigns", openCamps: new Set(), allGeo: false, shotsOpen: false
};
let D = null;

// ---------- форматирование ----------
const nf = (v, d = 0) => v == null || !isFinite(v) ? "—" : v.toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
const money = (v, d = 2) => v == null || !isFinite(v) ? "—" : (v < 0 ? "−$" : "$") + nf(Math.abs(v), d);
const moneyS = v => v == null || !isFinite(v) ? "—" : Math.abs(v) >= 100 ? money(v, 0) : money(v, 2);
const pct = (v, d = 1) => v == null || !isFinite(v) ? "—" : nf(v * 100, d) + "%";
const div = (a, b) => b ? a / b : null;
const sum = (a, f) => a.reduce((s, x) => s + (typeof f === "function" ? f(x) : (x[f] || 0)), 0);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const dParse = s => new Date(s + "T00:00:00Z");
const dAdd = (s, n) => new Date(dParse(s).getTime() + n * 864e5).toISOString().slice(0, 10);
const age = s => Math.round((dParse(D.end) - dParse(s)) / 864e5);
const dLabel = s => dParse(s).toLocaleDateString("ru-RU", { day: "2-digit", month: "short", timeZone: "UTC" }).replace(".", "") + ".";
const dShort = s => { const p = String(s || "").split("-"); return p.length === 3 ? `${p[2]}.${p[1]}` : s; };
const stripId = s => String(s || "").replace(/\s*\((?:\d{6,}|[0-9a-f]{16,})\)\s*$/i, "");
const $ = id => document.getElementById(id);

// ---------- выборки ----------
const inRange = r => r.day >= S.from && r.day <= S.to;
const bySource = r => S.source === "all" || r.partner_name === S.source;
const byCampaign = r => S.campaign === "all" || r.campaign === S.campaign;
const cohorts = () => D.cohorts.filter(r => inRange(r) && bySource(r));
const activity = () => D.activity.filter(r => inRange(r) && bySource(r));
const marketing = () => D.marketing.filter(r => inRange(r) && bySource(r) && byCampaign(r));
const maxRows = () => (D.max || []).filter(inRange);
const ORGANIC = new Set(["Organic", "Google Organic Search", "Untrusted Devices", "Без атрибуции", "unknown"]);
const paidSources = () => new Set(D.marketing.map(r => r.partner_name).filter(p => p && !ORGANIC.has(p)));
const mkMaxDay = () => (D.marketing || []).reduce((m, r) => r.day > m ? r.day : m, D.start);

// ---------- покупки ----------
const IAP_NET = 0.7;
const iapOk = p => p.env === "production" && p.play === "PROCESSED";
const cc = s => (s || "").toLowerCase();
const RC_EV = ["rc_non_subscription_purchase", "rc_initial_purchase", "rc_renewal", "rc_trial_converted"];
const rcN = r => sum(RC_EV, e => r[e + "_events"] || 0);
const rcRev = r => sum(RC_EV, e => r[e + "_revenue"] || 0);
function attachIap() {
  const list = D.iap || [], buyerMap = new Map();
  const assign = (p, r) => { p.partner_name = r.partner_name; p.campaign = r.campaign || null; p.creative = r.creative || null; };
  list.forEach(p => {
    p.partner_name = "Без атрибуции"; p.campaign = null; p.creative = null;
    p.net = (p.gross || 0) * IAP_NET;
    p.mday = new Date(Date.parse(`${p.day}T${p.time || "00:00"}:00Z`) + (mkOff() - 4) * 3600e3).toISOString().slice(0, 10);
    p.imday = p.first ? new Date(Date.parse(`${p.first}:00Z`) + mkOff() * 3600e3).toISOString().slice(0, 10) : p.mday;
  });
  const ok = list.filter(iapOk);
  const groupByDc = (arr, dayK, ccK) => {
    const m = new Map();
    for (const x of arr) { const k = x[dayK] + "|" + cc(x[ccK]); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
    return m;
  };
  const byDc = groupByDc(ok, "day", "country");
  const rcByDc = groupByDc((D.iap_adjust_rc || []).filter(r => rcN(r) > 0), "day", "country_code");
  const ajByDc = groupByDc((D.iap_adjust || []).filter(r => (r.iap_purchase_events || 0) > 0), "day", "country_code");

  // Точное сопоставление покупок по (buyer, количество, сумма 70%) со слотами Adjust — без «слипания» коллизий в одну кампанию
  const solveSlots = (ps, slots) => {
    const bm = new Map();
    for (const p of ps) { const b = p.buyer || ("_" + Math.random()); if (!bm.has(b)) bm.set(b, []); bm.get(b).push(p); }
    const bundles = [...bm.entries()].map(([buyer, items]) => ({ buyer, items, n: items.length, rev: sum(items, "net") }))
      .sort((a, b) => b.n - a.n || b.rev - a.rev);
    const totSlotN = sum(slots, s => s.n), totBunN = sum(bundles, b => b.n);
    if (bundles.length <= 12 && slots.length <= 8) {
      const remN = slots.map(s => s.n), curRev = slots.map(() => 0), choice = bundles.map(() => -1);
      let bestErr = 1e18, bestChoice = null;
      const dfs = (i, skips) => {
        if (i === bundles.length) {
          let err = 0;
          for (let j = 0; j < slots.length; j++) err += Math.abs(curRev[j] - slots[j].rev) + remN[j] * 100;
          for (let bi = 0; bi < bundles.length; bi++) {
            const sj = choice[bi];
            if (sj >= 0) {
              const kn = buyerMap.get(bundles[bi].buyer);
              if (kn && (kn.partner_name !== slots[sj].r.partner_name || kn.campaign !== slots[sj].r.campaign)) err += 0.5;
            }
          }
          if (err < bestErr) { bestErr = err; bestChoice = choice.slice(); }
          return;
        }
        const bun = bundles[i];
        for (let j = 0; j < slots.length; j++) {
          if (remN[j] >= bun.n) {
            remN[j] -= bun.n; curRev[j] += bun.rev; choice[i] = j;
            dfs(i + 1, skips);
            remN[j] += bun.n; curRev[j] -= bun.rev; choice[i] = -1;
          }
        }
        if (skips >= bun.n) dfs(i + 1, skips - bun.n);
      };
      dfs(0, Math.max(0, totBunN - totSlotN));
      if (bestChoice) {
        bestChoice.forEach((sj, bi) => {
          if (sj >= 0) {
            const r = slots[sj].r;
            bundles[bi].items.forEach(p => assign(p, r));
            if (!buyerMap.has(bundles[bi].buyer)) buyerMap.set(bundles[bi].buyer, r);
          }
        });
        return;
      }
    }
    const sl = slots.map(s => ({ ...s, remN: s.n, remRev: s.rev })).sort((a, b) => b.remN - a.remN || b.remRev - a.remRev);
    const used = new Set();
    for (const s of sl) {
      const avail = bundles.filter(b => !used.has(b.buyer) && b.n <= s.remN)
        .sort((a, b) => Math.abs(a.rev - s.remRev * a.n / Math.max(1, s.remN)) - Math.abs(b.rev - s.remRev * b.n / Math.max(1, s.remN)));
      for (const b of avail) {
        if (b.n <= s.remN) {
          b.items.forEach(p => assign(p, s.r));
          if (!buyerMap.has(b.buyer)) buyerMap.set(b.buyer, s.r);
          s.remN -= b.n; s.remRev -= b.rev; used.add(b.buyer);
        }
      }
    }
  };

  // 1a. Однозначные дни+страны из RevenueCat→Adjust (rc_*)
  for (const [k, ps] of byDc) {
    const rcs = rcByDc.get(k) || [];
    if (rcs.length === 1 && Math.round(rcN(rcs[0])) >= ps.length) {
      ps.forEach(p => { assign(p, rcs[0]); buyerMap.set(p.buyer, rcs[0]); });
    }
  }
  // 1b. Дни+страны с несколькими кампаниями в rc_*
  for (const [k, ps] of byDc) {
    const rcs = rcByDc.get(k) || [];
    if (rcs.length && !(rcs.length === 1 && Math.round(rcN(rcs[0])) >= ps.length)) {
      solveSlots(ps, rcs.map(r => ({ r, n: Math.round(rcN(r)), rev: rcRev(r) })));
    }
  }
  // 2. Повторные покупатели между днями (например, покупка на 30.11 + 01.12 одного игрока)
  ok.forEach(p => { if (p.partner_name === "Без атрибуции" && buyerMap.has(p.buyer)) assign(p, buyerMap.get(p.buyer)); });
  // 3. Покупки до интеграции RC (до версии 1.0.16) — по событиям iap_purchase в Adjust
  for (const [k, ps] of byDc) {
    const un = ps.filter(p => p.partner_name === "Без атрибуции"), ajs = ajByDc.get(k) || [];
    if (un.length && ajs.length) {
      solveSlots(un, ajs.map(r => ({ r, n: Math.round(r.iap_purchase_events || 0), rev: r.iap_purchase_revenue || 0 })));
    }
  }
  ok.forEach(p => { if (p.partner_name === "Без атрибуции" && buyerMap.has(p.buyer)) assign(p, buyerMap.get(p.buyer)); });
}
const buys = () => (D.iap || []).filter(p => iapOk(p) && inRange(p) && bySource(p));

function applyAxon() {
  const by = {}, touched = new Set(), left = [];
  for (const x of D.applovin_ua || []) {
    const k = x.day + "|" + x.campaign + "|" + x.creative, o = by[k] = by[k] || { day: x.day, campaign: x.campaign, creative: x.creative, cost: 0, clicks: 0, impressions: 0, installs: 0 };
    o.cost += x.cost; o.clicks += x.clicks; o.impressions += x.impressions; o.installs += x.installs;
  }
  const al = (x, cr) => D.marketing.filter(r => r.partner_name === "Applovin" && r.day === x.day && stripId(r.campaign) === x.campaign && (!cr || (r.creative || "—") === x.creative));
  const put = (rows, x) => {
    const inst = sum(rows, "installs");
    rows.forEach(r => {
      if (!touched.has(r)) { touched.add(r); r.cost = 0; r.clicks = 0; r.impressions = 0; r.axon = true; }
      const w = inst ? (r.installs || 0) / inst : 1 / rows.length;
      r.cost += x.cost * w; r.clicks += x.clicks * w; r.impressions += x.impressions * w;
    });
  };
  for (const x of Object.values(by)) { const rows = al(x, true); if (rows.length) put(rows, x); else left.push(x); }
  for (const x of left) {
    const rows = al(x, false);
    if (rows.length) put(rows, x);
    else D.marketing.push({ day: x.day, partner_name: "Applovin", campaign: x.campaign, creative: x.creative, installs: 0, cost: x.cost, clicks: x.clicks, impressions: x.impressions, axon: true });
  }
}
const adjIap = () => (D.iap_adjust || []).filter(r => inRange(r) && bySource(r));

function recon() {
  const all = (D.iap || []).filter(p => inRange(p) && bySource(p)), adj = adjIap(), keys = new Map();
  const rcs = (D.iap_adjust_rc || []).filter(r => inRange(r) && bySource(r));
  adj.concat(rcs).forEach(r => keys.set(r.day + "|" + cc(r.country_code), { day: r.day, cc: cc(r.country_code) }));
  all.forEach(p => keys.set(p.day + "|" + cc(p.country), { day: p.day, cc: cc(p.country) }));
  return [...keys.values()].map(k => {
    const a = adj.filter(r => r.day === k.day && cc(r.country_code) === k.cc), b = all.filter(p => p.day === k.day && cc(p.country) === k.cc);
    const ok = b.filter(iapOk), rcN2 = sum(rcs.filter(r => r.day === k.day && cc(r.country_code) === k.cc), rcN);
    return { ...k, adjN: sum(a, "iap_purchase_events"), adjNet: sum(a, "iap_purchase_revenue"), okN: ok.length, okNet: sum(ok, "net"), rcAdjN: rcN2,
      sandbox: b.length > 0 && b.every(p => p.env !== "production"),
      states: [...new Set(b.map(p => (p.env !== "production" ? p.env : p.play) || "—"))].join(", "),
      src: (src => src ? stripId(src.campaign === "unknown" ? src.partner_name : src.creative) : "")(rcs.find(r => r.day === k.day && cc(r.country_code) === k.cc) || a[0]),
      srcNet: ((rcs.find(r => r.day === k.day && cc(r.country_code) === k.cc) || a[0]) || {}).partner_name };
  }).sort((x, y) => y.day.localeCompare(x.day) || y.adjN - x.adjN);
}
const unpaid = R => sum(R, r => Math.max(0, r.adjN - r.okN));

// ---------- когортная ячейка ----------
function cell(G, n, m, ag = age, lag = 1) {
  const maxAge = Math.max(...G.map(r => ag(r.day)));
  if (!G.length || n > maxAge) return { state: "future" };
  const live = G.some(r => n >= ag(r.day) - lag);
  if (m.ret) {
    const num = sum(G, "retained_users_d" + n), den = sum(G, "cohort_size_d" + n);
    if (!den) return { state: "future" };
    return { v: num / den, sub: `${nf(num)} из ${nf(den)}`, live };
  }
  if (S.mode === "day") {
    const num = sum(G, m.field + "_d" + n) * m.k, den = m.per ? sum(G, "cohort_size_d" + n) : 1;
    if (m.per && !den) return { state: "future" };
    return { v: num / den, sub: m.per ? `${fmtM(m, num, true)} · ${nf(den)} игр.` : "", live };
  }
  let num = 0;
  for (let k = 0; k <= n; k++) num += sum(G, m.field + "_d" + k) * m.k;
  const den = m.per ? sum(G, "installs") : 1;
  return { v: num / den, sub: m.per ? `${fmtM(m, num, true)} всего` : "", live };
}
function fmtM(m, v, total) {
  if (m.ret) return pct(v);
  if (m.money) return money(v, total ? 2 : m.dec);
  return nf(v, total ? 0 : m.dec) + (total && m.sfx ? m.sfx : "");
}

// ---------- шапка, вкладки, фильтры ----------
function renderChrome() {
  const snap = new Date(D.snapshot);
  const old = (Date.now() - snap.getTime()) > 3 * 3600e3;
  $("snapshot").className = "snapshot" + (old ? " stale" : "");
  $("snapshot").innerHTML = `<i class="dot"></i>${snap.toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })} UTC+4${old ? " · >3 ч" : ""}`;
  $("app-card").innerHTML = `
    <img src="${GP.icon}=w88" alt="" referrerpolicy="no-referrer">
    <div class="brand-txt">
      <b>Spider Invasion</b>
      <small>PULSE Games · Android <a class="brand-link" href="${GP.url}" target="_blank" rel="noopener">Google Play ↗</a>
        <button type="button" class="shots-btn${S.shotsOpen ? " open" : ""}" id="shots-toggle">Скрины ${GP.shots.length}</button></small>
    </div>`;
  const drawer = $("shots-drawer");
  if (drawer) {
    drawer.hidden = !S.shotsOpen;
    if (S.shotsOpen && !drawer.innerHTML) {
      drawer.innerHTML = `<div class="shots">${GP.shots.map(u => `<img src="${u}" alt="Скриншот Spider Invasion" loading="lazy" referrerpolicy="no-referrer">`).join("")}</div>`;
    }
  }
  const stBtn = $("shots-toggle");
  if (stBtn) stBtn.onclick = () => { S.shotsOpen = !S.shotsOpen; renderChrome(); };

  document.querySelectorAll(".workspace-tabs a").forEach(a => a.classList.toggle("active", a.dataset.tab === S.tab));
  const titleMap = { cohorts: "Когорты", marketing: "Маркетинг", appmetrica: "AppMetrica" };
  document.title = "Spider Invasion · " + (titleMap[S.tab] || "Аналитика");

  const sw = $("source-wrap");
  if (sw) sw.style.display = S.tab === "cohorts" ? "" : "none";
  if (S.tab === "cohorts") {
    const srcList = [...new Set(D.cohorts.map(r => r.partner_name).concat(D.marketing.map(r => r.partner_name)))].sort();
    $("f-source").innerHTML = `<option value="all">Все сети</option>` + srcList.map(s => `<option value="${esc(s)}" ${s === S.source ? "selected" : ""}>${esc(netOf(s).name)}</option>`).join("");
  }

  $("f-from").value = S.from; $("f-to").value = S.to;
  $("f-from").min = $("f-to").min = D.start; $("f-from").max = $("f-to").max = D.end;
  const qs = ["all", "tests", "30", "7", "today", "yesterday"].find(q => quick(q).join() === [S.from, S.to].join());
  const qsUi = (S.tab === "marketing" && S.onlyActive && qs === "all") ? null : qs;
  document.querySelectorAll(".quick-dates button").forEach(b => b.classList.toggle("active", b.dataset.q === qsUi));

  // переключатель «Только активные / Все с отключёнными» прямо в панели фильтров маркетинга
  const slot = $("mk-status-slot");
  if (slot) {
    if (S.tab === "marketing") {
      const CS = buildCampaignStatuses();
      const nOn = CS.list.filter(c => c.isOn).length, nAll = CS.list.length;
      slot.innerHTML = `<div class="seg" role="group" aria-label="Показ кампаний">
        <button type="button" data-only="1" class="seg-on${S.onlyActive ? " active" : ""}"><i class="dot on"></i>Активные (${nOn})</button>
        <button type="button" data-only="0" class="${!S.onlyActive ? " active" : ""}">Все · с отключ. (${nAll})</button>
      </div>`;
      slot.querySelectorAll("[data-only]").forEach(b => b.onclick = () => { S.onlyActive = b.dataset.only === "1"; render(); });
    } else {
      slot.innerHTML = "";
    }
  }

  $("context").innerHTML = S.tab === "appmetrica"
    ? `<span class="status-dot"></span><span class="first">AppMetrica · ${esc((D.appmetrica || {}).app || D.app.appmetrica)}</span><span>дни UTC+7</span><span>все источники</span>`
    : S.tab === "cohorts"
    ? `<span class="status-dot"></span><span class="first">Adjust · Когорты</span><span>${S.source === "all" ? "Все источники" : netTag(S.source)}</span><span>AppLovin MAX · UTC+4 · USD</span>`
    : "";
}

// предупреждения (фильтрованные по текущей вкладке, без сырого JSON)
const WARN_META = [
  ["RevenueCat/Google Play", ["cohorts", "marketing", "appmetrica"], "покупки неизвестны — ROAS только по рекламе"],
  ["Google Play:", ["cohorts", "marketing"], "непроверенные заказы не вошли в выручку"],
  ["Google Play не ответил", ["cohorts", "marketing"], "статус заказов — по прошлой проверке"],
  ["AppLovin Axon", ["marketing"], "расход AppLovin — из прошлого среза"],
  ["AppLovin:", ["marketing"], "настройки кампаний AppLovin — из прошлого среза"],
  ["Facebook Marketing", ["marketing"], "статус Facebook — по часам Adjust"],
  ["RevenueCat не ответил", ["cohorts", "marketing", "appmetrica"], "новые покупки появятся после ответа RevenueCat"],
  ["MAX страны", ["cohorts"], "eCPM по странам — из прошлого среза"],
  ["MAX", ["cohorts"], "отчёт MAX — из прошлого среза"],
  ["AppMetrica когорты", ["appmetrica"], "когорты AppMetrica — на прошлый срез"],
  ["AppMetrica покупки", ["appmetrica"], "сверка покупок AppMetrica недоступна"],
  ["AppMetrica", ["appmetrica"], "часть данных AppMetrica не обновилась"],
  ["Adjust UTC+7", ["appmetrica"], "сравнение с Adjust UTC+7 недоступно"],
  ["Adjust rc_*", ["cohorts", "marketing"], "у части покупок не определён источник"],
];
function cleanWarnText(w) {
  const m = /"message"\s*:\s*"([^"]+)"/.exec(w);
  if (m) return w.split("HTTP")[0].trim().replace(/:$/, "") + ": " + m[1];
  return w.length > 140 ? w.slice(0, 137) + "…" : w;
}
function renderWarnings() {
  const W = (D.warnings || []).filter(w => {
    const hit = WARN_META.find(([p]) => w.startsWith(p));
    return !hit || hit[1].includes(S.tab);
  });
  if (!W.length) { $("warnings").innerHTML = ""; return; }
  $("warnings").innerHTML = `<details class="warn-compact"><summary>⚠️ Не все данные обновились (${W.length}) — подробнее ▾</summary><ul>${W.map(w => {
    const hit = WARN_META.find(([p]) => w.startsWith(p));
    return `<li>${esc(cleanWarnText(w))}${hit ? ` — <b>${esc(hit[2])}</b>` : ""}</li>`;
  }).join("")}</ul></details>`;
}

function quick(q) {
  const e = S.tab === "marketing" ? mkMaxDay() : D.end;
  if (q === "today") return [e, e];
  if (q === "yesterday") return [dAdd(e, -1), dAdd(e, -1)];
  if (q === "tests") return [D.start, D.end];
  if (q === "all") return [D.start > PUBLIC_FROM ? D.start : PUBLIC_FROM, D.end];
  const s = dAdd(e, -(+q - 1));
  return [s < D.start ? D.start : s, D.end];
}

// ---------- вкладка «Когорты» ----------
function renderCohorts() {
  const C = cohorts(), A = activity(), M = maxRows();
  const N = sum(C, "installs");
  let tTime = 0, tSess = 0, tAd = 0;
  for (let n = 0; n < 31; n++) { tTime += sum(C, "time_spent_d" + n); tSess += sum(C, "sessions_d" + n); tAd += sum(C, "ad_revenue_d" + n); }
  const C1 = C.filter(r => ripeAt(r.day, 1, 4)), r1n = sum(C1, "retained_users_d1"), r1d = sum(C1, "cohort_size_d1");
  const rw = sum(A, "ad_impressions"), dau = sum(A, "daus");
  const B = buys(), RC = recon(), fake = unpaid(RC);
  const iapN = B.length, iapR = sum(B, "net");

  let h = `<p class="summary-label">${dLabel(S.from)} — ${dLabel(S.to)} · накоплено до ${dLabel(D.end)}, ${new Date(D.snapshot).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" })}</p>
  <div class="kpis">
    ${kpi("Установки", nf(N), `${C.length} когорт · дата × источник`)}
    ${kpi("PlayTime / игрок", nf(div(tTime / 60, N), 2) + " <em>мин</em>", `${nf(tTime / 60)} мин всего · ${nf(div(tSess, N), 2)} сессий`)}
    ${kpi("Показы / DAU", nf(div(rw, dau), 2), `${nf(rw)} показов · ${nf(dau)} игроко-дней`)}
    ${kpi("Retention D1", pct(div(r1n, r1d)), `${nf(r1n)} из ${nf(r1d)} · зрелые когорты (${pct(div(r1d, N))})`)}
    ${kpi("Ad Revenue", money(tAd), `ARPU ${money(div(tAd, N), 3)}`)}
    ${D.iap == null ? kpi("Покупки IAP", "—", "RevenueCat не ответил") : kpi("Покупки IAP", nf(iapN), `${money(iapR)} · 70% GP${fake ? ` · <span class="negative">+${nf(fake)} фейк</span>` : ""}`)}
  </div>
  ${cohortBlock(C, MET, S.metric, "metric")}`;

  h += adsAndPurchases(A, M, N, tAd, B, RC, fake);
  h += maxCountries() + productsTable(B) + reconTable(RC, fake);
  h += activityTable(A, M, B);
  h += `<footer class="method"><h3>Как считается отчёт</h3><ul>
    <li>Когорты — Adjust Report Service (${esc(D.app.adjust)}), UTC+4. День N — 24 ч от установки. «*» — день ещё идёт.</li>
    <li>Выручка от рекламы — только «Applovin MAX SDK». Покупки — RevenueCat + Google Play PROCESSED, 70%.</li>
    <li>Показы и eCPM — отчёт AppLovin MAX (дни UTC).</li></ul></footer>`;
  $("view").innerHTML = h;
  bindCohort("metric", "metric");
}

function cohortBlock(C, mets, cur, attr, ag = age, lag = 1) {
  const m = mets[cur];
  return `<nav class="metric-tabs">${Object.entries(mets).map(([k, x]) => `<button type="button" data-${attr}="${k}" class="${k === cur ? "active" : ""}">${x.tab}</button>`).join("")}</nav>
  <div class="report-heading"><div><h2>${m.title}</h2><p>${m.ret ? "Доля когорты, вернувшейся в день N · только когорты, достигшие дня" : m.per ? "На всех игроков когорты · дни после установки" : "Сумма по когортам · дни после установки"}</p></div>
    <span class="pill">${m.unit} · ${m.ret ? "за отдельный день" : S.mode === "cum" ? "накопительно" : "за отдельный день"}</span></div>
  <div class="report-controls">
    <div><label for="c-group">Группировка</label><select id="c-group"><option value="date" ${S.group === "date" ? "selected" : ""}>Дата установки</option><option value="source" ${S.group === "source" ? "selected" : ""}>Источники</option></select></div>
    <div><label for="c-days">Дни</label><select id="c-days">${[7, 14, 30].map(d => `<option value="${d}" ${S.days === d ? "selected" : ""}>День 0 — ${d}</option>`).join("")}</select></div>
    ${m.ret ? "" : `<div><label for="c-mode">Расчёт</label><select id="c-mode"><option value="cum" ${S.mode === "cum" ? "selected" : ""}>Накопительно</option><option value="day" ${S.mode === "day" ? "selected" : ""}>За отдельный день</option></select></div>`}
  </div>
  <p class="scroll-note">Проведите по таблице влево, чтобы увидеть следующие дни →</p>
  ${cohortTable(C, m, ag, lag)}
  <div class="legend"><span><b>*</b> День ещё идёт</span><span>— день не наступил</span><span><i style="background:#e0e7ff"></i>Меньше</span><span><i style="background:#4f46e5"></i>Больше</span></div>`;
}
function bindCohort(attr, key) {
  $("c-group").onchange = e => { S.group = e.target.value; render(); };
  $("c-days").onchange = e => { S.days = +e.target.value; render(); };
  if ($("c-mode")) $("c-mode").onchange = e => { S.mode = e.target.value; render(); };
  document.querySelectorAll(`[data-${attr}]`).forEach(b => b.onclick = () => { S[key] = b.dataset[attr]; render(); });
}

function kpi(label, val, sub) { return `<div><span class="kpi-label">${label}</span><strong>${val}</strong><small>${sub}</small></div>`; }

function cohortTable(C, m, ag = age, lag = 1) {
  if (!C.length) return `<div class="notice">За выбранные даты и источник установок нет.</div>`;
  const groups = [{ label: "Весь период", rows: C, total: true }];
  if (S.group === "source") {
    [...new Set(C.map(r => r.partner_name))].sort().forEach(p => groups.push({ label: netTag(p), rows: C.filter(r => r.partner_name === p) }));
  } else {
    [...C].sort((a, b) => b.day.localeCompare(a.day) || b.installs - a.installs)
      .forEach(r => groups.push({ label: `${dLabel(r.day)}<small class="net-sm">${netIco(r.partner_name)}${esc(netOf(r.partner_name).name)}</small>`, rows: [r] }));
  }
  const days = [...Array(S.days + 1).keys()];
  const cells = groups.map(g => days.map(n => cell(g.rows, n, m, ag, lag)));
  const big = cells.slice(1).filter((_, i) => sum(groups[i + 1].rows, "installs") >= 10);
  const vals = (big.length ? big : cells.slice(1)).flat().filter(c => c.v != null).map(c => c.v);
  const hi = vals.length ? Math.max(...vals) : 0;
  const cls = v => !hi ? "" : v > hi ? "strong" : v >= hi * .66 ? "strong" : v >= hi * .33 ? "mid" : "";
  const fmt = v => m.ret ? pct(v) : m.money ? money(v, m.dec) : nf(v, m.dec);
  let t = `<div class="table-wrap" tabindex="0"><table><thead><tr><th>Когорта установок</th><th>Игроки</th>${days.map(n => `<th>День<small>${n}</small></th>`).join("")}</tr></thead><tbody>`;
  groups.forEach((g, i) => {
    t += `<tr class="${g.total ? "total" : ""}"><th>${g.label}</th><td>${nf(sum(g.rows, "installs"))}</td>`;
    cells[i].forEach(c => {
      if (c.state === "future") { t += `<td class="future">—</td>`; return; }
      t += `<td class="heat ${g.total ? "" : cls(c.v)}">${fmt(c.v)}${c.live ? " *" : ""}${c.sub ? `<small>${c.sub}</small>` : ""}</td>`;
    });
    t += `</tr>`;
  });
  return t + `</tbody></table></div>`;
}

function adsAndPurchases(A, M, N, tAd, B, RC, fake) {
  const imp = sum(M, "impressions"), rev = sum(M, "revenue");
  const fm = f => M.filter(x => x.format === f);
  const rwImp = sum(fm("REWARD"), "impressions"), inImp = sum(fm("INTER"), "impressions"), bnImp = sum(fm("BANNER"), "impressions");
  const adjImp = sum(A, "ad_impressions"), adjRev = sum(A, "ad_revenue"), rw = sum(A, "rewarded_ad_hidden_events");
  const iapN = B.length, iapR = sum(B, "net"), lvl = sum(A, "level_up_events"), payers = new Set(B.map(p => p.buyer)).size;
  const adjN = sum(RC, "adjN"), fakeNet = sum(RC, r => r.adjN > r.okN ? r.adjNet * (r.adjN - r.okN) / r.adjN : 0);
  const nets = {};
  M.forEach(x => { const k = x.network; nets[k] = nets[k] || { imp: 0, rev: 0 }; nets[k].imp += x.impressions; nets[k].rev += x.revenue; });
  const netRows = Object.entries(nets).sort((a, b) => b[1].rev - a[1].rev);
  return `<div class="grid2">
    <div class="panel"><h3>Реклама</h3><dl class="facts">
      <dt>Rewarded · показы MAX</dt><dd>${nf(rwImp)}</dd>
      <dt>Interstitial · показы MAX</dt><dd>${nf(inImp)}</dd>
      ${bnImp ? `<dt>Баннеры · показы MAX</dt><dd>${nf(bnImp)}</dd>` : ""}
      <dt>Выручка от рекламы · MAX</dt><dd>${money(rev)}</dd>
      <dt>eCPM · MAX</dt><dd>${money(div(rev * 1000, imp))}</dd>
      <dt>Ролики досмотрены (Adjust)</dt><dd>${nf(rw)}</dd>
      <dt>Показы с доходом · Adjust</dt><dd>${nf(adjImp)}</dd>
      <dt>Выручка от рекламы · Adjust</dt><dd>${money(adjRev)}</dd></dl>
      <p class="note">MAX — все пользователи (UTC). Adjust — по дате события и выбранному источнику.</p></div>
    <div class="panel"><h3>Покупки и выручка</h3><dl class="facts">
      <dt>Выручка от покупок (Google Play, 70%)</dt><dd>${money(iapR)}</dd>
      <dt>Подтверждённые покупки</dt><dd>${nf(iapN)}</dd>
      <dt>Платящие игроки</dt><dd>${nf(payers)}</dd>
      <dt>ARPPU (70%)</dt><dd>${money(div(iapR, payers))}</dd>
      <dt>Средний чек (70%)</dt><dd>${money(div(iapR, iapN))}</dd>
      <dt>Доля покупок в выручке</dt><dd>${pct(div(iapR, iapR + adjRev))}</dd>
      <dt>События iap_purchase в Adjust</dt><dd>${nf(adjN)}</dd>
      <dt>Из них без оплаты в Google Play</dt><dd class="${fake ? "negative" : ""}">${nf(fake)}${fake ? ` · ${money(fakeNet)}` : ""}</dd>
      <dt>Новые уровни (level_up)</dt><dd>${nf(lvl)}</dd></dl>
      <p class="note">Только подтверждённые заказы RevenueCat + Google Play PROCESSED (70%). ${D.iap ? `RevenueCat: ${nf((D.iap_scan || {}).customers)} клиентов.` : `<b class="negative">RevenueCat недоступен.</b>`}</p></div>
  </div>
  <section class="block"><h3>Рекламные сети · AppLovin MAX</h3><p>Показы и выручка по сетям за выбранные даты (UTC).</p>
    <div class="table-wrap"><table><thead><tr><th>Сеть</th><th>Показы</th><th>Выручка</th><th>eCPM</th><th>Доля выручки</th></tr></thead><tbody>
    ${netRows.length ? netRows.map(([k, v]) => `<tr><th>${esc(k.replace(/_BIDDING$/, " · bidding").replace(/_/g, " "))}</th><td>${nf(v.imp)}</td><td>${money(v.rev)}</td><td>${money(div(v.rev * 1000, v.imp))}</td><td>${pct(div(v.rev, rev))}</td></tr>`).join("")
      : `<tr><th colspan="5">Показов за выбранные даты нет.</th></tr>`}
    ${netRows.length ? `<tr class="total"><th>Итого</th><td>${nf(imp)}</td><td>${money(rev)}</td><td>${money(div(rev * 1000, imp))}</td><td>100%</td></tr>` : ""}
    </tbody></table></div></section>`;
}

function maxCountries() {
  const M = (D.max_country || []).filter(inRange);
  if (!M.length) return "";
  const C = {}; M.forEach(x => { const o = C[x.country] = C[x.country] || { imp: 0, rev: 0 }; o.imp += x.impressions; o.rev += x.revenue; });
  const ti = sum(Object.values(C), o => o.imp), tr = sum(Object.values(C), o => o.rev);
  const rows = Object.entries(C).sort((a, b) => b[1].rev - a[1].rev).slice(0, 15);
  const top = Math.max(...rows.map(([, o]) => div(o.rev * 1000, o.imp) || 0));
  return `<section class="block"><h3>eCPM по странам · AppLovin MAX</h3><p>Топ-15 по выручке (дни UTC).</p>
    <div class="table-wrap"><table><thead><tr><th>Страна</th><th>Показы</th><th>Доля показов</th><th>Выручка</th><th>Доля выручки</th><th>eCPM</th></tr></thead><tbody>
    ${rows.map(([c, o]) => { const e = div(o.rev * 1000, o.imp); return `<tr><th>${geoBadge(c.toUpperCase())} ${esc(regionName(c.toUpperCase()))}</th><td>${nf(o.imp)}</td><td>${pct(div(o.imp, ti))}</td><td>${money(o.rev)}</td><td>${pct(div(o.rev, tr))}</td><td${heat(Math.sqrt(e / top))}>${money(e)}</td></tr>`; }).join("")}
    <tr class="total"><th>Итого</th><td>${nf(ti)}</td><td>100%</td><td>${money(tr)}</td><td>100%</td><td>${money(div(tr * 1000, ti))}</td></tr></tbody></table></div></section>`;
}

function productsTable(B) {
  const ids = [...new Set(B.map(p => p.product))];
  return `<section class="block"><h3>Денежные покупки по продуктам</h3><p>Подтверждённые заказы Google Play · 70% цены.</p>
    <div class="table-wrap"><table><thead><tr><th>Продукт</th><th>Покупки</th><th>Плательщики</th><th>Цена в среднем</th><th>Выручка (70%)</th></tr></thead><tbody>
    ${ids.length ? ids.map(id => { const x = B.filter(p => p.product === id); return { id, x, net: sum(x, "net") }; }).sort((a, b) => b.net - a.net)
      .map(({ id, x, net }) => `<tr><th>${esc(id)}</th><td>${nf(x.length)}</td><td>${nf(new Set(x.map(p => p.buyer)).size)}</td><td>${money(div(sum(x, "gross"), x.length))}</td><td>${money(net)}</td></tr>`).join("")
      : `<tr><th colspan="5">${D.iap ? "Подтверждённых покупок за выбранные даты нет." : "RevenueCat/Google Play недоступны."}</th></tr>`}
    </tbody></table></div></section>`;
}

function reconTable(RC, fake) {
  if (!RC.length) return "";
  const country = c => { try { return new Intl.DisplayNames(["ru"], { type: "region" }).of(c.toUpperCase()); } catch (e) { return c.toUpperCase(); } };
  const verdict = r => r.sandbox ? ["", "тестовые (sandbox)"]
    : r.adjN > 0 && !r.okN ? ["bad", "нет оплаты в GP"]
    : r.adjN > r.okN ? ["bad", `без оплаты ${nf(r.adjN - r.okN)} из ${nf(r.adjN)}`]
    : r.okN && r.rcAdjN >= r.okN ? ["ok", "совпадает (RC)"]
    : r.okN > r.adjN ? ["near", r.adjN ? "часть не дошла до Adjust" : "нет в Adjust"]
    : ["ok", "совпадает"];
  return `<section class="block"><h3>Сверка покупок: Adjust ↔ RevenueCat ↔ Google Play</h3>
    <p>${fake ? `<b class="negative">${nf(fake)} событий iap_purchase без заказа в Google Play</b> — не входят в выручку.` : "Все события Adjust подтверждены заказами."}</p>
    <div class="table-wrap"><table><thead><tr><th>День · страна</th><th>Adjust игра</th><th>Adjust $</th><th>Adjust RC</th><th>GP заказы</th><th>GP $ (70%)</th><th>Статус</th><th>Источник</th><th>Вывод</th></tr></thead><tbody>
    ${RC.map(r => { const [c, t] = verdict(r); return `<tr><th>${dLabel(r.day)}<small>${esc(country(r.cc || "zz"))}</small></th><td>${nf(r.adjN)}</td><td>${money(r.adjNet)}</td><td>${nf(r.rcAdjN)}</td><td>${nf(r.okN)}</td><td>${money(r.okNet)}</td><td>${esc(r.states || "—")}</td><td class="l">${r.srcNet ? `<span class="net-sm">${netIco(r.srcNet)}${esc(r.src || "")}</span>` : "—"}</td><td class="${c}">${t}</td></tr>`; }).join("")}
    </tbody></table></div></section>`;
}

function activityTable(A, M, B) {
  const days = [...new Set(A.map(r => r.day).concat(M.map(r => r.day)))].sort().reverse();
  if (!days.length) return "";
  const row = d => {
    const a = A.filter(r => r.day === d), m = M.filter(r => r.day === d), b = B.filter(p => p.day === d);
    const dau = sum(a, "daus"), rw = sum(a, "rewarded_ad_hidden_events"), ai = sum(a, "ad_impressions");
    return `<tr><th>${dLabel(d)}</th><td>${nf(dau)}</td><td>${nf(sum(a, "sessions"))}</td><td>${nf(rw)}</td><td>${nf(div(ai, dau), 2)}</td><td>${nf(sum(m, "impressions"))}</td><td>${money(sum(m, "revenue"))}</td><td>${money(sum(a, "ad_revenue"))}</td><td>${nf(b.length)}</td><td>${money(sum(b, "net"))}</td><td>${nf(sum(a, "iap_purchase_events"))}</td></tr>`;
  };
  return `<section class="block"><h3>Активность по дням</h3>
    <div class="table-wrap"><table><thead><tr><th>День</th><th>DAU</th><th>Сессии</th><th>Ролики</th><th>Показов/DAU</th><th>Показы MAX</th><th>Реклама MAX</th><th>Реклама Adjust</th><th>Покупки</th><th>Покупки $</th><th>iap_purchase</th></tr></thead>
    <tbody>${days.map(row).join("")}</tbody></table></div></section>`;
}

// ---------- вкладка «Маркетинг» ----------
const mkOff = () => { const m = /UTC\s*([+−-])\s*(\d+)/.exec(D.marketing_tz || "UTC+4"); return m ? (m[1] === "+" ? 1 : -1) * +m[2] : 4; };
const ripeAt = (day, n, off) => Date.parse(D.snapshot) >= dParse(day).getTime() + ((n + 2) * 24 - off) * 3600e3;
const ripeDay = (day, n) => ripeAt(day, n, mkOff());
const aged = day => Math.floor((Date.parse(D.snapshot) - dParse(day).getTime() + mkOff() * 3600e3) / 864e5) - 2;
const playAll = r => { let t = 0; for (let n = 0; n <= 30; n++) t += r["time_spent_d" + n] || 0; return t; };

function agg(rows) {
  const o = { installs: sum(rows, "installs"), cost: sum(rows, "cost"), clicks: sum(rows, "clicks"), impressions: sum(rows, "impressions"),
    ad: sum(rows, "cohort_ad_revenue"), d0: sum(rows, "ad_revenue_total_d0"), t0: sum(rows, "time_spent_d0"), tAll: sum(rows, playAll),
    r1Live: sum(rows, "retained_users_d1"), c1Live: sum(rows, "cohort_size_d1") };
  for (const n of [1, 3, 7, 14]) { const m = rows.filter(r => ripeDay(r.day, n)); o["r" + n] = sum(m, "retained_users_d" + n); o["c" + n] = sum(m, "cohort_size_d" + n); }
  const m1 = rows.filter(r => ripeDay(r.day, 1));
  o.tD1 = sum(m1, r => (r.time_spent_d0 || 0) + (r.time_spent_d1 || 0)); o.nD1 = sum(m1, "installs");
  for (const n of [0, 3, 7]) {
    const ripe = rows.filter(r => ripeDay(r.day, n));
    o["roas" + n] = ripe.length && sum(ripe, "cost") ? sum(ripe, "ad_revenue_total_d" + n) / sum(ripe, "cost") : null;
  }
  return o;
}
function r0Of(rows, buys = []) {
  const totalCost = sum(rows, "cost");
  if (!totalCost) return null;
  const ripe = rows.filter(r => ripeDay(r.day, 0));
  const ripeCost = sum(ripe, "cost");
  const live = !(ripe.length && ripeCost > 0);
  const use = live ? rows : ripe;
  const cost = live ? totalCost : ripeCost;
  const ad = sum(use, "ad_revenue_total_d0");
  const days = new Set(use.map(r => r.day));
  const iap = sum(buys.filter(p => (p.d0 !== undefined ? p.d0 : true) && days.has(p.imday || p.mday || p.day)), "net");
  return { v: div(ad + iap, cost), ad: div(ad, cost), iap: div(iap, cost), iapUsd: iap, live };
}
const r0Txt = x => !x ? "—" : pct(x.v) + (x.live ? " *" : "");
const r0Tip = x => !x ? "" : x.iap > 0.0005
  ? `ROAS D0 Total ${pct(x.v)} = Ad ${pct(x.ad)} + IAP ${pct(x.iap)} (${money(x.iapUsd)})${x.live ? " · день 0 идёт" : ""}`
  : `ROAS D0 ${pct(x.v)} (только реклама, покупок D0 нет)${x.live ? " · день 0 идёт" : ""}`;
const r0Sub = x => x && x.iap > 0.0005 ? `<span class="sub-num">Ad ${pct(x.ad, 0)} + IAP ${pct(x.iap, 0)}</span>` : "";

// ---------- прогноз LTV и ROAS на 240-й день ----------
const HORIZON = 240, PRIOR = 100, PRIOR_PD = 30, MIN_DAY = 50;
const ageAt = (day, snap, off) => Math.floor((snap - dParse(day).getTime() + off * 3600e3) / 864e5) - 2;
function fitModel(snap) {
  const rp = (day, n) => ageAt(day, snap, 4) >= n, by = {};
  for (const r of D.cohorts) if (r.day >= PUBLIC_FROM) { const o = by[r.day] = by[r.day] || {}; for (const k in r) if (typeof r[k] === "number") o[k] = (o[k] || 0) + r[k]; }
  const days = Object.keys(by).filter(d => by[d].installs >= MIN_DAY).sort(), g = (o, k) => o[k] || 0;
  const C1 = days.filter(d => rp(d, 1)).map(d => by[d]);
  const d1 = div(sum(C1, x => g(x, "retained_users_d1")), sum(C1, x => g(x, "cohort_size_d1")));
  const k1 = div(div(sum(C1, x => g(x, "ad_revenue_d1")), sum(C1, x => g(x, "retained_users_d1"))), div(sum(C1, x => g(x, "ad_revenue_d0")), sum(C1, x => g(x, "installs"))));
  if (!d1 || !k1) return null;
  const pts = [], tps = [];
  for (let n = 2; n <= 30; n++) {
    const C = days.filter(d => rp(d, n)).map(d => by[d]), r1 = sum(C, x => g(x, "retained_users_d1")), rn = sum(C, x => g(x, "retained_users_d" + n));
    if (r1 >= 30 && rn > 0) pts.push([Math.log(n), -Math.log(rn / r1), rn]);
    const a1 = sum(C, x => g(x, "ad_revenue_d1")), an = sum(C, x => g(x, "ad_revenue_d" + n));
    if (r1 >= 30 && rn >= 10 && a1 > 0 && an > 0) tps.push([Math.log(n), -Math.log(an / rn / (a1 / r1)), rn]);
  }
  const slope = P => sum(P, p => p[2] * p[0] * p[1]) / sum(P, p => p[2] * p[0] * p[0]);
  const b = pts.length ? Math.min(2, Math.max(.3, slope(pts))) : 1;
  const se = pts.length >= 2 ? Math.sqrt(sum(pts, p => p[2] * (p[1] - b * p[0]) ** 2) / sum(pts, p => p[2]) / (pts.length - 1) / (sum(pts, p => p[2] * p[0] * p[0]) / sum(pts, p => p[2]))) : .25;
  const h = tps.length ? Math.min(.3, Math.max(0, slope(tps))) : .15;
  const sums = e => { const S = [0]; for (let n = 1; n <= HORIZON; n++) S.push(S[n - 1] + Math.pow(n, -e)); return S; };
  const sc = { base: [b, b + h], lo: [b + 2 * se, b + 2 * se + .3], hi: [Math.max(.3, b - 2 * se), Math.max(.3, b - 2 * se)] };
  const S = {}; for (const k in sc) S[k] = { ret: sums(sc[k][0]), rev: sums(sc[k][1]) };
  return { b, se, h, d1, k1, S, days: pts.map(p => Math.round(Math.exp(p[0]))), by, dayList: days };
}
let CURVE;
const curve = () => CURVE !== undefined ? CURVE : (CURVE = fitModel(Date.parse(D.snapshot)));
let BT;
function backtest() {
  if (BT !== undefined) return BT;
  const now = Date.parse(D.snapshot), past = now - 864e5, c = fitModel(past);
  if (!c) return (BT = null);
  let pr = 0, act = 0;
  for (const d of c.dayList) {
    const o = c.by[d], a0 = ageAt(d, past, 4), a1 = ageAt(d, now, 4), S = c.S.base.rev;
    if (a0 < 0 || a1 <= a0) continue;
    const D1 = a0 >= 1 ? ((o.retained_users_d1 || 0) + PRIOR * c.d1) / ((o.cohort_size_d1 || 0) + PRIOR) : c.d1;
    let after = 0; for (let n = 1; n <= Math.min(a0, 30); n++) after += o["ad_revenue_d" + n] || 0;
    const pd = a0 >= 1 ? o.installs * D1 * S[Math.min(HORIZON, a0)] : 0;
    const arp1 = (after + PRIOR_PD * div(o.ad_revenue_d0 || 0, o.installs) * c.k1) / (pd + PRIOR_PD);
    pr += o.installs * D1 * arp1 * (S[Math.min(HORIZON, a1)] - S[Math.min(HORIZON, Math.max(0, a0))]);
    for (let n = Math.max(1, a0 + 1); n <= Math.min(a1, 30); n++) act += o["ad_revenue_d" + n] || 0;
  }
  return (BT = act > 0 ? { pred: pr, act, err: pr / act - 1 } : null);
}
function pred(rows, iap = 0) {
  const c = curve();
  if (!c) return null;
  const ok = rows.filter(r => r.installs > 0), N = sum(ok, "installs"), cost = sum(rows, "cost");
  if (!N || !cost) return null;
  const ripe0 = ok.filter(r => ripeDay(r.day, 0)), base0 = ripe0.length ? ripe0 : ok, b1 = ok.filter(r => ripeDay(r.day, 1));
  const D1 = (sum(b1, "retained_users_d1") + PRIOR * c.d1) / (sum(b1, "cohort_size_d1") + PRIOR);
  const arpu0 = div(sum(base0, "ad_revenue_total_d0"), sum(base0, "installs")) || 0, earned = sum(ok, "cohort_ad_revenue"), out = {};
  for (const k of ["base", "lo", "hi"]) {
    const { ret, rev } = c.S[k];
    let pd = 0, after = 0, rest = 0, seen = 0, restDays = 0;
    for (const r of ok) {
      const a = Math.min(HORIZON, Math.max(0, aged(r.day)));
      if (a >= 1) { pd += r.installs * D1 * rev[a]; after += (r.cohort_ad_revenue || 0) - (r.ad_revenue_total_d0 || 0); }
      rest += r.installs * D1 * (rev[HORIZON] - rev[a]);
      seen += r.installs * (1 + D1 * ret[a]); restDays += r.installs * D1 * (ret[HORIZON] - ret[a]);
    }
    const arp1 = (Math.max(0, after) + PRIOR_PD * arpu0 * c.k1) / (pd + PRIOR_PD);
    out[k] = earned + rest * arp1 + iap * (seen + restDays) / seen;
  }
  return { v: out.base / cost, lo: out.lo / cost, hi: out.hi / cost, ltv: out.base / N, live: ripe0.length < ok.length };
}
const pTxt = x => !x ? "—" : pct(x.v, 0) + (x.live ? " *" : "");
const pCell = x => !x ? `<td>—</td>` : `<td${roasSt(x.v)} title="Прогноз D240: ${pct(x.v, 0)} (вилка ${pct(x.lo, 0)}–${pct(x.hi, 0)}), LTV ${money(x.ltv, 3)}${x.live ? " · день 0 ещё идёт" : ""}">${pTxt(x)}</td>`;
const creaShort = k => stripId(k).replace(/^spider[-_]invasion[-_]/i, "").replace(/\.(mp4|mov|webm)$/i, "");

// ---------- цвет метрик ----------
const heat = t => {
  if (t == null || !isFinite(t)) return "";
  t = Math.max(0, Math.min(1, t));
  const h = Math.round(t <= .5 ? t / .5 * 48 : 48 + (t - .5) / .5 * 84);
  return ` style="color:hsl(${h},75%,${h > 40 && h < 70 ? 27 : 31}%);background:hsl(${h},85%,92%);font-weight:700"`;
};
const roasT = v => v == null || !isFinite(v) ? null : v <= .1 ? 0 : v <= .5 ? (v - .1) / .4 * .5 : v <= 1 ? .5 + (v - .5) / .5 * .5 : 1;
const roasSt = v => heat(roasT(v));
function rankScale(rows, f, better) {
  const ok = r => (r.a ? r.a.installs : 0) >= 5 && f(r) != null && isFinite(f(r));
  const xs = [...new Set(rows.filter(ok).map(f))].sort((x, y) => x - y);
  return r => {
    if (!ok(r) || xs.length < 2) return "";
    const t = xs.indexOf(f(r)) / (xs.length - 1);
    return heat(better === "low" ? 1 - t : t);
  };
}
const cpiOf = r => r.a.cost ? div(r.a.cost, r.a.installs) : null;
const kpiRoas = (v, d = 1) => v == null || !isFinite(v) ? "—" : `<span class="kpi-heat"${roasSt(v)}>${pct(v, d)}</span>`;

function lagDays() {
  const paid = paidSources(), m = {};
  D.marketing.filter(r => paid.has(r.partner_name)).forEach(r => { const k = r.day + "|" + r.partner_name, o = m[k] = m[k] || { i: 0, c: 0 }; o.i += r.installs || 0; o.c += r.cost || 0; });
  return new Set(Object.entries(m).filter(([, o]) => o.i > 0 && !o.c).map(([k]) => k));
}
const lagOf = lag => r => lag.has(r.day + "|" + r.partner_name);

// ---------- единая модель статуса кампаний (СПЕНДИТ vs ОТКЛЮЧЕНА) ----------
const AL_TYPE = { AD_ROAS: "AdRoas", ROAS: "BlendRoas", CPI: "CPI", CPE: "CPE", CPP: "CPP" };
const FB_BID = { LOWEST_COST_WITHOUT_CAP: "Макс. результ.", LOWEST_COST_WITH_MIN_ROAS: "Мин. ROAS", COST_CAP: "Cost Cap", LOWEST_COST_WITH_BID_CAP: "Bid Cap" };
const fmtHourUtc4 = iso => iso ? new Date(iso).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dubai" }).replace(",", "") : "";

function buildCampaignStatuses() {
  const C = D.campaigns || {};
  const now = Date.parse(C.now || D.snapshot);
  const list = [], map = new Map();

  for (const c of C.applovin || []) {
    const lastIso = c.lastActive || c.lastSpend;
    const hAgo = lastIso ? (now - Date.parse(lastIso)) / 36e5 : 999;
    const isOn = c.status ? c.status === "active" : (hAgo <= 3 && (c.cost24 || 0) >= 1);
    const goalNum = c.roasGoal != null ? nf(c.roasGoal, 0) + "%" : "";
    const goalText = `${AL_TYPE[c.type] || c.type || "ROAS"} D${c.dayTarget || "?"}${goalNum ? ` · ${goalNum}` : ""}`;
    const goalTip = (c.roasGoalHistory || []).length ? "История цели: " + c.roasGoalHistory.map(([d, v]) => `${dLabel(d)} ${nf(v, 0)}%`).join(" → ") : "";
    const stopIso = !isOn && c.lastActive ? new Date(Date.parse(c.lastActive) + 3600e3).toISOString() : null;
    const stopTs = stopIso ? Date.parse(stopIso) : (c.lastSpend ? Date.parse(c.lastSpend) : 0);
    const stopLabel = stopIso ? `стоп ${fmtHourUtc4(stopIso)}` : c.lastSpend ? `стоп ${fmtHourUtc4(c.lastSpend)}` : "не шла";
    const liveTxt = isOn
      ? `<b>${moneyS(c.cost24)}</b>/24ч${c.cost6 != null ? ` · ${moneyS(c.cost6)}/6ч` : ""}`
      : stopLabel;
    const item = { network: "Applovin", name: c.name, id: c.id, isOn, goalText, goalTip,
      spark: c.hourlyCost || [], sparkKind: "cost", liveTxt, stopLabel, stopTs, raw: c };
    list.push(item); map.set(c.name, item);
  }

  for (const c of C.facebook || []) {
    const isOn = c.effectiveStatus ? c.effectiveStatus === "ACTIVE" : c.status ? c.status === "active" : (c.installsToday >= 10);
    const optName = /AdRoas/i.test(c.name) ? "AdRoas" : /Pur/i.test(c.name) ? "Покупки (CPA)" : /CPI/i.test(c.name) ? "CPI" : "";
    const strat = c.bidStrategy ? `${FB_BID[c.bidStrategy] || c.bidStrategy}${c.roasFloor ? " " + pct(c.roasFloor, 0) : ""}` : optName;
    const bud = c.dailyBudget ? `${moneyS(c.dailyBudget)}/д` : c.lifetimeBudget ? `лим. ${moneyS(c.lifetimeBudget)}` : "";
    const goalText = [strat, bud].filter(Boolean).join(" · ");
    const stopIso = !isOn && c.lastActive ? c.lastActive : null;
    const stopDay = c.lastSpendDay || c.lastActiveDay;
    const stopTs = stopIso ? Date.parse(stopIso) : (stopDay ? dParse(stopDay).getTime() : 0);
    const stopLabel = stopIso ? `стоп ~${fmtHourUtc4(stopIso)}` : stopDay ? `стоп ${dLabel(stopDay)}` : "отключена";
    const i24 = c.installs24 ?? c.installsToday, i6 = c.installs6;
    const liveTxt = isOn
      ? `<b>${nf(i24)} уст.</b>/24ч${i6 != null ? ` · ${nf(i6)}/6ч` : ""}`
      : stopLabel;
    const item = { network: "Facebook", name: c.name, id: c.id, isOn, goalText,
      goalTip: C.fbApi ? `FB API: ${c.effectiveStatus || ""}${c.adsets ? ` · адсетов ${c.adsetsActive}/${c.adsets}` : ""}` : "Статус по часовым установкам Adjust",
      spark: c.hourlyInst || [], sparkKind: "inst", liveTxt, stopLabel, stopTs, raw: c };
    list.push(item); map.set(c.name, item);
  }
  return { list, map, now };
}

function sparkMini(vals, isOn, kind) {
  if (!vals || !vals.length) return "";
  const mx = Math.max(...vals);
  if (!isOn && (kind === "inst" ? mx <= 1 : mx < 0.5)) return "";
  const denom = Math.max(mx, 0.001), w = 54, h = 20, n = vals.length, step = w / n, bw = Math.max(1.4, step - 0.7);
  const bars = vals.map((v, i) => {
    const recent = i >= n - 6;
    const bh = v > 0 ? Math.max(2, Math.round((v / denom) * (h - 2))) : 1.5;
    const fill = v <= 0 ? (isOn ? "#d1fae5" : "#e2e8f0") : isOn ? (recent ? "#059669" : "#34d399") : (recent ? "#f87171" : "#94a3b8");
    return `<rect x="${(i * step).toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="0.7" fill="${fill}"/>`;
  }).join("");
  const last6 = vals.slice(-6).reduce((a, b) => a + b, 0);
  const tip = kind === "cost" ? `24ч расход по часам · последние 6ч: ${money(last6)}` : `24ч установки по часам · последние 6ч: ${nf(last6)}`;
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><title>${esc(tip)}</title>${bars}</svg>`;
}

// ---------- рекламные сети: значки, цвета ----------
const NET = {
  Facebook: { name: "Facebook", color: "#1877f2", ico: `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877f2"/><path fill="#fff" d="M15.12 15.47l.53-3.47h-3.33V9.75c0-.95.47-1.88 1.95-1.88h1.51V4.92s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.66V12H5.53v3.47h3.04V24a12.1 12.1 0 0 0 3.75 0v-8.53z"/></svg>` },
  AppLovin: { name: "AppLovin", color: "#0891b2", ico: `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="alg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e7490"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect width="24" height="24" rx="6" fill="url(#alg)"/><path fill="#fff" d="M12 4.8 18.6 19h-3.1l-1.2-2.7H9.7L8.5 19H5.4zm0 5.3-1.3 3.4h2.6z"/></svg>` },
  Organic: { name: "Органика", color: "#10b981", ico: `<svg class="ico" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#d1fae5"/><path fill="#059669" d="M17.6 6.2c-6.3-.4-10.4 2.7-10.1 8 .1 1 .4 1.9.9 2.6-.6.9-1 1.8-1.2 2.8l1.3.3c.2-.9.6-1.7 1.1-2.4 4.6.5 8.2-3.2 8-11.3zm-7.3 9.1c1-2 2.8-3.7 5-4.8-2.5.7-4.6 2.3-5.9 4.4l.9.4z"/></svg>` },
  "Google Ads": { name: "Google Ads", color: "#fbbc04" }, TikTok: { name: "TikTok", color: "#111" }, Unity: { name: "Unity Ads", color: "#222" },
  Mintegral: { name: "Mintegral", color: "#ff5b3a" }, Moloco: { name: "Moloco", color: "#2b2d42" },
};
NET.Applovin = NET.AppLovin;
const netOf = p => NET[p] || { name: p || "—", color: "#64748b" };
const netIco = p => netOf(p).ico || `<span class="ico ico-txt" style="background:${netOf(p).color}">${esc(String(netOf(p).name)[0] || "?")}</span>`;
const netTag = p => `<span class="net">${netIco(p)}<b>${esc(netOf(p).name)}</b></span>`;
let CAMP_NET = null;
const campNet = c => { if (!CAMP_NET) { CAMP_NET = {}; (D.marketing || []).forEach(r => { if (r.campaign && r.campaign !== "unknown") CAMP_NET[r.campaign] = r.partner_name; }); } return CAMP_NET[c]; };

// ---------- главный рендер вкладки «Маркетинг» (НОЛЬ повторений!) ----------
function renderMarketing() {
  const paid = paidSources(), lag = lagDays(), isLag = lagOf(lag);
  const CS = buildCampaignStatuses();
  const isCampOn = c => { const st = CS.map.get(stripId(c)); return st ? st.isOn : false; };

  const Rall = marketing(), Rfull = Rall.filter(r => !isLag(r));
  const Bsrc = (D.iap || []).filter(x => iapOk(x) && bySource(x)).map(x => ({ ...x, day: x.mday }));
  const Ball = Bsrc.filter(inRange),
    Bfull = Ball, fake = unpaid(recon());

  // если включён фильтр «Только активные», пересчитываем KPI и сводку именно по активным кампаниям
  const R = S.onlyActive ? Rfull.filter(r => paid.has(r.partner_name) && isCampOn(r.campaign)) : Rfull;
  const B = S.onlyActive ? Bfull.filter(x => paid.has(x.partner_name) && isCampOn(x.campaign)) : Bfull;
  const Bcohort = S.onlyActive ? Bsrc.filter(x => paid.has(x.partner_name) && isCampOn(x.campaign)) : Bsrc;
  const P = R.filter(r => paid.has(r.partner_name));
  const all = agg(R), p = agg(P);
  const lagIn = [...lag].map(k => k.split("|")).filter(([d]) => d >= S.from && d <= S.to).sort(), lagInst = sum(Rall.filter(isLag), "installs");
  const lagTxt = [...new Set(lagIn.map(x => x[1]))].map(n => `${esc(netOf(n).name)} за ${lagIn.filter(x => x[1] === n).map(x => dLabel(x[0])).join(", ")}`).join("; ");

  const iapA = sum(B, "net"), iapP = sum(B.filter(x => paid.has(x.partner_name)), "net");
  const revenue = all.ad + iapA, profit = revenue - all.cost;
  const r0 = r0Of(P, Bcohort.filter(x => paid.has(x.partner_name))), rsAll = div(p.ad + iapP, p.cost), prAll = pred(P, iapP);
  const ltvAd = div(all.ad, all.installs), ltvIap = D.iap == null ? null : div(iapA, all.installs), ltvTot = ltvAd != null && ltvIap != null ? ltvAd + (ltvIap || 0) : ltvAd;
  const orgInst = all.installs - p.installs;
  const d3Txt = all.c3 ? `D3 ${pct(all.r3 / all.c3)}` : "D3 —";
  const qSub = !S.onlyActive && orgInst > 0 ? `${d3Txt} · орг. ${nf(orgInst)} (${pct(div(orgInst, all.installs), 0)})` : `${d3Txt} · ${nf(all.r1)} из ${nf(all.c1)}`;

  let h = "";
  if (lagIn.length && lagInst) {
    h += `<div class="lag-pill">⏳ <b>${lagTxt}</b> — расход ещё не пришёл в Adjust (${nf(lagInst)} платн. уст. временно не учтены в ROAS и eCPI)</div>`;
  }

  // 1. Одна компактная строка из 6 ключевых KPI
  const r0KpiSub = r0 && r0.iap > 0.0005
    ? `Ad ${pct(r0.ad)} + IAP ${pct(r0.iap)}${p.roas3 != null ? ` · D3 ${pct(p.roas3)}` : ""}`
    : `${p.roas3 != null ? `D3 ${pct(p.roas3)}` : "D3 —"}${p.roas7 != null ? ` · D7 ${pct(p.roas7)}` : ""} · KPI D0 50%`;
  h += `<div class="kpis">
    ${kpi(S.onlyActive ? "PROFIT · активные" : "PROFIT", `<span class="${profit >= 0 ? "positive" : "negative"}">${money(profit)}</span>`, `Выручка ${moneyS(revenue)} · рекл. ${pct(div(all.ad, revenue), 0)}`)}
    ${kpi(S.onlyActive ? "Расходы · активные" : "Расходы", money(all.cost), `${nf(p.installs)} платн. уст. · eCPI ${money(div(p.cost, p.installs), 3)}`)}
    ${kpi("ROAS D0 → ∑", `${r0 ? `<span title="${esc(r0Tip(r0))}">${kpiRoas(r0.v)}${r0.live ? "<em>*</em>" : ""}</span>` : "—"}<span class="kpi-arrow">→</span>${kpiRoas(rsAll)}`, r0KpiSub)}
    ${kpi("Прогноз D240", prAll ? kpiRoas(prAll.v, 0) + (prAll.live ? "<em>*</em>" : "") : "—",
      prAll ? `вилка ${pct(prAll.lo, 0)}–${pct(prAll.hi, 0)} · LTV ${money(prAll.ltv, 3)}` : "мало данных")}
    ${kpi("LTV (Ad + IAP)", money(ltvTot, 3), D.iap == null
      ? `Ad ${money(ltvAd, 3)} · IAP недоступен`
      : `Ad ${money(ltvAd, 3)} + IAP ${money(ltvIap, 3)} · ${nf(B.length)} шт.${!S.onlyActive && fake ? ` · <span class="negative">${nf(fake)} фейк</span>` : ""}`)}
    ${kpi("Качество · D1 / PT", `${pct(div(all.r1, all.c1))} <em>· ${nf(div(all.tAll / 60, all.installs), 1)} м</em>`, qSub)}
  </div>`;

  // 2. Подвкладки маркетинга + 1-строчная воронка справа
  const creaCnt = new Set(R.filter(r => r.creative && r.creative !== "unknown").map(r => creaKey(r.creative))).size;
  const funnel = p.impressions > 0
    ? `<div class="funnel-strip"><span><b>${nf(p.impressions)}</b> пок. → <b>${nf(p.clicks)}</b> клик. (<b>${pct(div(p.clicks, p.impressions), 2)}</b>) → <b>${nf(p.installs)}</b> уст.</span><span class="sep">·</span><span>CPM <b>${money(div(p.cost * 1000, p.impressions))}</b></span><span class="sep">·</span><span>CPC <b>${money(div(p.cost, p.clicks), 3)}</b></span></div>` : "";
  h += `<div class="mk-nav">
    <div class="mk-subtabs" role="tablist">
      <button type="button" data-mksub="campaigns" class="${S.mkSub === "campaigns" ? "active" : ""}">Кампании · FB и AppLovin</button>
      <button type="button" data-mksub="creatives" class="${S.mkSub === "creatives" ? "active" : ""}">Креативы <small>${creaCnt}</small></button>
      <button type="button" data-mksub="geo" class="${S.mkSub === "geo" ? "active" : ""}">Страны</button>
      <button type="button" data-mksub="daily" class="${S.mkSub === "daily" ? "active" : ""}">По дням</button>
    </div>
    ${funnel}
  </div>`;

  // 3. Содержимое выбранной подвкладки (БЕЗ дублей!)
  if (S.mkSub === "campaigns") {
    const nets = S.source === "all" ? ["Facebook", "Applovin"] : [S.source];
    for (const net of nets) {
      if (net === "Facebook" || net === "Applovin") {
        h += networkCampaignBlock(net, Rfull, Rall, Bfull, Bsrc, isLag, CS);
      }
    }
    // 1 компактная строка органики (когда смотрим все сети и не в режиме «только активные»)
    if (S.source === "all" && !S.onlyActive) {
      const orgR = Rfull.filter(r => !paid.has(r.partner_name)), orgB = Bfull.filter(x => !paid.has(x.partner_name));
      if (orgR.length || orgB.length) {
        const oa = agg(orgR), oiap = sum(orgB, "net"), orev = oa.ad + oiap;
        h += `<div class="org-bar">
          <div class="org-bar-l">${netTag("Organic")}<span class="nb-note">бесплатный трафик</span></div>
          <div class="org-bar-r">
            <span>Уст. <b>${nf(oa.installs)}</b></span>
            <span>Доход <b>${money(orev)}</b> (Ad ${moneyS(oa.ad)} · IAP ${moneyS(oiap)})</span>
            <span>LTV <b>${money(div(orev, oa.installs), 3)}</b></span>
            <span>PT <b>${oa.tAll ? nf(div(oa.tAll / 60, oa.installs), 1) + " м" : "—"}</b></span>
            <span>D1 <b>${pct(div(oa.r1, oa.c1))}</b></span>
          </div>
        </div>`;
      }
    }
    h += methodFold();
  } else if (S.mkSub === "creatives") {
    h += creativesTable(R, B, Bcohort);
  } else if (S.mkSub === "geo") {
    h += geoTable(Bfull, Bsrc, isLag);
  } else if (S.mkSub === "daily") {
    h += dailyTable(S.onlyActive ? R : Rfull, S.onlyActive ? B : Bfull, S.onlyActive ? Bcohort : Bsrc, new Set(lagIn.map(x => x[0])));
    h += axonFold();
  }

  $("view").innerHTML = h;
  bindMarketing();
}

// ---------- ЕДИНЫЙ БЛОК СЕТИ (Facebook или AppLovin): сводка сети в шапке + Активные и Отключённые кампании ----------
function networkCampaignBlock(net, Rfull, Rall, Bfull, Bsrc, isLag, CS) {
  const netInfo = netOf(net);
  const netRows = Rfull.filter(r => r.partner_name === net);
  const netLag = Rall.filter(r => isLag(r) && r.partner_name === net);
  const netB = Bfull.filter(x => x.partner_name === net);
  const netBsrc = Bsrc.filter(x => x.partner_name === net);

  // собираем ВСЕ кампании этой сети: из D.campaigns (чтобы активные всегда были видны) + из строк за период
  const byClean = new Map();
  for (const st of CS.list.filter(c => c.network === net)) {
    byClean.set(st.name, { clean: st.name, fulls: new Set(), st });
  }
  for (const r of netRows.concat(netLag)) {
    if (!r.campaign || r.campaign === "unknown") continue;
    const clean = stripId(r.campaign);
    if (!byClean.has(clean)) byClean.set(clean, { clean, fulls: new Set(), st: CS.map.get(clean) || null });
    byClean.get(clean).fulls.add(r.campaign);
  }

  const allItems = [...byClean.values()].map(entry => {
    const clean = entry.clean, st = entry.st;
    const cr = netRows.filter(r => stripId(r.campaign) === clean);
    const clag = netLag.filter(r => stripId(r.campaign) === clean);
    const cb = netB.filter(x => stripId(x.campaign) === clean);
    const cbSrc = netBsrc.filter(x => stripId(x.campaign) === clean);
    const a = agg(cr), iap = sum(cb, "net");
    const isOn = st ? st.isOn : (a.installs > 0 && clag.length > 0);
    const hasData = a.installs > 0 || a.cost > 0 || iap > 0 || clag.length > 0;
    const creas = [...new Set(cr.map(r => r.creative).concat(cb.map(x => x.creative)))].filter(k => k && k !== "unknown").map(k => {
      const kr = cr.filter(r => r.creative === k), kb = cb.filter(x => x.creative === k), kbSrc = cbSrc.filter(x => x.creative === k), ka = agg(kr), ki = sum(kb, "net");
      return { k, a: ka, iap: ki, r0: r0Of(kr, kbSrc), rs: div(ka.ad + ki, ka.cost), p: ka.cost ? pred(kr, ki) : null };
    }).sort((x, y) => y.a.cost - x.a.cost || y.a.installs - x.a.installs);
    const lagOnly = !cr.length && clag.length > 0;
    return { clean, net, st, isOn, hasData, a, iap, cr, cb, cbSrc, r0: r0Of(cr, cbSrc), rs: div(a.ad + iap, a.cost),
      p: a.cost ? pred(cr, iap) : null, creas, lagOnly, lagInst: sum(clag, "installs"), lagAd: sum(clag, "cohort_ad_revenue") };
  });

  // активные показываем всегда; отключённые — когда S.onlyActive=false И (у них были данные в выбранном периоде)
  const onList = allItems.filter(x => x.isOn).sort((a, b) => b.a.cost - a.a.cost || (b.a.installs + b.lagInst) - (a.a.installs + a.lagInst));
  const offAll = allItems.filter(x => !x.isOn);
  const offShown = S.onlyActive ? [] : offAll.filter(x => x.hasData).sort((a, b) => (b.st ? b.st.stopTs : 0) - (a.st ? a.st.stopTs : 0) || b.a.cost - a.a.cost);
  const shown = onList.concat(offShown);

  // итоги шапки сети — по показанным кампаниям этой сети!
  const totRows = shown.flatMap(x => x.cr), totB = shown.flatMap(x => x.cb), totBsrc = shown.flatMap(x => x.cbSrc);
  const ta = agg(totRows), tiap = sum(totB, "net");
  const tr0 = r0Of(totRows, totBsrc), trs = div(ta.ad + tiap, ta.cost), tpr = ta.cost ? pred(totRows, tiap) : null;

  // краткая приписка форматов для AppLovin (заменяет целый лишний блок!)
  let netExtra = "";
  if (net === "Applovin") {
    const U = (D.applovin_ua || []).filter(inRange), fmt = {};
    U.forEach(x => { fmt[x.ad_type] = (fmt[x.ad_type] || 0) + x.cost; });
    const tc = sum(Object.values(fmt), v => v);
    const fn = { REWARD: "ролик", GRAPHIC: "графика", INTER: "интер", PLAYABLE: "плейбл", VIDEO: "видео" };
    if (tc > 0) {
      netExtra = `<span class="nb-note">${Object.entries(fmt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${fn[k] || k} ${pct(v / tc, 0)}`).join(" · ")}</span>`;
    }
  }

  const scCamp = mkScales(shown.filter(x => !x.lagOnly && x.hasData));
  const scCrea = mkScales(shown.flatMap(x => x.creas));

  const renderRow = x => {
    const info = campInfo(x.clean), hasC = x.creas.length > 0 && !x.lagOnly;
    const isOpen = hasC && S.openCamps.has(x.clean);
    const st = x.st;
    const spark = st ? sparkMini(st.spark, x.isOn, st.sparkKind) : "";
    const statusCell = x.isOn
      ? `<td class="st-cell"><div class="st-box"><div class="st-main"><span class="st-big on"><i class="live-dot"></i>Спендит</span><span class="st-detail">${st ? st.liveTxt : ""}</span></div>${spark}</div></td>`
      : `<td class="st-cell"><div class="st-box"><div class="st-main"><span class="st-big off">✕ Отключена</span><span class="st-detail off-t">${st ? esc(st.stopLabel) : ""}</span></div>${spark}</div></td>`;
    const meta = [
      geoBadge(info.geo),
      st && st.goalText ? `<span class="goal-tag" title="${esc(st.goalTip || "")}">${esc(st.goalText)}</span>` : "",
      hasC ? `<span class="crea-cnt" title="Нажмите на строку, чтобы раскрыть креативы">${x.creas.length} кр.</span>` : ""
    ].filter(Boolean).join("");
    const label = `<div class="camp-cell-box">${hasC ? `<span class="chev${isOpen ? " open" : ""}">▸</span>` : `<span class="chev-sp"></span>`}<div class="camp-cell-txt"><span class="camp-name">${esc(x.clean)}</span><div class="camp-cell-meta">${meta}</div></div></div>`;

    let rowHtml;
    if (!x.hasData) {
      rowHtml = `<tr class="camp-row ${x.isOn ? "is-on" : "is-off"}" data-camp-row="${esc(x.clean)}"><th>${label}</th>${statusCell}<td colspan="10" style="text-align:center;color:var(--muted)">Нет данных за выбранные даты</td></tr>`;
    } else {
      rowHtml = mkRow(x, label, scCamp, `camp-row ${x.isOn ? "is-on" : "is-off"}`, statusCell, ` data-camp-row="${esc(x.clean)}"`);
    }
    if (isOpen) {
      rowHtml += x.creas.map(k => mkRow(k, `<span class="crea-cell" title="${esc(stripId(k.k))}">${creaThumb(k.k) || `<span class="thumb-none">↳</span>`}<span>${esc(creaShort(k.k))}</span></span>`, scCrea, "sub-crea", `<td></td>`)).join("");
    }
    return rowHtml;
  };

  let body = "";
  if (onList.length) body += onList.map(renderRow).join("");
  if (offShown.length) {
    const offSpend = sum(offShown, x => x.a.cost);
    body += `<tr class="div-row"><td colspan="12">⛔ Отключены (${offShown.length})<span>потрачено ${moneyS(offSpend)}</span></td></tr>`;
    body += offShown.map(renderRow).join("");
  }

  const offWord = offAll.length === 1 ? "отключена" : "отключены";
  return `<section class="net-block" style="--nc:${netInfo.color}">
    <div class="nb-head">
      <div class="nb-left">
        ${netIco(net)}
        <span class="nb-title">${esc(netInfo.name)}</span>
        <span class="nb-pill on"><i class="live-dot"></i>${onList.length} спендят</span>
        ${offAll.length ? `<button type="button" class="nb-pill off" data-toggle-off title="${S.onlyActive ? "Показать отключённые кампании" : "Скрыть отключённые кампании"}">✕ ${offAll.length} ${offWord}</button>` : ""}
        ${netExtra}
      </div>
      <div class="nb-totals">
        <span>Уст. <b>${nf(ta.installs)}</b></span>
        <span>Расход <b>${ta.cost ? money(ta.cost) : "—"}</b></span>
        <span>eCPI <b>${ta.cost ? money(div(ta.cost, ta.installs), 3) : "—"}</b></span>
        <span>D0 ${tr0 ? `<span class="kpi-heat"${roasSt(tr0.v)} title="${esc(r0Tip(tr0))}">${r0Txt(tr0)}</span>` : "—"}</span>
        <span>ROAS ∑ ${ta.cost ? `<span class="kpi-heat"${roasSt(trs)}>${pct(trs)}</span>` : "—"}</span>
        <span>D240 ${tpr ? `<span class="kpi-heat"${roasSt(tpr.v)}>${pTxt(tpr)}</span>` : "—"}</span>
        <span>D1 <b>${retVal(ta, 1) || "—"}</b></span>
      </div>
    </div>
    ${body
      ? `<div class="table-wrap"><table class="mk"><thead>${MK_HEAD("Кампания", `<th class="l">Статус · 24ч</th>`)}</thead><tbody>${body}</tbody></table></div>`
      : `<div class="empty-block">Нет кампаний за выбранные даты</div>`}
  </section>`;
}

// ---------- иконки, гео, превью креативов и плейблов ----------
const ICON = {
  android: `<svg class="ico sm" width="14" height="14" viewBox="0 0 24 24" role="img" aria-label="Android"><title>Android</title><path fill="#34a853" d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.86 3.22a11.5 11.5 0 0 0-9.84 0L5.22 5.92a.38.38 0 1 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z"/></svg>`,
  ios: `<svg class="ico sm" width="14" height="14" viewBox="0 0 24 24" role="img" aria-label="iOS"><title>iOS</title><path fill="#1d2433" d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>`,
  globe: `<svg class="ico sm" width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#e8f1fd" stroke="#3b7ddd" stroke-width="1.6"/><path d="M2.5 12h19M12 2.5c2.8 2.6 4 6 4 9.5s-1.2 6.9-4 9.5c-2.8-2.6-4-6-4-9.5s1.2-6.9 4-9.5z" fill="none" stroke="#3b7ddd" stroke-width="1.4"/></svg>`,
  play: `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="rgba(15,23,42,.6)"/><path d="M9.5 7.5v9l7-4.5z" fill="#fff"/></svg>`,
};
const regionName = c => { try { return new Intl.DisplayNames(["ru"], { type: "region" }).of(c); } catch (e) { return c; } };
const NOT_GEO = new Set(["SI", "GP", "AS", "WW", "FB", "AL", "TT"]);
function campInfo(c) {
  const name = stripId(c), t = name.split(/[_\s]+/), up = t.map(x => x.toUpperCase());
  const plat = up.some(x => ["IOS", "AS", "ASA", "APPSTORE"].includes(x)) ? "ios" : "android";
  const geo = up.includes("WW") ? "WW" : up.some(x => x === "TR1" || x === "T1") ? "TR1" : (t.find(x => /^[A-Z]{2}$/.test(x) && !NOT_GEO.has(x)) || "");
  const type = t.find(x => /^(CPI|CPA|CPAPur|AEO|VO|MAI|AAA|W2A|ROAS|AdRoas|BlendRoas|IapRoas|Purchase)$/i.test(x)) || "";
  const date = t.find(x => /^\d{1,2}\.\d{1,2}$/.test(x)) || "";
  return { name, plat, geo, type, date };
}
const geoBadge = g => !g ? ""
  : g === "WW" ? `<span class="geo" title="Весь мир (WW)">${ICON.globe}<b>WW</b></span>`
  : g === "TR1" ? `<span class="geo" title="Tier 1 страны">${ICON.globe}<b>Tier 1</b></span>`
  : `<span class="geo" title="${esc(regionName(g))}"><img src="https://flagcdn.com/20x15/${g.toLowerCase()}.png" srcset="https://flagcdn.com/40x30/${g.toLowerCase()}.png 2x" width="14" height="10" alt="" referrerpolicy="no-referrer"><b>${esc(g)}</b></span>`;
const campTag = c => { const i = campInfo(c), n = campNet(c); return `<span class="camp-tag" title="${esc(stripId(c))}">${n ? netIco(n) : ""}${i.geo ? geoBadge(i.geo) : ""}<b>${esc(i.type || stripId(c).slice(0, 12))}</b></span>`; };

let CREA = {};
const creaKey = k => stripId(k);
function creaThumb(k, big) {
  const p = CREA[creaKey(k)];
  if (!p) return "";
  return `<button type="button" class="thumb${big ? " big" : ""}" data-crea="${esc(creaKey(k))}" title="Смотреть ролик"><img src="creatives/${esc(p.poster)}" alt="" loading="lazy">${ICON.play}</button>`;
}
function openCrea(k) {
  const p = CREA[k];
  if (!p) return;
  let dlg = $("crea-dlg");
  if (!dlg) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="crea-dlg" class="crea-dlg"><div class="crea-head"><b id="crea-title"></b><button type="button" id="crea-close" aria-label="Закрыть">✕</button></div><video id="crea-video" controls playsinline preload="metadata"></video><p id="crea-meta" class="crea-meta"></p></dialog>`);
    dlg = $("crea-dlg");
    const stop = () => { const v = $("crea-video"); v.pause(); v.removeAttribute("src"); v.load(); };
    $("crea-close").onclick = () => dlg.close();
    dlg.addEventListener("close", stop);
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }
  $("crea-title").textContent = k;
  const v = $("crea-video");
  v.poster = "creatives/" + p.poster; v.src = "creatives/" + p.video;
  const st = creaStats(k);
  $("crea-meta").innerHTML = st ? `За выбранные даты: ${nf(st.installs)} уст. · расходы ${money(st.cost)} · eCPI ${money(div(st.cost, st.installs), 3)} · CTR ${pct(div(st.clicks, st.impressions), 2)} · D1 ${pct(div(st.r1, st.c1))} · PT ${nf(div(st.tAll / 60, st.installs), 1)} мин` : "";
  dlg.showModal();
  v.play().catch(() => {});
}
const creaStats = k => { const isLag = lagOf(lagDays()); const rows = marketing().filter(r => creaKey(r.creative) === k && !isLag(r)); return rows.length ? agg(rows) : null; };
function openPlayable(f) {
  let dlg = $("play-dlg");
  if (!dlg) {
    document.body.insertAdjacentHTML("beforeend", `<dialog id="play-dlg" class="crea-dlg play-dlg"><div class="crea-head"><b id="play-title"></b><button type="button" id="play-close" aria-label="Закрыть">✕</button></div><iframe id="play-frame" title="Плейбл" sandbox="allow-scripts allow-same-origin allow-pointer-lock"></iframe></dialog>`);
    dlg = $("play-dlg");
    $("play-close").onclick = () => dlg.close();
    dlg.addEventListener("close", () => { $("play-frame").src = "about:blank"; });
    dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  }
  const p = ((CREA && CREA._playables) || []).find(x => x.file === f);
  $("play-title").textContent = p ? p.title : f;
  $("play-frame").src = "playables/" + encodeURIComponent(f);
  dlg.showModal();
}
document.addEventListener("click", e => {
  const t = e.target.closest ? e.target : null; if (!t) return;
  const b = t.closest(".thumb[data-crea]"); if (b) { e.preventDefault(); e.stopPropagation(); openCrea(b.dataset.crea); return; }
  const pl = t.closest("[data-playable]"); if (pl) { e.preventDefault(); openPlayable(pl.dataset.playable); }
});

// ---------- компактная 12-колоночная таблица ----------
const MK_HEAD = (first, col2 = "") => `<tr>
  <th>${first}</th>${col2}
  <th>Уст.</th><th>Расходы</th><th>eCPI</th>
  <th title="Суммарный доход когорт (реклама MAX SDK + подтверждённые покупки 70%)">Доход</th>
  <th title="LTV на установку (реклама + покупки 70%)">LTV</th>
  <th title="Суммарный ROAS первых 24ч: реклама MAX SDK + подтверждённые покупки 70% (в первые 24ч после установки) / расходы, только созревшие дни · KPI 50%">ROAS D0</th>
  <th title="Общий ROAS (реклама MAX SDK + подтверждённые покупки 70%) / расходы, накоплено">ROAS ∑</th>
  <th title="Прогноз ROAS на 240-й день">D240</th>
  <th title="PlayTime ∑ мин/уст. (ниже D1)">PlayTime</th>
  <th title="Retention D1 (ниже D3 / D7); «*» — день 1 ещё идёт">Retention</th>
</tr>`;
const RET_MIN = 20;
const ptOf = r => r.a.tAll ? div(r.a.tAll / 60, r.a.installs) : null;
const retOf = n => r => {
  const c = r.a["c" + n];
  if (c >= RET_MIN) return div(r.a["r" + n], c);
  return n === 1 && !c && r.a.c1Live >= RET_MIN ? div(r.a.r1Live, r.a.c1Live) : null;
};
const retVal = (a, n) => {
  const c = a["c" + n];
  if (c) { const v = pct(a["r" + n] / c); return c < RET_MIN ? `<span class="few" title="Мало данных: ${nf(c)} игр.">${v}</span>` : v; }
  if (n === 1 && a.c1Live >= 10) {
    const v = pct(a.r1Live / a.c1Live) + " *";
    return `<span class="${a.c1Live < RET_MIN ? "few" : ""}" title="День 1 ещё идёт: ${nf(a.r1Live)} из ${nf(a.c1Live)} игр. (финальный D1 будет выше)">${v}</span>`;
  }
  return null;
};
const mkScales = (L, cpi = cpiOf) => ({ cpi: rankScale(L, cpi, "low"), t: rankScale(L, ptOf, "high"), d1: rankScale(L, retOf(1), "high") });

function mkRow(r, label, s, cls = "", col2 = "", attrs = "") {
  const a = r.a, c = a.cost, N = a.installs, totRev = a.ad + r.iap;
  const revSub = r.iap ? `Ad ${moneyS(a.ad)} · IAP ${moneyS(r.iap)}` : "";
  const ltvAd = N ? div(a.ad, N) : null, ltvIap = !r.iapDay && N && r.iap ? div(r.iap, N) : null;
  const ltvTot = ltvAd != null ? ltvAd + (ltvIap || 0) : null;
  const ltvSub = ltvIap ? `${money(ltvAd, 3)} + ${money(ltvIap, 3)}` : (r.iapDay && r.iap > 0 ? "только рекл." : "");
  const pt1 = a.nD1 && a.tD1 ? nf(div(a.tD1 / 60, a.nD1), 1) : null;
  const d1 = retVal(a, 1), d3 = retVal(a, 3), d7 = retVal(a, 7);
  const retSub = [d3 ? `D3 ${d3}` : "", d7 ? `D7 ${d7}` : ""].filter(Boolean).join(" · ");

  if (r.lagOnly) {
    return `<tr class="${cls}"${attrs}><th>${label}</th>${col2}<td>${nf(r.lagInst)}*</td><td><span class="pending">ждём расход</span></td><td>—</td><td>${money(r.lagAd)}</td><td>${r.lagInst ? money(div(r.lagAd, r.lagInst), 3) : "—"}</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`;
  }
  return `<tr class="${cls}"${attrs}>
    <th>${label}</th>${col2}
    <td>${nf(N)}</td>
    <td>${c ? money(c) : "—"}</td>
    <td${s.cpi(r)}>${money(r.cpi !== undefined ? r.cpi : cpiOf(r), 3)}</td>
    <td>${money(totRev)}${revSub ? `<span class="sub-num">${revSub}</span>` : ""}</td>
    <td>${ltvTot != null ? money(ltvTot, 3) : "—"}${ltvSub ? `<span class="sub-num">${ltvSub}</span>` : ""}</td>
    <td${c && r.r0 ? roasSt(r.r0.v) : ""} title="${esc(r0Tip(r.r0))}">${c ? r0Txt(r.r0) : "—"}${c ? r0Sub(r.r0) : ""}</td>
    <td${c ? roasSt(r.rs) : ""}>${c ? pct(r.rs) : "—"}</td>
    ${c ? pCell(r.p) : "<td>—</td>"}
    <td${s.t(r)}>${N && ptOf(r) != null ? nf(ptOf(r), 1) + " м" : "—"}${pt1 ? `<span class="sub-num">D1 ${pt1}</span>` : ""}</td>
    <td${s.d1(r)}>${d1 || "—"}${retSub ? `<span class="ret-sub">${retSub}</span>` : ""}</td>
  </tr>`;
}

// ---------- КРЕАТИВЫ ----------
function creativesTable(R, B, Bsrc) {
  const ks = [...new Set(R.filter(r => r.creative && r.creative !== "unknown").map(r => creaKey(r.creative)))];
  const P = (CREA && CREA._playables) || [];
  if (!ks.length && !P.length) return `<div class="notice">Нет креативов за выбранные даты.</div>`;
  const rows = ks.map(k => {
    const rr = R.filter(r => creaKey(r.creative) === k), bb = B.filter(p => p.creative && creaKey(p.creative) === k), bbSrc = Bsrc.filter(p => p.creative && creaKey(p.creative) === k), a = agg(rr), iap = sum(bb, "net");
    return { k, a, iap, r0: r0Of(rr, bbSrc), rs: div(a.ad + iap, a.cost), p: a.cost ? pred(rr, iap) : null, camps: [...new Set(rr.map(r => r.campaign))].sort() };
  }).sort((x, y) => y.a.cost - x.a.cost || y.a.installs - x.a.installs);
  const ctrOf = r => div(r.a.clicks, r.a.impressions);
  const s = { ...mkScales(rows), ctr: rankScale(rows, ctrOf, "high") };
  const playHtml = P.length
    ? `<div class="play-inline">${P.map(p => `<button type="button" class="play-btn" data-playable="${esc(p.file)}" title="Запустить плейбл (${nf(p.kb)} КБ)">${ICON.play}${esc(p.title.replace(/^Плейбл AppLovin\s*·\s*/i, "Плейбл "))}</button>`).join("")}</div>` : "";
  return `<section class="block" style="margin-top:0">
    <div class="sec-head">
      <div class="sec-head-l"><h3>Креативы</h3><span class="sec-sub">суммарно по кампаниям · нажмите превью для видео</span></div>
      ${playHtml}
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="mk"><thead>${MK_HEAD("Ролик · кампании", `<th>CTR</th>`)}</thead><tbody>
      ${rows.map((x, i) => mkRow(x,
        `<span class="crea-cell" title="${esc(stripId(x.k))}">${creaThumb(x.k, true) || `<span class="thumb-none big">${netIco(campNet(x.camps[0]))}</span>`}<span><small class="crea-n">#${i + 1} </small><b>${esc(creaShort(x.k))}</b><span class="camp-tags">${x.camps.map(campTag).join("")}</span></span></span>`,
        s, "", `<td${s.ctr(x)}>${pct(ctrOf(x), 2)}<span class="sub-num">${nf(x.a.impressions)} пок.</span></td>`)).join("")}
    </tbody></table></div>` : ""}
  </section>`;
}

// ---------- СТРАНЫ ----------
function geoRows(isLag) {
  const paid = paidSources(), src = r => S.source === "all" ? paid.has(r.partner_name) : bySource(r);
  const R = (D.marketing_geo || []).filter(r => inRange(r) && src(r) && !isLag(r)).map(r => ({ ...r }));
  if (S.source === "all" || S.source === "Applovin") {
    const al = {};
    (D.applovin_geo_day || []).filter(inRange).forEach(x => { const k = x.day + "|" + x.country; al[k] = (al[k] || 0) + x.cost; });
    R.filter(r => r.partner_name === "Applovin").forEach(r => { const k = r.day + "|" + r.country_code; r.cost = al[k] || 0; delete al[k]; });
    Object.entries(al).forEach(([k, c]) => { const [day, cc] = k.split("|"); R.push({ day, partner_name: "Applovin", country_code: cc, installs: 0, cost: c }); });
  }
  return R;
}
function geoTable(B, Bsrc, isLag) {
  const R = geoRows(isLag);
  if (!R.length) return `<div class="notice">Нет данных по странам за выбранные даты.</div>`;
  const by = {}, get = cc => by[cc] = by[cc] || { cc, installs: 0, cost: 0, ad: 0, d0: 0, d0Iap: 0, c0: 0, r1: 0, c1: 0, iap: 0, ripeDays: new Set() };
  R.forEach(r => { const o = get(r.country_code || "zz"); o.installs += r.installs || 0; o.cost += r.cost || 0; o.ad += r.cohort_ad_revenue || 0;
    if (ripeDay(r.day, 0)) { o.d0 += r.ad_revenue_total_d0 || 0; o.c0 += r.cost || 0; o.ripeDays.add(r.day); }
    if (ripeDay(r.day, 1)) { o.r1 += r.retained_users_d1 || 0; o.c1 += r.cohort_size_d1 || 0; } });
  const srcOk = p => S.source !== "all" || paidSources().has(p.partner_name);
  B.filter(srcOk).forEach(p => { get(String(p.country || "zz").toLowerCase()).iap += p.net || 0; });
  Bsrc.filter(srcOk).forEach(p => {
    const o = by[String(p.country || "zz").toLowerCase()];
    if (o && (p.d0 !== undefined ? p.d0 : true) && o.ripeDays.has(p.imday || p.mday || p.day)) o.d0Iap += p.net || 0;
  });
  const L = Object.values(by).sort((a, b) => b.cost - a.cost || b.installs - a.installs);
  const tc = sum(L, "cost"), rs = o => o.cost ? (o.ad + o.iap) / o.cost : null;
  const weak = L.filter(o => o.cost > 0 && rs(o) < 0.3);
  const limit = S.allGeo ? 40 : 15;
  const top = L.slice(0, limit), rest = L.slice(limit);
  const tot = xs => xs.reduce((a, o) => { for (const k of ["installs", "cost", "ad", "d0", "d0Iap", "c0", "r1", "c1", "iap"]) a[k] += o[k]; return a; }, { installs: 0, cost: 0, ad: 0, d0: 0, d0Iap: 0, c0: 0, r1: 0, c1: 0, iap: 0 });
  const name = cc => cc === "zz" ? "Не определена" : regionName(cc.toUpperCase());
  const cells = o => {
    const rev = o.ad + o.iap;
    const r0 = o.c0 ? { v: (o.d0 + o.d0Iap) / o.c0, ad: o.d0 / o.c0, iap: o.d0Iap / o.c0, iapUsd: o.d0Iap, live: false } : null;
    return `<td>${nf(o.installs)}</td><td>${o.cost ? money(o.cost) : "—"}</td><td>${o.cost ? pct(o.cost / tc, 1) : "—"}</td><td>${o.cost && o.installs ? money(o.cost / o.installs, 3) : "—"}</td>
      <td>${money(rev)}${o.iap ? `<span class="sub-num">Ad ${moneyS(o.ad)} · IAP ${moneyS(o.iap)}</span>` : ""}</td>
      <td${r0 ? roasSt(r0.v) : ""} title="${esc(r0Tip(r0))}">${r0 ? pct(r0.v) : "—"}${r0Sub(r0)}</td>
      <td${o.cost ? roasSt(rs(o)) : ""}>${o.cost ? pct(rs(o)) : "—"}</td>
      <td>${o.c1 >= RET_MIN ? pct(o.r1 / o.c1) : o.c1 ? `<span class="few" title="${nf(o.c1)} игр.">${pct(o.r1 / o.c1)}</span>` : "—"}</td>`;
  };
  const weakPill = weak.length
    ? `<span class="weak-pill" title="${esc("Крупнейшие: " + weak.slice(0, 6).map(o => `${name(o.cc)} ${pct(rs(o), 0)}`).join(", "))}">⚠️ ROAS &lt;30%: <b>${nf(weak.length)}</b> стран · ${moneyS(sum(weak, "cost"))} (${pct(sum(weak, "cost") / tc, 0)}) → ${moneyS(sum(weak, o => o.ad + o.iap))}</span>` : "";

  return `<section class="block" style="margin-top:0">
    <div class="sec-head">
      <div class="sec-head-l"><h3>Страны</h3><span class="sec-sub">${S.source === "all" ? (S.onlyActive ? "все кампании · гео без фильтра по статусу" : "платные сети") : esc(netOf(S.source).name)}</span></div>
      ${weakPill}
    </div>
    <div class="table-wrap"><table class="mk"><thead><tr><th>Страна</th><th>Уст.</th><th>Расходы</th><th>Доля</th><th>eCPI</th><th>Доход</th><th>ROAS D0</th><th>ROAS ∑</th><th>D1</th></tr></thead><tbody>
    ${top.map(o => `<tr><th><span class="camp-title">${o.cc === "zz" ? "" : geoBadge(o.cc.toUpperCase())}<span>${esc(name(o.cc))}</span></span></th>${cells(o)}</tr>`).join("")}
    ${rest.length ? `<tr><th>Остальные ${nf(rest.length)} стран</th>${cells(tot(rest))}</tr>` : ""}
    ${L.length > 15 ? `<tr class="show-more-row"><td colspan="9"><button type="button" class="show-more-btn" id="geo-toggle">${S.allGeo ? "Свернуть до топ-15" : `Показать топ-40 из ${nf(L.length)} стран`}</button></td></tr>` : ""}
    </tbody></table></div>
  </section>`;
}

// ---------- ПО ДНЯМ + сверка AppLovin ----------
function dailyTable(R, B, Bsrc, lag = new Set()) {
  const paid = paidSources();
  const days = [...new Set(R.map(r => r.day).concat(B.map(p => p.day)))].sort().reverse();
  const bPaidSrc = Bsrc.filter(p => paid.has(p.partner_name));
  const stats = days.map(d => {
    const x = R.filter(r => r.day === d), b = B.filter(p => p.day === d), P = x.filter(r => paid.has(r.partner_name)), iapP = sum(b.filter(p => paid.has(p.partner_name)), "net");
    const a = agg(x), pa = agg(P);
    return { d, a, pa, iap: sum(b, "net"), iapDay: true, r0: r0Of(P, bPaidSrc), rs: div(pa.ad + iapP, pa.cost), p: pa.cost ? pred(P, iapP) : null };
  });
  const pcpi = r => r.pa.cost ? div(r.pa.cost, r.pa.installs) : null;
  const s = mkScales(stats, pcpi);
  return `<section class="block" style="margin-top:0">
    <div class="sec-head"><div class="sec-head-l"><h3>По дням</h3><span class="sec-sub">сутки ${esc(D.marketing_tz || "UTC+4")} · ${S.onlyActive ? "только активные кампании" : "eCPI и ROAS по платным сетям"}</span></div></div>
    <div class="table-wrap"><table class="mk"><thead>${MK_HEAD("День")}</thead><tbody>
    ${stats.map(r => {
      const w = { ...r, a: { ...r.a, cost: r.pa.cost }, cpi: pcpi(r) };
      return mkRow(w, `${dLabel(r.d)}${lag.has(r.d) ? ` <span class="pending">ждём расход</span>` : ""}`,
        Object.fromEntries(Object.entries(s).map(([k, f]) => [k, () => f(r)])));
    }).join("")}
    </tbody></table></div>
  </section>`;
}

function axonFold() {
  if (S.source !== "all" && S.source !== "Applovin") return "";
  const K = (D.applovin_kpi || []).filter(inRange);
  if (!K.length) return "";
  const camps = [...new Set(K.map(x => x.campaign))];
  const wavg = (rows, f, w) => { const ws = sum(rows, w); return ws ? sum(rows, x => x[f] * x[w]) / ws : null; };
  const crow = c => {
    const k = K.filter(x => x.campaign === c), cost = sum(k, "cost"), inst = sum(k, "installs");
    return `<tr><th>${netIco("Applovin")} <span class="camp-name">${esc(c)}</span></th><td>${money(cost)}</td><td>${nf(inst)}</td><td>${money(div(cost, inst), 2)}</td>
      <td${roasSt(wavg(k, "roas_0d", "cost") / 100)}>${pct(wavg(k, "roas_0d", "cost") / 100)}</td>
      <td>${pct(wavg(k, "roas_7d", "cost") / 100)}</td><td>${pct(wavg(k, "ret_1d", "installs") / 100)}</td><td>${money(sum(k, "sales"))}</td></tr>`;
  };
  return `<details class="fold">
    <summary><span class="fold-l">${netIco("Applovin")} <span>Сверка с кабинетом AppLovin (собственный ROAS сети, UTC)</span></span><span class="fold-arr">▾</span></summary>
    <div class="fold-body">
      <div class="table-wrap"><table class="mk"><thead><tr><th>Кампания AppLovin</th><th>Расходы</th><th>Уст. AL</th><th>CPI</th><th>ROAS D0 AL</th><th>ROAS D7 AL</th><th>D1 AL</th><th>Покупки AL</th></tr></thead>
      <tbody>${camps.map(crow).join("")}</tbody></table></div>
    </div>
  </details>`;
}

function methodFold() {
  const c = curve(), bt = backtest();
  const btTxt = bt ? `бэктест за сутки: ${money(bt.pred)} vs факт ${money(bt.act)} (${bt.err >= 0 ? "+" : "−"}${nf(Math.abs(bt.err) * 100, 0)}%)` : "методика";
  return `<details class="fold">
    <summary><span class="fold-l"><span>Методика расчёта и статусы</span><span class="fold-hint">${esc(btTxt)} · клик по строке кампании раскрывает креативы</span></span><span class="fold-arr">▾</span></summary>
    <div class="fold-body"><ul>
      <li><b>Данные:</b> Adjust (${esc(D.app.adjust)}), сутки ${esc(D.marketing_tz || "UTC−8")}. Расход AppLovin — из отчётного API по часам. Реклама — Applovin MAX SDK; покупки — RevenueCat + Google Play PROCESSED (70%).</li>
      <li><b>Статус «Спендит / Отключена»:</b> AppLovin — по часам расхода и показов (≥5 показов или ≥$0,50 в последние 4 ч, остаточные кэш-показы после паузы отсекаются). Facebook — ${D.campaigns && D.campaigns.fbApi ? "из Marketing API" : "по часовым установкам Adjust за 48 ч (спад ниже 25% пика до 0–1 уст./ч = остановлена)"}.</li>
      <li><b>ROAS и Retention:</b> ROAS D0 = (реклама MAX SDK за 24ч + подтверждённые покупки 70% в первые 24ч после установки) / расходы (подстрока <code>Ad + IAP</code>, когда есть D0-покупки). D0/D3/D7 и Retention Dn — только по созревшим когортам («*» — день 0 идёт). Цвет ROAS по KPI: ≤10% красный, 50% жёлтый, ≥100% зелёный.</li>
      ${c ? `<li><b>Прогноз D240:</b> R(n) = D1·n<sup>−${nf(c.b, 2)}</sup>, убывание выручки n<sup>−${nf(c.h, 2)}</sup>.${bt ? ` Бэктест за прошлые сутки: ${money(bt.pred)} vs факт ${money(bt.act)} (${bt.err >= 0 ? "+" : "−"}${nf(Math.abs(bt.err) * 100, 0)}%).` : ""}</li>` : ""}
    </ul></div>
  </details>`;
}

function bindMarketing() {
  document.querySelectorAll("[data-mksub]").forEach(b => b.onclick = () => { S.mkSub = b.dataset.mksub; render(); });
  document.querySelectorAll("[data-toggle-off]").forEach(b => b.onclick = () => { S.onlyActive = !S.onlyActive; render(); });
  document.querySelectorAll("[data-camp-row]").forEach(tr => tr.onclick = () => {
    const c = tr.dataset.campRow;
    if (S.openCamps.has(c)) S.openCamps.delete(c); else S.openCamps.add(c);
    render();
  });
  const gt = $("geo-toggle");
  if (gt) gt.onclick = () => { S.allGeo = !S.allGeo; render(); };
}

// ---------- вкладка «Статистика · AppMetrica» ----------
const amIn = d => d >= S.from && d <= S.to;
function renderAm() {
  const A = D.appmetrica;
  if (!A || !A.days) {
    $("view").innerHTML = `<div class="notice">AppMetrica в этом снимке недоступна. ${esc((D.warnings || []).filter(w => w.startsWith("AppMetrica")).map(cleanWarnText).join(" · "))}</div>`;
    return;
  }
  const R = A.days.filter(r => amIn(r.day)), M = maxRows();
  const AJ = (D.adjust_utc7 || []).filter(r => amIn(r.day)), aj7 = AJ.length > 0;
  const AD = aj7 ? AJ : D.activity.filter(inRange), adjInst = aj7 ? sum(AJ, "installs") : sum(D.cohorts.filter(inRange), "installs");
  const nd = R.length, inst = sum(R, "installs"), ud = sum(R, "users"), ses = sum(R, "sessions");
  const secs = sum(R, r => (r.avg_session_sec || 0) * r.sessions), dur = div(secs, ses);
  const amAd = sum(R, "ad_revenue"), amRaw = sum(R, r => r.ad_revenue_raw ?? r.ad_revenue), maxAd = sum(M, "revenue"), adjAd = sum(AD, "ad_revenue");
  const AI = (A.iap || []).filter(p => amIn(p.day)), aiOk = AI.filter(p => p.status === "ok"), aiBad = AI.filter(p => p.status !== "ok"), aiDup = AI.filter(p => p.status === "dup");
  const amMiss = rcNotInAm(A).filter(p => amIn(p.day));
  const dup = div(amRaw, amAd), tzA = aj7 ? "UTC+7" : "UTC+4";
  const min = s => s == null ? "—" : nf(s / 60, 1);

  let h = `<p class="summary-label">${dLabel(S.from)} — ${dLabel(S.to)} · AppMetrica ${esc(A.app)} · UTC+7</p>
  <div class="kpis">
    ${kpi("Установки", nf(inst), `Adjust (${tzA}): ${nf(adjInst)}${adjInst ? ` · ${pct(div(inst - adjInst, adjInst), 0).replace(/^-/, "−").replace(/^(\d)/, "+$1")}` : ""}`)}
    ${kpi("DAU", nf(div(ud, nd)), `${nf(ud)} игроко-дней · новых ${nf(sum(R, "new_users"))}${aj7 ? ` · Adjust ${nf(div(sum(AJ, "daus"), AJ.length))}` : ""}`)}
    ${kpi("Сессии / DAU", nf(div(ses, ud), 2), `${nf(ses)} сессий`)}
    ${kpi("Средняя сессия", min(dur) + " <em>мин</em>", `≈ ${min(div(secs, ud))} мин/игрок/день`)}
    ${kpi("Реклама · AM", money(amAd), `Adjust ${money(adjAd)} · MAX ${money(maxAd)}${dup > 1.05 ? ` · <span class="negative">сырой ${money(amRaw)}</span>` : ""}`)}
    ${A.iap ? kpi("Покупки · AM", nf(aiOk.length), `${money(sum(aiOk, p => p.gross * IAP_NET))} (70%)${amMiss.length ? ` · нет в AM: ${nf(amMiss.length)}` : ""}${aiBad.length ? ` · <span class="negative">${nf(aiBad.length)} отсечено</span>` : ""}`)
      : kpi("Покупки · AM", "—", "сверка с RevenueCat недоступна")}
  </div>`;
  if (dup > 1.05) h += `<div class="notice"><strong>В отчётах самой AppMetrica рекламная выручка завышена в ${nf(dup, 1)} раза</strong> (нативный SDK + Unity-плагин). Здесь взят только нативный поток (${money(sum(R, "ad_native"))}).</div>`;
  if (aj7 && adjInst && inst < adjInst * 0.85) h += `<div class="notice">Установок в AppMetrica на ${pct(1 - inst / adjInst, 0)} меньше, чем в Adjust. Установки и ROAS считаем по Adjust.</div>`;
  if (aiDup.length) h += `<div class="notice">В AppMetrica ${nf(aiDup.length)} из ${nf(AI.length)} записей о покупках — дубли от игры (Am.Revenue). Учтены только подтверждённые RevenueCat.</div>`;
  h += amCohorts(A) + amDays(R, AD, AI, aj7) + amIap(A, AI, amMiss) + amVersions(A) + amCountries(A) + amEvents(A, ud);
  $("view").innerHTML = h;
  if (A.cohorts) {
    bindCohort("ammetric", "amMetric");
    document.querySelectorAll("[data-amsrc]").forEach(b => b.onclick = () => { S.amSource = b.dataset.amsrc; render(); });
  }
}

const AM_MET = {
  ret: { tab: "Возврат (Retention)", title: "Возврат игроков (Retention) · AppMetrica", ret: true, unit: "%" },
  rewarded: { tab: "Ролики с наградой / игрок", title: "Просмотры роликов с наградой на игрока (Rewarded)", field: "rewarded", per: true, k: 1, unit: "показов", sfx: " показов", dec: 2 },
  inter: { tab: "Межэкранная реклама / игрок", title: "Просмотры межэкранной рекламы на игрока (Interstitial)", field: "inter", per: true, k: 1, unit: "показов", sfx: " показов", dec: 2 },
  playtime: { tab: "Время в игре / игрок (PlayTime)", title: "Время в игре на игрока (PlayTime) · AppMetrica", field: "playtime", per: true, k: 1, unit: "мин", sfx: " мин", dec: 1 },
};
const AM_SRC = ["all", "Organic", "Facebook", "Applovin"];
const amAge = s => Math.round((dParse((D.appmetrica.cohorts_meta || {}).today || D.end) - dParse(s)) / 864e5);
function amCohorts(A) {
  if (!A.cohorts) return `<div class="notice">Когорты AppMetrica в этом снимке недоступны.</div>`;
  const P = A.cohorts.filter(r => amIn(r.day)), C = P.filter(r => S.amSource === "all" || r.partner_name === S.amSource);
  const n = k => sum(P.filter(r => k === "all" || r.partner_name === k), "installs");
  const sw = `<div class="src-switch"><span>Источник</span>${AM_SRC.map(k => `<button type="button" data-amsrc="${k}" class="${k === S.amSource ? "active" : ""}">${k === "all" ? "Все" : netIco(k) + esc(netOf(k).name)}<small>${nf(n(k))}</small></button>`).join("")}</div>`;
  const inter = sum(A.cohorts, r => sum(Object.keys(r).filter(k => k.startsWith("inter_d")), k => r[k]));
  const meta = A.cohorts_meta || {};
  return `<section class="block"><h3>Когорты · AppMetrica</h3><p>Календарные дни UTC+7 · атрибуция AppMetrica по рефереру Google Play.</p>
    ${meta.stale ? `<div class="notice">Когорты на ${esc(meta.stale)} (UTC+7) — Logs API не успел.</div>` : ""}
    ${sw}${cohortBlock(C, AM_MET, S.amMetric, "ammetric", amAge, 0)}
    ${S.amMetric === "inter" && !inter ? `<div class="notice">Показов межэкранной рекламы ещё не было.</div>` : ""}
  </section>`;
}

function amDays(R, AD, AI, aj7) {
  const rows = [...R].reverse().map(r => {
    const a = AD.filter(x => x.day === r.day), adj = sum(a, "ad_revenue"), b = AI.filter(p => p.day === r.day), ok = b.filter(p => p.status === "ok"), raw = r.ad_revenue_raw ?? r.ad_revenue;
    return `<tr><th>${dLabel(r.day)}</th><td>${nf(r.installs)}</td><td>${aj7 ? nf(sum(a, "installs")) : "—"}</td><td>${nf(r.users)}</td><td>${aj7 ? nf(sum(a, "daus")) : "—"}</td><td>${nf(r.sessions)}</td><td>${nf(div(r.sessions, r.users), 2)}</td>
      <td>${r.avg_session_sec == null ? "—" : nf(r.avg_session_sec / 60, 1)}</td><td>${money(r.ad_revenue)}${raw > r.ad_revenue * 1.05 ? `<small>сырой ${money(raw)}</small>` : ""}</td><td>${money(adj)}</td><td>${nf(ok.length)}</td><td>${ok.length ? money(sum(ok, p => p.gross * IAP_NET)) : "—"}</td><td>${b.length > ok.length ? `<span class="negative">${nf(b.length - ok.length)}</span>` : "—"}</td></tr>`;
  }).join("");
  return `<section class="block"><h3>По дням · AppMetrica</h3>
    <div class="table-wrap"><table><thead><tr><th>День</th><th>Уст.</th><th>Уст. Adj</th><th>DAU</th><th>DAU Adj</th><th>Сессии</th><th>Сес/DAU</th><th>Мин</th><th>Рекл. AM</th><th>Рекл. Adj</th><th>Покупки</th><th>$ (70%)</th><th>Отсечено</th></tr></thead>
    <tbody>${rows || `<tr><th colspan="13">Нет данных за выбранные даты.</th></tr>`}</tbody></table></div></section>`;
}

const AM_ST = { ok: ["подтверждена", "заказ в RevenueCat и оплачен в GP"], dup: ["дубль от игры", "запись игры Am.Revenue без заказа GP"],
  none: ["нет в RevenueCat", "заказ не подтверждён"], fake: ["подделка", "заказа нет в Google Play"],
  rc_miss: ["есть в GP, нет в RC", "оплачен в GP, не найден в RC"], missing: ["нет в AppMetrica", "подтверждена RC, не дошла до AM"],
  sandbox: ["тестовая", "sandbox"], not_paid: ["не оплачена", "не оплачен или возвращён"] };
function rcNotInAm(A) {
  if (!A.iap) return [];
  const seen = new Set(A.iap.filter(p => p.order).map(p => p.order));
  return (D.iap || []).filter(p => iapOk(p) && p.order && !seen.has(p.order)).map(p => {
    const t = new Date(Date.parse(`${p.day}T${p.time || "00:00"}:00Z`) + 3 * 3600e3).toISOString();
    return { day: t.slice(0, 10), time: t.slice(11, 16), country: regionName(String(p.country || "").toUpperCase()), version: p.version || "", product: p.product || "",
      usd: null, currency: "", auto: null, order: p.order, status: "missing", gross: p.gross };
  });
}
function amIap(A, AI, miss = []) {
  if (!A.iap) return "";
  const n = st => AI.concat(miss).filter(p => p.status === st).length;
  const rows = AI.concat(miss).sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time)).map(p => { const s = AM_ST[p.status] || [p.status, ""];
    return `<tr><th>${dLabel(p.day)}<small>${esc(p.time)}</small></th><td>${esc(p.country || "—")}</td><td>${esc(p.version)}</td><td>${esc(p.product.length > 26 ? p.product.slice(0, 25) + "…" : p.product)}</td>
      <td>${p.usd == null ? "—" : `${money(p.usd)}<small>${esc(p.currency)}</small>`}</td><td>${p.auto == null ? "—" : p.auto ? "SDK" : "игра"}</td><td>${p.order ? `<code>${esc(p.order)}</code>` : "—"}</td>
      <td class="${p.status === "ok" ? "positive" : "negative"}" title="${esc(s[1])}">${esc(s[0])}</td><td>${p.status === "ok" ? money(p.gross * IAP_NET) : "—"}</td></tr>`; }).join("");
  return `<section class="block"><h3>Покупки AppMetrica · сверка с RevenueCat</h3><p>Подтверждено ${nf(n("ok"))} из ${nf(AI.length)}${n("missing") ? ` · нет в AM: ${nf(n("missing"))}` : ""}${n("dup") ? ` · дублей ${nf(n("dup"))}` : ""}${n("fake") ? ` · подделок ${nf(n("fake"))}` : ""}.</p>
    <div class="table-wrap"><table><thead><tr><th>Время</th><th>Страна</th><th>Версия</th><th>Товар</th><th>Сумма AM</th><th>Источник</th><th>Заказ GP</th><th>Статус</th><th>$ (70%)</th></tr></thead>
    <tbody>${rows || `<tr><th colspan="9">Записей нет.</th></tr>`}</tbody></table></div></section>`;
}

function amVersions(A) {
  const V = (A.versions || []).filter(r => amIn(r[0]));
  const days = [...new Set(V.map(r => r[0]))].sort().reverse().slice(0, 7);
  if (!days.length) return "";
  const vers = [...new Set(V.filter(r => days.includes(r[0])).map(r => r[1]))].sort((a, b) => String(b).localeCompare(String(a), undefined, { numeric: true }));
  const v = (d, x) => sum(V.filter(r => r[0] === d && r[1] === x), r => r[2]);
  const tot = sum(V.filter(r => r[0] === days[0]), r => r[2]);
  return `<section class="block"><h3>Версии игры</h3>
    <div class="table-wrap"><table><thead><tr><th>Версия</th>${days.map(d => `<th>${dLabel(d)}</th>`).join("")}<th>Доля</th></tr></thead><tbody>
    ${vers.map(x => `<tr><th>${esc(x)}</th>${days.map(d => `<td>${v(d, x) ? nf(v(d, x)) : "—"}</td>`).join("")}<td>${pct(div(v(days[0], x), tot))}</td></tr>`).join("")}
    </tbody></table></div></section>`;
}

function amCountries(A) {
  const NA = "Не определено", CI = {}, CR = {};
  (A.countries_installs || []).filter(r => amIn(r[0])).forEach(r => { const c = r[1] || NA; CI[c] = (CI[c] || 0) + r[2]; });
  const CU = Object.fromEntries((A.countries_users || []).map(r => [r[0] || NA, r[1]]));
  (A.countries_revenue || []).forEach(([c, t, usd, n]) => { const o = CR[c || NA] = CR[c || NA] || { ad: 0, iap: 0, n: 0 }; if (t === "Ad Revenue") o.ad += usd; else { o.iap += usd; o.n += n; } });
  const all = sum(Object.values(CI), x => x);
  const top = Object.entries(CI).sort((a, b) => b[1] - a[1]).slice(0, 20);
  if (!top.length) return "";
  const z = { ad: 0, iap: 0, n: 0 };
  return `<section class="block"><h3>Страны · топ-20</h3>
    <div class="table-wrap"><table><thead><tr><th>Страна</th><th>Установки</th><th>Доля</th><th>Игроки · всё время</th><th>Реклама · AM</th></tr></thead><tbody>
    ${top.map(([c, n]) => { const r = CR[c] || z; return `<tr><th>${esc(c)}</th><td>${nf(n)}</td><td>${pct(div(n, all))}</td><td>${nf(CU[c])}</td><td>${money(r.ad)}</td></tr>`; }).join("")}
    </tbody></table></div></section>`;
}

function amEvents(A, ud) {
  const E = {};
  (A.events || []).filter(r => amIn(r[0])).forEach(r => { E[r[1]] = (E[r[1]] || 0) + r[2]; });
  const U = Object.fromEntries((A.events_users || []).map(r => [r[0], r[2]]));
  const top = Object.entries(E).sort((a, b) => b[1] - a[1]).slice(0, 30);
  if (!top.length) return "";
  return `<section class="block"><h3>События игры · топ-30</h3>
    <div class="table-wrap"><table><thead><tr><th>Событие</th><th>Событий</th><th>На игрока/день</th><th>Игроков · всё время</th></tr></thead><tbody>
    ${top.map(([e, n]) => `<tr><th>${esc(e)}</th><td>${nf(n)}</td><td>${nf(div(n, ud), 1)}</td><td>${nf(U[e])}</td></tr>`).join("")}
    </tbody></table></div></section>`;
}

// ---------- запуск ----------
function render() {
  renderChrome(); renderWarnings();
  if (S.tab === "cohorts") renderCohorts(); else if (S.tab === "appmetrica") renderAm(); else renderMarketing();
}

function route() { S.tab = { "#marketing": "marketing", "#appmetrica": "appmetrica" }[location.hash] || "cohorts"; if (S.tab === "marketing") S.source = "all"; render(); }

Promise.all([fetch("data.json", { cache: "no-store" }).then(r => r.json()),
  fetch("creatives/manifest.json", { cache: "no-store" }).then(r => r.ok ? r.json() : {}).catch(() => ({}))]).then(([d, crea]) => {
  D = d; CREA = crea || {};
  attachIap(); applyAxon();
  [S.from, S.to] = quick("all");
  $("f-from").onchange = e => { S.from = e.target.value || D.start; if (S.from > S.to) S.to = S.from; render(); };
  $("f-to").onchange = e => { S.to = e.target.value || D.end; if (S.to < S.from) S.from = S.to; render(); };
  $("f-source").onchange = e => { S.source = e.target.value; render(); };
  document.querySelectorAll(".quick-dates button").forEach(b => b.onclick = () => {
    const q = b.dataset.q;
    [S.from, S.to] = quick(q);
    if (S.tab === "marketing") S.onlyActive = (q !== "all" && q !== "tests" && q !== "30") ? S.onlyActive : false;
    render();
  });
  window.addEventListener("hashchange", route);
  route();
}).catch(e => { $("view").innerHTML = `<div class="notice">Не удалось загрузить data.json: ${esc(e.message)}</div>`; });
