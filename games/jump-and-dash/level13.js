// ── Level 13, Welt 2 Nr. 5: Die heißen Quellen ────────────────────────────────
// 320 Schläge am Stück, das bisher schwerste Level: Badedorf bei Nacht, mit dem Boot den Dampffluss hinab, Sinterterrassen, Wasserwirbel,
// von Geysir zu Geysir über den Regenbogensee, Looping um den Wasserring, das große Badehaus, Stromschnellen im Dampfsturm,
// das Schwefelfeld und die Heizröhre hinunter bis zum Tor der Lavahöhlen.
// Schwer heißt hier: viele Entscheidungen kurz hintereinander, aber jede liegt auf dem Takt und ist früh genug zu sehen.

const V1 = 30, V2 = 34; // Tempo der Boote
// Folge von Reihen: 'Muster Abstand Muster Abstand …'. Die freie Spur ergibt sich aus dem Muster, bei vollen Reihen bleibt man, wo man ist
const folge = (b, spur, text) => { const t = text.trim().split(/\s+/), R = []; for (let i = 0; i < t.length; i += 2) { const c = t[i], voll = c[0] === c[1] && c[1] === c[2], frei = [0, 1, 2].filter(j => !'xoa'.includes(c[j])); if (!voll) spur = frei.includes(spur) && frei.length > 1 ? spur : frei[0]; R.push([b, c, spur]); b = +(b + (+t[i + 1] || 0)).toFixed(3); } return R; };
// Kette von Booten: [Spur, Dauer, Hindernis darauf]. Andere Spur: daneben hinüber, gleiche Spur: über die Lücke springen
const boote = (b, v, K) => { const R = []; K.forEach(([l, d, h], i) => { if (i) { const p = K[i - 1]; b = +(b + p[1] + (p[0] === l ? .6 : -.72)).toFixed(3); } R.push([b, '_'.repeat(l) + 'f' + '_'.repeat(2 - l), l, { d, v }]); if (h) R.push(h === 'j' ? [+(b + 1.19).toFixed(3), 'jjj', l, { dach: 3, lane: l, v }] : [+(b + 1.19).toFixed(3), h === 'r' ? 'rrr' : '_'.repeat(l) + 'd' + '_'.repeat(2 - l), l]); }); return R; };
const ende = K => K.reduce((m, r) => Math.max(m, r[3]?.d ? r[0] + r[3].d : 0), 0);
// Geysire: hebt von selbst ab, im Flug lenkt man, auf der Insel warten sofort die nächsten Reihen
const F1 = boote(35, V1, [[1, 2.3], [2, 2.2], [1, 2.2], [0, 2.3], [0, 2.9, 'd'], [1, 2.2], [2, 2.2], [2, 2.9, 'j'], [1, 2.2], [0, 2.2], [0, 2.3], [1, 3, 'd'], [2, 2.2], [1, 2.6]]);
const F2 = boote(226, V2, [[1, 2.2], [0, 2.1], [0, 2.9, 'd'], [1, 2.1], [2, 2.1], [1, 2.1], [1, 2.9, 'j'], [0, 2.1], [1, 2.1], [2, 2.1], [2, 2.9, 'd'], [1, 2.1], [0, 2.1], [1, 2.9, 'd'], [1, 2.4]]);
export const E1 = ende(F1), E2 = ende(F2);

