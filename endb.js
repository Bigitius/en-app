/* ÉN app – saját adatréteg: Google-tábla ("ÉN adatok") a felhasználó saját Google-fiókjában.
   A régi claude.ai-os oldal claude.use("db") felületét utánozza, így az app kódja változatlan maradhat.
   Tábla-szerkezet: gyűjteményenként egy lap; sorok: A = id, B = frissítve (ISO), C.. = JSON (darabolva, ha hosszú).
   A "_meta" lap: A = gyűjtemény, B = verzió (szám), C = frissítve. Minden írás növeli a verziót;
   az app ezt figyeli, és csak a megváltozott lapokat tölti újra. */
(function () {
  "use strict";
  const CFG = window.EN_CONFIG || {};
  const CLIENT_ID = CFG.clientId || "";
  const SCOPE = "https://www.googleapis.com/auth/drive.file";
  const SHEET_NAME = "ÉN adatok";
  const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";
  const CHUNK = 45000;          // egy cellába legfeljebb ennyi karakter (a Google-határ 50 000)
  const POLL_MS = 30000;        // ennyi időnként nézi a _meta lapot, ha az app látszik
  const FULL_MS = 10 * 60000;   // biztonsági teljes újratöltés
  const LS = "enapp.v1.";

  /* ---------- belépés (Google Identity Services) ---------- */
  let token = null, tokenExp = 0, tokenClient = null, pendingTok = [];
  try { const t = JSON.parse(localStorage.getItem(LS + "tok") || "null"); if (t && t.exp > Date.now() + 60000) { token = t.v; tokenExp = t.exp; } } catch (e) {}

  function gisReady() {
    return new Promise((res, rej) => {
      let n = 0; (function w() { if (window.google && google.accounts && google.accounts.oauth2) return res(); if (++n > 200) return rej(new Error("A Google-belépés nem töltődött be.")); setTimeout(w, 50); })();
    });
  }
  async function initClient() {
    if (tokenClient) return;
    await gisReady();
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE, login_hint: localStorage.getItem(LS + "email") || undefined,
      callback: (r) => {
        const q = pendingTok; pendingTok = [];
        if (r && r.access_token) {
          token = r.access_token; tokenExp = Date.now() + (r.expires_in || 3600) * 1000;
          try { localStorage.setItem(LS + "tok", JSON.stringify({ v: token, exp: tokenExp })); localStorage.setItem(LS + "belepve", "1"); } catch (e) {}
          needTap = false;
          q.forEach(p => p.res(token)); setState("ok");
        } else { q.forEach(p => p.rej(new Error((r && r.error) || "Belépés megszakadt"))); setState("kell"); }
      },
      error_callback: (e) => { const q = pendingTok; pendingTok = []; q.forEach(p => p.rej(new Error((e && e.type) || "Belépés megszakadt"))); setState("kell"); }
    });
  }
  function requestToken(prompt) {
    return initClient().then(() => new Promise((res, rej) => { pendingTok.push({ res, rej }); tokenClient.requestAccessToken({ prompt }); }));
  }
  /* A Google böngészős belépése óránként lejár, és csak érintésre (felhasználói mozdulatra) újítható meg
     észrevétlenül. Ezért lejárt kulcsnál az app a helyi tárból mutatja az adatokat, és az első
     érintésnél csendben megújítja a belépést, majd frissít. */
  let needTap = false, refreshing = null, tapWaiters = [];
  async function getToken() {
    if (token && Date.now() < tokenExp - 60000) return token;
    if (refreshing) return refreshing;
    if (localStorage.getItem(LS + "belepve")) {
      // nem hibát adunk: megvárjuk az első érintést, addig a helyi tárból látszik minden
      needTap = true; setState("frissit");
      return new Promise((res, rej) => tapWaiters.push({ res, rej }));
    }
    setState("kell"); throw new Error("Belépés szükséges");
  }
  document.addEventListener("pointerdown", () => {
    if (!needTap || refreshing) return; needTap = false;
    refreshing = requestToken("");
    refreshing.then(t => { refreshing = null; setState("ok"); const w = tapWaiters; tapWaiters = []; w.forEach(x => x.res(t)); poll(true); },
                    e => { refreshing = null; setState("kell"); const w = tapWaiters; tapWaiters = []; w.forEach(x => x.rej(e)); });
  }, true);

  /* ---------- állapotsáv (belépés / hiba) ---------- */
  let stateEl = null, lastState = "";
  function setState(s, msg) {
    lastState = s;
    if (!stateEl) {
      stateEl = document.createElement("div"); stateEl.id = "endb-state";
      stateEl.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:10px;z-index:99999;background:#1B2230;color:#E8EDF5;border:1px solid #2A3242;border-radius:14px;padding:10px 14px;font:500 14px system-ui;box-shadow:0 6px 24px rgba(0,0,0,.4);display:none;align-items:center;gap:10px;width:max-content;max-width:92vw";
      document.addEventListener("DOMContentLoaded", () => document.body.appendChild(stateEl));
      if (document.body) document.body.appendChild(stateEl);
    }
    if (s === "kell") {
      stateEl.innerHTML = '<span>Lépj be a Google-fiókoddal az adatokhoz.</span><button type="button" style="background:#7FE0B6;color:#0F1A14;border:0;border-radius:10px;padding:8px 12px;font:600 14px system-ui">Belépés</button>';
      stateEl.style.display = "flex";
      stateEl.querySelector("button").onclick = () => requestToken(localStorage.getItem(LS + "belepve") ? "" : "consent").then(() => { stateEl.style.display = "none"; boot(true); }).catch(() => {});
    } else if (s === "frissit") {
      stateEl.innerHTML = '<span style="color:#9AA6B8">Érints meg bárhol a friss adatokhoz.</span>'; stateEl.style.display = "flex";
    } else if (s === "hiba") {
      stateEl.innerHTML = '<span>' + (msg || "Hiba az adatok elérésében.") + '</span>'; stateEl.style.display = "flex";
      setTimeout(() => { if (lastState === "hiba") stateEl.style.display = "none"; }, 6000);
    } else stateEl.style.display = "none";
  }

  /* ---------- Google API hívások ---------- */
  async function api(url, opt, retry) {
    const t = await getToken();
    const r = await fetch(url, Object.assign({}, opt, { headers: Object.assign({ Authorization: "Bearer " + t, "Content-Type": "application/json" }, (opt || {}).headers) }));
    if (r.status === 401 && !retry) { token = null; tokenExp = 0; return api(url, opt, true); }
    if (!r.ok) { const tx = await r.text(); throw new Error("Google " + r.status + ": " + tx.slice(0, 200)); }
    return r.status === 204 ? null : r.json();
  }
  const q = (t) => "'" + String(t).replace(/'/g, "''") + "'";

  /* ---------- a tábla megkeresése / létrehozása ---------- */
  let sheetId = localStorage.getItem(LS + "sheet") || CFG.sheetId || "";
  let tabs = null; // {cím: sheetId}
  async function ensureSheet() {
    if (!sheetId) {
      const f = await api("https://www.googleapis.com/drive/v3/files?q=" + encodeURIComponent("name='" + SHEET_NAME + "' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false") + "&fields=files(id,name)&orderBy=createdTime");
      if (f.files && f.files.length) sheetId = f.files[0].id;
      else {
        const c = await api(SHEETS, { method: "POST", body: JSON.stringify({ properties: { title: SHEET_NAME, locale: "hu_HU", timeZone: "Europe/Budapest" }, sheets: [{ properties: { title: "_meta" } }] }) });
        sheetId = c.spreadsheetId;
        await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent("_meta!A1:C1") + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [["gyujtemeny", "verzio", "frissitve"]] }) });
      }
      try { localStorage.setItem(LS + "sheet", sheetId); } catch (e) {}
    }
    if (!tabs) {
      const m = await api(SHEETS + "/" + sheetId + "?fields=sheets.properties(title,sheetId)");
      tabs = {}; (m.sheets || []).forEach(s => tabs[s.properties.title] = s.properties.sheetId);
    }
    return sheetId;
  }
  async function ensureTab(coll) {
    await ensureSheet();
    if (tabs[coll] !== undefined) return;
    const r = await api(SHEETS + "/" + sheetId + ":batchUpdate", { method: "POST", body: JSON.stringify({ requests: [{ addSheet: { properties: { title: coll } } }] }) });
    tabs[coll] = r.replies[0].addSheet.properties.sheetId;
    await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent(q(coll) + "!A1:C1") + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [["id", "frissitve", "adat"]] }) });
  }

  /* ---------- helyi tár (gyors indulás) ---------- */
  const store = {};   // coll -> {loaded, ver, docs: {id: {data, row}}, rows: utolsó sor}
  const meta = {};    // coll -> {ver, row}
  try { const c = JSON.parse(localStorage.getItem(LS + "cache") || "{}"); Object.keys(c).forEach(k => store[k] = { loaded: false, ver: -1, cached: true, docs: c[k] }); } catch (e) {}
  let saveT = 0;
  function persist() {
    clearTimeout(saveT); saveT = setTimeout(() => {
      try { const o = {}; Object.keys(store).forEach(k => { if (store[k].docs) o[k] = store[k].docs; }); localStorage.setItem(LS + "cache", JSON.stringify(o)); } catch (e) {}
    }, 800);
  }

  function parseRows(values) {
    const docs = {}; let last = 1;
    (values || []).forEach((r, i) => {
      const row = i + 2; if (!r || !r[0]) return; last = row;
      const js = r.slice(2).join("");
      try { docs[String(r[0])] = { data: JSON.parse(js), row: row, upd: r[1] || "" }; } catch (e) { console.warn("Hibás sor", r[0]); }
    });
    return { docs, last };
  }
  async function loadColl(coll) {
    await ensureSheet();
    const s = store[coll] || (store[coll] = { docs: {} });
    if (tabs[coll] === undefined) { s.docs = {}; s.loaded = true; s.last = 1; s.cached = false; return s; }
    const v = await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent(q(coll) + "!A2:Z") + "?valueRenderOption=UNFORMATTED_VALUE");
    const p = parseRows(v.values);
    s.docs = p.docs; s.last = p.last; s.loaded = true; s.cached = false;
    s.ver = meta[coll] ? meta[coll].ver : 0;
    persist(); return s;
  }
  /* Több gyűjtemény (és a _meta) betöltése EGYETLEN kéréssel. */
  async function loadMany(colls) {
    await ensureSheet();
    const list = colls.filter(c => tabs[c] !== undefined);
    colls.filter(c => tabs[c] === undefined).forEach(c => { const s = store[c] || (store[c] = { docs: {} }); s.docs = {}; s.loaded = true; s.last = 1; s.cached = false; });
    const ranges = ["_meta!A2:C"].concat(list.map(c => q(c) + "!A2:Z"));
    const v = await api(SHEETS + "/" + sheetId + "/values:batchGet?valueRenderOption=UNFORMATTED_VALUE&" + ranges.map(r => "ranges=" + encodeURIComponent(r)).join("&"));
    const vr = v.valueRanges || [];
    Object.keys(meta).forEach(k => delete meta[k]);
    ((vr[0] && vr[0].values) || []).forEach((r, i) => { if (r && r[0]) meta[r[0]] = { ver: +r[1] || 0, row: i + 2 }; });
    list.forEach((c, i) => {
      const p = parseRows((vr[i + 1] && vr[i + 1].values) || []);
      const s = store[c] || (store[c] = {});
      s.docs = p.docs; s.last = p.last; s.loaded = true; s.cached = false; s.ver = meta[c] ? meta[c].ver : 0;
    });
    persist();
    return colls;
  }
  let bootP = null;
  function bootLoad() {
    if (!bootP) bootP = serial(async () => { await ensureSheet(); const all = Object.keys(tabs).filter(t => t !== "_meta"); await loadMany(all); all.forEach(notify); });
    return bootP;
  }
  async function loadMeta() {
    await ensureSheet();
    const v = await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent("_meta!A2:C") + "?valueRenderOption=UNFORMATTED_VALUE");
    const changed = [];
    Object.keys(meta).forEach(k => delete meta[k]);
    (v.values || []).forEach((r, i) => { if (r && r[0]) meta[r[0]] = { ver: +r[1] || 0, row: i + 2 }; });
    Object.keys(store).forEach(k => { const s = store[k]; if (s.loaded && meta[k] && meta[k].ver !== s.ver) changed.push(k); });
    return changed;
  }
  let metaBusy = null;
  async function bump(coll) {
    // a _meta sor verziószámát eggyel növeli (újraolvasás után, hogy a szkript írását ne írja felül)
    await loadMeta().catch(() => {});
    const m = meta[coll];
    const ver = (m ? m.ver : 0) + 1, now = new Date().toISOString();
    if (m) await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent("_meta!B" + m.row + ":C" + m.row) + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [[ver, now]] }) });
    else await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent("_meta!A:C") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values: [[coll, ver, now]] }) });
    meta[coll] = { ver, row: m ? m.row : 0 };
    if (store[coll]) store[coll].ver = ver;
  }

  /* ---------- írás ---------- */
  function cells(id, data) {
    const js = JSON.stringify(data), out = [id, new Date().toISOString()];
    for (let i = 0; i < js.length; i += CHUNK) out.push(js.slice(i, i + CHUNK));
    if (js.length === 0) out.push("{}");
    return out;
  }
  let chain = Promise.resolve();
  function serial(fn) { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; }

  async function writeDoc(coll, id, data) {
    await ensureTab(coll);
    const s = store[coll] && store[coll].loaded ? store[coll] : await loadColl(coll);
    const row = cells(String(id), data);
    const ex = s.docs[id];
    if (ex) {
      const old = ex.data ? Math.ceil(JSON.stringify(ex.data).length / CHUNK) : 1, now = row.length - 2;
      while (row.length - 2 < old) row.push("");
      await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent(q(coll) + "!A" + ex.row) + "?valueInputOption=RAW", { method: "PUT", body: JSON.stringify({ values: [row] }) });
      ex.data = data;
    } else {
      const r = await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent(q(coll) + "!A:A") + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", { method: "POST", body: JSON.stringify({ values: [row] }) });
      const m = /![A-Z]+(\d+)/.exec((r.updates && r.updates.updatedRange) || "");
      s.docs[id] = { data, row: m ? +m[1] : 0 };
    }
    await bump(coll); persist(); notify(coll);
  }
  async function deleteDoc(coll, id) {
    const s = store[coll] && store[coll].loaded ? store[coll] : await loadColl(coll);
    const ex = s.docs[id]; if (!ex) return;
    await api(SHEETS + "/" + sheetId + "/values/" + encodeURIComponent(q(coll) + "!A" + ex.row + ":Z" + ex.row) + ":clear", { method: "POST", body: "{}" });
    delete s.docs[id];
    await bump(coll); persist(); notify(coll);
  }

  /* ---------- figyelők ---------- */
  const listeners = []; // {coll, fn}
  function notify(coll) { listeners.filter(l => l.coll === coll).forEach(l => { try { l.fn(); } catch (e) { console.error(e); } }); }

  /* ---------- lekérdezés (a régi felület mintájára) ---------- */
  function cmp(a, b) { if (a === b) return 0; if (a === undefined || a === null) return -1; if (b === undefined || b === null) return 1; return a < b ? -1 : 1; }
  const OPS = { "==": (a, b) => a === b, "!=": (a, b) => a !== b, "<": (a, b) => a < b, "<=": (a, b) => a <= b, ">": (a, b) => a > b, ">=": (a, b) => a >= b, "gte": (a, b) => a >= b, "lte": (a, b) => a <= b, "in": (a, b) => (b || []).includes(a), "array-contains": (a, b) => (a || []).includes(b) };
  function docSnap(coll, id, d) {
    return { id: String(id), exists: !!d, ref: { path: coll + "/" + id }, data: () => (d ? JSON.parse(JSON.stringify(d.data)) : undefined) };
  }
  function query(coll, spec) {
    const self = {
      where(f, op, v) { return query(coll, Object.assign({}, spec, { where: (spec.where || []).concat([[f, op, v]]) })); },
      orderBy(f, dir) { return query(coll, Object.assign({}, spec, { order: (spec.order || []).concat([[f, dir || "asc"]]) })); },
      limit(n) { return query(coll, Object.assign({}, spec, { limit: n })); },
      doc(id) { return docRef(coll, id); },
      add(data) { const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7); return serial(() => writeDoc(coll, id, data)).then(() => docRef(coll, id)); },
      _snap() {
        const s = store[coll] || { docs: {} };
        let l = Object.keys(s.docs).map(id => ({ id, d: s.docs[id] }));
        (spec.where || []).forEach(([f, op, v]) => { const fn = OPS[op]; l = l.filter(x => fn && fn(f === "id" || f === "__name__" ? x.id : (x.d.data || {})[f], v)); });
        (spec.order || []).slice().reverse().forEach(([f, dir]) => { l.sort((a, b) => cmp((a.d.data || {})[f], (b.d.data || {})[f]) * (dir === "desc" ? -1 : 1)); });
        if (spec.limit) l = l.slice(0, spec.limit);
        const docs = l.map(x => docSnap(coll, x.id, x.d));
        return { docs, size: docs.length, empty: !docs.length, forEach: f => docs.forEach(f) };
      },
      async get() { if (!(store[coll] && store[coll].loaded)) { await bootLoad(); if (!(store[coll] && store[coll].loaded)) await serial(() => loadColl(coll)); } return self._snap(); },
      onSnapshot(fn, err) {
        const l = { coll, fn: () => fn(self._snap()) }; listeners.push(l);
        if (store[coll] && store[coll].docs && Object.keys(store[coll].docs).length) setTimeout(l.fn, 0); // gyors indulás a helyi tárból
        (store[coll] && store[coll].loaded ? Promise.resolve() : bootLoad().then(() => store[coll] && store[coll].loaded ? 0 : serial(() => loadColl(coll)))).then(l.fn, e => { if (err) err(e); });
        return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
      }
    };
    return self;
  }
  function docRef(coll, id) {
    id = String(id);
    const snap = () => docSnap(coll, id, (store[coll] && store[coll].docs[id]) || null);
    return {
      id, path: coll + "/" + id,
      async get() { if (!(store[coll] && store[coll].loaded)) { await bootLoad(); if (!(store[coll] && store[coll].loaded)) await serial(() => loadColl(coll)); } return snap(); },
      set(data, opt) { return serial(async () => { const cur = store[coll] && store[coll].loaded ? store[coll] : await loadColl(coll); const old = cur.docs[id]; const d = opt && opt.merge && old ? Object.assign({}, old.data, data) : data; return writeDoc(coll, id, d); }); },
      update(data) { return serial(async () => { const cur = store[coll] && store[coll].loaded ? store[coll] : await loadColl(coll); const old = cur.docs[id]; if (!old) throw new Error("Nincs ilyen dokumentum: " + coll + "/" + id); return writeDoc(coll, id, Object.assign({}, old.data, data)); }); },
      delete() { return serial(() => deleteDoc(coll, id)); },
      onSnapshot(fn, err) {
        const l = { coll, fn: () => fn(snap()) }; listeners.push(l);
        if (store[coll] && store[coll].docs && store[coll].docs[id]) setTimeout(l.fn, 0);
        (store[coll] && store[coll].loaded ? Promise.resolve() : bootLoad().then(() => store[coll] && store[coll].loaded ? 0 : serial(() => loadColl(coll)))).then(l.fn, e => { if (err) err(e); });
        return () => { const i = listeners.indexOf(l); if (i >= 0) listeners.splice(i, 1); };
      }
    };
  }
  const db = {
    collection: (c) => query(c, {}),
    doc: (p) => { const i = String(p).indexOf("/"); return docRef(p.slice(0, i), p.slice(i + 1)); }
  };

  /* ---------- frissítés-figyelés ---------- */
  let lastFull = Date.now();
  async function poll(force) {
    if (document.hidden && !force) return;
    try {
      if (!bootP) { await bootLoad(); lastFull = Date.now(); if (lastState !== "kell") setState("ok"); return; }
      await bootP;
      const full = force || Date.now() - lastFull > FULL_MS;
      let ch = full ? Object.keys(store).filter(k => store[k].loaded || store[k].cached) : await serial(() => loadMeta());
      if (full) lastFull = Date.now();
      if (ch.length) { await serial(() => loadMany(ch)); ch.forEach(notify); }
      if (lastState !== "kell") setState("ok");
    } catch (e) { if (String(e.message) !== "NEED_TAP" && lastState !== "kell") console.warn(e); }
  }
  let booted = false;
  function boot(force) {
    if (booted && !force) return; booted = true;
    poll(true);
  }
  setInterval(poll, POLL_MS);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) poll(); });
  window.addEventListener("load", () => {
    if (!CLIENT_ID) { setState("hiba", "Hiányzik a Google-azonosító (beállítás)."); return; }
    if (token || localStorage.getItem(LS + "belepve")) boot(); else setState("kell");
  });

  /* ---------- a régi felület ---------- */
  window.claude = window.claude || {};
  window.claude.use = function (name) {
    if (name === "db") return Promise.resolve(db);
    return Promise.reject(new Error("Ez a képesség itt nem érhető el: " + name));
  };
  window.ENDB = { db, poll, store, meta, signOut() { try { Object.keys(localStorage).filter(k => k.startsWith(LS)).forEach(k => localStorage.removeItem(k)); } catch (e) {} location.reload(); } };
})();
