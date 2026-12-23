// ── Kesselwerk: Stadtbewohner und ihre Aufträge ──────────────────────────────
// Jede Geschichte hat sechs Teile. g: Waren, done: was nach der Lieferung passiert, plan: Bauplan als Dank

export const PEOPLE = {
  konrad: { name: 'Konrad Docht', job: 'Laternenanzünder', hat: 'zylinder', coat: '#2b5b6b', skin: '#e3b08a',
    story: [
      { title: 'Eine dunkle Straße', text: 'Seit das Werk stillsteht, brennt in der Rußgasse kein Licht mehr. Ein paar Sack Kohle, und ich bekomme wenigstens den Ofen im Wachhaus wieder an.', g: { kohle: 25 }, done: 'Der Ofen brennt. Konrad hat zum ersten Mal seit Jahren trockene Handschuhe.' },
      { title: 'Neue Reflektoren', text: 'Hinter die Flamme gehört blankes Kupfer, dann reicht das Licht bis zur Ecke. Schneidest du mir ein paar Bleche zu?', g: { kupferblech: 20 }, done: 'Drei Laternen leuchten wieder. In der Rußgasse bleiben die Leute stehen und schauen nach oben.', plan: true },
      { title: 'Die Leitung', text: 'Das Gas pfeift aus jeder Fuge. Mit guten Rohren könnte ich die ganze Straße anschließen.', g: { rohr: 40, kohle: 80 }, done: 'Die Rußgasse ist hell. Jemand hat Blumen vor die Fenster gestellt.' },
      { title: 'Hundert Lichter', text: 'Der Rat will Laternen bis zum Hafen. Ich habe gesagt, ich kenne da jemanden.', g: { laterne: 40 }, done: 'Vom Berg aus sieht man jetzt eine Lichterkette bis zum Wasser.', plan: true },
      { title: 'Der Nebelfall', text: 'Im November verlaufen sich die Leute. Ich brauche Linsen, die das Licht bündeln.', g: { linse: 60, laterne: 60 }, done: 'Beim ersten Nebel findet jeder nach Hause. Fast jeder. Der Wirt behauptet, er habe es versucht.' },
      { title: 'Feierabend', text: 'Ich werde alt, und die Leitern werden länger. Einen Automaten, der das Anzünden übernimmt. Ich zeige ihm alles.', g: { automat: 3, laterne: 100 }, done: 'Konrad geht jeden Abend mit. Nur um zu gucken, sagt er. Der Automat hat inzwischen auch Handschuhe.', plan: true }
    ] },
  balthasar: { name: 'Balthasar Krug', job: 'Wirt im Goldenen Ventil', hat: 'melone', coat: '#8c3a32', skin: '#d99a75',
    story: [
      { title: 'Kalte Küche', text: 'Meine Gäste essen seit Wochen Brot. Kaltes Brot. Bring Kohle, dann gibt es Eintopf.', g: { kohle: 60 }, done: 'Es gibt Eintopf. Er ist nicht gut, aber er ist heiß.' },
      { title: 'Der Braukessel', text: 'Mein Kessel hat mehr Löcher als Wände. Kupfer hält das Bier bei Laune, sagt mein Großvater.', g: { kupfer: 60, kupferblech: 30 }, done: 'Der erste Sud ist angesetzt. Balthasar schläft neben dem Kessel.' },
      { title: 'Neue Bänke', text: 'Samstags stehen sie bis auf die Straße. Ich brauche Bretter für Bänke, die auch einen Schmied aushalten.', g: { bretter: 60, blech: 20 }, done: 'Die Bänke halten. Der Schmied hat es zweimal geprüft.', plan: true },
      { title: 'Unter Druck', text: 'Die Zapfanlage spuckt. Mit ordentlichen Ventilen könnte ich Schaum machen, über den man spricht.', g: { ventil: 25, rohr: 40 }, done: 'Über den Schaum wird gesprochen. Vor allem vom Gast, der daneben saß.' },
      { title: 'Der Kellner', text: 'Ich will jemanden, der drei Bestellungen auf einmal trägt und sich keine merkt, die keinen etwas angehen.', g: { automat: 2, zahnrad: 100 }, done: 'Der Kellner heißt Emil, trägt sechs Krüge und schweigt wie ein Schrank.', plan: true },
      { title: 'Ein Fest', text: 'Wenn deine Große Maschine fertig ist, feiern wir. Ich brauche Licht, Uhren für den Einlass und einen Motor für das Karussell.', g: { laterne: 80, motor: 12, taschenuhr: 20 }, done: 'Das Karussell dreht sich. Seit Dienstag. Niemand weiß, wie man es anhält.' }
    ] },
  adelheid: { name: 'Adelheid Rauch', job: 'Bürgermeisterin', hat: 'feder', coat: '#4c3a5e', skin: '#c98f6b',
    story: [
      { title: 'Ein Versprechen', text: 'Ich habe dem Rat erklärt, dass du nicht wie dein Onkel bist. Zeig ihnen einen Barren, den man vorzeigen kann.', g: { kupfer: 30 }, done: 'Der Barren liegt jetzt auf dem Ratstisch. Er beschwert Papiere, die lange niemand unterschreiben wollte.' },
      { title: 'Die Brücke', text: 'Die Eisenbrücke trägt nur noch Fußgänger, und auch die nur einzeln. Wir brauchen Bleche und Barren.', g: { eisen: 80, blech: 40 }, done: 'Der erste Pferdewagen rollt hinüber. Die Bürgermeisterin sitzt obenauf, die Augen fest geschlossen.', plan: true },
      { title: 'Fenster fürs Rathaus', text: 'Es regnet auf den Haushaltsplan. Glas, bitte. Viel Glas.', g: { glas: 120 }, done: 'Der Haushaltsplan trocknet. Er sieht besser aus, als man dachte.' },
      { title: 'Der Turm', text: 'Eine Stadt braucht etwas, das man von Weitem sieht. Ich denke an Stahl.', g: { traeger: 60, bolzen: 300 }, done: 'Der Rathausturm steht. Er neigt sich ein klein wenig in Richtung deines Werks.', plan: true },
      { title: 'Pünktlichkeit', text: 'Jedes Ratsmitglied bekommt eine Uhr. Dann gibt es keine Ausreden mehr.', g: { taschenuhr: 24 }, done: 'Alle kommen pünktlich. Die Sitzungen dauern jetzt eine Stunde länger.' },
      { title: 'Besuch aus der Hauptstadt', text: 'Der Minister kommt. Mit dem Zug, sagt er. Hol ihn mit einem Luftschiff ab. Bitte langsam über den Marktplatz.', g: { luftschiff: 1 }, done: 'Der Minister hat eine Stunde lang nichts gesagt. Dann hat er alles unterschrieben.', plan: true }
    ] },
  elise: { name: 'Elise Federspiel', job: 'Uhrmacherin', hat: 'lupe', coat: '#2f5d50', skin: '#f0c4a0',
    story: [
      { title: 'Feiner Draht', text: 'Für die Zeiger nehme ich Draht. Deiner soll wieder etwas taugen, habe ich gehört.', g: { draht: 40 }, done: 'Elise hält den Draht gegen das Licht und nickt. Das ist bei ihr eine Rede.' },
      { title: 'Zink und Zeit', text: 'Zink für die Gehäuse. Und wenn du schon dabei bist, erklär mir, warum deine Halle im Dreivierteltakt stampft.', g: { zink: 60 }, done: 'Es liegt an der dritten Presse. Elise hat es gehört, bevor sie sie gesehen hat.' },
      { title: 'Zahnräder', text: 'Ich feile seit vierzig Jahren selbst. Schick mir welche, dann sehe ich, ob ich aufhören darf.', g: { zahnrad: 120 }, done: 'Sie feilt trotzdem weiter. Aber jetzt nur noch zum Vergnügen.', plan: true },
      { title: 'Die Turmuhr', text: 'Der Rathausturm hat vier Seiten und keine Uhr. Das kann ich nicht mit ansehen.', g: { uhrwerk: 20, zifferblatt: 40 }, done: 'Vier Zifferblätter, vier Uhrzeiten. Nach einer Woche ist es nur noch eine.' },
      { title: 'Eine Uhr für Magda', text: 'Meine Schwester lebt über den Bergen. Eine goldene Taschenuhr, und ein Fernrohr, damit sie sieht, dass ich winke.', g: { taschenuhr: 12, fernrohr: 15 }, done: 'Drei Wochen später blinkt es drüben am Hang. Zweimal kurz, einmal lang.', plan: true },
      { title: 'Das Meisterstück', text: 'Ein Automat, der Uhren baut. Ich bringe ihm bei, was ich weiß. Jemand muss es ja behalten.', g: { automat: 5, uhrwerk: 80 }, done: 'Der Automat hat seine erste Uhr gebaut. Sie geht nach. Elise sagt, das sei genau richtig.' }
    ] },
  ignaz: { name: 'Ignaz Funke', job: 'Erfinder', hat: 'brille', coat: '#7a5233', skin: '#e8b48c',
    story: [
      { title: 'Ein kleiner Versuch', text: 'Ich brauche Rohre. Wozu? Das weiß ich, sobald ich sie habe.', g: { rohr: 15 }, done: 'Es war eine Trompete. Beinahe.', plan: true },
      { title: 'Ein größerer Versuch', text: 'Diesmal habe ich einen Plan. Er ist verbrannt, aber ich erinnere mich an Eisen und Koks.', g: { eisen: 60, koks: 60 }, done: 'Das Dach ist noch da. Ignaz nennt das einen Fortschritt.' },
      { title: 'Druck messen', text: 'Meine Nachbarn bestehen darauf, dass ich ab jetzt vorher weiß, wann es knallt.', g: { manometer: 20 }, done: 'Er weiß es jetzt vorher. Es knallt trotzdem, aber die Nachbarn sind dann schon draußen.', plan: true },
      { title: 'Der Laufstuhl', text: 'Ein Stuhl, der die Treppe allein hinaufgeht. Für meine Mutter. Sie weiß noch nichts davon.', g: { motor: 6, feder: 60 }, done: 'Der Stuhl steigt wunderbar. Mutter hat ihn nach zwei Tagen eingeholt.' },
      { title: 'Federleicht', text: 'Wenn man genug Propeller an ein Haus schraubt, müsste es doch leichter werden.', g: { propeller: 30, bolzen: 400 }, done: 'Das Haus wiegt nichts mehr. Es wurde mit drei Seilen am Rathaus festgemacht.' },
      { title: 'Das Fernsprechrohr', text: 'Stell dir vor, man könnte von Turm zu Turm sprechen. Linsen, Draht, ein wenig Gold.', g: { linse: 200, draht: 600, gold: 40 }, done: 'Das erste Gespräch dauerte vier Stunden. Es ging um das Wetter.', plan: true }
    ] },
  ruth: { name: 'Ruth Sturmvogel', job: 'Luftschiffkapitänin', hat: 'kappe', coat: '#26435c', skin: '#a8714e',
    story: [
      { title: 'Festgemacht', text: 'Mein Schiff liegt seit dem Sturm am Hang. Bretter für den Rumpf, dann sehen wir weiter.', g: { bretter: 40 }, done: 'Der Rumpf ist dicht. Ruth hat die Nacht darin verbracht, zur Probe.' },
      { title: 'Klarsicht', text: 'Ein Fernrohr, mit dem ich Wetter sehe, bevor es mich sieht.', g: { fernrohr: 8 }, done: 'Sie hat ein Gewitter entdeckt, zwei Tage bevor es da war. Die Wäsche der ganzen Stadt blieb trocken.', plan: true },
      { title: 'Neues Tuch', text: 'Die Hülle ist mehr Flicken als Tuch. Ich brauche Bahnen, die am Stück gewebt sind.', g: { segeltuch: 80 }, done: 'Die neue Hülle ist rot. Ruth sagt, damit man sie findet. Alle wissen, dass sie die Farbe mag.' },
      { title: 'Vier Schrauben', text: 'Mit zwei Propellern fliege ich. Mit vieren fliege ich gegen den Wind.', g: { propeller: 16, motor: 8 }, done: 'Sie fliegt gegen den Wind. Der Wind wirkt beleidigt.', plan: true },
      { title: 'Der Pass', text: 'Hinter den Bergen liegt ein Tal, das auf keiner Karte steht. Zwei Hüllen als Reserve, dann finde ich es.', g: { huelle: 12, manometer: 10 }, done: 'Sie hat das Tal gefunden. Es war doch auf einer Karte, aber falsch herum.' },
      { title: 'Die Post', text: 'Drei Schiffe, eine Linie über die Berge, jeden Tag. Dann ist diese Stadt nicht mehr das Ende der Welt.', g: { luftschiff: 3 }, done: 'Jeden Morgen um sieben hört man die Motoren. Die Stadt stellt ihre Uhren danach.', plan: true }
    ] }
};
export const PERSON_IDS = Object.keys(PEOPLE);

