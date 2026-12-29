// Ansichten, Navigation und Bedienung.
(function () {
  const C = window.CONTENT;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const main = $("#main");
  const clone = o => JSON.parse(JSON.stringify(o));
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  const state = {
    date: D.today(),
    drafts: {},                 // Datum -> noch nicht gespeicherter Eintrag
    forms: {},                  // Feld-ID -> getippter, noch nicht gespeicherter Text
    range: [30, 90, 365].includes(ls.get("innenwetter.range")) ? ls.get("innenwetter.range") : 30,
    cal: null,
    demo: null,
    table: false,
    justSaved: false,
    rulesOpen: false,
    pendingImport: null,        // Sicherung, die noch auf ihr Passwort wartet
    step: 0, ground: 0
  };
  const timers = new Set();
  const stopTimers = () => { timers.forEach(clearInterval); timers.forEach(clearTimeout); timers.clear(); };

  const moodLabel = v => (C.moods.find(m => m.v === v) || {}).label || "";
  const label = (list, id) => (list.find(x => x[0] === id) || [id, esc(id)])[1];
  const route = () => (location.hash.replace(/^#/, "") || "heute");
  const P = () => Store.profile;
  const myGuides = () => C.diagnoses.filter(d => P().diagnoses.includes(d.id));
  const nTage = n => n === 1 ? "1 Tag" : n + " Tagen";

  /* ---------- Entwurf für den Tag ---------- */
  const blank = date => ({ date, mood: null, energy: null, stress: null, sleep: null, feelings: [], helped: [], note: "" });
  function draft(date) {
    if (state.drafts[date]) return state.drafts[date];
    return Store.entries[date] ? clone(Store.entries[date]) : blank(date);
  }
  function keepDraft(d) {
    state.drafts[d.date] = d;
    Store.saveDrafts(state.drafts);
  }
  function dropDraft(date) {
    delete state.drafts[date];
    Store.saveDrafts(state.drafts);
  }

  /* ---------- Bausteine ---------- */
  const chips = (name, list, on) => list.map(([id, text]) =>
    `<button type="button" class="chip" data-act="chip" data-name="${name}" data-id="${id}" aria-pressed="${on.includes(id)}">${text}</button>`).join("");
  const scale = (name, title, low, high, val) => `
    <div class="field">
      <div class="field-head"><span id="lbl-${name}">${title}</span><small>1 ${low} · 5 ${high}</small></div>
      <div class="seg" role="group" aria-labelledby="lbl-${name}">
        ${[1, 2, 3, 4, 5].map(v => `<button type="button" data-act="scale" data-name="${name}" data-v="${v}" aria-pressed="${val === v}">${v}</button>`).join("")}
      </div>
    </div>`;
  const sleepText = v => v === null ? "–" : String(v).replace(".", ",") + " h";

  /* ---------- Heute ---------- */
  function viewHeute() {
    const today = D.today();
    if (state.date > today) state.date = today;
    const d = draft(state.date);
    const isToday = state.date === today;
    const hour = new Date().getHours();
    const greet = hour < 5 ? "Gute Nacht" : hour < 11 ? "Guten Morgen" : hour < 17 ? "Hallo" : "Guten Abend";
    const saved = !!Store.entries[state.date];
    main.innerHTML = `
    <div class="head">
      <p class="kicker">${greet}${P().name ? ", " + esc(P().name) : ""}</p>
      <h1>Wie ist dein <em>Innenwetter</em>${isToday ? " heute" : ""}?</h1>
      <div class="daynav">
        <button type="button" class="icon-btn" data-act="day" data-v="-1" aria-label="Vorheriger Tag">‹</button>
        <label class="datepick"><span>${isToday ? "Heute, " : ""}${D.long(state.date)}</span>
          <input type="date" id="datum" value="${state.date}" max="${today}" aria-label="Datum wählen"></label>
        <button type="button" class="icon-btn" data-act="day" data-v="1" aria-label="Nächster Tag" ${isToday ? "disabled" : ""}>›</button>
      </div>
    </div>
    <div class="columns">
      <form id="entry" class="card">
        <fieldset class="moods">
          <legend class="sr">Stimmung</legend>
          ${C.moods.map(m => `<button type="button" class="mood" data-act="mood" data-v="${m.v}" aria-pressed="${d.mood === m.v}">${Charts.drop(m.v)}<span>${m.label}</span></button>`).join("")}
        </fieldset>
        <p class="hint">Nur die Stimmung ist nötig. Alles andere ist freiwillig.</p>

        <fieldset><legend>Was fühlst du?</legend><div class="chips">${chips("feelings", C.feelings, d.feelings)}</div></fieldset>

        <div class="scales">
          ${scale("energy", "Energie", "leer", "voll", d.energy)}
          ${scale("stress", "Anspannung", "ruhig", "sehr hoch", d.stress)}
          <div class="field">
            <div class="field-head"><span>Schlaf letzte Nacht</span><small>in Stunden</small></div>
            <div class="stepper">
              <button type="button" class="icon-btn" data-act="sleep" data-v="-0.5" aria-label="Weniger Schlaf">−</button>
              <output id="sleep-out">${sleepText(d.sleep)}</output>
              <button type="button" class="icon-btn" data-act="sleep" data-v="0.5" aria-label="Mehr Schlaf">+</button>
            </div>
          </div>
        </div>

        <fieldset><legend>Was hat gutgetan?</legend><div class="chips">${chips("helped", C.helpers, d.helped)}</div></fieldset>

        <label class="field" for="note"><span class="field-head"><span>Tagebuch</span></span>
          <textarea id="note" rows="5" maxlength="3000" placeholder="Was war heute los? Ein Satz reicht.">${esc(d.note)}</textarea></label>

        <div class="savebar">
          <button type="submit" class="btn primary" id="save" ${Store.ready && d.mood ? "" : "disabled"}>${!Store.ready ? "Speicher lädt …" : saved ? "Änderungen speichern" : "Tag speichern"}</button>
          ${saved ? `<button type="button" class="btn quiet" data-act="delete-day">Eintrag löschen</button>` : ""}
        </div>
      </form>

      <div class="side">
        <div id="after">${afterCard(d)}</div>
        <section class="card">
          <h2>Die letzten 14 Tage</h2>
          <div class="strip">${strip()}</div>
          <a class="more" href="#verlauf">Ganzen Verlauf ansehen</a>
        </section>
        ${tipCard()}
      </div>
    </div>`;
  }

  function strip() {
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const date = D.add(D.today(), -i), e = Store.entries[date];
      out.push(`<button type="button" class="day${date === state.date ? " is-current" : ""}" data-act="open-day" data-date="${date}" aria-label="${D.long(date)}: ${e ? moodLabel(e.mood) : "kein Eintrag"}">${Charts.drop(e && e.mood)}<small>${D.parse(date).getDate()}</small></button>`);
    }
    return out.join("");
  }

  function afterCard(d) {
    if (d.mood === 1) return `<section class="card support">
      <h2>Ein sehr schwerer Tag</h2>
      <p>Du musst das nicht allein tragen. Bei <strong>143</strong> (Dargebotene Hand) hört dir jederzeit jemand zu. Bist du in Gefahr, ruf <strong>144</strong>.</p>
      <div class="row"><button type="button" class="btn danger" data-act="help">Hilfe anzeigen</button><a class="btn quiet" href="#uebung-atmen">Ruhig atmen</a></div>
    </section>`;
    if (state.justSaved) return `<section class="card saved"><h2><svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M7.5 12.5l3 3 6-6.500"/></svg>Gespeichert</h2><p>Gut, dass du hingeschaut hast.</p></section>`;
    return "";
  }

  function tipCard() {
    const mine = myGuides();
    if (!mine.length) return `<section class="card">
      <h2>Lerne deine Diagnose kennen</h2>
      <p>Wähle aus, womit du lebst. Dann zeigt dir Innenwetter passende Tipps und Übungen.</p>
      <a class="btn" href="#wissen">Diagnosen wählen</a></section>`;
    const all = mine.flatMap(g => g.hilft.map(h => ({ g, h })));
    const t = all[Math.abs(D.diff("2026-01-01", D.today())) % all.length];
    return `<section class="card">
      <p class="kicker">Tipp für heute · ${esc(t.g.name)}</p>
      <h2>${t.h[0]}</h2><p>${t.h[1]}</p>
      <a class="more" href="#wissen-${t.g.id}">Ganzen Ratgeber lesen</a></section>`;
  }

  /* ---------- Verlauf ---------- */
  function makeDemo() {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const out = {};
    for (let i = 240; i >= 0; i--) {
      if (rnd() < 0.18) continue;
      const date = D.add(D.today(), -i);
      const helped = C.helpers.map(h => h[0]).filter(() => rnd() < 0.2);
      const sleep = Math.round((5 + rnd() * 4) * 2) / 2;
      let mood = 3 + Math.sin((240 - i) / 23) * 0.8 + (rnd() - 0.5) * 1.8 + (helped.includes("draussen") ? 0.6 : 0) + (sleep >= 7 ? 0.3 : -0.3);
      mood = Math.max(1, Math.min(5, Math.round(mood)));
      const pool = mood >= 4 ? ["ruhig", "froh", "dankbar", "stolz"] : mood <= 2 ? ["traurig", "muede", "angespannt", "ueberfordert", "leer"] : ["muede", "ruhig", "unruhig"];
      out[date] = { date, mood, energy: Math.max(1, Math.min(5, mood + Math.round(rnd() * 2 - 1))), stress: Math.max(1, Math.min(5, 6 - mood + Math.round(rnd() * 2 - 1))), sleep, feelings: pool.filter(() => rnd() < 0.45), helped, note: "" };
    }
    return out;
  }
  const data = () => state.demo || Store.entries;

  function viewVerlauf() {
    const entries = data(), today = D.today();
    const head = `<div class="head"><p class="kicker">Statistik</p><h1>Dein <em>Verlauf</em></h1></div>`;
    if (!Object.keys(entries).length) {
      main.innerHTML = head + `<section class="card empty">
        <div class="empty-drops">${[2, 3, 3, 4, 5].map(v => Charts.drop(v)).join("")}</div>
        <h2>${Store.ready ? "Noch keine Einträge" : "Einträge werden geladen …"}</h2>
        <p>Sobald du Tage einträgst, siehst du hier Kurven, Monatswerte und was dir guttut.</p>
        <div class="row"><a class="btn primary" href="#heute">Ersten Tag eintragen</a><button type="button" class="btn" data-act="demo">Beispiel ansehen</button></div>
      </section>`;
      return;
    }
    const n = state.range, from = D.add(today, -(n - 1));
    const list = Stats.between(entries, from, today);
    const before = Stats.between(entries, D.add(from, -n), D.add(from, -1));
    const avg = Stats.avg(list, "mood"), pAvg = Stats.avg(before, "mood");
    let trend = "Noch kein Vergleich";
    if (avg !== null && before.length >= 3) {
      const diff = avg - pAvg;
      trend = Math.abs(diff) < 0.15 ? "etwa wie davor" : (diff > 0 ? "▲ " : "▼ ") + f1(Math.abs(diff)) + (diff > 0 ? " besser" : " tiefer") + " als davor";
    }
    if (!state.cal) state.cal = { y: D.parse(today).getFullYear(), m: D.parse(today).getMonth() };

    const feelings = Stats.feelings(list);
    const maxF = feelings.length ? feelings[0][1] : 1;
    const helpers = Stats.helpers(list, C.helpers.map(h => h[0]));
    const maxH = Math.max(0.5, ...helpers.map(h => Math.abs(h.diff)));
    const sleep = Stats.sleep(list);

    main.innerHTML = head + `
    ${state.demo ? `<div class="notice demo"><span><strong>Beispieldaten.</strong> Nichts davon gehört dir oder wird gespeichert.</span><button type="button" class="btn small" data-act="demo-off">Beispiel beenden</button></div>` : ""}
    ${checkCard(entries)}
    <div class="seg range" role="group" aria-label="Zeitraum">
      ${[[30, "30 Tage"], [90, "3 Monate"], [365, "12 Monate"]].map(([v, t]) => `<button type="button" data-act="range" data-v="${v}" aria-pressed="${n === v}">${t}</button>`).join("")}
    </div>
    <div class="tiles">
      <div class="tile"><span>Ø Stimmung</span><strong>${f1(avg)}<i>/5</i></strong><small>${trend}</small></div>
      <div class="tile"><span>Einträge</span><strong>${list.length}</strong><small>von ${n} Tagen</small></div>
      <div class="tile"><span>Ø Schlaf</span><strong>${f1(Stats.avg(list, "sleep"))}<i> h</i></strong><small>pro Nacht</small></div>
      <div class="tile"><span>Ø Anspannung</span><strong>${f1(Stats.avg(list, "stress"))}<i>/5</i></strong><small>5 ist sehr hoch</small></div>
    </div>

    <section class="card">
      <div class="card-head"><h2>Stimmung Tag für Tag</h2><button type="button" class="btn small" data-act="table" aria-pressed="${state.table}">${state.table ? "Als Kurve" : "Als Tabelle"}</button></div>
      ${state.table ? `<div class="table-wrap"><table><thead><tr><th>Datum</th><th>Stimmung</th><th>Schlaf</th><th>Anspannung</th></tr></thead><tbody>
        ${list.slice().reverse().map(e => `<tr><td>${D.short(e.date)}</td><td>${e.mood} · ${moodLabel(e.mood)}</td><td>${sleepText(e.sleep)}</td><td>${e.stress || "–"}</td></tr>`).join("")}
      </tbody></table></div>`
      : `<div class="legend"><span><i class="k-dot"></i>einzelner Tag</span><span><i class="k-line"></i>Schnitt der letzten 7 Tage</span></div><div class="chart" id="c-line" data-from="${from}"></div>`}
    </section>

    <section class="card">
      <h2>Monate im Vergleich</h2>
      <p class="hint">Durchschnitt pro Monat, 1 bis 5.</p>
      <div class="chart" id="c-months"></div>
    </section>

    <div class="pair">
      <section class="card">${calendar(entries)}</section>
      <section class="card">
        <h2>Häufige Gefühle</h2>
        ${feelings.length ? `<ul class="bars">${feelings.map(([id, c]) => `<li><span>${label(C.feelings, id)}</span><div class="track"><div class="fill" style="width:${c / maxF * 100}%"></div></div><b>${c}×</b></li>`).join("")}</ul>`
        : `<p>Noch keine Gefühle in diesem Zeitraum erfasst.</p>`}
      </section>
    </div>

    <div class="pair">
      <section class="card">
        <h2>Was dir guttut</h2>
        <p class="hint">Stimmung an Tagen mit dieser Sache, verglichen mit den anderen Tagen. Ein Zusammenhang ist noch keine Ursache.</p>
        ${helpers.length ? `<ul class="diverge">${helpers.map(h => `<li><span>${label(C.helpers, h.id)}<small>an ${nTage(h.n)}</small></span><div class="axis"><div class="${h.diff >= 0 ? "pos" : "neg"}" style="width:${Math.abs(h.diff) / maxH * 50}%"></div></div><b>${h.diff >= 0 ? "+" : "−"}${f1(Math.abs(h.diff))}</b></li>`).join("")}</ul>`
        : `<p>Dafür braucht es mindestens 3 Tage mit und 3 ohne dieselbe Sache.</p>`}
      </section>
      <section class="card">
        <h2>Schlaf und Stimmung</h2>
        ${sleep.some(s => s.n) ? `<ul class="bars">${sleep.map(s => `<li><span>${s.label}<small>${s.n === 1 ? "1 Tag" : s.n + " Tage"}</small></span><div class="track"><div class="fill" style="width:${s.avg === null ? 0 : s.avg / 5 * 100}%"></div></div><b>${f1(s.avg)}</b></li>`).join("")}</ul>`
        : `<p>Trag ein, wie lange du geschlafen hast, dann siehst du hier den Vergleich.</p>`}
      </section>
    </div>

    ${state.demo ? "" : `<section class="card">
      <h2>Für dich und deine Therapie</h2>
      <p>Lade eine Übersicht des gewählten Zeitraums herunter und nimm sie zum Termin mit. Sie enthält auch deine Notizen.</p>
      <div class="row"><button type="button" class="btn" data-act="report">Bericht herunterladen</button><button type="button" class="btn" data-act="csv">Als Tabelle (CSV)</button></div>
    </section>`}`;
    drawCharts();
  }

  /* ---------- Befinden-Check ---------- */
  const CHECK = {
    ok: ["Keine Warnzeichen in deinen Einträgen", "Nach deinen Angaben sehen die letzten zwei Wochen stabil aus."],
    watch: ["Ein paar Dinge zum Beobachten", "Das muss nichts Schlimmes sein. Schau in den nächsten Tagen bewusst hin und sprich beim nächsten Termin darüber."],
    talk: ["Sprich mit einer Fachperson", "Deine Einträge zeigen Muster, die eine Abklärung wert sind. Das ist keine Diagnose."],
    few: ["Noch zu wenig Einträge", "Ab 7 Einträgen in 14 Tagen bekommst du eine Einschätzung."]
  };
  const TREND = { up: "eher besser als", same: "etwa gleich wie", down: "eher tiefer als" };

  function checkCard(entries) {
    const r = Insights.assess(entries, D.today());
    const [title, text] = CHECK[r.level];
    const bipolar = !state.demo && P().diagnoses.includes("bipolar") && r.signals.some(s => s.id === "high" || s.id === "somehigh");
    return `<section class="card check check-${r.level}" id="check">
      <p class="kicker">Befinden-Check · letzte 14 Tage${state.demo ? " · Beispiel" : ""}</p>
      <h2><i aria-hidden="true">${r.level === "ok" ? "✓" : r.level === "few" ? "…" : "!"}</i>${title}</h2>
      <p>${text}</p>
      ${r.level === "few" ? `<p class="hint">Bisher ${r.n} von 7.</p>` : ""}
      ${r.signals.length ? `<ul class="signals">${r.signals.map(s => `<li><strong>${s.title}</strong><span>${s.text}</span></li>`).join("")}</ul>` : ""}
      ${bipolar ? `<p><strong>Bei einer bipolaren Störung kann das ein Frühwarnzeichen sein.</strong> Melde dich bald bei deiner Behandlung.</p>` : ""}
      ${r.level === "ok" ? `<p>${r.good} von ${r.n} Tagen waren okay oder besser.</p>` : ""}
      ${r.level === "talk" ? `<p><strong>Nächster Schritt:</strong> Vereinbare einen Termin bei deiner Hausärztin, deinem Hausarzt oder einer Psychotherapie. Bist du schon in Behandlung, melde dich dort. Den Bericht weiter unten kannst du mitnehmen.</p>
        <div class="row"><button type="button" class="btn danger" data-act="help">Hilfe jetzt</button><a class="btn" href="#krisenplan">Mein Krisenplan</a></div>` : ""}
      ${r.trend ? `<p>Trend: <strong>${TREND[r.trend]}</strong> in den zwei Wochen davor.</p>` : ""}
      <h3>Woche für Woche</h3>
      <ol class="weeks">${r.weeks.map(w => `<li class="${w.flag ? "flag" : ""}" aria-label="${D.short(w.from)} bis ${D.short(w.to)}: ${w.n ? "Durchschnitt " + f1(w.avg) : "keine Einträge"}${w.flag ? ", auffällig" : ""}">${Charts.drop(w.n ? Math.round(w.avg) : null)}<small aria-hidden="true">${D.parse(w.from).getDate()}.${D.parse(w.from).getMonth() + 1}.</small></li>`).join("")}</ol>
      <p class="hint">Je voller der Kreis, desto besser die Woche. Ein roter Ring heisst: auffällig viele schwere Tage.</p>
      <details${state.rulesOpen ? " open" : ""}><summary>So wird geprüft</summary><ul>
        <li>Schwere Tage: mindestens 5 und mehr als die Hälfte in 14 Tagen, oder 3 sehr schwere Tage in einer Woche.</li>
        <li>Gute Stimmung und viel Energie bei höchstens 5 Stunden Schlaf, an 4 Tagen einer Woche.</li>
        <li>Zum Beobachten: viel oder wenig Schlaf, hohe Anspannung, starke Schwankungen, deutlicher Abfall. Drei davon zusammen zählen wie ein starkes Zeichen.</li>
        <li>Die Regeln sind einfache Faustregeln und nicht klinisch geprüft.</li>
      </ul></details>
      <p class="hint">Die App sieht nur, was du einträgst. Geht es dir schlecht, hol dir Hilfe, auch wenn hier nichts angezeigt wird.</p>
    </section>`;
  }

  function calendar(entries) {
    const { y, m } = state.cal, today = D.today();
    const first = new Date(y, m, 1, 12), days = new Date(y, m + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    let cells = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map(w => `<span class="wd">${w}</span>`).join("") + "<span></span>".repeat(offset);
    for (let i = 1; i <= days; i++) {
      const date = D.iso(new Date(y, m, i, 12)), e = entries[date];
      cells += `<button type="button" class="day${date === today ? " is-today" : ""}" data-act="open-day" data-date="${date}" ${date > today || state.demo ? "disabled" : ""} aria-label="${D.long(date)}: ${e ? moodLabel(e.mood) : "kein Eintrag"}">${Charts.drop(e && e.mood)}<small>${i}</small></button>`;
    }
    const future = y > D.parse(today).getFullYear() || (y === D.parse(today).getFullYear() && m >= D.parse(today).getMonth());
    return `<div class="card-head"><h2>${D.month(y, m)}</h2><div>
      <button type="button" class="icon-btn" data-act="cal" data-v="-1" aria-label="Monat zurück">‹</button>
      <button type="button" class="icon-btn" data-act="cal" data-v="1" aria-label="Monat vor" ${future ? "disabled" : ""}>›</button></div></div>
      <div class="cal">${cells}</div>
      <p class="hint">Je voller der Kreis, desto besser der Tag.</p>`;
  }

  function drawCharts() {
    const line = $("#c-line"), months = $("#c-months");
    if (line) {
      const from = line.dataset.from, to = D.today();
      const res = Charts.line(Math.max(260, line.clientWidth), from, to, Stats.between(data(), from, to));
      line.innerHTML = res.svg + `<div class="tip" hidden></div>`;
      const svg = $("svg", line), tip = $(".tip", line), cross = $(".cross", line), focus = $(".focus", line);
      const show = ev => {
        if (!res.points.length) return;
        const px = ev.clientX - svg.getBoundingClientRect().left;
        const p = res.points.reduce((a, b) => Math.abs(b.x - px) < Math.abs(a.x - px) ? b : a);
        cross.setAttribute("x1", p.x); cross.setAttribute("x2", p.x); cross.setAttribute("visibility", "visible");
        focus.setAttribute("cx", p.x); focus.setAttribute("cy", p.y); focus.setAttribute("visibility", "visible");
        tip.innerHTML = `<b>${D.short(p.date)}</b><br>${moodLabel(p.mood)} (${p.mood})<br>7-Tage-Schnitt ${f1(p.avg)}`;
        placeTip(tip, line, p.x, p.y);
      };
      svg.addEventListener("pointermove", show);
      svg.addEventListener("pointerdown", show);
      svg.addEventListener("pointerleave", () => { tip.hidden = true; cross.setAttribute("visibility", "hidden"); focus.setAttribute("visibility", "hidden"); });
    }
    if (months) {
      months.innerHTML = Charts.monthBars(Math.max(260, months.clientWidth), Stats.months(data(), D.today(), 12)) + `<div class="tip" hidden></div>`;
      const tip = $(".tip", months);
      $$(".hit", months).forEach(r => {
        const show = () => { tip.textContent = r.dataset.tip; placeTip(tip, months, +r.getAttribute("x") + +r.getAttribute("width") / 2, 30); };
        ["pointerenter", "pointerdown", "focus"].forEach(t => r.addEventListener(t, show));
        ["pointerleave", "blur"].forEach(t => r.addEventListener(t, () => tip.hidden = true));
      });
    }
  }
  function placeTip(tip, box, x, y) {
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(box.clientWidth - w, x - w / 2)) + "px";
    tip.style.top = Math.max(0, y - tip.offsetHeight - 12) + "px";
  }

  /* ---------- Wissen ---------- */
  function guideCard(g) {
    const mine = P().diagnoses.includes(g.id);
    return `<a class="guide-card" href="#wissen-${g.id}">${mine ? `<span class="badge">Meine</span>` : ""}<h3>${g.name}</h3><p>${g.kurz}</p></a>`;
  }
  function viewWissen() {
    const mine = myGuides(), custom = P().custom, others = C.diagnoses.filter(d => !P().diagnoses.includes(d.id));
    main.innerHTML = `
    <div class="head"><p class="kicker">Ratgeber</p><h1>Verstehen und <em>damit umgehen</em></h1>
      <p class="lead">Öffne eine Diagnose und füge sie zu deinen hinzu. Die Ratgeber ersetzen keine Behandlung.</p></div>
    <a class="plan-link card" href="#krisenplan"><div><h2>Mein Krisenplan</h2><p>Warnzeichen, was hilft, wen ich anrufe. Am besten an einem ruhigen Tag ausfüllen.</p></div><span aria-hidden="true">›</span></a>
    ${mine.length || custom.length ? `<h2 class="section">Meine Diagnosen</h2><div class="guides">
      ${mine.map(guideCard).join("")}
      ${custom.map(c => `<a class="guide-card" href="#wissen-eigene-${c.id}"><span class="badge">Meine</span><h3>${esc(c.name)}</h3><p>Deine eigenen Notizen</p></a>`).join("")}
    </div>` : ""}
    <h2 class="section">${mine.length ? "Weitere" : "Alle"} Diagnosen</h2>
    <div class="guides">${others.map(guideCard).join("")}</div>
    <form id="custom-add" class="card">
      <h2>Deine Diagnose fehlt?</h2>
      <label for="custom-name">Name der Diagnose</label>
      <div class="row"><input id="custom-name" maxlength="80" value="${esc(state.forms["custom-name"] || "")}" placeholder="z. B. Tic-Störung"><button type="submit" class="btn">Hinzufügen</button></div>
    </form>`;
  }

  function viewGuide(id) {
    const g = C.diagnoses.find(d => d.id === id);
    if (!g) return viewWissen();
    const mine = P().diagnoses.includes(g.id);
    main.innerHTML = `
    <a class="back" href="#wissen">‹ Alle Diagnosen</a>
    <div class="head"><h1>${g.name}</h1><p class="lead">${g.was}</p>
      <button type="button" class="btn ${mine ? "" : "primary"}" data-act="toggle-diag" data-id="${g.id}" aria-pressed="${mine}">${mine ? "✓ Gehört zu meinen Diagnosen" : "Zu meinen Diagnosen hinzufügen"}</button></div>
    <section class="card">
      <h2>Was im Alltag helfen kann</h2>
      <ul class="tips">${g.hilft.map(h => `<li><h3>${h[0]}</h3><p>${h[1]}</p></li>`).join("")}</ul>
    </section>
    <h2 class="section">Übungen dazu</h2>
    <div class="guides">${g.ueben.map(x => exerciseCard(C.exercises.find(e => e.id === x))).join("")}</div>
    <section class="card warn">
      <h2>Wann du dir Hilfe holen solltest</h2>
      <ul>${g.warn.map(w => `<li>${w}</li>`).join("")}</ul>
      <button type="button" class="btn danger" data-act="help">Hilfe anzeigen</button>
    </section>
    ${g.link ? `<p class="source">Mehr lesen: <a href="${g.link.url}" target="_blank" rel="noopener">${g.link.label}</a></p>` : ""}
    <p class="source">Diese Tipps sind allgemein. Sprich mit deiner Ärztin, deinem Arzt oder deiner Therapie darüber, was zu dir passt.</p>`;
  }

  function viewCustom(id) {
    const c = P().custom.find(x => x.id === id);
    if (!c) return viewWissen();
    const key = "custom-" + id;
    main.innerHTML = `
    <a class="back" href="#wissen">‹ Alle Diagnosen</a>
    <div class="head"><h1>${esc(c.name)}</h1><p class="lead">Halte hier fest, was du in Therapie oder aus eigener Erfahrung gelernt hast.</p></div>
    <form id="custom-save" class="card" data-id="${id}">
      <label for="${key}">Was mir hilft</label>
      <textarea id="${key}" rows="9" maxlength="4000">${esc(state.forms[key] ?? c.notes)}</textarea>
      <div class="row"><button type="submit" class="btn primary">Speichern</button><button type="button" class="btn quiet" data-act="custom-delete" data-id="${id}">Diagnose entfernen</button></div>
    </form>
    <p class="source">Gute Fragen für den nächsten Termin: Was bedeutet diese Diagnose für mich? Woran merke ich, dass es schlechter wird? Was kann ich selbst tun?</p>`;
  }

  const PLAN = [["zeichen", "Meine Warnzeichen", "Woran merke ich, dass es kippt?"], ["hilft", "Was mir dann hilft", "Kleine Dinge, die ich selbst tun kann"], ["personen", "Wen ich anrufen kann", "Name und Nummer"], ["profis", "Meine Fachpersonen", "Therapie, Hausarzt, Klinik mit Nummer"]];
  function viewPlan() {
    main.innerHTML = `
    <a class="back" href="#wissen">‹ Zurück</a>
    <div class="head"><h1>Mein <em>Krisenplan</em></h1><p class="lead">Er erscheint, wenn du oben auf «Hilfe» tippst. Du kannst ihn auch gemeinsam mit deiner Therapie ausfüllen.</p></div>
    <form id="plan" class="card">
      ${PLAN.map(([k, t, ph]) => `<label for="plan-${k}">${t}</label><textarea id="plan-${k}" rows="3" maxlength="1500" placeholder="${ph}">${esc(state.forms["plan-" + k] ?? P().plan[k])}</textarea>`).join("")}
      <button type="submit" class="btn primary">Krisenplan speichern</button>
    </form>`;
  }

  /* ---------- Übungen ---------- */
  function exerciseCard(e, rec) {
    return `<a class="guide-card" href="#uebung-${e.id}">${rec ? `<span class="badge">Passt zu dir</span>` : ""}<h3>${e.name}</h3><p>${e.text}</p><small>${e.dauer}</small></a>`;
  }
  function viewUebungen() {
    const rec = new Set(myGuides().flatMap(g => g.ueben));
    const sorted = C.exercises.slice().sort((a, b) => rec.has(b.id) - rec.has(a.id));
    main.innerHTML = `<div class="head"><p class="kicker">Für den Moment</p><h1>Kleine <em>Übungen</em></h1></div>
      <div class="guides">${sorted.map(e => exerciseCard(e, rec.has(e.id))).join("")}</div>`;
  }

  const GROUND = [["5", "Dinge, die du siehst", "Schau dich langsam um und benenne sie."], ["4", "Dinge, die du spürst", "Deine Füsse am Boden, den Stoff deiner Kleider."], ["3", "Dinge, die du hörst", "Auch leise Geräusche zählen."], ["2", "Dinge, die du riechst", "Oder zwei Gerüche, die du magst."], ["1", "Ding, das du schmeckst", "Oder ein Schluck Wasser."]];

  function viewUebung(id) {
    const e = C.exercises.find(x => x.id === id);
    if (!e) return viewUebungen();
    const head = `<a class="back" href="#uebungen">‹ Alle Übungen</a><div class="head"><h1>${e.name}</h1><p class="lead">${e.text}</p></div>`;
    let body = "";
    if (id === "atmen") body = `<section class="card stage">
      <div class="breath" id="breath"><div class="breath-core"></div></div>
      <p class="big" id="breath-text" aria-live="polite">Bereit?</p>
      <p class="hint" id="breath-left">Wenn dir schwindlig wird, atme einfach normal weiter.</p>
      <div class="row">${[1, 3, 5].map(m => `<button type="button" class="btn" data-act="breathe" data-v="${m}">${m} Min</button>`).join("")}<button type="button" class="btn quiet" data-act="breathe-stop">Stopp</button></div>
    </section>`;
    if (id === "erden") {
      const g = GROUND[state.ground];
      body = g ? `<section class="card stage"><p class="huge">${g[0]}</p><p class="big">${g[1]}</p><p>${g[2]}</p><button type="button" class="btn primary" data-act="ground">Weiter</button><p class="hint">Schritt ${state.ground + 1} von 5</p></section>`
        : `<section class="card stage"><p class="big">Du bist hier.</p><p>Nimm dir noch einen ruhigen Atemzug.</p><button type="button" class="btn" data-act="ground-reset">Nochmals</button></section>`;
    }
    if (id === "schritt") body = `<section class="card stage"><p class="big" id="step-text">${C.steps[state.step % C.steps.length]}</p><p>Nur diese eine Sache.</p><div class="row"><button type="button" class="btn primary" data-act="step-done">Erledigt</button><button type="button" class="btn" data-act="step-next">Anderer Vorschlag</button></div></section>`;
    if (id === "gedanken") {
      const f = [["g1", "Was ist passiert?"], ["g2", "Welcher Gedanke kam?"], ["g3", "Was spricht dafür, was dagegen?"], ["g4", "Wie würde ich es einer Freundin oder einem Freund sagen?"]];
      body = `<form id="thought" class="card">${f.map(([k, t]) => `<label for="${k}">${t}</label><textarea id="${k}" rows="2" maxlength="600">${esc(state.forms[k] || "")}</textarea>`).join("")}<button type="submit" class="btn primary">In mein Tagebuch übernehmen</button><p class="hint">Der Text landet in der Notiz von heute. Speichere dort den Tag.</p></form>`;
    }
    if (id === "sorgen") body = `<section class="card">
      <form id="worry" class="row"><input id="worry-text" maxlength="300" aria-label="Sorge" placeholder="Was beschäftigt dich?" value="${esc(state.forms["worry-text"] || "")}"><button type="submit" class="btn primary">Parken</button></form>
      <ul class="worries">${P().worries.map((w, i) => `<li><span>${esc(w.t)}<small>${w.d ? D.short(w.d) : ""}</small></span><button type="button" class="btn small" data-act="worry-done" data-i="${i}">Loslassen</button></li>`).join("") || `<li class="none">Dein Parkplatz ist leer.</li>`}</ul>
      <p class="hint">In deiner Sorgenzeit fragst du bei jeder: Kann ich etwas tun? Wenn ja, was ist der erste Schritt?</p></section>`;
    if (id === "reizpause" || id === "fokus") {
      const focus = id === "fokus";
      body = `<section class="card stage">
        ${focus ? `<input id="task" maxlength="120" aria-label="Deine Aufgabe" placeholder="Woran arbeitest du?" value="${esc(state.forms.task || "")}">` : `<ul class="checks">${["Licht dimmen", "Kopfhörer auf oder Fenster zu", "Handy weglegen", "Bequem sitzen oder liegen"].map((t, i) => `<li><label><input type="checkbox" id="pause-${i}"> ${t}</label></li>`).join("")}</ul>`}
        <p class="huge" id="clock">${focus ? "15:00" : "05:00"}</p>
        <div class="row">${(focus ? [[15, "15 Min Fokus"], [5, "5 Min Pause"]] : [[5, "5 Min"], [10, "10 Min"]]).map(([m, t]) => `<button type="button" class="btn" data-act="timer" data-v="${m}">${t}</button>`).join("")}<button type="button" class="btn quiet" data-act="timer-stop">Stopp</button></div>
        <p class="hint" id="timer-note" aria-live="polite"></p></section>`;
    }
    main.innerHTML = head + body;
  }

  function breathe(minutes) {
    stopTimers();
    const end = Date.now() + minutes * 60000, ring = $("#breath"), text = $("#breath-text"), left = $("#breath-left");
    const phase = inhale => {
      if (Date.now() >= end) { ring.classList.remove("in"); ring.style.setProperty("--t", "2s"); text.textContent = "Fertig. Gut gemacht."; left.textContent = ""; stopTimers(); return; }
      ring.style.setProperty("--t", inhale ? "4s" : "6s");
      ring.classList.toggle("in", inhale);
      text.textContent = inhale ? "Einatmen" : "Ausatmen";
      const rest = Math.ceil((end - Date.now()) / 1000);
      left.textContent = `Noch etwa ${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, "0")}`;
      timers.add(setTimeout(() => phase(!inhale), inhale ? 4000 : 6000));
    };
    phase(true);
  }
  function timer(minutes) {
    stopTimers();
    const end = Date.now() + minutes * 60000, clock = $("#clock"), note = $("#timer-note");
    note.textContent = "Läuft.";
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000));
      clock.textContent = String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
      if (!s) { note.textContent = "Zeit ist um. Wie geht es dir jetzt?"; stopTimers(); }
    };
    tick();
    timers.add(setInterval(tick, 500));
  }

  /* ---------- Mehr ---------- */
  const storageText = () => ({
    cloud: "Deine Einträge liegen verschlüsselt in deinem Claude-Konto, in einem privaten Bereich dieser Seite. So hast du sie auf Handy und Computer.",
    local: "Deine Einträge liegen verschlüsselt und nur in diesem Browser auf diesem Gerät. Löschst du die Browserdaten, sind sie weg. Sichere sie ab und zu.",
    memory: "Dieser Browser kann nichts speichern. Deine Einträge gehen beim Schliessen verloren.",
    loading: "Der Speicher wird geladen."
  })[Store.mode];

  const LOCK_CHOICES = [5, 15, 30];
  const lockMinutes = () => LOCK_CHOICES.includes(ls.get("innenwetter.lock")) ? ls.get("innenwetter.lock") : 5;
  const secretField = (id, text, auto) => `<label for="${id}">${text}</label><input id="${id}" type="password" data-secret autocomplete="${auto}" maxlength="200">`;

  function viewMehr() {
    const theme = ls.get("innenwetter.theme") || "system";
    main.innerHTML = `
    <div class="head"><p class="kicker">Mehr</p><h1>Deine <em>Einstellungen</em></h1></div>
    <form id="name-form" class="card">
      <label for="name">Wie soll ich dich nennen?</label>
      <div class="row"><input id="name" maxlength="40" value="${esc(state.forms.name ?? P().name)}" placeholder="Vorname (freiwillig)"><button type="submit" class="btn">Speichern</button></div>
    </form>
    <section class="card">
      <h2>Darstellung</h2>
      <div class="seg" role="group" aria-label="Darstellung">${[["system", "Auto"], ["light", "Hell"], ["dark", "Dunkel"]].map(([v, t]) => `<button type="button" data-act="theme" data-v="${v}" aria-pressed="${theme === v}">${t}</button>`).join("")}</div>
    </section>
    <section class="card">
      <h2>Konto und Sicherheit</h2>
      <p>Angemeldet als <strong>${esc(Store.user)}</strong>.</p>
      <p class="hint">Automatisch abmelden, wenn du so lange nichts tust:</p>
      <div class="seg" role="group" aria-label="Automatisch abmelden nach">${LOCK_CHOICES.map(m => `<button type="button" data-act="lock-after" data-v="${m}" aria-pressed="${lockMinutes() === m}">${m} Min</button>`).join("")}</div>
      <div class="row"><button type="button" class="btn" data-act="lock">Abmelden</button></div>
    </section>
    <form id="pw-form" class="card" novalidate>
      <h2>Passwort ändern</h2>
      <input type="text" autocomplete="username" value="${esc(Store.user)}" hidden>
      ${secretField("pw-old", "Bisheriges Passwort", "current-password")}
      ${secretField("pw-new", "Neues Passwort (mindestens 10 Zeichen)", "new-password")}
      ${secretField("pw-new2", "Neues Passwort wiederholen", "new-password")}
      <button type="submit" class="btn">Passwort ändern</button>
    </form>
    <section class="card">
      <h2>Deine Daten</h2>
      <p>${storageText()}</p>
      <p class="hint">Die Sicherung ist mit deinem jetzigen Passwort verschlüsselt. Merk dir, welches es war.</p>
      <div class="row"><button type="button" class="btn" data-act="backup">Sicherung herunterladen</button>
        <label class="btn file">Sicherung einlesen<input type="file" id="import" accept=".json,application/json"></label></div>
      ${state.pendingImport ? `<form id="import-form" novalidate>
        ${secretField("import-pw", "Passwort dieser Sicherung", "off")}
        <div class="row"><button type="submit" class="btn primary">Einlesen</button><button type="button" class="btn quiet" data-act="import-cancel">Abbrechen</button></div>
      </form>` : ""}
    </section>
    <a class="plan-link card" href="#krisenplan"><div><h2>Mein Krisenplan</h2><p>Ansehen und bearbeiten</p></div><span aria-hidden="true">›</span></a>
    <section class="card">
      <h2>Aufs Handy holen</h2>
      <p>Öffne diese Seite im Browser deines Handys. iPhone: Teilen, dann «Zum Home-Bildschirm». Android: Menü, dann «Zum Startbildschirm hinzufügen».</p>
    </section>
    <section class="card">
      <h2>Konto löschen</h2>
      <p>Entfernt dein Konto mit allen Einträgen, Diagnosen und deinem Krisenplan.</p>
      <div id="wipe-area"><button type="button" class="btn danger-outline" data-act="wipe-ask">Konto und Daten löschen</button></div>
    </section>
    <p class="source">Innenwetter ist eine Begleitung. Es stellt keine Diagnosen und ersetzt keine Therapie oder ärztliche Behandlung.</p>`;
  }

  /* ---------- Dateien ---------- */
  let downloads = null;
  if (window.claude && window.claude.use) window.claude.use("downloads").then(d => downloads = d).catch(() => {});
  async function saveFile(filename, text, type) {
    try {
      if (downloads) { await downloads.save({ filename, data: text }); return; }
      if (window.claude) { toast("Herunterladen ist in dieser Ansicht nicht möglich. Öffne die Seite in einem Browser."); return; }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([text], { type }));
      a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    } catch (err) {
      if (!err || err.code !== "declined") toast("Die Datei konnte nicht gespeichert werden.");
    }
  }
  async function backup() {
    saveFile(`innenwetter-sicherung-${D.today()}.json`, await Store.exportBackup(), "application/json");
  }
  async function importBackup(text, password) {
    const n = await Store.importData(text, password);
    state.pendingImport = n === null ? text : null;
    render();
    if (n === null) $("#import-pw").focus();
    else toast(n === 1 ? "1 Eintrag eingelesen" : n + " Einträge eingelesen");
  }
  function csv() {
    const cell = v => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const rows = [["Datum", "Stimmung", "Energie", "Anspannung", "Schlaf", "Gefühle", "Gutgetan", "Notiz"]];
    Stats.between(Store.entries, D.add(D.today(), -(state.range - 1)), D.today()).forEach(e => rows.push([e.date, e.mood, e.energy, e.stress, e.sleep, e.feelings.map(f => label(C.feelings, f)).join(", "), e.helped.map(h => label(C.helpers, h)).join(", "), e.note]));
    saveFile(`innenwetter-${D.today()}.csv`, "\ufeff" + rows.map(r => r.map(cell).join(";")).join("\r\n"), "text/csv");
  }
  function report() {
    const from = D.add(D.today(), -(state.range - 1)), list = Stats.between(Store.entries, from, D.today());
    const rows = list.map(e => `<tr><td>${D.short(e.date)}</td><td>${e.mood} ${moodLabel(e.mood)}</td><td>${sleepText(e.sleep)}</td><td>${e.stress || "–"}</td><td>${esc(e.feelings.map(f => label(C.feelings, f)).join(", "))}</td><td>${esc(e.note)}</td></tr>`).join("");
    const diag = myGuides().map(g => g.name).concat(P().custom.map(c => c.name));
    const check = Insights.assess(Store.entries, D.today());
    const signs = check.signals.length ? `<p><b>Befinden-Check, letzte 14 Tage (automatisch, keine Diagnose):</b></p><ul>${check.signals.map(s => `<li>${esc(s.title)}: ${esc(s.text)}</li>`).join("")}</ul>` : "";
    saveFile(`innenwetter-bericht-${D.today()}.html`, `<!DOCTYPE html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Innenwetter Bericht</title>
<style>body{font:14px/1.5 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 16px;color:#111}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px 8px;text-align:left;vertical-align:top}td:last-child{white-space:pre-wrap}</style>
<h1>Innenwetter: Bericht</h1><p>${D.short(from)} bis ${D.short(D.today())}${P().name ? " · " + esc(P().name) : ""}</p>
${diag.length ? `<p><b>Diagnosen:</b> ${esc(diag.join(", "))}</p>` : ""}
<p><b>Einträge:</b> ${list.length} · <b>Ø Stimmung:</b> ${f1(Stats.avg(list, "mood"))} von 5 · <b>Ø Schlaf:</b> ${f1(Stats.avg(list, "sleep"))} h · <b>Ø Anspannung:</b> ${f1(Stats.avg(list, "stress"))} von 5</p>
${signs}
<table><tr><th>Datum</th><th>Stimmung</th><th>Schlaf</th><th>Anspannung</th><th>Gefühle</th><th>Notiz</th></tr>${rows}</table></html>`, "text/html");
  }

  /* ---------- Hilfe, Meldungen, Thema ---------- */
  const help = $("#help");
  function openHelp() {
    const plan = P().plan, filled = PLAN.filter(([k]) => plan[k].trim());
    $("#help-plan").innerHTML = Store.status !== "open" ? `<p>Melde dich an, um deinen Krisenplan zu sehen. Die Nummern oben gehen immer.</p>`
      : filled.length ? filled.map(([k, t]) => `<h3>${t}</h3><p class="pre">${esc(plan[k])}</p>`).join("") : `<p>Du hast noch keinen Krisenplan.</p>`;
    if (help.showModal) help.showModal(); else help.setAttribute("open", "");
  }
  const closeHelp = () => help.close ? help.close() : help.removeAttribute("open");
  let toastTimer;
  function toast(text) {
    const t = $("#toast");
    t.textContent = text; t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
  }
  const hostTheme = document.documentElement.getAttribute("data-theme");
  function applyTheme() {
    const t = ls.get("innenwetter.theme") || "system";
    if (t !== "system") document.documentElement.setAttribute("data-theme", t);
    else if (hostTheme) document.documentElement.setAttribute("data-theme", hostTheme);
    else document.documentElement.removeAttribute("data-theme");
  }

  /* ---------- Navigation ---------- */
  function render() {
    const r = route();
    if (r.startsWith("wissen-eigene-")) viewCustom(r.slice(14));
    else if (r.startsWith("wissen-")) viewGuide(r.slice(7));
    else if (r.startsWith("uebung-")) viewUebung(r.slice(7));
    else ({ heute: viewHeute, verlauf: viewVerlauf, wissen: viewWissen, uebungen: viewUebungen, krisenplan: viewPlan, mehr: viewMehr }[r] || viewHeute)();
    const section = r.startsWith("wissen") || r === "krisenplan" ? "wissen" : r.startsWith("uebung") ? "uebungen" : r;
    $$("[data-nav]").forEach(a => a.setAttribute("aria-current", a.dataset.nav === section ? "page" : "false"));
    banner();
  }
  function banner() {
    let text = "";
    if (Store.error) text = Store.error;
    else if (!Store.ready && Store.slow) text = "Der Speicher antwortet noch nicht. Deine Eingabe bleibt stehen, speichern geht in einem Moment.";
    else if (Store.ready && Store.mode === "local") text = "Verschlüsselt und nur auf diesem Gerät gespeichert.";
    else if (Store.ready && Store.mode === "memory") text = "Achtung: Hier kann nichts dauerhaft gespeichert werden.";
    const b = $("#banner");
    b.textContent = text; b.hidden = !text;
  }

  /* ---------- Bedienung ---------- */
  function changeDraft(fn) {
    const d = draft(state.date);
    fn(d);
    state.justSaved = false;
    keepDraft(d);
    const save = $("#save");
    if (save) save.disabled = !(Store.ready && d.mood);
    return d;
  }
  async function attempt(job, done) {
    try { await job(); if (done) toast(done); return true; }
    catch (err) { console.warn(err); toast(err && err.message && !err.code ? err.message : "Das hat nicht geklappt. Versuch es gleich nochmals."); return false; }
  }

  document.addEventListener("click", ev => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    if (act === "help") return openHelp();
    if (act === "help-close") return closeHelp();
    if (Store.status !== "open") return;
    if (act === "lock") Store.lock();
    else if (act === "lock-after") { ls.set("innenwetter.lock", +v); render(); }
    else if (act === "import-cancel") { state.pendingImport = null; render(); }
    else if (act === "mood") {
      const d = changeDraft(d => d.mood = +v);
      $$(".mood").forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
      $("#after").innerHTML = afterCard(d);
    } else if (act === "chip") {
      const { name, id } = el.dataset;
      const d = changeDraft(d => d[name] = d[name].includes(id) ? d[name].filter(x => x !== id) : d[name].concat(id));
      el.setAttribute("aria-pressed", d[name].includes(id));
    } else if (act === "scale") {
      const name = el.dataset.name;
      const d = changeDraft(d => d[name] = d[name] === +v ? null : +v);
      $$(`[data-act="scale"][data-name="${name}"]`).forEach(b => b.setAttribute("aria-pressed", d[name] === +b.dataset.v));
    } else if (act === "sleep") {
      const d = changeDraft(d => d.sleep = d.sleep === null ? 7 : Math.max(0, Math.min(16, d.sleep + +v)));
      $("#sleep-out").textContent = sleepText(d.sleep);
    } else if (act === "day") { state.date = D.add(state.date, +v); state.justSaved = false; render(); }
    else if (act === "open-day") {
      state.date = el.dataset.date; state.justSaved = false;
      if (route() === "heute") { render(); window.scrollTo({ top: 0 }); } else location.hash = "heute";
    } else if (act === "delete-day") {
      if (el.dataset.sure) attempt(async () => { await Store.deleteEntry(state.date); dropDraft(state.date); render(); }, "Eintrag gelöscht");
      else { el.dataset.sure = "1"; el.textContent = "Wirklich löschen?"; }
    } else if (act === "range") { state.range = +v; ls.set("innenwetter.range", state.range); render(); }
    else if (act === "table") { state.table = !state.table; render(); }
    else if (act === "cal") {
      const d = new Date(state.cal.y, state.cal.m + +v, 1, 12);
      state.cal = { y: d.getFullYear(), m: d.getMonth() }; render();
    } else if (act === "demo") { state.demo = makeDemo(); render(); }
    else if (act === "demo-off") { state.demo = null; render(); }
    else if (act === "report" || act === "csv") {
      if (el.dataset.sure) { act === "report" ? report() : csv(); render(); }
      else { el.dataset.sure = "1"; el.textContent = "Unverschlüsselt herunterladen?"; toast("Diese Datei kann jeder lesen, der sie öffnet."); }
    }
    else if (act === "backup") attempt(backup);
    else if (act === "toggle-diag") {
      const id = el.dataset.id, has = P().diagnoses.includes(id);
      attempt(() => Store.saveProfile({ diagnoses: has ? P().diagnoses.filter(x => x !== id) : P().diagnoses.concat(id) }), has ? "Entfernt" : "Hinzugefügt");
    } else if (act === "custom-delete") {
      if (!el.dataset.sure) { el.dataset.sure = "1"; el.textContent = "Wirklich entfernen?"; return; }
      attempt(async () => { await Store.saveProfile({ custom: P().custom.filter(c => c.id !== el.dataset.id) }); location.hash = "wissen"; }, "Entfernt");
    } else if (act === "breathe") breathe(+v);
    else if (act === "breathe-stop") { stopTimers(); render(); }
    else if (act === "ground") { state.ground++; render(); }
    else if (act === "ground-reset") { state.ground = 0; render(); }
    else if (act === "step-next") { state.step++; $("#step-text").textContent = C.steps[state.step % C.steps.length]; }
    else if (act === "step-done") { toast("Schön. Ein Schritt ist ein Schritt."); state.step++; $("#step-text").textContent = C.steps[state.step % C.steps.length]; }
    else if (act === "timer") timer(+v);
    else if (act === "timer-stop") { stopTimers(); render(); }
    else if (act === "worry-done") attempt(() => Store.saveProfile({ worries: P().worries.filter((w, i) => i !== +el.dataset.i) }).then(render), "Losgelassen");
    else if (act === "theme") { ls.set("innenwetter.theme", v); applyTheme(); render(); }
    else if (act === "wipe-ask") $("#wipe-area").innerHTML = `<p><strong>Wirklich alles löschen?</strong> Das lässt sich nicht rückgängig machen.</p><div class="row"><button type="button" class="btn danger" data-act="wipe">Ja, alles löschen</button><button type="button" class="btn" data-act="wipe-no">Abbrechen</button></div>`;
    else if (act === "wipe-no") render();
    else if (act === "wipe") attempt(() => Store.deleteAccount(), "Konto gelöscht");
  });

  help.addEventListener("click", ev => { if (ev.target === help || ev.target.closest("a")) closeHelp(); });

  // Aufgeklappte Regeln bleiben offen, wenn die Ansicht neu gezeichnet wird.
  document.addEventListener("toggle", ev => { if (ev.target.closest && ev.target.closest("#check")) state.rulesOpen = ev.target.open; }, true);

  document.addEventListener("input", ev => {
    const t = ev.target;
    if (Store.status !== "open" || t.hasAttribute("data-secret")) return; // Passwörter nie zwischenspeichern
    if (t.id === "note") changeDraft(d => d.note = t.value);
    else if (t.id && t.type !== "file" && t.type !== "date" && t.type !== "checkbox") state.forms[t.id] = t.value;
  });
  document.addEventListener("change", ev => {
    const t = ev.target;
    if (t.id === "datum" && t.value) { state.date = t.value > D.today() ? D.today() : t.value; state.justSaved = false; render(); }
    if (t.id === "import" && t.files[0]) {
      const file = t.files[0];
      t.value = "";
      if (file.size > 10e6) return toast("Die Datei ist zu gross für eine Sicherung.");
      file.text().then(text => attempt(() => importBackup(text)));
    }
  });

  document.addEventListener("submit", ev => {
    ev.preventDefault();
    if (Store.status !== "open") return;
    const f = ev.target, val = id => (($("#" + id, f) || {}).value || "").trim();
    const raw = id => ($("#" + id, f) || {}).value || "";
    if (f.id === "pw-form") {
      if (raw("pw-new") !== raw("pw-new2")) return toast("Die neuen Passwörter sind nicht gleich.");
      const btn = $("button[type=submit]", f); btn.disabled = true; btn.classList.add("busy");
      attempt(async () => { await Store.changePassword(raw("pw-old"), raw("pw-new")); f.reset(); }, "Passwort geändert")
        .then(() => { btn.disabled = false; btn.classList.remove("busy"); });
    } else if (f.id === "import-form") {
      attempt(() => importBackup(state.pendingImport, raw("import-pw")));
    } else if (f.id === "entry") {
      const d = draft(state.date);
      const btn = $("#save"); btn.disabled = true; btn.classList.add("busy"); btn.textContent = "Speichert …";
      attempt(async () => { await Store.saveEntry(d); dropDraft(d.date); state.justSaved = true; }, "Gespeichert").then(() => render());
    } else if (f.id === "custom-add") {
      const name = val("custom-name");
      if (!name) return toast("Gib zuerst einen Namen ein.");
      const id = Date.now().toString(36);
      attempt(async () => { await Store.saveProfile({ custom: P().custom.concat({ id, name, notes: "" }) }); delete state.forms["custom-name"]; location.hash = "wissen-eigene-" + id; }, "Hinzugefügt");
    } else if (f.id === "custom-save") {
      const id = f.dataset.id, notes = val("custom-" + id);
      attempt(async () => { await Store.saveProfile({ custom: P().custom.map(c => c.id === id ? Object.assign({}, c, { notes }) : c) }); delete state.forms["custom-" + id]; }, "Gespeichert");
    } else if (f.id === "plan") {
      const plan = {};
      PLAN.forEach(([k]) => plan[k] = val("plan-" + k));
      attempt(async () => { await Store.saveProfile({ plan }); PLAN.forEach(([k]) => delete state.forms["plan-" + k]); }, "Krisenplan gespeichert");
    } else if (f.id === "name-form") {
      const name = val("name");
      attempt(async () => { await Store.saveProfile({ name }); delete state.forms.name; }, "Gespeichert");
    } else if (f.id === "worry") {
      const t = val("worry-text");
      if (!t) return;
      attempt(async () => { await Store.saveProfile({ worries: P().worries.concat({ t, d: D.today() }) }); delete state.forms["worry-text"]; render(); $("#worry-text").focus(); }, "Geparkt");
    } else if (f.id === "thought") {
      const parts = [["g1", "Passiert"], ["g2", "Gedanke"], ["g3", "Dafür und dagegen"], ["g4", "Freundlicher Blick"]].map(([k, t]) => val(k) ? t + ": " + val(k) : "").filter(Boolean);
      if (!parts.length) return toast("Schreib zuerst etwas in ein Feld.");
      state.date = D.today();
      changeDraft(d => d.note = (d.note ? d.note + "\n\n" : "") + parts.join("\n"));
      ["g1", "g2", "g3", "g4"].forEach(k => delete state.forms[k]);
      location.hash = "heute";
      toast("In die Notiz übernommen. Jetzt noch speichern.");
    }
  });

  window.addEventListener("hashchange", () => {
    if (Store.status !== "open") return;
    stopTimers();
    state.ground = 0; state.justSaved = false;
    if (route() !== "verlauf") state.demo = null;
    if (help.open) closeHelp();
    render();
    window.scrollTo({ top: 0 });
  });

  let resizeTimer, lastWidth = window.innerWidth;
  window.addEventListener("resize", () => {
    if (window.innerWidth === lastWidth) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (Store.status === "open" && route() === "verlauf") drawCharts(); }, 150);
  });

  /* ---------- Sperren ---------- */
  Store.onLock = () => {
    stopTimers();
    closeHelp();
    document.body.classList.add("locked");
    main.innerHTML = ""; $("#help-plan").innerHTML = ""; $("#toast").textContent = "";
    state.drafts = {}; state.forms = {}; state.pendingImport = null;
  };
  let lastActive = Date.now();
  const idle = () => Date.now() - lastActive > lockMinutes() * 60000;
  function checkIdle() {
    if (Store.status !== "open") return;
    if (timers.size) lastActive = Date.now(); // eine laufende Übung zählt als Aktivität
    else if (idle()) Store.lock();
  }
  // Erst prüfen, dann zählen: so öffnet die erste Berührung nach einer langen Pause nichts.
  ["pointerdown", "keydown", "input", "wheel", "touchstart", "pointermove"].forEach(type => window.addEventListener(type, () => {
    checkIdle();
    lastActive = Date.now();
  }, { capture: true, passive: true }));
  setInterval(checkIdle, 5000);
  document.addEventListener("visibilitychange", checkIdle);
  window.addEventListener("pageshow", ev => { if (ev.persisted && Store.status === "open") Store.lock(); });

  // Neue Daten vom Speicher: Ansicht auffrischen, ohne Getipptes oder laufende Übungen zu stören.
  let wasOpen = false;
  Store.onChange(() => {
    if (Store.status !== "open") {
      document.body.classList.add("locked");
      Auth.render();
      if (wasOpen) { wasOpen = false; if (location.hash) location.hash = ""; } // beim nächsten Anmelden bei «Heute» beginnen
      return;
    }
    if (!wasOpen) {
      wasOpen = true;
      lastActive = Date.now();
      state.drafts = Store.drafts;
      Auth.close();
      document.body.classList.remove("locked");
      render();
      window.scrollTo({ top: 0 });
      return;
    }
    const d = state.drafts[state.date], stored = Store.entries[state.date];
    if (d && stored && !d.updated) {
      for (const k of Object.keys(stored)) if (d[k] === null || d[k] === "" || (Array.isArray(d[k]) && !d[k].length) || d[k] === undefined) d[k] = clone(stored[k]);
    }
    const a = document.activeElement;
    if ((a && main.contains(a) && a.matches("input:not([type=checkbox]):not([type=file]),textarea")) || route().startsWith("uebung-")) {
      banner();
      const save = $("#save");
      if (save && Store.ready && draft(state.date).mood) { save.disabled = false; save.textContent = Store.entries[state.date] ? "Änderungen speichern" : "Tag speichern"; }
      return;
    }
    render();
  });

  applyTheme();
  // Die öffentliche Seite nicht in fremden Seiten anzeigen (Schutz vor Klick-Fallen).
  if (window.top !== window.self && location.hostname.endsWith(".github.io")) { Store.status = "framed"; Auth.render(); }
  else Store.init();
})();
