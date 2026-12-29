// Speicher: privater Bereich im Claude-Konto (db), sonst localStorage, sonst nur Arbeitsspeicher.
(function () {
  const LS_KEY = "innenwetter.v1";
  const emptyProfile = () => ({ name: "", diagnoses: [], custom: [], plan: { zeichen: "", hilft: "", personen: "", profis: "" }, worries: [] });

  const Store = {
    mode: "loading",           // loading | cloud | local | memory
    ready: false,
    slow: false,
    error: "",
    entries: {},               // "YYYY-MM-DD" -> entry
    profile: emptyProfile(),
    listeners: [],
    onChange(fn) { this.listeners.push(fn); },
    emit() { this.listeners.forEach(fn => fn()); }
  };

  let db = null, uid = null, monthCol = null, profileRef = null;
  const knownMonths = new Set();
  const queues = {};
  let gotEntries = false, gotProfile = false;

  // Schreibt je Dokument immer nur eins nach dem anderen.
  function queue(key, job) {
    const next = (queues[key] || Promise.resolve()).catch(() => {}).then(job);
    queues[key] = next;
    return next;
  }

  const clone = o => JSON.parse(JSON.stringify(o));

  function normalizeProfile(p) {
    const base = emptyProfile();
    p = p || {};
    return {
      name: String(p.name || "").slice(0, 40),
      diagnoses: Array.isArray(p.diagnoses) ? p.diagnoses.map(String) : [],
      custom: Array.isArray(p.custom) ? p.custom.filter(c => c && c.id && c.name).map(c => ({ id: String(c.id).replace(/[^a-z0-9-]/gi, ""), name: String(c.name).slice(0, 80), notes: String(c.notes || "").slice(0, 4000) })) : [],
      plan: Object.assign(base.plan, p.plan || {}),
      worries: Array.isArray(p.worries) ? p.worries.slice(0, 100).map(w => ({ t: String(w.t || "").slice(0, 300), d: String(w.d || "") })) : []
    };
  }

  const num = (v, min, max) => (typeof v === "number" && v >= min && v <= max) ? v : null;
  function normalizeEntry(date, e) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !e) return null;
    const mood = num(e.mood, 1, 5);
    if (!mood) return null;
    return {
      date, mood: Math.round(mood),
      energy: num(e.energy, 1, 5), stress: num(e.stress, 1, 5), sleep: num(e.sleep, 0, 16),
      feelings: Array.isArray(e.feelings) ? e.feelings.map(String).slice(0, 30) : [],
      helped: Array.isArray(e.helped) ? e.helped.map(String).slice(0, 30) : [],
      note: String(e.note || "").slice(0, 3000),
      updated: String(e.updated || "")
    };
  }
  Store.normalizeEntry = normalizeEntry;

  function readLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        for (const [d, e] of Object.entries(data.entries || {})) {
          const n = normalizeEntry(d, e);
          if (n) Store.entries[d] = n;
        }
        Store.profile = normalizeProfile(data.profile);
      }
      localStorage.setItem(LS_KEY + ".probe", "1");
      localStorage.removeItem(LS_KEY + ".probe");
      return true;
    } catch (err) { return false; }
  }
  function writeLocal() {
    if (Store.mode === "memory") return;
    localStorage.setItem(LS_KEY, JSON.stringify({ entries: Store.entries, profile: Store.profile }));
  }

  function startLocal() {
    Store.mode = readLocal() ? "local" : "memory";
    Store.ready = true;
    Store.emit();
  }

  function markReady() {
    if (gotEntries && gotProfile && !Store.ready) {
      Store.ready = true; Store.slow = false;
    }
  }

  async function startCloud() {
    const userCap = await window.claude.use("user");
    db = await window.claude.use("db");
    uid = db && userCap ? await userCap.id() : null;
    if (!db || !uid) { startLocal(); return; }
    Store.mode = "cloud";
    const root = "data/users/" + uid;
    profileRef = db.doc(root + "/profile");
    monthCol = db.collection(root + "/profile/months");

    const fail = err => { Store.error = "Der Speicher ist gerade nicht erreichbar. Lade die Seite später neu."; Store.emit(); console.warn(err && err.code); };

    profileRef.onSnapshot(snap => {
      if (snap.exists) Store.profile = normalizeProfile(clone(snap.data()));
      else if (!snap.metadata.fromCache) Store.profile = emptyProfile();
      if (!snap.metadata.fromCache) { gotProfile = true; markReady(); }
      Store.emit();
    }, fail);

    monthCol.onSnapshot(q => {
      const next = {};
      q.docs.forEach(doc => {
        knownMonths.add(doc.id);
        const days = (doc.data() || {}).days || {};
        for (const [dd, e] of Object.entries(days)) {
          const n = e && normalizeEntry(doc.id + "-" + dd, e);
          if (n) next[n.date] = n;
        }
      });
      Store.entries = next;
      if (!q.metadata.fromCache) { gotEntries = true; markReady(); }
      Store.emit();
    }, fail);
  }

  Store.init = function () {
    if (!window.claude || !window.claude.use) { startLocal(); return; }
    setTimeout(() => { if (!Store.ready) { Store.slow = true; Store.emit(); } }, 10000);
    startCloud().catch(err => { console.warn(err); Store.error = "Der Speicher ist gerade nicht erreichbar. Lade die Seite später neu."; Store.emit(); });
  };

  function requireReady() {
    if (!Store.ready) throw new Error("Der Speicher lädt noch. Versuch es in ein paar Sekunden nochmals.");
  }

  async function writeMonth(month, patch) {
    const ref = monthCol.doc(month);
    return queue("m" + month, async () => {
      if (knownMonths.has(month)) {
        try { await ref.update({ days: patch }); return; }
        catch (err) { if (!err || err.code !== "invalid_argument") throw err; knownMonths.delete(month); } // auf anderem Gerät gelöscht
      }
      const snap = await ref.get();
      if (snap.exists) await ref.update({ days: patch });
      else await ref.set({ days: patch });
      knownMonths.add(month);
    });
  }

  Store.saveEntry = async function (entry) {
    requireReady();
    const n = normalizeEntry(entry.date, entry);
    if (!n) throw new Error("Bitte wähle zuerst, wie es dir geht.");
    n.updated = new Date().toISOString();
    if (Store.mode === "cloud") {
      await writeMonth(n.date.slice(0, 7), { [n.date.slice(8)]: n });
    }
    Store.entries[n.date] = n;
    if (Store.mode === "local") writeLocal();
    Store.emit();
  };

  Store.deleteEntry = async function (date) {
    requireReady();
    if (Store.mode === "cloud") await writeMonth(date.slice(0, 7), { [date.slice(8)]: null });
    delete Store.entries[date];
    if (Store.mode === "local") writeLocal();
    Store.emit();
  };

  Store.saveProfile = async function (changes) {
    requireReady();
    Store.profile = normalizeProfile(Object.assign(clone(Store.profile), changes));
    if (Store.mode === "cloud") {
      const body = clone(Store.profile);
      await queue("profile", () => profileRef.set(body));
    } else if (Store.mode === "local") writeLocal();
    Store.emit();
  };

  Store.importData = async function (data) {
    requireReady();
    if (!data || typeof data !== "object" || !data.entries) throw new Error("Das ist keine Sicherung von Innenwetter.");
    const byMonth = {};
    let count = 0;
    for (const [d, e] of Object.entries(data.entries)) {
      const n = normalizeEntry(d, e);
      if (!n) continue;
      (byMonth[d.slice(0, 7)] = byMonth[d.slice(0, 7)] || {})[d.slice(8)] = n;
      count++;
    }
    for (const [month, patch] of Object.entries(byMonth)) {
      if (Store.mode === "cloud") await writeMonth(month, patch);
      for (const n of Object.values(patch)) Store.entries[n.date] = n;
    }
    if (data.profile) await Store.saveProfile(normalizeProfile(data.profile));
    if (Store.mode === "local") writeLocal();
    Store.emit();
    return count;
  };

  Store.wipe = async function () {
    requireReady();
    if (Store.mode === "cloud") {
      for (const month of Array.from(knownMonths)) {
        await queue("m" + month, () => monthCol.doc(month).delete());
        knownMonths.delete(month);
      }
      await queue("profile", () => profileRef.delete());
    } else {
      try { localStorage.removeItem(LS_KEY); } catch (err) {}
    }
    Store.entries = {};
    Store.profile = emptyProfile();
    Store.emit();
  };

  window.Store = Store;
})();