// Kleine Aufträge zwischendurch, {n} und {w} werden ersetzt
export const SMALL = {
  konrad: ['Für die Laternen am Hafen: {n} {w}.', 'Nichts Eiliges. {n} {w}, bevor es dunkel wird.', 'Die Leiter wackelt. {n} {w} helfen, frag nicht wie.', 'Der Nebel kommt früh dieses Jahr. {n} {w}, bitte.', '{n} {w} für die Lampen am Kai. Die Möwen haben die alten geholt.', 'Ich zähle jede Nacht 412 Lichter. Noch {n} {w}, dann werden es mehr.'],
  balthasar: ['Hochzeit am Samstag. Ich brauche {n} {w}.', 'Der Stammtisch hat gewettet, dass du {n} {w} nicht schaffst.', '{n} {w}, und das nächste Bier geht aufs Haus.', 'Mein Zapfhahn singt. {n} {w}, dann hört er auf.', 'Der neue Ofen im Gastraum frisst Material: {n} {w}.', 'Zwölf Gäste, elf Stühle. {n} {w} lösen das.'],
  adelheid: ['Der Rat hat zugestimmt: {n} {w}.', 'Diskret bitte. {n} {w}, an den Hintereingang.', 'Für die Schule: {n} {w}.', 'Vor der Wahl noch {n} {w}. Fragen Sie nicht, welche Wahl.', 'Die Brücke am Markt knarrt. {n} {w}, bevor es jemand schreibt.', 'Im Haushalt steht ein Posten für {n} {w}. Jetzt muss er stimmen.'],
  elise: ['{n} {w}. Genau {n}.', 'Eine Kundin wartet auf {n} {w}.', 'Für eine Reparatur, die keine sein sollte: {n} {w}.', '{n} {w}. Ich habe nachgemessen, zweimal.', 'Mein Regal hat eine Lücke für {n} {w}.', 'Die Turmuhr geht vor. {n} {w}, dann geht sie richtig.'],
  ignaz: ['Ich hatte eine Idee! {n} {w}, schnell!', '{n} {w}. Diesmal halte ich Abstand.', 'Leih mir {n} {w}. Wenn es klappt, bekommst du ein Patent auf den Knall.', 'Keine Sorge, der Rauch gehört so. {n} {w}!', 'Versuch Nummer 88. Dafür brauche ich {n} {w}.', 'Das Dach ist wieder dicht, jetzt brauche ich {n} {w}.'],
  ruth: ['Ich lege morgen ab. {n} {w} an Bord.', 'Ladung für das Tal: {n} {w}.', '{n} {w}. Der Wind steht gut.', 'Gegenwind bis Freitag. Zeit genug für {n} {w}.', 'Mein Frachtraum ist halb leer. {n} {w} passen noch.', '{n} {w}, gut verzurrt. Letztes Mal ist etwas in einen See gefallen.']
};

