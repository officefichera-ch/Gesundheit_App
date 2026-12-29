// Datums-Helfer, Auswertungen und Diagramme.
(function () {
  const pad = n => String(n).padStart(2, "0");
  const D = {
    iso: d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()),
    parse: s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d, 12); },
    add: (s, n) => { const d = D.parse(s); d.setDate(d.getDate() + n); return D.iso(d); },
    diff: (a, b) => Math.round((D.parse(b) - D.parse(a)) / 864e5),
    today: () => D.iso(new Date()),
    long: s => D.parse(s).toLocaleDateString("de-CH", { weekday: "long", day: "numeric", month: "long" }),
    short: s => D.parse(s).toLocaleDateString("de-CH", { day: "numeric", month: "short" }),
    month: (y, m) => new Date(y, m, 1).toLocaleDateString("de-CH", { month: "long", year: "numeric" })
  };

  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  const f1 = v => v === null ? "–" : v.toFixed(1).replace(".", ",");
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const Stats = {
    between(entries, from, to) {
      return Object.values(entries).filter(e => e.date >= from && e.date <= to).sort((a, b) => a.date < b.date ? -1 : 1);
    },
    avg: (list, key) => mean(list.map(e => e[key]).filter(v => v !== null && v !== undefined)),
    months(entries, today, count) {
      const t = D.parse(today), out = [];
      for (let i = count - 1; i >= 0; i--) {
        const d = new Date(t.getFullYear(), t.getMonth() - i, 1, 12);
        const key = D.iso(d).slice(0, 7);
        const list = Object.values(entries).filter(e => e.date.startsWith(key));
        out.push({
          key, n: list.length, avg: mean(list.map(e => e.mood)),
          short: d.toLocaleDateString("de-CH", { month: "short" }).replace(".", ""),
          long: D.month(d.getFullYear(), d.getMonth())
        });
      }
      return out;
    },
    feelings(list) {
      const c = {};
      list.forEach(e => e.feelings.forEach(f => c[f] = (c[f] || 0) + 1));
      return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8);
    },
    // Unterschied der Stimmung an Tagen mit und ohne eine Aktivität (ab 3 Tagen je Gruppe).
    helpers(list, ids) {
      return ids.map(id => {
        const w = list.filter(e => e.helped.includes(id)).map(e => e.mood);
        const wo = list.filter(e => !e.helped.includes(id)).map(e => e.mood);
        if (w.length < 3 || wo.length < 3) return null;
        return { id, n: w.length, diff: mean(w) - mean(wo), with: mean(w), without: mean(wo) };
      }).filter(Boolean).sort((a, b) => b.diff - a.diff);
    },
    sleep(list) {
      const b = [["unter 5 h", s => s < 5], ["5 bis 6½ h", s => s >= 5 && s < 7], ["7 bis 8½ h", s => s >= 7 && s < 9], ["9 h und mehr", s => s >= 9]];
      return b.map(([label, test]) => {
        const l = list.filter(e => e.sleep !== null && test(e.sleep));
        return { label, n: l.length, avg: mean(l.map(e => e.mood)) };
      });
    }
  };

  // Ein Tag als Kreis, der sich je nach Stimmung füllt.
  const LEVEL = { 1: 18, 2: 36, 3: 55, 4: 76, 5: 100 };
  const drop = (mood, cls) => `<span class="drop ${cls || ""}${mood ? "" : " is-empty"}" style="--level:${mood ? LEVEL[mood] : 0}%" aria-hidden="true"></span>`;

  function line(width, from, to, list) {
    const h = width < 500 ? 200 : 240, m = { l: 26, r: 12, t: 12, b: 26 };
    const span = Math.max(1, D.diff(from, to));
    const x = date => m.l + (width - m.l - m.r) * D.diff(from, date) / span;
    const y = v => m.t + (h - m.t - m.b) * (5 - v) / 4;
    let s = `<svg viewBox="0 0 ${width} ${h}" width="${width}" height="${h}" role="img" aria-label="Verlauf deiner Stimmung">`;
    for (let v = 1; v <= 5; v++) s += `<line class="grid" x1="${m.l}" x2="${width - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 9}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    const ticks = width < 500 ? 3 : 5;
    for (let i = 0; i < ticks; i++) {
      const date = D.add(from, Math.round(span * i / (ticks - 1)));
      const label = span > 200 ? D.parse(date).toLocaleDateString("de-CH", { month: "short", year: "2-digit" }) : D.short(date);
      s += `<text x="${x(date)}" y="${h - 6}" text-anchor="${i === 0 ? "start" : i === ticks - 1 ? "end" : "middle"}">${label}</text>`;
    }
    // Schnitt der jeweils letzten 7 Tage; bei Lücken über 7 Tage wird die Linie unterbrochen.
    let path = "", prev = null;
    const points = list.map(e => {
      const window7 = list.filter(o => o.date <= e.date && D.diff(o.date, e.date) < 7);
      const avg = mean(window7.map(o => o.mood));
      path += (prev && D.diff(prev, e.date) <= 7 ? "L" : "M") + x(e.date).toFixed(1) + " " + y(avg).toFixed(1);
      prev = e.date;
      return { x: x(e.date), y: y(e.mood), date: e.date, mood: e.mood, avg };
    });
    const r = list.length > 120 ? 2 : 3.2;
    points.forEach(p => s += `<circle class="dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}"/>`);
    s += `<path class="avg" d="${path}"/>`;
    s += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${h - m.b}" visibility="hidden"/><circle class="focus" r="5" visibility="hidden"/></svg>`;
    return { svg: s, points };
  }

  function monthBars(width, months) {
    const h = 210, m = { l: 26, r: 4, t: 22, b: 24 };
    const step = (width - m.l - m.r) / months.length, bw = Math.min(28, step - 6);
    const y = v => m.t + (h - m.t - m.b) * (5 - v) / 5;
    let s = `<svg viewBox="0 0 ${width} ${h}" width="${width}" height="${h}" role="img" aria-label="Durchschnittliche Stimmung pro Monat">`;
    for (let v = 0; v <= 5; v++) s += `<line class="grid" x1="${m.l}" x2="${width - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 9}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    months.forEach((mo, i) => {
      const cx = m.l + step * i + step / 2, x0 = cx - bw / 2, base = y(0);
      if (mo.avg !== null) {
        const top = y(mo.avg), r = Math.min(4, bw / 2);
        s += `<path class="bar" d="M${x0} ${base}V${top + r}Q${x0} ${top} ${x0 + r} ${top}H${x0 + bw - r}Q${x0 + bw} ${top} ${x0 + bw} ${top + r}V${base}Z"/>`;
        if (step > 30) s += `<text class="val" x="${cx}" y="${top - 6}" text-anchor="middle">${f1(mo.avg)}</text>`;
      }
      if (step > 24 || (months.length - 1 - i) % 2 === 0) s += `<text x="${cx}" y="${h - 6}" text-anchor="middle">${mo.short}</text>`;
      s += `<rect class="hit" tabindex="0" x="${m.l + step * i}" y="${m.t}" width="${step}" height="${h - m.t - m.b}" data-tip="${esc(mo.long + ": " + (mo.n ? "Ø " + f1(mo.avg) + " · " + mo.n + (mo.n === 1 ? " Tag" : " Tage") : "keine Einträge"))}"/>`;
    });
    return s + "</svg>";
  }

  window.D = D; window.Stats = Stats; window.esc = esc; window.f1 = f1;
  window.Charts = { drop, line, monthBars };
})();
