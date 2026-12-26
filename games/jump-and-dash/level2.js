// ── Level 2: Die Brücke ───────────────────────────────────────────────────────
// 256 Schläge am Stück, ohne Rücksetzpunkte: Auffahrt, Gegenverkehr, Lkw-Kolonne, Klappbrücke,
// Tragseil, Abfahrt im Sturm, Einsturz, letzter Sprung ans Ufer.

export const LKW = 27, AUTO = -18; // Tempo der Kolonne und des Gegenverkehrs (Einheiten je Sekunde)
export const TOP = 2.7;            // Höhe der Lkw-Dächer

export const LEVEL2 = {
  id: 'bruecke', name: 'Die Brücke', beats: 256, runUp: 52, runOut: 900, gate: 254, whole: true, warmUp: 1.5,
  speed: [[0, 36], [32, 38], [60, 40], [100, 41], [112, 46], [117, 45], [128, 41], [150, 39], [157, 47], [176, 45], [192, 45], [224, 44], [240, 48], [256, 50]],
  yaw: [[18, 30, .3], [38, 52, -.45], [80, 96, .3], [176, 190, -.35], [203, 218, .3]],
  pitch: [[106.5, 109.5, .38], [112, 116.5, -.76], [117, 120.5, .38], [129, 133.5, .47], [149, 152, -.47], [153.5, 157, -.47], [170, 174.5, .47],
    [192, 196, .09], [197, 202, -.18], [203, 208, .18], [209, 214, -.18], [215, 219, .09], [243, 246.5, .26], [248, 251.5, -.52], [251.8, 255, .26]],
  // Zweimal ums Tragseil hinauf, einmal zurück hinunter. Außen herum sieht man nur eine Vierteldrehung weit: In den
  // Drehungen liegen darum nur Muttern, Hindernisse erst danach auf gerader Strecke (geprüft in tests/sicht.test.mjs). Die kleinen Werte lassen die Fahrbahn im Sturm schwanken
  roll: [[134, 139.2, 1], [146.6, 151.2, 1], [160.8, 165.8, -1], [192, 196, .04], [197, 202, -.08], [203, 208, .08], [209, 214, -.08], [215, 219, .04]],
  // Kleiner als 0: außen auf dem Seil, das Seil unter den Füßen
  radius: [[129, 0], [133.5, -5.2], [169.5, -5.2], [174, 0]], drift: [], loops: [], strands: [],

  // Reihen wie im Werk: [Schlag, links Mitte rechts, Ideallinie, Zusatz]. Dazu kommen
  //  v langsamer Lieferwagen   a Auto auf der falschen Spur   L Lkw auf der falschen Spur   w wartendes Auto
  //  T Lkw mit Rampe (hinauflaufen)   t Lkw ohne Rampe (vom Dach davor hinüberspringen), d = Dauer auf dem Dach in Schlägen
  //  ggg Loch in der Fahrbahn   FFF Absprungkante für den ganz großen Sprung
  //  dach: 1 = Hindernis steht auf Dachhöhe, 2 = es fährt mit dem Lkw mit
  rows: [
    [7, '_x_', 2], [11, 'jjj', 2], [15, 'v_x', 1], [19, 'rrr', 1], [22.5, '_v_', 0], [26, 'xx_', 2], [29.5, 'jjj', 2],
    [34, '__a', 1], [38, 'a_a', 1], [42, '_a_', 0], [46, 'rrr', 0], [49.5, '_La', 0], [53.5, 'jjj', 0], [56.5, 'x_a', 1], [60, 'aL_', 2], [63.5, 'jjj', 2],
    [68, 'vTv', 1, { d: 3.2 }], [72, '_t_', 1, { d: 3.6 }], [74, 'rrr', 1, { dach: 1 }], [76.4, '_t_', 1, { d: 3.2 }], [80.4, 't__', 0, { d: 3.6 }], [82.4, 'jjj', 0, { dach: 2, lane: 0 }], [84.8, '_t_', 1, { d: 3.6 }], [86.8, 'rrr', 1, { dach: 1 }], [89.2, '_t_', 1, { d: 3 }],
    [95.5, 'x_x', 1], [98.5, 'jjj', 1], [101.5, '_x_', 0], [104.5, 'jjj', 0], [112, 'FFF', 1, { d: 4.5 }], [120, 'rrr', 1], [123, 'w_w', 1], [126, '_ww', 0],
    [133.6, 'jjj', 1], [141, 'rrr', 1], [144, 'xx_', 2], [146.4, 'jjj', 2],
    [158, 'x_x', 1], [160.6, 'rrr', 1], [167.6, 'jjj', 1], [170, '_xx', 0], [172.8, 'x_x', 1],
    [176, 'jjj', 2], [179, 'a_a', 1], [183, 'ggg', 1, { d: .62 }], [186.5, '_L_', 0], [190, 'rrr', 0],
    [193, 'x_x', 1], [196, 'ggg', 1, { d: .66 }], [199, 'xx_', 2], [202, 'rrr', 2], [205, 'ggg', 2, { d: .66 }], [208, '_xx', 0], [211, 'jjj', 0], [213.8, 'ggg', 0, { d: .7 }], [217, 'x_L', 1], [220.4, 'ggg', 1, { d: .7 }],
    [225, 'xT_', 1, { d: 3.3, v: 33 }], [229.1, '__t', 2, { d: 3.4, v: 33 }], [231, 'rrr', 2, { dach: 1 }], [233.3, '_t_', 1, { d: 3.2, v: 33 }],
    [239.5, 'x_x', 1], [242.3, 'jjj', 1], [245, 'rrr', 1], [248, 'FFF', 1, { d: 3.4 }]
  ],
  // Verkehr neben der Ideallinie: [Schlag, Spur, Art]
  traffic: [[70, 2, 'a'], [73.5, 2, 'a'], [76, 2, 'L'], [79, 2, 'a'], [83, 2, 'a'], [87, 2, 'L'], [91, 2, 'a'], [231.500, 0, 'a'], [235, 0, 'L']],
  slalom: [[135, 139.2], [160.9, 165.8]], // in den Drehungen schlängelt sich die Mutternspur
  jam: [[64.4, 64.4, 95], [221.6, 221.6, 240]], // Kolonne steht, bis der Roboter kommt: [Schlag des Anfahrens, gilt von, bis]
  truss: [66, 94], cable: [129.6, 174.6], pylon: 151.2, towers: [[17, 47], [182, 206]], basc: [106.8, 120.9], shore: [1.5, 251.2],
  // Lichtstimmung: [Schlag, Name]
  looks: [[0, 'klar'], [56, 'klar'], [92, 'dunst'], [122, 'dunst'], [146, 'wolken'], [158, 'sturm'], [238, 'sturm'], [250, 'gold'], [256, 'gold']],
  blitz: [147, 151, 156, 164, 172, 181, 188, 194, 201, 210, 216, 223, 230, 238],
  still: [112, 116.5], // Musik hält die Luft an
  camera: [
    [-7, 5.2, 1.0, 168, .5, .9, -6, 0, 0, 1.3], [-5.2, 4.6, 1.0, 140, .8, .9, 0, 0, 0, 1.2], [-2.6, 5.4, 1.5, 62, 3, .7, 8, 0, 0, 1.2], [-.6, 6.6, 2.4, 14, 9, .2, 9, 0, 0, 1.25], [1.6, 7.4, 3.3, 0, 12, 0, 5, 0, 0, 1.25],
    [31, 7.6, 3.4, 0, 12, 0, 4, 0, 0, 1.25], [66, 7.6, 3.5, 0, 12, 0, 5, 0, 0, 1.25], [69, 7.2, 3.1, 0, 13, 0, 8, 0, 0, 1.2], [92, 7.2, 3.1, 0, 13, 0, 8, 0, 0, 1.2], [94.5, 7.6, 3.5, 0, 12, 0, 4, 0, 0, 1.25],
    [106, 7.6, 3.4, 0, 12, 0, 4, 0, 0, 1.25], [109, 6.4, 2.3, 0, 13, 0, 10, 0, 0, 1.4], [111.6, 6.8, 2.4, 0, 12, 0, 12, 0, 0, 1.3], [113.2, 11, 8.5, -22, 8, .45, 14, 0, .2, -2.5], [114.8, 12, 9.5, -30, 9, .45, 14, 0, .3, -2], [116.4, 8.6, 4.8, -4, 11, .1, 10, 0, 0, .8], [118.4, 7.6, 3.6, 0, 12, 0, 5, 0, 0, 1.25],
    [129, 7.6, 3.4, 0, 12, 0, 5, 0, 0, 1.25], [133, 7.8, 3.6, 0, 11, 0, 10, 0, 0, 1.2], [148.6, 7.8, 3.6, 0, 11, 0, 9, 0, 0, 1.2], [150.8, 15, 6.5, 55, 3, .8, 12, 0, .5, 1.4], [153, 15, 6, 118, 4, .8, 14, 0, .5, 1.4], [155.6, 7, 3.2, 0, 12, 0, 12, 0, 0, 1.1],
    [170, 7.6, 3.4, 0, 12, 0, 12, 0, 0, 1.2], [176, 7.6, 3.4, 0, 12, 0, 6, 0, 0, 1.25], [223, 7.6, 3.4, 0, 12, 0, 6, 0, 0, 1.25], [226, 7.2, 3.1, 0, 13, 0, 8, 0, 0, 1.2], [236, 7.2, 3.1, 0, 13, 0, 8, 0, 0, 1.2],
    [245.6, 7.6, 3.3, 0, 12, 0, 7, 0, 0, 1.3], [248, 6.4, 2.4, 0, 14, 0, 12, 0, 0, 1.4], [249.7, 11, 5.5, -26, 8, .4, 12, 0, .2, 0], [251.6, 7.4, 3.6, 0, 14, 0, 8, 0, 0, 1.3], [256, 8.5, 3.6, 0, 20, 0, 8, 0, 0, 1.4]
  ]
};