// Großaufträge: drei Waren auf einmal
export const BIG_TEXT = {
  konrad: ['Der ganze Hafen bekommt neues Licht. Allein trage ich das nicht, aber du kannst es bauen.', 'Sturmwarnung für die Woche. Ich will jede Laterne doppelt haben.'],
  balthasar: ['Hafenfest! Drei Tage, vierhundert Gäste und ein Kessel, der größer ist als mein Keller.', 'Ich baue an. Meine Frau sagt, ich bin verrückt. Bring trotzdem alles.'],
  adelheid: ['Die Stadt feiert ihr Jubiläum, und der Festwagen steht noch auf Böcken. Der Rat zahlt gut.', 'Das neue Pumpwerk ist beschlossen. Jetzt muss es nur noch jemand liefern.'],
  elise: ['Die Turmuhr wird überholt. Alles muss passen, und zwar beim ersten Mal.', 'Eine Ausstellung in der Hauptstadt. Ich zeige dort nichts, was nicht aus deinem Werk kommt.'],
  ignaz: ['Der große Versuch! Diesmal mit Genehmigung. Fast.', 'Ich habe ausgerechnet, was ich brauche. Dann habe ich es verdoppelt, wegen letztem Mal.'],
  ruth: ['Volle Ladung für die Bergdörfer. Der Pass schneit bald zu, danach kommt nur noch die Luft.', 'Ein Handelshaus im Süden will alles auf einmal. Wenn wir das schaffen, kennt uns dort jeder.']
};

export const INTRO = [
  'Das Kesselwerk gehört jetzt dir. Dein Onkel hat es dir vermacht, samt Schulden, Tauben und einem Haufen Kohle.',
  'Elf Jahre lang hat hier nichts mehr gestampft. Die Stadt hat sich daran gewöhnt, im Dunkeln zu sitzen.',
  'Im Hof liegt das Fundament einer Maschine, die nie fertig wurde. Niemand weiß genau, was sie kann. Alle wissen, dass sie fehlt.'
];
export const FINALE = [
  'Du legst den Hebel um. Einen Moment lang passiert gar nichts.',
  'Dann atmet das Werk ein. Vier Kessel, achthundert Zähne, hundert Uhrwerke, und irgendwo darin ein Takt, den alle schon einmal gehört haben.',
  'Über der Stadt reißt der Himmel auf. In den Fenstern geht Licht an, Reihe für Reihe, bis hinauf zum Berg. Konrad Docht nimmt den Hut ab. Balthasar gibt eine Runde aus und bereut es sofort.',
  'Auf dem Sockel findest du eine Platte mit der Schrift deines Onkels: Für alle, die nach mir hier sauber machen.',
  'Das Kesselwerk läuft. Und es wird weiterlaufen, solange du willst.'
];
