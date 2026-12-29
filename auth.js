// Anmelden, Konto erstellen, Passwort vergessen.
(function () {
  const $ = (s, el) => (el || document).querySelector(s);
  const gate = $("#gate");
  let view = "", lastStatus = "", shown = "", busy = false;

  const lockIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2.5"/><path d="M8 11V8a4 4 0 018 0v3"/></svg>`;
  const top = `<div class="gate-top"><span class="brand"><i></i>Innenwetter</span><button type="button" class="help-btn" data-act="help">Hilfe</button></div>`;
  const secret = (id, label, auto) => `<label for="${id}">${label}</label>
    <div class="pw"><input id="${id}" type="password" data-secret autocomplete="${auto}" autocapitalize="none" spellcheck="false" maxlength="200" required>
    <button type="button" class="btn small" data-auth="peek" data-for="${id}" aria-pressed="false">Zeigen</button></div>`;
  const userField = id => `<label for="${id}">Benutzername</label><input id="${id}" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30" required>`;
  const error = `<p class="form-error" id="auth-error" role="alert" hidden></p>`;

  function page() {
    const s = Store.status, cloud = Store.mode === "cloud";
    if (s === "loading") return `<div class="spinner" aria-hidden="true"></div><p>${Store.error || (Store.slow ? "Der Speicher antwortet noch nicht. Einen Moment …" : "Einen Moment …")}</p>`;
    if (s === "unsupported") return `<h1>Nicht möglich</h1><p>Dieser Browser kann hier nicht verschlüsseln. Öffne die Seite über https in einem aktuellen Browser.</p>`;
    if (s === "framed") return `<h1>Bitte direkt öffnen</h1><p>Aus Sicherheitsgründen läuft Innenwetter nicht eingebettet in einer anderen Seite.</p>`;

    if (view === "forgot") return `
      <h1>Passwort <em>vergessen?</em></h1>
      <p>Niemand kann dein Passwort zurücksetzen, und ohne Passwort kann niemand deine Einträge lesen. Genau das schützt sie.</p>
      <p>Du kannst das Konto löschen und neu anfangen. Alle Einträge darin sind dann weg.</p>
      <form id="forgot-form" novalidate>
        ${userField("forgot-user")}
        <label for="forgot-word">Schreib LÖSCHEN zur Bestätigung</label><input id="forgot-word" autocomplete="off" required>
        ${error}
        <button type="submit" class="btn danger wide">Konto löschen</button>
        <button type="button" class="btn quiet wide" data-auth="view" data-view="login">Zurück</button>
      </form>`;

    const tabs = !cloud ? `<div class="seg" role="group" aria-label="Anmelden oder neues Konto">
        <button type="button" data-auth="view" data-view="login" aria-pressed="${view === "login"}">Anmelden</button>
        <button type="button" data-auth="view" data-view="register" aria-pressed="${view === "register"}">Neues Konto</button></div>` : "";

    if (view === "login") return `
      <h1>Schön, dass du <em>da bist</em></h1>
      ${tabs}
      ${s === "new" ? `<p class="hint">In diesem Browser gibt es noch kein Konto. Wähle zuerst «Neues Konto». Jedes Gerät und jeder Browser hat eigene Konten.</p>` : ""}
      <form id="login-form" novalidate>
        ${userField("login-user")}
        ${secret("login-pw", "Passwort", "current-password")}
        ${error}
        <button type="submit" class="btn primary wide">Anmelden</button>
        ${s === "new" ? "" : `<button type="button" class="btn quiet wide" data-auth="view" data-view="forgot">Passwort vergessen?</button>`}
      </form>`;

    const old = Store.legacyCount();
    const take = old < 0 ? "" : cloud ? `<p class="hint">Deine bisherigen Einträge werden dabei verschlüsselt.</p>`
      : `<label class="check"><input type="checkbox" id="reg-take" checked> <span>Meine bisherigen Einträge${old ? " (" + old + ")" : ""} übernehmen. Die unverschlüsselte Kopie wird gelöscht.</span></label>`;
    return `
      <h1>Dein Tagebuch, <em>nur für dich</em></h1>
      ${tabs}
      <form id="register-form" novalidate>
        ${userField("reg-user")}
        ${secret("reg-pw", "Passwort (mindestens 10 Zeichen)", "new-password")}
        <div class="meter" aria-hidden="true"><i id="meter-fill"></i></div>
        <p class="hint" id="meter-text">Tipp: drei oder vier Wörter, die nur für dich Sinn ergeben. Nimm nicht dein E-Mail- oder Claude-Passwort.</p>
        ${secret("reg-pw2", "Passwort wiederholen", "new-password")}
        <label class="check"><input type="checkbox" id="reg-ack"> <span>Ich weiss: Vergesse ich mein Passwort, sind meine Einträge verloren.</span></label>
        ${take}
        ${error}
        <button type="submit" class="btn primary wide">Konto erstellen</button>
      </form>`;
  }

  function render(force) {
    if (busy || Store.status === "open") return;
    const s = Store.status;
    if (s !== lastStatus) { view = s === "new" ? "register" : "login"; lastStatus = s; }
    const key = [s, view, Store.mode, Store.slow, Store.error, view === "register" ? Store.legacyCount() : ""].join("|");
    if (key === shown && !force) return; // Getipptes nicht überschreiben
    shown = key;
    gate.innerHTML = `${top}<section class="card gate-card">${page()}</section>
      <p class="gate-note">${lockIcon}<span>Deine Einträge werden mit deinem Passwort verschlüsselt. Das Passwort wird nirgends gespeichert oder verschickt.</span></p>`;
  }
  function close() { gate.innerHTML = ""; shown = ""; lastStatus = ""; }

  function fail(message) {
    const out = $("#auth-error", gate), card = $(".gate-card", gate);
    if (!out) return;
    out.textContent = message; out.hidden = false;
    card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
  }

  async function run(button, label, job) {
    const before = button.textContent;
    busy = true;
    $("#auth-error", gate).hidden = true;
    button.disabled = true; button.classList.add("busy"); button.textContent = label;
    try { await job(); busy = false; if (Store.status === "open") close(); else render(true); }
    catch (err) {
      console.warn(err);
      busy = false;
      button.disabled = false; button.classList.remove("busy"); button.textContent = before;
      fail(err && err.message && !err.code ? err.message : "Das hat nicht geklappt. Versuch es gleich nochmals.");
    }
  }

  gate.addEventListener("click", ev => {
    const el = ev.target.closest("[data-auth]");
    if (!el || busy) return;
    if (el.dataset.auth === "view") { view = el.dataset.view; render(); }
    else if (el.dataset.auth === "peek") {
      const input = $("#" + el.dataset.for, gate), show = input.type === "password";
      input.type = show ? "text" : "password";
      el.textContent = show ? "Verbergen" : "Zeigen";
      el.setAttribute("aria-pressed", show);
    }
  });

  gate.addEventListener("input", ev => {
    if (ev.target.id !== "reg-pw") return;
    const pw = ev.target.value, fill = $("#meter-fill", gate), text = $("#meter-text", gate);
    const weak = Store.checkPassword(pw, $("#reg-user", gate).value);
    const level = !pw ? 0 : weak ? Math.min(40, pw.length * 4) : pw.length >= 14 ? 100 : 70;
    fill.style.width = level + "%";
    fill.className = weak ? "weak" : "";
    text.textContent = !pw ? "Tipp: drei oder vier Wörter, die nur für dich Sinn ergeben." : weak || (pw.length >= 14 ? "Sehr gutes Passwort." : "Gutes Passwort. Länger ist noch besser.");
  });

  gate.addEventListener("submit", ev => {
    ev.preventDefault();
    ev.stopPropagation();
    if (busy) return;
    const f = ev.target, button = $("button[type=submit]", f), v = id => ($("#" + id, f) || {}).value || "";
    if (f.id === "login-form") {
      if (!v("login-user").trim() || !v("login-pw")) return fail("Gib Benutzername und Passwort ein.");
      run(button, "Prüft …", () => Store.login(v("login-user"), v("login-pw")));
    } else if (f.id === "register-form") {
      if (v("reg-pw") !== v("reg-pw2")) return fail("Die beiden Passwörter sind nicht gleich.");
      if (!$("#reg-ack", f).checked) return fail("Bitte bestätige den Hinweis zum Passwort mit dem Häkchen.");
      const take = $("#reg-take", f);
      run(button, "Verschlüsselt …", () => Store.register(v("reg-user"), v("reg-pw"), take ? take.checked : false));
    } else if (f.id === "forgot-form") {
      if (v("forgot-word").trim().toUpperCase() !== "LÖSCHEN") return fail("Schreib LÖSCHEN, um zu bestätigen.");
      run(button, "Löscht …", async () => { await Store.forget(v("forgot-user")); view = "login"; lastStatus = ""; });
    }
  });

  window.Auth = { render, close };
})();
