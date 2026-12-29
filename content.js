// Inhalte: Ratgeber zu Diagnosen, Übungen, Gefühle. Texte bewusst kurz und klar.
window.CONTENT = {
  moods: [
    { v: 1, label: "Sehr schwer" },
    { v: 2, label: "Schwer" },
    { v: 3, label: "Okay" },
    { v: 4, label: "Gut" },
    { v: 5, label: "Sehr gut" }
  ],
  feelings: [
    ["ruhig", "ruhig"], ["froh", "froh"], ["hoffnungsvoll", "hoffnungsvoll"], ["dankbar", "dankbar"], ["stolz", "stolz"],
    ["muede", "müde"], ["traurig", "traurig"], ["aengstlich", "ängstlich"], ["angespannt", "angespannt"], ["ueberfordert", "überfordert"],
    ["wuetend", "wütend"], ["einsam", "einsam"], ["leer", "leer"], ["unruhig", "unruhig"], ["reizueberflutet", "reizüberflutet"]
  ],
  helpers: [
    ["draussen", "Draussen sein"], ["bewegung", "Bewegung"], ["musik", "Musik"], ["menschen", "Mit jemandem reden"],
    ["ruhe", "Ruhe / Rückzug"], ["struktur", "Fester Plan"], ["hobby", "Hobby"], ["therapie", "Therapie"],
    ["atmen", "Atemübung"], ["tiere", "Zeit mit Tieren"]
  ],

  diagnoses: [
    {
      id: "depression", name: "Depression", kurz: "Wenn Freude, Antrieb und Energie fehlen.",
      was: "Eine Depression ist mehr als traurig sein. Über längere Zeit fehlen Freude, Antrieb und Energie. Sie ist eine Erkrankung und gut behandelbar.",
      hilft: [
        ["Kleine Schritte zuerst", "Warte nicht auf die Motivation. Nimm etwas, das fünf Minuten dauert: duschen, Fenster öffnen, kurz vor die Tür."],
        ["Ein Tag mit Gerüst", "Ähnliche Zeiten für Aufstehen, Essen und Schlafen geben Halt."],
        ["Angenehmes einplanen", "Plane jeden Tag eine kleine Sache ein, die früher gutgetan hat. Die Freude kommt oft erst später."],
        ["Tageslicht und Bewegung", "Schon ein kurzer Spaziergang am Morgen kann helfen."],
        ["Nicht allein bleiben", "Schreib oder ruf jemanden an. Du musst nicht viel erklären."]
      ],
      ueben: ["schritt", "gedanken"],
      warn: ["Das Tief dauert länger als zwei Wochen oder wird stärker.", "Du schaffst Alltägliches kaum noch.", "Du denkst daran, nicht mehr leben zu wollen. Dann hol sofort Hilfe: 143 oder 144."],
      link: { url: "https://gesund.bund.de/depression", label: "gesund.bund.de: Depression" }
    },
    {
      id: "angst", name: "Generalisierte Angststörung", kurz: "Sorgen, die fast nie aufhören.",
      was: "Sorgen kreisen fast ständig und lassen sich schwer stoppen. Der Körper ist oft angespannt: Herzklopfen, Unruhe, schlechter Schlaf.",
      hilft: [
        ["Sorgenzeit", "Lege 15 Minuten am Tag für Sorgen fest. Kommt vorher eine, schreib sie auf und verschiebe sie dorthin."],
        ["Länger ausatmen", "Ein langes Ausatmen beruhigt den Körper."],
        ["Kann ich etwas tun?", "Wenn ja: plane den ersten Schritt. Wenn nein: übe, die Sorge stehen zu lassen."],
        ["Weniger nachprüfen", "Ständiges Googeln oder Nachfragen beruhigt nur kurz."],
        ["Bewegen", "Regelmässige Bewegung baut Anspannung ab."]
      ],
      ueben: ["sorgen", "atmen"],
      warn: ["Die Angst bestimmt deinen Alltag.", "Du vermeidest immer mehr Dinge.", "Du brauchst Alkohol oder Medikamente, um zur Ruhe zu kommen."],
      link: { url: "https://www.gesundheitsinformation.de/generalisierte-angststoerung.html", label: "gesundheitsinformation.de: Generalisierte Angststörung" }
    },
    {
      id: "panik", name: "Panikstörung", kurz: "Plötzliche, sehr starke Angstattacken.",
      was: "Eine Panikattacke kommt plötzlich: Herzrasen, Schwindel, Atemnot, grosse Angst. Sie fühlt sich gefährlich an und geht wieder vorbei. Neue oder ungewohnte Beschwerden wie Brustschmerzen lass ärztlich abklären, im Zweifel über 144.",
      hilft: [
        ["Benennen", "Sag dir: «Das ist Panik. Sie ist unangenehm und sie geht vorbei.»"],
        ["Langsam ausatmen", "Atme ruhig, mit längerem Aus als Ein. Nicht tief und hastig."],
        ["Bleiben, wenn es geht", "So lernt dein Kopf, dass die Situation auszuhalten ist."],
        ["Zurück ins Jetzt", "Benenne Dinge, die du siehst und spürst."],
        ["Danach notieren", "Was war davor? So erkennst du Muster."]
      ],
      ueben: ["atmen", "erden"],
      warn: ["Neue körperliche Beschwerden: abklären, im Zweifel 144.", "Du meidest Orte aus Angst vor der nächsten Attacke."],
      link: { url: "https://www.gesundheitsinformation.de/glossar/panikstoerung.html", label: "gesundheitsinformation.de: Panikstörung" }
    },
    {
      id: "sozialangst", name: "Soziale Angststörung", kurz: "Angst, bewertet oder blamiert zu werden.",
      was: "Starke Angst davor, was andere denken. Oft weicht man Situationen aus. Das macht die Angst auf Dauer grösser.",
      hilft: [
        ["Angst-Leiter", "Schreib Situationen von leicht bis schwer auf und beginne mit der leichtesten."],
        ["Blick nach aussen", "Achte auf dein Gegenüber statt auf deinen eigenen Körper."],
        ["Schutzverhalten lockern", "Lass zum Beispiel einmal das ständige Aufs-Handy-Schauen weg."],
        ["Freundlich mit dir reden", "Sprich mit dir wie mit einer guten Freundin oder einem guten Freund."],
        ["Grübeln begrenzen", "Spiele Gespräche danach nicht endlos nochmals durch."]
      ],
      ueben: ["gedanken", "atmen"],
      warn: ["Du gehst kaum noch aus dem Haus oder zur Arbeit.", "Du fühlst dich sehr allein."],
      link: { url: "https://gesund.bund.de/mit-angst-umgehen", label: "gesund.bund.de: Mit Angst umgehen" }
    },
    {
      id: "ptbs", name: "Posttraumatische Belastungsstörung (PTBS)", kurz: "Wenn Erlebtes immer wieder zurückkommt.",
      was: "Nach sehr belastenden Erlebnissen kommen Erinnerungen ungewollt zurück. Man ist oft in Alarmbereitschaft und meidet, was daran erinnert. Es gibt wirksame Traumatherapien.",
      hilft: [
        ["Im Jetzt ankern", "Sag dir Datum und Ort: «Das ist eine Erinnerung. Ich bin jetzt hier.»"],
        ["Auslöser kennen", "Notiere kurz, was Erinnerungen weckt. Ohne Details zum Erlebnis."],
        ["Sicherheit schaffen", "Feste Abläufe und ein ruhiger Ort helfen."],
        ["Verarbeiten in Therapie", "Du musst hier nichts aufschreiben, was dich aufwühlt."],
        ["Schlaf schützen", "Ein ruhiges Abendritual kann helfen."]
      ],
      ueben: ["erden", "atmen"],
      warn: ["Flashbacks werden häufiger.", "Du verlierst den Bezug zur Umgebung.", "Du bist aktuell in Gefahr: 117 oder 144."],
      link: { url: "https://www.gesundheitsinformation.de/posttraumatische-belastungsstoerung.html", label: "gesundheitsinformation.de: PTBS" }
    },
    {
      id: "zwang", name: "Zwangsstörung", kurz: "Gedanken und Handlungen, die sich aufdrängen.",
      was: "Gedanken drängen sich immer wieder auf oder man muss Handlungen wiederholen. Das erleichtert kurz, macht den Zwang auf Dauer aber stärker.",
      hilft: [
        ["Dem Zwang einen Namen geben", "«Das ist der Zwang, der redet.»"],
        ["Aufschieben", "Warte mit der Handlung erst eine Minute, später länger."],
        ["Anspannung abklingen lassen", "Sie steigt und sinkt wieder. Übe das am besten geplant mit einer Therapeutin oder einem Therapeuten."],
        ["Nicht diskutieren", "Du musst einen Zwangsgedanken nicht widerlegen. Lass ihn da sein."],
        ["Angehörige einbeziehen", "Bitte sie, bei Ritualen nicht mitzumachen. Besprecht das vorher."]
      ],
      ueben: ["atmen", "gedanken"],
      warn: ["Die Zwänge kosten dich mehr als eine Stunde am Tag.", "Deine Haut, dein Schlaf oder dein Alltag leiden."],
      link: { url: "https://www.gesundheitsinformation.de/zwangsstoerungen.html", label: "gesundheitsinformation.de: Zwangsstörungen" }
    },
    {
      id: "adhs", name: "ADHS", kurz: "Aufmerksamkeit, Impulse und innere Unruhe.",
      was: "Aufmerksamkeit, Impulse und Unruhe sind schwerer zu steuern. Viele haben auch grosse Stärken wie Neugier, Ideen und Energie.",
      hilft: [
        ["Alles an einem Ort", "Eine Liste, ein Kalender, nicht fünf."],
        ["Klein schneiden", "Teile grosse Aufgaben in Schritte, die du sofort anfangen kannst."],
        ["Mit Timer arbeiten", "Zum Beispiel 15 Minuten dranbleiben, dann 5 Minuten Pause."],
        ["Ablenkung wegräumen", "Handy in einen anderen Raum, nur ein Fenster offen."],
        ["Feste Plätze", "Schlüssel, Karte und Handy liegen immer am gleichen Ort."]
      ],
      ueben: ["fokus", "atmen"],
      warn: ["Arbeit, Schule oder Beziehungen leiden stark.", "Du fühlst dich dauernd als Versager oder bist niedergeschlagen."],
      link: { url: "https://www.gesundheitsinformation.de/ich-hatte-das-gefuehl-anders-zu-sein.html", label: "gesundheitsinformation.de: Erfahrungsbericht ADHS" }
    },
    {
      id: "autismus", name: "Autismus-Spektrum", kurz: "Anders wahrnehmen. Reize und Wechsel kosten Kraft.",
      was: "Autismus ist eine angeborene Art, anders wahrzunehmen und zu denken. Er muss nicht weggehen. Es geht darum, gut damit zu leben. Reize, Änderungen und soziale Situationen kosten oft mehr Kraft.",
      hilft: [
        ["Vorhersehbarkeit", "Plane den Tag sichtbar. Bitte darum, Änderungen früh anzukündigen."],
        ["Reize senken", "Kopfhörer, Sonnenbrille, gedimmtes Licht oder ein ruhiger Platz."],
        ["Pausen vor dem Limit", "Plane Erholung ein, bevor die Batterie leer ist."],
        ["Klar sagen, was du brauchst", "Schriftlich ist völlig in Ordnung."],
        ["Interessen als Kraftquelle", "Zeit für dein Spezialinteresse ist Erholung, kein Luxus."],
        ["Anpassungen besprechen", "Am Arbeitsplatz oder in der Lehre: ruhiger Platz, klare Aufträge, Pausen."]
      ],
      ueben: ["reizpause", "atmen"],
      warn: ["Lange Erschöpfung, Rückzug, Dinge gehen plötzlich nicht mehr.", "Angst oder Niedergeschlagenheit halten an."],
      link: { url: "https://www.gesundheitsinformation.de/autismus.html", label: "gesundheitsinformation.de: Autismus" }
    },
    {
      id: "bipolar", name: "Bipolare Störung", kurz: "Wechsel zwischen Hochs und Tiefs.",
      was: "Phasen mit gedrückter Stimmung wechseln mit Phasen ungewöhnlich hoher Energie (Manie oder Hypomanie). Behandlung hilft, Rückfällen vorzubeugen.",
      hilft: [
        ["Regelmässig schlafen", "Gleiche Zeiten sind besonders wichtig."],
        ["Täglich eintragen", "Stimmung und Schlaf zeigen Veränderungen früh."],
        ["Frühwarnzeichen kennen", "Schreib sie in deinen Krisenplan und teile sie mit einer Vertrauensperson."],
        ["Medikamente besprechen", "Setze nichts allein ab und ändere keine Dosis ohne Ärztin oder Arzt."],
        ["In Hochphasen warten", "Grosse Entscheidungen und Ausgaben verschieben."]
      ],
      ueben: ["reizpause", "atmen"],
      warn: ["Mehrere Nächte viel weniger Schlaf ohne müde zu sein: melde dich sofort bei deiner Behandlung.", "Rasende Gedanken oder riskantes Verhalten.", "Gedanken, nicht mehr leben zu wollen: 143 oder 144."],
      link: { url: "https://gesund.bund.de/en/bipolare-stoerung", label: "gesund.bund.de: Bipolar disorder (Englisch)" }
    },
    {
      id: "borderline", name: "Borderline", kurz: "Gefühle kommen schnell und sehr stark.",
      was: "Gefühle kommen sehr schnell und stark, oft mit grosser Angst, verlassen zu werden. Mit Therapie, zum Beispiel DBT, wird es für viele deutlich besser.",
      hilft: [
        ["Gefühl benennen", "«Ich spüre gerade Wut, Stärke 7 von 10.»"],
        ["Stopp", "Innehalten, einen Schritt zurück, beobachten, erst dann handeln."],
        ["Nachrichten parken", "Im Gefühlssturm schreiben, aber noch nicht abschicken."],
        ["Fakten prüfen", "Was weiss ich sicher? Was vermute ich nur?"],
        ["Skills aufschreiben", "Notiere im Krisenplan, was du in der Therapie gelernt hast."]
      ],
      ueben: ["erden", "gedanken"],
      warn: ["Du spürst den Drang, dir weh zu tun: ruf sofort jemanden an (143 oder 144).", "Krisen häufen sich."],
      link: { url: "https://gesund.bund.de/en/icd-code-suche/f60-31", label: "gesund.bund.de: Borderline (Englisch)" }
    },
    {
      id: "psychose", name: "Schizophrenie / Psychose", kurz: "Wenn die Wirklichkeit anders erlebt wird.",
      was: "In einer Psychose wird die Wirklichkeit anders erlebt, zum Beispiel hört man Stimmen oder fühlt sich verfolgt. Behandlung wirkt, besonders wenn sie früh beginnt.",
      hilft: [
        ["Behandlung dranbleiben", "Änderungen an Medikamenten nur mit Ärztin oder Arzt."],
        ["Schlaf und wenig Stress", "Beides senkt das Risiko für neue Phasen."],
        ["Frühwarnzeichen teilen", "Besprich sie mit jemandem, dem du vertraust."],
        ["Keine Drogen", "Cannabis und andere Drogen können Psychosen auslösen oder verstärken."],
        ["Ruhige Struktur", "Ein einfacher, gleichmässiger Tagesablauf."]
      ],
      ueben: ["erden", "reizpause"],
      warn: ["Stimmen werden lauter oder geben Befehle: sofort Hilfe holen (144).", "Du schläfst kaum und fühlst dich immer mehr beobachtet."],
      link: { url: "https://www.gesundheitsinformation.de/wie-zeigt-sich-eine-schizophrenie.html", label: "gesundheitsinformation.de: Schizophrenie" }
    },
    {
      id: "schlaf", name: "Schlafstörung", kurz: "Einschlafen und Durchschlafen fallen schwer.",
      was: "Schwer einschlafen, oft aufwachen oder sich am Morgen nicht erholt fühlen, und das über längere Zeit.",
      hilft: [
        ["Gleiche Aufstehzeit", "Jeden Tag, auch am Wochenende."],
        ["Bett nur zum Schlafen", "Liegst du lange wach, steh auf und mach etwas Ruhiges."],
        ["Koffein früh", "Ab dem Nachmittag besser keines mehr."],
        ["Abend dimmen", "Eine Stunde vorher Licht und Bildschirm leiser stellen."],
        ["Kopf leeren", "Gedanken und To-dos vor dem Schlafen aufschreiben."]
      ],
      ueben: ["atmen", "sorgen"],
      warn: ["Es geht länger als drei Monate, mehrmals pro Woche.", "Du bist tagsüber gefährlich müde, etwa beim Fahren."]
    },
    {
      id: "burnout", name: "Burnout / Erschöpfung", kurz: "Leer und erschöpft nach langer Belastung.",
      was: "Nach langer Überlastung fühlt man sich leer und distanziert. Burnout ist keine genau festgelegte Diagnose. Lass abklären, ob etwas anderes dahintersteckt, zum Beispiel eine Depression.",
      hilft: [
        ["Energie-Konto", "Was lädt dich auf, was zieht Energie ab?"],
        ["Pausen fest eintragen", "Als Termin, nicht als Rest."],
        ["Entlastung besprechen", "Rede mit Chefin, Berufsbildner oder HR."],
        ["Nein üben", "Ein Nein zu anderem ist ein Ja zur Erholung."],
        ["Etwas ohne Leistung", "Tu etwas, das nicht gut werden muss."]
      ],
      ueben: ["reizpause", "atmen"],
      warn: ["Das Wochenende erholt dich nicht mehr.", "Körperliche Beschwerden häufen sich."]
    }
  ],

  exercises: [
    { id: "atmen", name: "Ruhig atmen", dauer: "1–5 Min", text: "4 Sekunden ein, 6 Sekunden aus. Der Kreis gibt den Takt." },
    { id: "erden", name: "5-4-3-2-1", dauer: "3 Min", text: "Mit den Sinnen zurück ins Hier und Jetzt." },
    { id: "schritt", name: "Ein kleiner Schritt", dauer: "5 Min", text: "Such dir eine winzige Sache aus und tu sie." },
    { id: "gedanken", name: "Gedanken prüfen", dauer: "5 Min", text: "Einen belastenden Gedanken in Ruhe anschauen." },
    { id: "sorgen", name: "Sorgen parken", dauer: "3 Min", text: "Aufschreiben, ablegen, später anschauen." },
    { id: "reizpause", name: "Reizpause", dauer: "5–10 Min", text: "Weniger Licht, weniger Lärm, ein Timer." },
    { id: "fokus", name: "Fokus-Timer", dauer: "15 Min", text: "Eine Aufgabe, eine begrenzte Zeit, dann Pause." }
  ],

  steps: ["Ein Glas Wasser trinken", "Fenster öffnen und drei Atemzüge nehmen", "Zwei Minuten vor die Tür", "Eine Sache wegräumen", "Jemandem ein kurzes «Hallo» schreiben", "Gesicht waschen oder duschen", "Ein Lied ganz hören", "Frische Kleider anziehen", "Etwas Kleines essen", "Fünf Minuten strecken"]
};
