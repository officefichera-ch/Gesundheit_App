// Befinden-Check: feste, offene Regeln über die eigenen Einträge. Keine Diagnose.
// Die Zeiträume orientieren sich grob an ICD-11/DSM-5 (Depression etwa 2 Wochen, Hochphase einige Tage).
// Die Schwellen selbst sind einfache Faustregeln und nicht klinisch geprüft.
(function () {
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  function assess(entries, today) {
    const range = (from, to) => Stats.between(entries, D.add(today, -from), D.add(today, -to));
    const two = range(13, 0), week = range(6, 0), n = two.length;
    const signals = [];
    const add = (level, id, title, text) => signals.push({ level, id, title, text });

    const veryLow = week.filter(e => e.mood === 1).length;
    if (veryLow >= 3) add("talk", "verylow", "Mehrere sehr schwere Tage", `${veryLow} sehr schwere Tage in der letzten Woche.`);

    const low = two.filter(e => e.mood <= 2).length;
    if (n >= 7 && low >= 5 && low / n > 0.5) add("talk", "low", "An den meisten Tagen gedrückt", `Schwer oder sehr schwer an ${low} von ${n} Tagen. Hält das rund zwei Wochen an, kann es ein Anzeichen für eine Depression sein.`);
    else if (low >= 4) add("watch", "somelow", "Mehrere schwere Tage", `${low} von ${n} Tagen waren schwer oder sehr schwer.`);

    const high = week.filter(e => e.mood >= 4 && e.energy >= 4 && e.sleep !== null && e.sleep <= 5).length;
    if (high >= 4) add("talk", "high", "Viel Energie bei wenig Schlaf", `An ${high} Tagen der letzten Woche: gute Stimmung, viel Energie und höchstens 5 Stunden Schlaf. Das kann ein Anzeichen für eine Hochphase (Manie) sein.`);
    else if (high >= 2) add("watch", "somehigh", "Viel Energie trotz wenig Schlaf", `An ${high} Tagen der letzten Woche. Achte darauf, ob es anhält.`);

    const sleep = two.map(e => e.sleep).filter(v => v !== null), avgSleep = mean(sleep);
    if (sleep.length >= 5 && avgSleep < 6) add("watch", "shortsleep", "Wenig Schlaf", `Im Schnitt ${f1(avgSleep)} Stunden pro Nacht.`);
    if (sleep.length >= 5 && avgSleep >= 10) add("watch", "longsleep", "Sehr viel Schlaf", `Im Schnitt ${f1(avgSleep)} Stunden pro Nacht.`);

    const stress = two.map(e => e.stress).filter(v => v !== null), tense = stress.filter(v => v >= 4).length;
    if (stress.length >= 7 && tense / stress.length > 0.5) add("watch", "stress", "Oft stark angespannt", `Anspannung 4 oder 5 an ${tense} von ${stress.length} Tagen.`);

    const before = range(55, 14);
    if (n >= 7 && before.length >= 10) {
      const fall = Stats.avg(before, "mood") - Stats.avg(two, "mood");
      if (fall >= 0.8) add("watch", "drop", "Stimmung deutlich tiefer als vorher", `Im Schnitt ${f1(fall)} Punkte tiefer als in den sechs Wochen davor.`);
    }

    let sum = 0, pairs = 0;
    for (let i = 1; i < two.length; i++) {
      if (D.diff(two[i - 1].date, two[i].date) === 1) { sum += Math.abs(two[i].mood - two[i - 1].mood); pairs++; }
    }
    if (pairs >= 7 && sum / pairs >= 1.6) add("watch", "swings", "Starke Schwankungen", `Von einem Tag zum nächsten ändert sich die Stimmung im Schnitt um ${f1(sum / pairs)} Punkte.`);

    const level = signals.some(s => s.level === "talk") || signals.length >= 3 ? "talk"
      : signals.length ? "watch" : n >= 7 ? "ok" : "few";

    const previous = range(27, 14);
    let trend = null;
    if (n >= 5 && previous.length >= 5) {
      const diff = Stats.avg(two, "mood") - Stats.avg(previous, "mood");
      trend = Math.abs(diff) < 0.3 ? "same" : diff > 0 ? "up" : "down";
    }

    const weeks = [];
    for (let i = 11; i >= 0; i--) {
      const list = range(7 * i + 6, 7 * i);
      const lows = list.filter(e => e.mood <= 2).length;
      weeks.push({
        from: D.add(today, -(7 * i + 6)), to: D.add(today, -7 * i), n: list.length, avg: Stats.avg(list, "mood"),
        flag: (list.length >= 4 && lows / list.length > 0.5) || list.filter(e => e.mood === 1).length >= 3
      });
    }
    return { level, signals, n, avg: Stats.avg(two, "mood"), good: two.filter(e => e.mood >= 3).length, trend, weeks };
  }

  window.Insights = { assess };
})();
