// Verschlüsselung mit dem eingebauten Web Crypto des Browsers. Keine eigene Kryptografie.
// Ein zufälliger Datenschlüssel verschlüsselt alles (AES-256-GCM). Er selbst wird mit einem
// Schlüssel aus dem Passwort verpackt (PBKDF2-SHA256, 600 000 Durchläufe).
(function () {
  const ITER = 600000;
  const enc = new TextEncoder(), dec = new TextDecoder();
  const subtle = window.crypto && window.crypto.subtle;

  const b64 = buf => {
    const a = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768));
    return btoa(s);
  };
  const unb64 = s => Uint8Array.from(atob(String(s)), c => c.charCodeAt(0));
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const aad = context => enc.encode("innenwetter:" + context);

  async function passwordKey(password, salt, iterations) {
    const base = await subtle.importKey("raw", enc.encode(password.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function sealBytes(key, bytes, context) {
    const iv = random(12); // für jede Verschlüsselung neu
    const ct = await subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(context) }, key, bytes);
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function openBytes(key, box, context) {
    return new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv), additionalData: aad(context) }, key, unb64(box.ct)));
  }
  const seal = (key, obj, context) => sealBytes(key, enc.encode(JSON.stringify(obj)), context);
  const open = async (key, box, context) => JSON.parse(dec.decode(await openBytes(key, box, context)));
  const dataKey = raw => subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]); // nicht exportierbar

  async function wrap(raw, password) {
    const salt = random(16);
    return { salt: b64(salt), iter: ITER, wrap: await sealBytes(await passwordKey(password, salt, ITER), raw, "wrap") };
  }
  async function unwrap(header, password) {
    const iter = Number(header.iter);
    // Zu wenige Durchläufe wären unsicher, zu viele würden den Browser blockieren.
    if (!(iter >= ITER && iter <= 5000000)) throw new Error("Kopfdaten ungültig");
    return openBytes(await passwordKey(password, unb64(header.salt), iter), header.wrap, "wrap");
  }

  window.Vault = {
    supported: !!subtle,
    seal, open,
    id: () => Array.from(random(12), x => x.toString(16).padStart(2, "0")).join(""),
    async create(password) {
      const raw = random(32);
      const header = await wrap(raw, password);
      const key = await dataKey(raw);
      raw.fill(0);
      return { header, key };
    },
    // Wirft einen Fehler, wenn das Passwort falsch ist oder die Daten verändert wurden.
    async unlock(header, password) {
      const raw = await unwrap(header, password);
      const key = await dataKey(raw);
      raw.fill(0);
      return key;
    },
    async rewrap(header, oldPassword, newPassword) {
      const raw = await unwrap(header, oldPassword);
      const next = await wrap(raw, newPassword);
      raw.fill(0);
      return next;
    }
  };
})();
