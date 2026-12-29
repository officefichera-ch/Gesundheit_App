// Speicher: privater Bereich im Claude-Konto (db), sonst localStorage, sonst nur Arbeitsspeicher.
// Tagebuch, Diagnosen, Krisenplan und Entwürfe werden immer verschlüsselt abgelegt.
(function () {
  const V = window.Vault, C = window.CONTENT;
  const KEY = {
    accounts: "innenwetter.accounts",
    vault: id => "innenwetter.vault." + id,
    drafts: id => "innenwetter.drafts." + id,
    oldData: "innenwetter.v1",      // unverschlüsselt, frühere Version
    oldDrafts: "innenwetter.drafts" // unverschlüsselt, frühere Version
  };
  const emptyProfile = () => ({ name: "", diagnoses: [], custom: [], plan: { zeichen: "", hilft: "", personen: "", profis: "" }, worries: [] });
  const clone = o => JSON.parse(JSON.stringify(o));
  const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);
  const known = list => new Set(list.map(x => Array.isArray(x) ? x[0] : x.id));
  const FEELINGS = known(C.feelings), HELPERS = known(C.helpers), DIAGNOSES = known(C.diagnoses);

  const Store = {
    mode: "loading",       // loading | cloud | local | memory
    status: "loading",     // loading | unsupported | new | locked | open
    ready: false,          // true, solange angemeldet
    slow: false,
    error: "",
    user: "",
    entries: {},           // "YYYY-MM-DD" -> entry
    profile: emptyProfile(),
    drafts: {},
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    emit() { this.listeners.forEach(fn => fn()); }
  };

  /* ---------- Prüfen: alles von aussen wird auf bekannte Werte begrenzt ---------- */
  const num = (v, min, max) => (typeof v === "number" && v >= min && v <= max) ? v : null;
  const text = (v, max) => typeof v === "string" ? v.slice(0, max) : "";
  const ids = (list, allowed) => Array.isArray(list) ? list.filter(x => allowed.has(x)).slice(0, 30) : [];

  function normalizeEntry(date, e) {
    if (!isDate(date) || !e || typeof e !== "object") return null;
    const mood = num(e.mood, 1, 5);
    if (!mood) return null;
    return {
      date, mood: Math.round(mood),
      energy: num(e.energy, 1, 5), stress: num(e.stress, 1, 5), sleep: num(e.sleep, 0, 16),
      feelings: ids(e.feelings, FEELINGS), helped: ids(e.helped, HELPERS),
      note: text(e.note, 3000), updated: text(e.updated, 40)
    };
  }
  function normalizeProfile(p) {
    const base = emptyProfile();
    p = p && typeof p === "object" ? p : {};
    const plan = p.plan || {};
    Object.keys(base.plan).forEach(k => base.plan[k] = text(plan[k], 1500));
    return {
      name: text(p.name, 40),
      diagnoses: ids(p.diagnoses, DIAGNOSES),
      custom: Array.isArray(p.custom) ? p.custom.filter(c => c && c.id && c.name).slice(0, 100).map(c => ({ id: String(c.id).replace(/[^a-z0-9-]/gi, ""), name: text(c.name, 80), notes: text(c.notes, 4000) })) : [],
      plan: base.plan,
      worries: Array.isArray(p.worries) ? p.worries.filter(Boolean).slice(0, 100).map(w => ({ t: text(w.t, 300), d: isDate(w.d) ? w.d : "" })) : []
    };
  }
  function normalizeEntries(map) {
    const out = {};
    for (const [d, e] of Object.entries(map && typeof map === "object" ? map : {})) {
      const n = normalizeEntry(d, e);
      if (n) out[n.date] = n;
    }
    return out;
  }
  Store.normalizeEntry = normalizeEntry;

  /* ---------- Gerätespeicher ---------- */
  const memory = new Map();
  let disk = null;
  try {
    localStorage.setItem("innenwetter.probe", "1");
    localStorage.removeItem("innenwetter.probe");
    disk = localStorage;
  } catch (err) {}
  const kv = {
    get: k => disk ? disk.getItem(k) : (memory.has(k) ? memory.get(k) : null),
    set: (k, v) => disk ? disk.setItem(k, v) : memory.set(k, v),
    del: k => disk ? disk.removeItem(k) : memory.delete(k),
    json(k) { try { return JSON.parse(this.get(k)); } catch (e) { return null; } }
  };

  // Schreibt je Ziel immer nur eins nach dem anderen.
  const queues = {};
  function queue(key, job) {
    const next = (queues[key] || Promise.resolve()).catch(() => {}).then(job);
    queues[key] = next;
    return next;
  }

  /* ---------- Online-Speicher (Claude) ---------- */
  // Jedes Konto ist ein Dokument im privaten Bereich, seine Tage liegen darunter in "months".
  let db = null, uid = null, root = "";
  const cloudDocs = new Map();      // Dokumentname -> Inhalt ("profile" oder "acc-…")
  const cloudMonths = new Map();    // Monat -> {days} des angemeldeten Kontos
  let stopMonths = null, applying = 0;
  const accountRef = doc => db.doc(root + "/" + doc);
  const monthsOf = doc => db.collection(root + "/" + doc + "/months");
  const plain = account => { const a = Object.assign({}, account); delete a.doc; return a; }; // ohne den Dokumentnamen

  let session = null;               // { account, key } – nur im Arbeitsspeicher

  const accounts = () => {
    if (Store.mode === "cloud") return Array.from(cloudDocs, ([doc, a]) => Object.assign({ doc }, a)).filter(a => a.v === 2);
    const list = kv.json(KEY.accounts);
    return Array.isArray(list) ? list : [];
  };
  const findAccount = name => accounts().find(a => String(a.name).toLowerCase() === String(name).trim().toLowerCase());
  const saveAccounts = list => kv.set(KEY.accounts, JSON.stringify(list));

  /* ---------- Frühere, unverschlüsselte Daten ---------- */
  const oldCloudProfile = () => { const p = cloudDocs.get("profile"); return p && p.v !== 2 ? p : null; };
  async function cloudLegacy() {
    if (accounts().length) return null;
    const entries = {};
    (await monthsOf("profile").get()).docs.forEach(doc => {
      for (const [dd, e] of Object.entries((doc.data() || {}).days || {})) {
        const n = e && !e.ct && normalizeEntry(doc.id + "-" + dd, e);
        if (n) entries[n.date] = n;
      }
    });
    const old = oldCloudProfile(), local = kv.json(KEY.oldDrafts) || {};
    if (!old && !Object.keys(entries).length && !Object.keys(local).length) return null;
    return { entries, profile: normalizeProfile(old), drafts: local };
  }
  function legacy() {
    const old = kv.json(KEY.oldData), drafts = kv.json(KEY.oldDrafts);
    const hasDrafts = drafts && Object.keys(drafts).length;
    if (!old && !hasDrafts) return null;
    return { entries: normalizeEntries(old && old.entries), profile: normalizeProfile(old && old.profile), drafts: hasDrafts ? drafts : {} };
  }
  Store.legacyCount = () => { // -1: nichts Altes da
    if (Store.mode === "cloud") return oldCloudProfile() ? 0 : -1;
    const l = legacy();
    return l ? Object.keys(l.entries).length : -1;
  };

  /* ---------- Status ---------- */
  function idleStatus() {
    if (session) return;
    Store.status = accounts().length ? "locked" : "new";
  }

  const dayContext = date => "day:" + uid + ":" + date;

  async function sealDays(key, entries) {
    const byMonth = {};
    for (const n of Object.values(entries)) {
      (byMonth[n.date.slice(0, 7)] = byMonth[n.date.slice(0, 7)] || {})[n.date.slice(8)] = await V.seal(key, n, dayContext(n.date));
    }
    return byMonth;
  }

  async function writeMonth(month, patch) {
    const ref = monthsOf(session.account.doc).doc(month);
    return queue("m" + month, async () => {
      if (cloudMonths.has(month)) {
        try { await ref.update({ days: patch }); return; }
        catch (err) { if (!err || err.code !== "invalid_argument") throw err; cloudMonths.delete(month); } // auf anderem Gerät gelöscht
      }
      const snap = await ref.get();
      if (snap.exists) await ref.update({ days: patch });
      else await ref.set({ days: patch });
      if (!cloudMonths.has(month)) cloudMonths.set(month, { days: {} });
    });
  }

  // Entschlüsselt den Online-Stand. Alte Klartext-Tage werden dabei gleich verschlüsselt.
  async function applyCloud() {
    if (!session) return;
    const run = ++applying, key = session.key;
    const entries = {}, repair = {};
    let broken = 0;
    const box = session.account.data;
    const profile = box ? normalizeProfile(await V.open(key, box, "profile:" + uid)) : emptyProfile();
    for (const [month, doc] of Array.from(cloudMonths)) {
      for (const [dd, value] of Object.entries(doc.days || {})) {
        if (!value) continue;
        const date = month + "-" + dd;
        try {
          const n = normalizeEntry(date, value.ct ? await V.open(key, value, dayContext(date)) : value);
          if (!n) continue;
          entries[n.date] = n;
          if (!value.ct) (repair[month] = repair[month] || {})[dd] = await V.seal(key, n, dayContext(date));
        } catch (err) { broken++; }
      }
    }
    if (run !== applying || !session) return;
    Store.profile = profile;
    Store.entries = entries;
    Store.error = broken ? "Ein Teil der Einträge lässt sich nicht entschlüsseln." : "";
    for (const [month, patch] of Object.entries(repair)) writeMonth(month, patch).catch(() => {});
  }

  // Neue Daten vom Server, während jemand angemeldet ist.
  async function refresh() {
    try { await applyCloud(); } catch (err) { return Store.lock(); }
    Store.emit();
  }
  function accountsChanged() {
    Store.slow = false;
    if (session && Store.status !== "open") return; // Anmeldung läuft gerade
    if (session) {
      // Konto auf einem anderen Gerät gelöscht: sofort abmelden.
      const current = cloudDocs.get(session.account.doc);
      if (!current || current.id !== session.account.id) return Store.lock();
      session.account = Object.assign({ doc: session.account.doc }, current);
      return refresh();
    }
    idleStatus();
    Store.emit();
  }
  function takeMonths(snap) {
    cloudMonths.clear();
    snap.docs.forEach(doc => cloudMonths.set(doc.id, clone(doc.data() || {})));
  }
  const storageError = err => { Store.error = "Der Speicher ist gerade nicht erreichbar. Lade die Seite später neu."; Store.emit(); console.warn(err && err.code); };
  function watchMonths() {
    stopWatching();
    stopMonths = monthsOf(session.account.doc).onSnapshot(snap => {
      if (snap.metadata.fromCache || !session || Store.status !== "open") return;
      takeMonths(snap);
      refresh();
    }, storageError);
  }
  function stopWatching() {
    if (stopMonths) stopMonths();
    stopMonths = null;
  }

  async function startCloud() {
    const userCap = await window.claude.use("user");
    db = await window.claude.use("db");
    uid = db && userCap ? await userCap.id() : null;
    if (!db || !uid) { startLocal(); return; }
    Store.mode = "cloud";
    root = "data/users/" + uid;
    db.collection(root).onSnapshot(snap => {
      if (snap.metadata.fromCache) return;
      cloudDocs.clear();
      snap.docs.forEach(doc => cloudDocs.set(doc.id, clone(doc.data() || {})));
      accountsChanged();
    }, storageError);
  }

  function startLocal() {
    Store.mode = disk ? "local" : "memory";
    idleStatus();
    Store.emit();
  }

  Store.init = function () {
    if (!V.supported) { Store.status = "unsupported"; Store.emit(); return; }
    if (!window.claude || !window.claude.use) { startLocal(); return; }
    Store.emit();
    setTimeout(() => { if (Store.status === "loading") { Store.slow = true; Store.emit(); } }, 10000);
    startCloud().catch(err => { console.warn(err); Store.error = "Der Speicher ist gerade nicht erreichbar. Lade die Seite später neu."; Store.emit(); });
  };

  /* ---------- Konto ---------- */
  const COMMON = ["passwort", "password", "qwertzuiop", "qwertyuiop", "innenwetter", "hallohallo", "iloveyou", "1q2w3e4r5t"];
  Store.checkPassword = function (password, name) {
    const low = password.toLowerCase(), user = String(name || "").trim().toLowerCase();
    if (password.length < 10) return "Das Passwort braucht mindestens 10 Zeichen.";
    if (password.length > 200) return "Das Passwort ist zu lang.";
    if (/^(.)\1+$/.test(password)) return "Nimm nicht immer dasselbe Zeichen.";
    if (/^\d+$/.test(password)) return "Nimm nicht nur Zahlen.";
    if (user.length >= 3 && low.includes(user)) return "Der Benutzername darf nicht im Passwort vorkommen.";
    if (COMMON.includes(low.replace(/[\d!.?]+$/, "")) || COMMON.includes(low)) return "Dieses Passwort ist zu leicht zu erraten.";
    return "";
  };

  function open(account, key, data) {
    session = { account, key };
    Store.user = account.name;
    Store.entries = data.entries;
    Store.profile = data.profile;
    Store.drafts = data.drafts || {};
    Store.status = "open";
    Store.ready = true;
    Store.error = "";
    Store.emit();
  }

  async function readDrafts(account, key) {
    const box = kv.json(KEY.drafts(account.id));
    if (!box) return {};
    try { return await V.open(key, box, "drafts:" + account.id); } catch (err) { return {}; }
  }

  Store.register = async function (name, password, takeOver) {
    name = String(name).trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 30) throw new Error("Der Benutzername braucht 2 bis 30 Zeichen.");
    const weak = Store.checkPassword(password, name);
    if (weak) throw new Error(weak);
    if (findAccount(name)) throw new Error("Diesen Benutzernamen gibt es schon.");

    const { header, key } = await V.create(password);
    const old = Store.mode === "cloud" ? await cloudLegacy() : takeOver ? legacy() : null;
    const data = old || { entries: {}, profile: emptyProfile(), drafts: {} };
    const account = Object.assign({ v: 2, id: V.id(), name }, header);

    if (Store.mode === "cloud") {
      const months = await sealDays(key, data.entries);
      account.data = await V.seal(key, data.profile, "profile:" + uid);
      // Alte Klartext-Daten liegen unter "profile" und werden dort ersetzt; sonst ein neues Dokument.
      const doc = old ? "profile" : "acc-" + account.id;
      const stale = old ? (await monthsOf(doc).get()).docs.map(d => d.id).filter(m => !months[m]) : [];
      session = { account: Object.assign({ doc }, account), key };
      try {
        // Zuerst das Konto (mit dem verpackten Schlüssel), dann die Tage: so geht bei Abbruch nichts verloren.
        await queue("profile", () => accountRef(doc).set(clone(account)));
        cloudDocs.set(doc, clone(account));
        for (const [month, days] of Object.entries(months)) await queue("m" + month, () => monthsOf(doc).doc(month).set({ days }));
        for (const month of stale) await queue("m" + month, () => monthsOf(doc).doc(month).delete());
      } catch (err) {
        session = null;
        idleStatus();
        throw err;
      }
      account.doc = doc;
      cloudMonths.clear();
      for (const [month, days] of Object.entries(months)) cloudMonths.set(month, { days });
    } else {
      const vault = await V.seal(key, { entries: data.entries, profile: data.profile }, "vault:" + account.id);
      kv.set(KEY.vault(account.id), JSON.stringify(vault));
      if (Object.keys(data.drafts).length) kv.set(KEY.drafts(account.id), JSON.stringify(await V.seal(key, data.drafts, "drafts:" + account.id)));
      saveAccounts(accounts().concat(account));
    }
    if (old) { kv.del(KEY.oldData); kv.del(KEY.oldDrafts); } // Klartext entfernen
    open(account, key, data);
    if (Store.mode === "cloud") watchMonths();
  };

  Store.login = async function (name, password) {
    const wrong = "Benutzername oder Passwort ist falsch.";
    const account = findAccount(name);
    if (!account) throw new Error(wrong);
    let key;
    try { key = await V.unlock(account, password); } catch (err) { throw new Error(wrong); }
    if (Store.mode === "cloud") {
      session = { account, key };
      try { takeMonths(await monthsOf(account.doc).get()); await applyCloud(); }
      catch (err) { session = null; throw new Error("Deine Daten lassen sich nicht laden oder entschlüsseln."); }
      kv.del(KEY.oldDrafts);
      open(account, key, { entries: Store.entries, profile: Store.profile, drafts: await readDrafts(account, key) });
      watchMonths();
    } else {
      let data = {};
      const box = kv.json(KEY.vault(account.id));
      if (box) {
        try { data = await V.open(key, box, "vault:" + account.id); }
        catch (err) { throw new Error("Deine Daten lassen sich nicht entschlüsseln. Sie wurden verändert oder beschädigt."); }
      }
      open(account, key, { entries: normalizeEntries(data.entries), profile: normalizeProfile(data.profile), drafts: await readDrafts(account, key) });
    }
  };

  function requireReady() {
    if (!session) throw new Error("Bitte melde dich zuerst an.");
  }

  Store.changePassword = async function (oldPassword, newPassword) {
    requireReady();
    const weak = Store.checkPassword(newPassword, session.account.name);
    if (weak) throw new Error(weak);
    let header;
    try { header = await V.rewrap(session.account, oldPassword, newPassword); }
    catch (err) { throw new Error("Das bisherige Passwort ist falsch."); }
    const account = Object.assign({}, session.account, header);
    if (Store.mode === "cloud") await queue("profile", () => accountRef(account.doc).set(plain(account)));
    else saveAccounts(accounts().map(a => a.id === account.id ? account : a));
    session.account = account;
  };

  async function remove(account) {
    if (Store.mode === "cloud") {
      const months = (await monthsOf(account.doc).get()).docs.map(d => d.id);
      for (const month of months) await queue("m" + month, () => monthsOf(account.doc).doc(month).delete());
      await queue("profile", () => accountRef(account.doc).delete());
      cloudDocs.delete(account.doc);
    } else {
      saveAccounts(accounts().filter(a => a.id !== account.id));
      kv.del(KEY.vault(account.id));
    }
    kv.del(KEY.drafts(account.id));
  }
  // Angemeldet: Konto samt Daten löschen.
  Store.deleteAccount = async function () {
    requireReady();
    const account = session.account;
    stopWatching();
    session = null;
    clearTimeout(draftTimer);
    try { await remove(account); }
    finally { signOut(); }
  };
  // Passwort vergessen: Konto ohne Passwort löschen. Die Daten sind danach weg, niemand kann sie lesen.
  Store.forget = async function (name) {
    const account = findAccount(name);
    if (!account) throw new Error("Dieses Konto gibt es hier nicht.");
    await remove(account);
    idleStatus();
    Store.emit();
  };

  /* ---------- Speichern ---------- */
  async function persistLocal() {
    const s = session;
    await queue("vault", async () => {
      const box = await V.seal(s.key, { entries: Store.entries, profile: Store.profile }, "vault:" + s.account.id);
      try { kv.set(KEY.vault(s.account.id), JSON.stringify(box)); }
      catch (err) { throw new Error("Der Speicher ist voll. Lade eine Sicherung herunter."); }
    });
  }

  Store.saveEntry = async function (entry) {
    requireReady();
    const n = normalizeEntry(entry.date, entry);
    if (!n) throw new Error("Bitte wähle zuerst, wie es dir geht.");
    n.updated = new Date().toISOString();
    if (Store.mode === "cloud") {
      await writeMonth(n.date.slice(0, 7), { [n.date.slice(8)]: await V.seal(session.key, n, dayContext(n.date)) });
      Store.entries[n.date] = n;
    } else {
      const before = Store.entries[n.date];
      Store.entries[n.date] = n;
      try { await persistLocal(); }
      catch (err) { if (before) Store.entries[n.date] = before; else delete Store.entries[n.date]; throw err; }
    }
    Store.emit();
  };

  Store.deleteEntry = async function (date) {
    requireReady();
    if (Store.mode === "cloud") await writeMonth(date.slice(0, 7), { [date.slice(8)]: null });
    delete Store.entries[date];
    if (Store.mode !== "cloud") await persistLocal();
    Store.emit();
  };

  async function writeProfile() {
    if (Store.mode === "cloud") {
      const s = session;
      await queue("profile", async () => {
        const account = Object.assign({}, s.account, { data: await V.seal(s.key, Store.profile, "profile:" + uid) });
        await accountRef(account.doc).set(plain(account));
        s.account = account;
      });
    } else await persistLocal();
  }

  Store.saveProfile = async function (changes) {
    requireReady();
    const before = Store.profile;
    Store.profile = normalizeProfile(Object.assign(clone(Store.profile), changes));
    try { await writeProfile(); }
    catch (err) { Store.profile = before; throw err; }
    Store.emit();
  };

  // Entwürfe: kurz warten, dann verschlüsselt auf diesem Gerät ablegen.
  let draftTimer = null;
  function writeDrafts() {
    clearTimeout(draftTimer);
    draftTimer = null;
    const s = session;
    if (!s) return Promise.resolve();
    return queue("drafts", async () => {
      const box = await V.seal(s.key, Store.drafts, "drafts:" + s.account.id);
      if (session === s) try { kv.set(KEY.drafts(s.account.id), JSON.stringify(box)); } catch (err) {}
    });
  }
  Store.saveDrafts = function (drafts) {
    Store.drafts = drafts;
    clearTimeout(draftTimer);
    draftTimer = setTimeout(writeDrafts, 250);
  };

  // Schlüssel und entschlüsselte Daten vergessen und den Anmeldebildschirm zeigen.
  // Ohne Neuladen der Seite: das klappt auch dort, wo Neuladen nicht erlaubt ist.
  function signOut() {
    if (Store.onLock) Store.onLock();
    stopWatching();
    cloudMonths.clear();
    session = null;
    clearTimeout(draftTimer);
    draftTimer = null;
    Store.entries = {}; Store.profile = emptyProfile(); Store.drafts = {};
    Store.ready = false; Store.user = ""; Store.error = "";
    idleStatus();
    Store.emit();
  }
  let locking = false;
  Store.lock = async function () {
    if (locking || !session) return;
    locking = true;
    if (Store.onLock) Store.onLock(); // sofort leeren, dann Offenes sichern
    try { if (draftTimer) await writeDrafts(); await Promise.all(Object.values(queues).map(p => p.catch(() => {}))); }
    catch (err) {}
    signOut();
    locking = false;
  };

  /* ---------- Sicherung ---------- */
  Store.exportBackup = async function () {
    requireReady();
    const a = session.account;
    return JSON.stringify({
      app: "innenwetter", version: 2, salt: a.salt, iter: a.iter, wrap: a.wrap,
      data: await V.seal(session.key, { entries: Store.entries, profile: Store.profile }, "backup")
    });
  };

  // Gibt die Anzahl eingelesener Einträge zurück, oder null, wenn das Passwort der Sicherung fehlt.
  Store.importData = async function (json, password) {
    requireReady();
    const invalid = "Das ist keine gültige Sicherung von Innenwetter.";
    let file;
    try { file = JSON.parse(json); } catch (e) { throw new Error(invalid); }
    if (!file || typeof file !== "object") throw new Error(invalid);
    let data = file;
    if (file.version === 2 && file.wrap && file.data) {
      try { data = await V.open(session.key, file.data, "backup"); } // Sicherung aus diesem Konto
      catch (e) {
        if (!password) return null;
        try { data = await V.open(await V.unlock(file, password), file.data, "backup"); }
        catch (err) { throw new Error("Das Passwort zu dieser Sicherung ist falsch."); }
      }
    }
    if (!data || !data.entries) throw new Error(invalid);
    const incoming = normalizeEntries(data.entries), list = Object.values(incoming);
    if (Store.mode === "cloud") {
      for (const [month, patch] of Object.entries(await sealDays(session.key, incoming))) await writeMonth(month, patch);
    }
    Object.assign(Store.entries, incoming);
    if (data.profile) Store.profile = normalizeProfile(data.profile);
    await writeProfile();
    Store.emit();
    return list.length;
  };

  // Zweiter Tab auf demselben Gerät: Stand übernehmen statt überschreiben.
  window.addEventListener("storage", async ev => {
    if (!session || Store.mode !== "local") return;
    if (ev.key === KEY.accounts) {
      const mine = accounts().find(a => a.id === session.account.id);
      if (!mine) return Store.lock();
      session.account = mine;
    } else if (ev.key === KEY.vault(session.account.id) && ev.newValue) {
      try {
        const data = await V.open(session.key, JSON.parse(ev.newValue), "vault:" + session.account.id);
        Store.entries = normalizeEntries(data.entries);
        Store.profile = normalizeProfile(data.profile);
        Store.emit();
      } catch (err) { Store.lock(); }
    }
  });

  window.Store = Store;
})();