export const LEVEL13 = {
  id: 'quellen', name: 'Die heißen Quellen', welt: 2, nr: 5, beats: 320, runUp: 52, runOut: 900, gate: 318, whole: true, wartet: true, filmEnde: 11.5, warmUp: 1.5, drift: [], strands: [], floss: V1, deckTop: .35, landeton: 'floss', blitz: [], glutAb: 1e9,
  dorf: [-20, 33], terrassen: [64, 97], rohr: [99, 124.4], see: [131.5, 163], rad: [166, 178.4], haus: [184, 212], schwefel: [255, 288], rohr2: [288.4, 307.6],
  speed: [[0, 40], [20, 44], [34, 45], [62, 46], [70, 47], [98, 49], [124, 49], [132, 47], [162, 47], [166, 49], [178, 50], [186, 49], [212, 50], [222, 48], [226, 47], [252, 48], [258, 50], [286, 52], [306, 52], [320, 50]],
  yaw: [[9, 18, .42], [20, 30, -.44], [38, 47, .36], [49, 59, -.38], [66, 75, .46], [78, 88, -.48], [140, 148, .22], [150, 158, -.22], [188, 197, .44], [200, 209, -.42], [229, 238, -.38], [241, 250, .40], [257, 266, .48], [270, 280, -.46], [308, 314, .24]],
  pitch: [[22, 25, -.10], [30, 32.6, .10], [66, 69.5, -.18], [72, 75, .14], [77, 80, -.18], [83, 86, .16], [88, 91, -.16], [93.4, 96.6, .22], [124.2, 126, .18], [126.8, 132, -.42], [132.4, 134.4, .24], [162.6, 164.6, -.02], [180, 183.2, -.12], [209.6, 212, .22], [212.8, 218, -.42], [218.4, 221.4, .34], [256, 260, .16], [264, 268, -.16], [274, 278, .18], [281, 284.6, -.18], [307.8, 311, -.12], [312, 316, .12]],
  roll: [[101.6, 109.2, 1], [112.6, 120.2, -1], [291, 297.4, -1], [298.6, 305, 1]],
  radius: [[97.4, 0], [101, 6.2], [121.2, 6.2], [124.6, 0], [286.6, 0], [290.2, 6.2], [305.4, 6.2], [308.8, 0]], loops: [[166, 178.4, 13]],
  // Reihen: [Schlag, links Mitte rechts, Ideallinie, Zusatz].
  //  x Zuber, Fässer oder Sinterblock   o Geysir bricht aus   j Bambuszaun   c Sägekäfer   d Sperrdrohne   rrr Badevorhang   bbb rollende Stämme
  //  a Zuber, der entgegenrutscht   f Boot   hhh grüner Geysir: wirft einen zur nächsten Insel   ggg Spalte   FFF Absprungkante
  rows: [
    // Badedorf: kein Warmlaufen
    ...folge(7, 1, 'xx_ 1.25 x_x 1 _xx 1.5 jjj 1.5 x_x 1 xx_ 1.5 xxd 1.5 x_x 1.25 jxx 1.5 x_x 1 xxj 1.5 xxd 1.5 x_x 1.5 dxx 1.5 jxx 1.5 x_x 1.5 xjx 1.5 xdx'),
    [33.4, 'x_x', 1],
    ...F1,
    // Sinterterrassen: Geysire brechen im Takt aus
    ...folge(65.2, 1, 'x_x 1 xx_ 1.25 o_o 1.25 _oo 1.25 o_o 1.25 oo_ 1.5 xxj 1.5 xxd 1.25 o_o 1 _oo 1.25 jxx 1.5 dxx 1.25 o_o 1.25 xjx 1.5 xx_ 1.25 o_o 1.25 jjj 1.5 xdx 1.25 _oo 1.25 o_o 1 oo_ 1.5 xxj 1.5 x_x 1.25 _xx 1.25 dxx 1.25'),
    // Wasserwirbel: zweimal rundherum, die Reihen hängen immer schon im Bild
    ...folge(97.6, 0, 'x_x 1.25 xx_ 1.25 xxj 1.5 x_x 1 _xx 1.25 dxx 1.25 x_x 1.25 xxj 1.5 xxd 1.25 x_x 1.25 jxx 1.5 x_x 1 xx_ 1.25 o_o 1.25 _oo 1.25 jxx 1.5 dxx 1.25 x_x 1.25 xx_ 1.25 xxj 1.5 x_x'),
    [126.9, 'FFF', 1, { d: 4.8 }],
    // Regenbogensee: von Geysir zu Geysir, auf jeder Insel zwei bis drei Reihen
    ...folge(133.6, 1, 'x_x 1 xx_'), [135.2, 'hhh', 2, { d: 2.2 }],
    ...folge(137.9, 1, 'x_x 1.25 _xx'), [139.8, 'hhh', 0, { d: 2.2 }],
    ...folge(142.4, 1, 'x_x 1.25 xxj 1.5 xxd'), [145.8, 'hhh', 2, { d: 2.2 }],
    ...folge(148.5, 1, 'x_x 1 _xx 1.25 dxx'), [151.4, 'hhh', 0, { d: 2.2 }],
    ...folge(154, 1, 'x_x 1.25 xx_'), [155.7, 'hhh', 2, { d: 2.2 }],
    ...folge(158.4, 1, 'x_x 1.25 jxx 1.5 x_x 1 xx_ 1.25 x_x 1.25'),
    // Looping um den Wasserring
    ...folge(164.9, 1, 'xxj 1.5 x_x 1.25 _xx 1.25 x_x 1.5 xxj 1.5 x_x 1.25 dxx 1.5 x_x 1.25 xx_ 1.5 x_x'),
    // Hinunter zum großen Badehaus
    ...folge(179.4, 1, '_xx 1.25 x_x 1 xx_ 1.5 xxd 1.25 x_x 1.25'),
    ...folge(185.8, 1, 'jjj 1.5 xx_ 1 x_x 1.25 dxx 1.25 jxx 1.5 x_x 1 xx_ 1.5 bbb 1.5 x_x 1 _xx 1.25 dxx 1.25 x_x 1.25 xxj 1.5 xxd 1.25 x_x 1 _xx 1.25 x_x 1.25 xxj 1.5 x_x 1.5'),
    [213, 'FFF', 1, { d: 4.8 }],
    // Dampfsturm: Boote in den Stromschnellen
    ...folge(219.8, 1, 'x_x 1 xx_ 1.25 xxd 1.25 x_x'),
    ...F2,
    // Schwefelfeld: alles auf einmal
    ...folge(E2 + 1.9, 1, 'o_o 1 _oo 1.25 o_o 1 oo_ 1.5 xxj 1.5 xxd 1.25 o_o 1.25 jxx 1.5 dxx 1.25 o_o 1 oo_ 1.25 o_o 1.25 jjj 1.5 xdx 1.25 _oo 1 o_o 1 oo_ 1.5 xxj 1.5 x_x 1 _xx 1.25 dxx 1.25 o_o'),
    // Heizröhre: noch zweimal rundherum, schneller
    ...folge(287.6, 1, 'xx_ 1.25 x_x 1.25 jxx 1.5 dxx 1.25 x_x 1 xx_ 1.25 xxj 1.5 x_x 1 _xx 1.25 x_x 1.25 xxd 1.25 xxj 1.5 x_x 1 _xx 1.25 jxx 1.5 x_x'),
    // Der letzte Anlauf
    ...folge(308.6, 1, 'xx_ 1 x_x 1.25 dxx 1.25 jxx 1.5 x_x 1 xx_ 1.25 xjx')
  ],
  jam: [[35, 34.6, 62], [226, 225.6, 254]], traffic: [],
  water: [[35, +(E1 - .1).toFixed(2)], [226, +(E2 - .1).toFixed(2)]], bahnen: [[35, +(E1 - .1).toFixed(2), V1], [226, +(E2 - .1).toFixed(2), V2]], slalom: [],
  looks: [[0, 'dorf13'], [30, 'dorf13'], [38, 'fluss13'], [60, 'fluss13'], [68, 'terr13'], [95, 'terr13'], [101, 'rutsche13'], [121, 'rutsche13'], [128, 'see13'], [176, 'see13'], [184, 'bad13'], [209, 'bad13'], [215, 'sturm13'], [251, 'sturm13'], [259, 'schwefel13'], [284, 'schwefel13'], [291, 'rohr13'], [305, 'rohr13'], [311, 'tor13'], [320, 'tor13']], still: [213, 218],
  camera: [
    [-7, 5.4, 1.9, 0, 9, 0, 0, 0, 0, 1.4], [-3, 6, 2.4, 0, 10, 0, 3, 0, 0, 1.3], [2, 7.7, 3.7, 0, 12, 0, 8, 0, 0, 1.3], [32, 7.8, 3.9, 0, 12, 0, 9, 0, 0, 1.2],
    [36, 8.2, 4.6, 0, 12, 0, 11, 0, 0, .9], [60, 8.2, 4.6, 0, 12, 0, 11, 0, 0, .9], [65, 7.9, 4.1, 0, 12, 0, 10, 0, 0, 1.2], [96, 7.9, 4.1, 0, 12, 0, 10, 0, 0, 1.2], [101, 7.6, 3.6, 0, 13, 0, 14, 0, 0, 1.3], [121, 7.6, 3.6, 0, 13, 0, 14, 0, 0, 1.3],
    [126, 8, 4.4, 0, 12, 0, 11, 0, 0, 1], [133, 8.2, 4.5, 0, 12, 0, 10, 0, 0, 1], [161, 8.2, 4.4, 0, 12, 0, 10, 0, 0, 1], [165, 8.4, 3.9, 0, 15, 0, 13, 0, 0, 1.2], [167.6, 10, 3.3, 0, 23, 0, 17, 0, 0, 1], [176.8, 10, 3.3, 0, 23, 0, 17, 0, 0, 1], [179.6, 8, 4, 0, 13, 0, 11, 0, 0, 1.2],
    [210, 7.9, 4, 0, 12, 0, 10, 0, 0, 1.2], [214, 8, 4.3, 0, 12, 0, 11, 0, 0, 1], [221, 8, 4.3, 0, 12, 0, 10, 0, 0, 1], [227, 8.2, 4.6, 0, 12, 0, 11, 0, 0, .9], [252, 8.2, 4.6, 0, 12, 0, 11, 0, 0, .9], [258, 8, 4.3, 0, 12, 0, 10, 0, 0, 1.1], [285, 8, 4.3, 0, 12, 0, 10, 0, 0, 1.1],
    [290, 7.6, 3.6, 0, 13, 0, 14, 0, 0, 1.3], [305, 7.6, 3.6, 0, 13, 0, 14, 0, 0, 1.3], [310, 7.9, 4.1, 0, 12, 0, 10, 0, 0, 1.2], [320, 7.7, 3.5, 0, 14, 0, 9, 0, 0, 1.5]]
};
LEVEL13.rows.sort((a, b) => a[0] - b[0]);
