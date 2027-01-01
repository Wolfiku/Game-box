// ── Ton ───────────────────────────────────────────────────────────────────────
// Alles wird live erzeugt. Die Musik hängt an der Level-Uhr: wird das Spiel langsamer, wird auch die Musik langsamer.
import { clamp } from './path.js';

const hz = n => 440 * 2 ** ((n - 69) / 12);
// Akkorde (Grundton Bass, Töne) je zwei Takte: d-Moll, B, F, C. In der hellen Halle beginnt es auf F
const DARK = [[38, [62, 65, 69]], [34, [58, 62, 65]], [41, [60, 65, 69]], [36, [60, 64, 67]]], LIGHT = [[41, [65, 69, 72]], [36, [64, 67, 72]], [38, [62, 65, 69]], [34, [62, 65, 70]]];
// Was je Halle spielt: Kick, Snare, Hi-Hat (Dichte), Bass-Muster, Arpeggio, Fläche, Melodie, Metall
const MIX = [
  { kick: 1, snare: 0, hat: 1, bass: 1, arp: .35, pad: .5, lead: 0, metal: .2 }, { kick: 1, snare: 1, hat: 1, bass: 2, arp: .3, pad: .3, lead: 0, metal: 1 },
  { kick: 1, snare: 1, hat: 2, bass: 3, arp: .25, pad: .5, lead: 0, metal: .8 }, { kick: .9, snare: .6, hat: 1, bass: 1, arp: 1, pad: 1, lead: .5, metal: 0 },
  { kick: 1, snare: 1, hat: 2, bass: 3, arp: .6, pad: .2, lead: 0, metal: .4 }, { kick: 1, snare: 1, hat: 1, bass: 2, arp: .8, pad: .8, lead: 1, metal: 0 },
  { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .4, lead: .6, metal: .7 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: .8, pad: 1, lead: 1, metal: .3 }
];
const LEAD = [[0, 77], [3, 76], [6, 74], [8, 72], [14, 74], [16, 74], [22, 70], [24, 72], [32, 72], [35, 74], [38, 77], [40, 79], [46, 77], [48, 76], [54, 72], [56, 74]];

// Die Brücke: treibender, e-Moll, am Ende hell. Beim Sprung über die Klappbrücke bleibt nur der Wind
const SONG = {
  werk: { dark: DARK, light: LIGHT, bright: [5, 7], mix: MIX, lead: LEAD, low: -5, end: [41, [65, 69, 72, 77]], still: n => n >= 384 && n < 416 },
  bruecke: {
    dark: [[40, [59, 64, 67]], [36, [60, 64, 67]], [43, [59, 62, 67]], [38, [57, 62, 66]]], light: [[36, [64, 67, 72]], [38, [66, 69, 74]], [40, [64, 67, 71]], [43, [62, 67, 71]]], bright: [7], low: 0, end: [43, [67, 71, 74, 79]],
    lead: [[0, 76], [4, 79], [6, 78], [8, 76], [12, 74], [14, 76], [20, 71], [24, 72], [32, 74], [36, 79], [38, 81], [40, 83], [46, 81], [48, 79], [52, 78], [56, 74], [60, 71]],
    mix: [
      { kick: 1, snare: .6, hat: 1, bass: 2, arp: .7, pad: .9, lead: 0, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: .9, pad: .5, lead: .6, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .5, pad: .4, lead: .8, metal: .7 }, { kick: 1, snare: 1, hat: 1, bass: 1, arp: 1, pad: 1, lead: 0, metal: .3 },
      { kick: .9, snare: .5, hat: 2, bass: 2, arp: 1, pad: 1, lead: .9, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .4, pad: .8, lead: 0, metal: .5 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .6, lead: .8, metal: 1 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .3 }],
    still: n => n >= 448 && n < 466 || n >= 992 && n < 1005, hits: [466]
  },
  // Der Staudamm: ruhiger Morgen, dann h-Moll und Druck. Beim Dammbruch und in der Luft hält die Musik den Atem an
  staudamm: {
    dark: [[35, [59, 62, 66]], [43, [59, 62, 67]], [38, [57, 62, 66]], [33, [57, 61, 64]]], light: [[38, [62, 66, 69]], [33, [61, 64, 69]], [35, [62, 66, 71]], [43, [62, 67, 71]]], bright: [0, 7], low: 0, end: [38, [66, 69, 74, 78]],
    lead: [[0, 78], [3, 76], [6, 74], [8, 73], [14, 74], [16, 71], [22, 74], [24, 78], [32, 79], [35, 78], [38, 76], [40, 74], [46, 76], [48, 73], [54, 74], [56, 71], [60, 73]],
    mix: [
      { kick: .9, snare: .5, hat: 1, bass: 1, arp: 1, pad: 1, lead: .6, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .8, lead: .5, metal: .3 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: .5, pad: .4, lead: 0, metal: 1 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .4, pad: .6, lead: .8, metal: .7 },
      { kick: 1, snare: 1, hat: 1, bass: 3, arp: .9, pad: .3, lead: 0, metal: 1 }, { kick: 1, snare: .8, hat: 2, bass: 2, arp: 1, pad: 1, lead: .9, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .7, pad: .5, lead: .5, metal: .5 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .3 }],
    still: n => n >= 118 && n < 130 || n >= 380 && n < 400 || n >= 648 && n < 666 || n >= 992 && n < 1008, hits: [130, 400, 666]
  },
  // Die Stadt: Neonnacht in a-Moll. Beim großen Sprung und im Stromausfall bleibt nur die Luft
  stadt: {
    dark: [[33, [57, 60, 64]], [41, [57, 60, 65]], [36, [55, 60, 64]], [43, [55, 59, 62]]], light: [[41, [60, 65, 69]], [43, [62, 67, 71]], [45, [60, 64, 69]], [36, [60, 64, 67]]], bright: [2, 7], low: 0, end: [36, [64, 67, 72, 76]],
    lead: [[0, 76], [2, 79], [6, 81], [10, 79], [12, 76], [16, 77], [20, 76], [22, 72], [28, 74], [32, 76], [34, 79], [38, 84], [42, 83], [44, 79], [48, 79], [52, 77], [54, 74], [58, 71], [60, 74]],
    mix: [
      { kick: 1, snare: .8, hat: 2, bass: 2, arp: .8, pad: .8, lead: .4, metal: .3 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .8, metal: 0 },
      { kick: 1, snare: .9, hat: 1, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .7, pad: .5, lead: .7, metal: .5 },
      { kick: 1, snare: .7, hat: 1, bass: 2, arp: 1, pad: 1, lead: 0, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .6, pad: .4, lead: .6, metal: 1 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .7, lead: .5, metal: .9 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .3 }],
    still: n => n >= 310 && n < 329 || n >= 502 && n < 558 || n >= 992 && n < 1006, hits: [329, 558]
  },
  // Der Freizeitpark: D-Dur und Drehorgel im Kopf. Oben auf dem Lift, im Kanonenrohr und in der Luft hält alles kurz inne
  park: {
    dark: [[35, [59, 62, 66]], [31, [59, 62, 67]], [38, [57, 62, 66]], [33, [57, 61, 64]]], light: [[38, [62, 66, 69]], [33, [61, 64, 69]], [35, [62, 66, 71]], [31, [62, 67, 71]]], bright: [0, 2, 3, 7], low: 0, end: [38, [62, 66, 69, 74]],
    lead: [[0, 78], [2, 81], [4, 86], [6, 85], [8, 81], [12, 78], [16, 76], [18, 79], [20, 85], [22, 83], [24, 79], [28, 76], [32, 74], [34, 78], [36, 83], [38, 81], [40, 78], [44, 74], [48, 79], [50, 83], [52, 86], [54, 85], [56, 83], [58, 81], [60, 79], [62, 76]],
    mix: [
      { kick: 1, snare: .8, hat: 2, bass: 2, arp: .8, pad: .7, lead: .8, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .6, lead: .5, metal: .4 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .8, lead: 1, metal: 0 }, { kick: 1, snare: .7, hat: 1, bass: 2, arp: 1, pad: 1, lead: .9, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .4, lead: .3, metal: .8 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .7, pad: .6, lead: .7, metal: .5 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .8, metal: .3 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .2 }],
    still: n => n >= 134 && n < 150 || n >= 896 && n < 906 || n >= 908 && n < 926 || n >= 1004 && n < 1012, hits: [150, 926]
  },
  // Der Hafen: Nachtschicht in d-Moll, schwer und mechanisch. Beim Sprung ins Dock und vom Leuchtturm hält alles den Atem an
  hafen: {
    dark: [[38, [57, 62, 65]], [34, [58, 62, 65]], [41, [57, 60, 65]], [36, [55, 60, 64]]], light: [[34, [62, 65, 70]], [36, [64, 67, 72]], [38, [62, 65, 69]], [41, [65, 69, 72]]], bright: [2, 7], low: 0, end: [41, [65, 69, 72, 77]],
    lead: [[0, 74], [3, 77], [6, 81], [8, 79], [12, 77], [16, 74], [19, 77], [22, 82], [24, 81], [30, 77], [32, 77], [35, 81], [38, 84], [40, 86], [44, 84], [48, 79], [51, 76], [54, 79], [56, 84], [60, 81]],
    mix: [
      { kick: 1, snare: .7, hat: 1, bass: 2, arp: .7, pad: .8, lead: .3, metal: .9 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .5, lead: .8, metal: .5 },
      { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 1, bass: 3, arp: .6, pad: .8, lead: .3, metal: 1 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .7, pad: .5, lead: .7, metal: .8 }, { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: .9, lead: .8, metal: .2 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .9, metal: .4 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }],
    still: n => n >= 354 && n < 373 || n >= 937 && n < 956, hits: [373, 956]
  },
  // Der Flughafen: letztes Level der Welt, in e-Moll mit Aufwind. Zehn Teile statt acht; bei den großen Sprüngen bleibt nur die Luft
  flughafen: {
    dark: [[40, [59, 64, 67]], [36, [60, 64, 67]], [43, [59, 62, 67]], [38, [57, 62, 66]]], light: [[36, [64, 67, 72]], [38, [66, 69, 74]], [40, [64, 67, 71]], [43, [67, 71, 74]]], bright: [2, 5, 8, 9], low: 0, end: [43, [67, 71, 74, 79]],
    lead: [[0, 76], [3, 79], [6, 83], [8, 81], [12, 79], [16, 79], [19, 76], [22, 79], [24, 84], [28, 83], [32, 83], [35, 86], [38, 88], [40, 86], [44, 83], [48, 81], [51, 78], [54, 81], [56, 86], [60, 78]],
    mix: [
      { kick: 1, snare: .8, hat: 2, bass: 2, arp: .8, pad: .6, lead: .3, metal: .9 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .9, metal: .3 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .6, pad: .4, lead: .3, metal: 1 },
      { kick: 1, snare: .9, hat: 2, bass: 3, arp: .9, pad: .8, lead: .7, metal: .2 }, { kick: 1, snare: .8, hat: 1, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .7, lead: .6, metal: .6 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .5, lead: .8, metal: .8 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .9, lead: 1, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .3 }],
    still: n => n >= 366 && n < 384 || n >= 748 && n < 767 || n >= 1122 && n < 1142, hits: [384, 767, 1142]
  },
  // Absturz im Schnee: h-Moll, anfangs karg wie der Sturm, unterm Polarlicht weit, im Lavafeld schwer
  absturz: {
    dark: [[35, [54, 59, 62]], [43, [55, 59, 62]], [38, [57, 62, 66]], [33, [57, 61, 64]]], light: [[43, [59, 62, 67]], [38, [62, 66, 69]], [35, [59, 62, 66]], [33, [61, 64, 69]]], bright: [2, 5, 6], low: 0, end: [38, [62, 66, 69, 74]],
    lead: [[0, 71], [4, 74], [6, 78], [8, 76], [14, 74], [16, 71], [20, 74], [22, 79], [24, 78], [30, 74], [32, 78], [36, 81], [38, 83], [40, 81], [44, 78], [48, 76], [52, 73], [54, 76], [56, 81], [60, 78]],
    mix: [
      { kick: 1, snare: .7, hat: 1, bass: 2, arp: .5, pad: .9, lead: .2, metal: .7 }, { kick: 1, snare: .9, hat: 2, bass: 3, arp: .8, pad: .7, lead: .7, metal: .2 },
      { kick: 1, snare: .9, hat: 1, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: .8, hat: 2, bass: 3, arp: 1, pad: .8, lead: .5, metal: .3 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .5, lead: .6, metal: .9 }, { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .6, lead: .7, metal: 1 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .9, lead: 1, metal: .6 }],
    still: n => n >= 368 && n < 387 || n >= 664 && n < 684 || n >= 1044 && n < 1063, hits: [387, 684, 1063]
  },
  // Der Eisfall: fis-Moll in der blauen Schlucht, hinterm Vorhang nur Glocken, über den Wolken geht A-Dur auf
  eisfall: {
    dark: [[42, [57, 61, 66]], [38, [57, 62, 66]], [33, [57, 61, 64]], [40, [56, 59, 64]]], light: [[38, [62, 66, 69]], [40, [64, 68, 71]], [42, [61, 66, 69]], [33, [61, 64, 69]]], bright: [4, 5, 7, 8], low: 0, end: [33, [64, 69, 73, 76]],
    lead: [[0, 78], [3, 81], [6, 85], [10, 83], [14, 81], [16, 80], [20, 83], [22, 88], [24, 85], [30, 81], [32, 81], [35, 85], [38, 86], [40, 88], [44, 85], [48, 83], [50, 80], [54, 83], [56, 85], [60, 81]],
    mix: [
      { kick: 1, snare: .8, hat: 1, bass: 2, arp: .7, pad: .9, lead: .3, metal: .5 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .7, lead: .9, metal: .3 },
      { kick: 1, snare: .6, hat: 1, bass: 2, arp: 1, pad: 1, lead: .7, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .8, lead: .8, metal: .4 },
      { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .9, lead: .7, metal: .6 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .5, lead: .8, metal: 1 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .4 }],
    still: n => n >= 494 && n < 514 || n >= 757 && n < 774 || n >= 1044 && n < 1062, hits: [514, 774, 1062]
  },
  // Die Kristallhöhle: cis-Moll und viele Glocken. Im Dom und in der Orgel geht E-Dur auf, beim Einsturz treibt der Bass
  kristall: {
    dark: [[37, [56, 61, 64]], [33, [57, 61, 64]], [40, [56, 59, 64]], [35, [54, 59, 63]]], light: [[33, [61, 64, 69]], [40, [64, 68, 71]], [35, [63, 66, 71]], [37, [61, 64, 68]]], bright: [1, 3, 6, 7, 8], low: 0, end: [40, [64, 68, 71, 76]],
    lead: [[0, 80], [2, 83], [4, 88], [7, 87], [10, 83], [12, 80], [16, 81], [18, 85], [20, 88], [23, 90], [26, 88], [28, 85], [32, 83], [34, 87], [36, 92], [39, 90], [42, 87], [44, 83], [48, 85], [50, 88], [52, 87], [55, 83], [58, 80], [60, 78]],
    mix: [
      { kick: 1, snare: .7, hat: 1, bass: 2, arp: 1, pad: .9, lead: .4, metal: 0 }, { kick: 1, snare: .8, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .5, pad: .5, lead: .3, metal: 1 }, { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: .9, metal: 0 },
      { kick: 1, snare: .8, hat: 2, bass: 2, arp: 1, pad: 1, lead: .8, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .8, lead: .7, metal: .3 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .7, lead: .8, metal: .9 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }],
    still: n => n >= 744 && n < 762 || n >= 1044 && n < 1062, hits: [762, 1062]
  },
  // Die Gletscherbahn: Walzertraum in g-Moll, im Maschinenhaus stampft es, über den Wolken geht B-Dur auf, im Sturm treibt der Bass
  gletscher: {
    dark: [[43, [58, 62, 67]], [39, [58, 63, 67]], [34, [58, 62, 65]], [41, [57, 60, 65]]], light: [[34, [62, 65, 70]], [41, [65, 69, 72]], [39, [63, 67, 70]], [43, [62, 67, 70]]], bright: [1, 4, 5, 7, 8], low: 0, end: [34, [65, 70, 74, 77]],
    lead: [[0, 79], [3, 82], [6, 86], [8, 84], [11, 82], [14, 79], [16, 82], [19, 87], [22, 86], [26, 82], [30, 79], [32, 77], [35, 82], [38, 86], [41, 89], [44, 86], [48, 84], [51, 81], [54, 84], [57, 86], [60, 82], [62, 81]],
    mix: [
      { kick: 1, snare: .8, hat: 1, bass: 2, arp: .8, pad: .7, lead: .5, metal: .6 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .9, lead: 1, metal: .1 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .6, pad: .4, lead: .3, metal: 1 }, { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: .7, metal: .3 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .9, lead: .9, metal: .5 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .6, lead: .6, metal: 1 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .8, lead: .9, metal: .4 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }],
    still: n => n >= 363 && n < 382 || n >= 768 && n < 788, hits: [382, 788]
  },
  // Die heißen Quellen: Fünftonleiter in e-Moll wie auf der Koto, am See bricht G-Dur durch, im Dampfsturm rast alles, am Ende glühen tiefe Töne
  quellen: {
    dark: [[40, [59, 64, 67]], [36, [59, 64, 67]], [43, [59, 62, 67]], [38, [57, 62, 66]]], light: [[43, [62, 67, 71]], [38, [62, 66, 69]], [40, [64, 67, 71]], [36, [64, 67, 72]]], bright: [2, 4, 5], low: 0, end: [43, [67, 71, 74, 79]],
    lead: [[0, 76], [1, 79], [2, 81], [4, 83], [6, 81], [7, 79], [8, 76], [11, 74], [12, 76], [14, 79], [16, 83], [17, 86], [18, 88], [20, 86], [22, 83], [24, 81], [26, 83], [28, 79], [30, 76], [32, 74], [33, 76], [34, 79], [36, 81], [38, 83], [40, 86], [43, 83], [46, 81], [48, 88], [50, 86], [52, 83], [54, 81], [56, 79], [58, 81], [60, 76], [62, 74]],
    mix: [
      { kick: 1, snare: .9, hat: 2, bass: 2, arp: .8, pad: .7, lead: .9, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .8, metal: .5 },
      { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .5, lead: .4, metal: .8 },
      { kick: 1, snare: .9, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .9, lead: .9, metal: .5 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: .7, pad: .6, lead: .8, metal: 1 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .7, lead: .7, metal: 1 },
      { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: .8, lead: .9, metal: .8 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .9, pad: .7, lead: 1, metal: 1 }],
    still: n => n >= 508 && n < 526 || n >= 853 && n < 871, hits: [526, 871]
  },
  // Pinball: läuft im Kreis (vier Teile je Runde) und rutscht jede Runde einen Halbton höher. Funk in c-Moll, unten hell in Es
  pinball: {
    rund: 448, dark: [[36, [58, 63, 67]], [41, [60, 63, 69]], [44, [60, 63, 67]], [43, [59, 65, 67]]], light: [[39, [63, 67, 70]], [36, [63, 67, 72]], [44, [63, 68, 72]], [46, [62, 65, 70]]], bright: [2], low: 0, end: [39, [67, 70, 75]],
    lead: [[0, 79], [2, 82], [3, 84], [6, 82], [8, 79], [11, 77], [14, 75], [16, 77], [19, 79], [22, 84], [24, 87], [27, 84], [30, 82], [32, 84], [34, 87], [35, 89], [38, 87], [40, 84], [43, 82], [46, 79], [48, 80], [51, 79], [54, 75], [56, 74], [59, 77], [62, 79]],
    mix: [{ kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: .5, lead: 1, metal: .3 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: .8, pad: .6, lead: .5, metal: .9 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .4 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: .8, metal: .5 }],
    still: n => n >= 4 && n < 12 || n >= 412, hits: [12, 108]
  },
  // Geheimweg: dieselbe Harmonie, aber weit und schwebend. In der Röhre pulst nur der Bass
  schiff: {
    dark: [[38, [57, 62, 65]], [34, [58, 62, 65]], [41, [57, 60, 65]], [36, [55, 60, 64]]], light: [[34, [62, 65, 70]], [41, [65, 69, 72]], [36, [64, 67, 72]], [38, [62, 65, 69]]], bright: [5, 6, 7], low: 0, end: [34, [65, 70, 74, 77]],
    lead: [[0, 81], [6, 86], [12, 84], [16, 81], [24, 77], [30, 79], [32, 84], [38, 88], [44, 86], [48, 81], [54, 77], [58, 79], [62, 81]],
    mix: [...Array(5).fill({ kick: 1, snare: 1, hat: 1, bass: 3, arp: 1, pad: .7, lead: 0, metal: .2 }), { kick: 1, snare: .6, hat: 1, bass: 2, arp: 1, pad: 1, lead: .7, metal: 0 }, { kick: 1, snare: 1, hat: 2, bass: 2, arp: 1, pad: 1, lead: 1, metal: .2 }, { kick: 1, snare: 1, hat: 2, bass: 3, arp: 1, pad: 1, lead: 1, metal: .1 }],
    still: n => n >= 660 && n < 700 && n % 16 > 7 || n >= 890 && n < 908, hits: [644, 708, 908]
  }
};

export class Sound {
  constructor() { this.on = true; this.step = null; this.clock = 0; this.combo = 0; this.comboAt = 0; this.alt = []; this.zuletzt = {}; this.ziele = new Map(); }
  setSong(id) { this.song = SONG[id] || SONG.werk; }
  // Pinball: jede Runde einen Halbton höher
  runde(nr) { const S = SONG.pinball, k = (nr - 1) % 7, h = C => C.map(([r, c]) => [r + k, c.map(v => v + k)]); this.song = { ...S, dark: h(S.dark), light: h(S.light), lead: S.lead.map(([p, v]) => [p, v + k]) }; }
  // Browser geben den Ton erst nach einer Berührung frei
  unlock() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { this.build(new C({ latencyHint: 'balanced' })); } catch { return; } }
    if (this.ctx.state !== 'running' && !this.held) this.ctx.resume().catch(() => {});
  }
  // Räumt auf und passt auf: Verklungene Töne werden abgehängt, sonst rechnet Safari sie für immer weiter, bis der Ton ruckelt.
  // Ist der Ton trotzdem weg (unterbrochen, hängt oder ungültige Werte), wird er fortgesetzt oder neu aufgebaut
  pflege(now) {
    const c = this.ctx; if (!c) return; if (now - (this.geputzt ?? 0) > 400) { this.geputzt = now; const t = c.currentTime; if (this.alt.length) this.alt = this.alt.filter(([e, n]) => e > t || (n.disconnect(), false)); }
    if (this.held || document.hidden || now - (this.geprüft ?? 0) < 1000) return; const t = c.currentTime, pause = now - (this.geprüft ?? 0) > 2500; this.geprüft = now;
    if (c.state !== 'running') { this.stand = -1; c.resume().catch(() => {}); return; }
    this.probe.getFloatTimeDomainData(this.werte); const kaputt = !Number.isFinite(this.werte[0] + this.werte[this.werte.length - 1]); this.steht = !pause && t === this.stand ? this.steht + 1 : 0; this.stand = t;
    if (kaputt || this.steht > 1) this.neu();
  }
  neu() { const c = this.ctx, C = window.AudioContext || window.webkitAudioContext; try { this.build(new C({ latencyHint: 'balanced' })); } catch { return; } this.steht = 0; this.stand = -1; this.ctx.resume().catch(() => {}); c.close?.().catch(() => {}); }
  // Regler sanft ans Ziel, aber nur wenn sich wirklich etwas ändert. Jeder Befehl bleibt sonst in der Warteschlange
  ziel(param, v, tau) { const a = this.ziele.get(param); if (a !== undefined && Math.abs(a - v) <= Math.abs(a) * .04 + 1e-4 && (v !== 0 || a === 0)) return; this.ziele.set(param, v); param.cancelScheduledValues(this.ctx.currentTime); param.setTargetAtTime(v, this.ctx.currentTime, tau); }
  spaeter(node, ende) { this.alt.push([ende + .15, node]); return node; }
  build(c) {
    this.alt = []; this.zuletzt = {}; this.ziele = new Map(); this.wasser = null; this.step = null; this.comboAt = 0;
    this.ctx = c; const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = .18; comp.connect(c.destination); this.probe = c.createAnalyser(); this.probe.fftSize = 256; this.werte = new Float32Array(256); comp.connect(this.probe);
    this.master = G(this.on ? .85 : 0, comp); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.connect(this.master);
    this.music = G(.62, this.lp); this.fx = G(.8, this.master); this.duck = G(1, this.music); this.drums = G(1, this.music);
    const d = c.createDelay(1), f = G(.36, d), h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 500; d.delayTime.value = 60 / 128 * .75; d.connect(h); h.connect(f); h.connect(this.duck); this.echo = G(.4, d);
    // Hall: abklingendes Rauschen
    const len = c.sampleRate * 2.2 | 0, kurz = c.sampleRate * 1.5 | 0, ir = c.createBuffer(2, kurz, c.sampleRate); for (let k = 0; k < 2; k++) { const a = ir.getChannelData(k); for (let i = 0; i < kurz; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2 * Math.min(1, (kurz - i) / 4000); } const rv = c.createConvolver(); rv.buffer = ir; const rg = G(.5, this.lp); rv.connect(rg); this.verb = G(.5, rv);
    const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; this.nb = nb;
    const ws = c.createWaveShaper(), cv = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cv[i] = Math.tanh(x * 3.2); } ws.curve = cv; this.dirt = G(.5, ws); ws.connect(this.duck);
  }
  setOn(v) { this.on = v; if (this.ctx) this.master.gain.setTargetAtTime(v ? .85 : 0, this.ctx.currentTime, .03); }
  hold(v) { this.held = v; if (this.ctx) (v ? this.ctx.suspend() : this.ctx.resume()).catch?.(() => {}); }

  env(at, peak, dur, to, atk = .004) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(peak, at + atk); g.gain.exponentialRampToValueAtTime(.0001, at + dur); g.connect(to); return this.spaeter(g, at + dur); }
  osc(type, f, at, dur, to, f2, slide) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + (slide || dur)); o.connect(to); o.start(at); o.stop(at + dur + .02); return this.spaeter(o, at + dur); }
  noise(at, dur, peak, type, f, q, to, f2) { const s = this.ctx.createBufferSource(); s.buffer = this.nb; s.loop = true; const b = this.ctx.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, at); if (f2) b.frequency.exponentialRampToValueAtTime(f2, at + dur); s.connect(b); b.connect(this.env(at, peak, dur, to)); s.start(at, Math.random() * .5); s.stop(at + dur + .02); this.spaeter(s, at + dur); this.spaeter(b, at + dur); }

  // Jedes Bild: beat = Stelle im Level, rate = Tempo der Level-Uhr (1 = normal)
  play(beat, rate) {
    if (!this.ctx || this.ctx.state !== 'running') { this.step = null; return; }
    this.ziel(this.lp.frequency, rate > .8 ? 18000 : 260 + rate * 1500, .06);
    if (rate < .02) return; const ahead = beat + .22 / (60 / 128) * rate; let n = this.step;
    if (n === null || Math.abs(n / 4 - beat) > 2) n = Math.ceil(beat * 4);
    for (; n / 4 < ahead; n++) this.tick(n, Math.max(this.ctx.currentTime, this.ctx.currentTime + (n / 4 - beat) * 60 / 128 / rate)); this.step = n;
  }
  menu(dt) { this.clock += dt * 128 / 60 * .75; if (!this.ctx || this.ctx.state !== 'running') return; this.ziel(this.lp.frequency, 9000, .3); const n = Math.floor(this.clock * 2); if (n === this.mstep) return; this.mstep = n; const at = this.ctx.currentTime + .03, [root, ch] = LIGHT[(n >> 4) % 4]; if (n % 16 === 0) { this.pad(at, root + 12, ch, 5.6, .7); } if ([0, 3, 6, 8, 11, 13].includes(n % 16)) this.pluck(at, ch[(n * 5) % 3] + 12 * ((n % 5) % 2), .1, .9); }
  tick(n, at) {
    const S = this.song ??= SONG.werk; if (S.rund) n = (n % S.rund + S.rund) % S.rund;
    if (n < 0) { if (n === -46 || n === -26) this.pad(at, 26, [50, 57, 62], 4, .8); if (n === -36) this.noise(at, 1, .16, 'bandpass', 220, 1.1, this.drums, 4200); if (n >= -26 && n % 2 === 0) this.kick(at, .35 + (n + 26) / 60); if (n > -16) this.noise(at, .05, .05 + (n + 16) * .008, 'highpass', 7000, .5, this.drums); if (n === -16) this.noise(at, 1.8, .22, 'bandpass', 300, 1.2, this.drums, 6000); return; }
    const bar = n >> 4, q = n & 15, z = Math.min(S.mix.length - 1, n >> 7), m = S.mix[z], pos = (n >> 5) & 3, zoneStep = n & 127, bright = S.bright.includes(z), chords = bright ? S.light : S.dark, [root, ch] = chords[pos];
    const ende = S.mix.length * 128; if (n >= ende) { if (n === ende) { this.impact(at); this.pad(at, ...S.end, 9, 1.2); } return; }
    const fill = zoneStep >= 120, open = S.still(n); // im Kern setzt das Schlagzeug kurz aus
    if (zoneStep === 0) this.impact(at); if (zoneStep === 96) this.noise(at, 3.6, .13, 'bandpass', 250, 1.5, this.drums, 7000);
    if (q % 4 === 0 && m.kick && !open && !(fill && q > 7)) this.kick(at, m.kick);
    if (q % 8 === 4 && m.snare && !open) this.snare(at, m.snare); if (fill && q >= 8) this.snare(at, .3 + (q - 8) * .08);
    if (m.hat && (q % 4 === 2 || (m.hat > 1 && q % 2 === 0) || (m.hat > 1 && bar % 2 && q % 2))) this.noise(at, q % 4 === 2 ? .09 : .03, q % 4 === 2 ? .17 : .08, 'highpass', 8200, .7, this.drums);
    if (m.metal && [3, 6, 11, 14].includes(q) && (bar + q) % 2 === 0) this.clank(at, m.metal * .13);
    const B = [[], [0, 3, 6, 8, 11, 14], [2, 3, 6, 7, 10, 11, 14, 15], [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15]][m.bass]; if (S.hits?.includes(n)) this.impact(at); if (B.includes(q) && !open) this.bass(at, root + (q === 14 || q === 7 ? 12 : 0), .42, m.bass > 2);
    if (m.arp && (q % 2 === 0 || m.arp > .7)) this.pluck(at, ch[[0, 1, 2, 1, 2, 0, 1, 2][(n * 3) & 7]] + (n % 3 === 0 ? 12 : 0), .085 * m.arp, .22 + m.arp * .1);
    if (m.pad && (n & 31) === 0) this.pad(at, root + 12, ch, 3.7, .5 * m.pad);
    if (m.lead) { const l = S.lead.find(l => l[0] === (n & 63)); if (l && !(open && S !== SONG.werk)) this.lead(at, l[1] + (bright ? 0 : S.low), .11 * m.lead); }
  }
  kick(at, v) { this.osc('sine', 165, at, .3, this.env(at, .95 * v, .3, this.drums, .001), 42, .09); this.noise(at, .012, .3 * v, 'highpass', 3000, .5, this.drums); const g = this.duck.gain; g.cancelScheduledValues(at); g.setValueAtTime(.3, at); g.linearRampToValueAtTime(1, at + .22); }
  snare(at, v) { this.noise(at, .17, .42 * v, 'bandpass', 1900, .6, this.drums); this.osc('triangle', 210, at, .1, this.env(at, .3 * v, .1, this.drums, .001), 130); this.noise(at, .2, .12 * v, 'highpass', 5000, .5, this.verb); }
  clank(at, v) { const g = this.env(at, v, .16, this.verb, .001); g.connect(this.drums); for (const f of [523, 811, 1287, 1933]) this.osc('square', f * (1 + Math.random() * .01), at, .15, g); }
  bass(at, n, v, dirty) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 7; f.frequency.setValueAtTime(dirty ? 1500 : 950, at); f.frequency.exponentialRampToValueAtTime(160, at + .14); f.connect(this.env(at, v, .17, dirty ? this.dirt : this.duck)); this.spaeter(f, at + .17); this.osc('sawtooth', hz(n), at, .16, f); this.osc('square', hz(n - 12), at, .16, f); }
  pluck(at, n, v, dur) { const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 3; f.frequency.setValueAtTime(4200, at); f.frequency.exponentialRampToValueAtTime(700, at + dur); const e = this.env(at, v, dur, this.duck); f.connect(e); this.spaeter(f, at + dur); e.connect(this.echo); this.osc('sawtooth', hz(n), at, dur, f); this.osc('square', hz(n) * 1.005, at, dur, f); }
  lead(at, n, v) { const e = this.env(at, v, .5, this.duck, .012); e.connect(this.echo); e.connect(this.verb); this.osc('sawtooth', hz(n), at, .5, e); this.osc('sawtooth', hz(n) * 1.008, at, .5, e); this.osc('square', hz(n - 12), at, .5, e); }
  pad(at, root, ch, dur, v) { const f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, at); f.frequency.linearRampToValueAtTime(1700, at + dur * .6); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05 * v, at + .35); g.gain.setValueAtTime(.05 * v, at + dur - .4); g.gain.linearRampToValueAtTime(0, at + dur); f.connect(g); this.spaeter(f, at + dur); this.spaeter(g, at + dur); g.connect(this.duck); g.connect(this.verb); for (const n of [root, ...ch]) for (const d of [.996, 1.004]) this.osc('sawtooth', hz(n) * d, at, dur, f); }
  // Rauschen des Wassers, läuft durch. v: 0 still … 1 direkt im Nacken
  roar(v) {
    if (!this.ctx || (!this.wasser && !v)) return;
    if (!this.wasser) { const c = this.ctx, s = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nb; s.loop = true; s.playbackRate.value = .5; lp.type = 'lowpass'; lp.Q.value = .4; g.gain.value = 0; s.connect(lp); lp.connect(g); g.connect(this.fx); s.start(); this.wasser = { lp, g }; }
    this.ziel(this.wasser.lp.frequency, 240 + 1500 * v * v, .15); this.ziel(this.wasser.g.gain, v * .34, .12);
  }
  impact(at) { this.osc('sine', 95, at, 1.3, this.env(at, .8, 1.3, this.drums, .002), 28); this.noise(at, 1.5, .35, 'lowpass', 5200, .4, this.verb, 200); this.noise(at, .8, .2, 'highpass', 4000, .4, this.drums); }

  sfx(name, v = 1) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.on) return; const t = this.ctx.currentTime; if (t - (this.zuletzt[name] ?? -1) < .045) return; this.zuletzt[name] = t; const F = this.fx, E = (p, d, a) => this.env(t, p * v, d, F, a);
    if (name === 'jump') { this.osc('triangle', 260, t, .2, E(.3, .2), 720); this.noise(t, .22, .12, 'bandpass', 700, 1, F, 2600); }
    else if (name === 'roll') { this.noise(t, .34, .26, 'bandpass', 1700, 1.3, F, 320); this.osc('sine', 200, t, .22, E(.22, .22), 80); }
    else if (name === 'lane') this.noise(t, .13, .13, 'bandpass', 1300, 1.4, F, 2900);
    else if (name === 'land') { this.osc('sine', 140, t, .1, E(.32, .1, .001), 55); this.noise(t, .06, .1, 'lowpass', 1200, .5, F); }
    else if (name === 'nut') { this.combo = t - this.comboAt < .7 ? Math.min(this.combo + 1, 14) : 0; this.comboAt = t; const n = [74, 77, 79, 81, 84][this.combo % 5] + 12 * Math.min(1, this.combo / 5 | 0); const e = E(.12, .3, .001); e.connect(this.echo); this.osc('sine', hz(n), t, .28, e); this.osc('sine', hz(n) * 2.76, t, .09, E(.05, .09, .001)); }
    else if (name === 'smash') { this.noise(t, .3, .4, 'bandpass', 900, .7, F, 200); this.clank(t, .3); this.osc('square', 130, t, .18, E(.2, .18), 50); }
    else if (name === 'crash') { this.noise(t, .8, .6, 'lowpass', 5000, .6, F, 120); this.clank(t, .5); this.clank(t + .07, .3); this.osc('sawtooth', 190, t, .5, E(.35, .5, .001), 32); }
    else if (name === 'title') { this.noise(t, 1, .5, 'lowpass', 3000, .6, F, 90); for (let i = 0; i < 6; i++) this.clank(t + i * .06 + Math.random() * .03, .28); this.osc('sine', 110, t, .7, E(.6, .7, .001), 30); }
    else if (name === 'licht') { this.osc('sine', 74, t, .2, E(.85, .2, .001), 38); this.noise(t, .09, .55 * v, 'bandpass', 1500, .8, F, 500); this.clank(t, .1 * v); this.osc('sawtooth', 100, t, .35, E(.03, .35, .02)); }
    else if (name === 'start') { this.noise(t, .9, .8, 'bandpass', 500, .7, F, 4200); this.osc('sawtooth', 70, t, .7, E(.22, .7, .01), 240); this.osc('sine', 120, t, .4, E(.8, .4, .001), 36); }
    else if (name === 'land2') { this.osc('sine', 120, t, .6, E(.75, .6, .001), 32); this.noise(t, .5, .32, 'lowpass', 2600, .6, F, 120); this.clank(t, .3); this.clank(t + .05, .16); }
    else if (name === 'boot') [62, 69, 74, 81].forEach((n, i) => this.osc('square', hz(n), t + i * .07, .1, this.env(t + i * .07, .07, .1, F)));
    else if (name === 'tor') { this.osc('sine', 88, t, .4, E(.7, .4, .001), 34); this.noise(t, .3, .4, 'lowpass', 1800, .6, F, 140); this.clank(t, .28); this.noise(t + .2, .5, .2, 'bandpass', 420, .9, F, 2400); }
    else if (name === 'portal') this.noise(t, .5, .3 * v, 'bandpass', 400, .8, F, 3200);
    else if (name === 'gate') { this.osc('sawtooth', 48, t, 3.4, E(.16, 3.4, .5), 62); this.noise(t, 3.4, .22, 'lowpass', 260, 1, F); }
    else if (name === 'dach') { this.osc('sine', 120, t, .14, E(.4, .14, .001), 60); this.clank(t, .1 * v); this.noise(t, .1, .16, 'bandpass', 700, 1.2, F); }
    else if (name === 'hupe') for (const f of v > .9 ? [155, 196, 233] : [392, 494]) { const e = this.ctx.createBiquadFilter(); e.type = 'lowpass'; e.frequency.value = v > .9 ? 1300 : 2200; this.spaeter(e, t + .9); e.connect(E(v > .9 ? .24 : .34, v > .9 ? .8 : .34, .02)); this.osc('sawtooth', f * 1.03, t, v > .9 ? .8 : .34, e, f * .97); }
    else if (name === 'wusch') { this.noise(t, .42, .5 * v, 'bandpass', 2600, .8, F, 240); this.osc('sawtooth', 210, t, .4, E(.11, .4, .02), 82); }
    else if (name === 'zisch') { this.noise(t, .7, .34 * v, 'bandpass', 1900, .6, F, 700); this.noise(t, .3, .18 * v, 'highpass', 5200, .6, F); }
    else if (name === 'donner') { this.noise(t, 2.4, .55 * v, 'lowpass', 900, .5, F, 60); this.noise(t, .16, .3 * v, 'highpass', 1800, .5, F); this.osc('sine', 62, t, 1.6, E(.4, 1.6, .01), 26); }
    else if (name === 'bruch') { this.noise(t, .7, .5, 'lowpass', 1500, .7, F, 110); for (let i = 0; i < 4; i++) this.noise(t + i * .07, .08, .3, 'bandpass', 500 + Math.random() * 900, 1.4, F, 200); this.osc('sine', 70, t, .6, E(.6, .6, .002), 30); }
    else if (name === 'sturz') { this.noise(t, 1.2, .3, 'bandpass', 1800, .9, F, 260); this.osc('triangle', 620, t, 1.1, E(.16, 1.1, .02), 110); }
    else if (name === 'floss') { this.osc('sine', 150, t, .12, E(.34, .12, .001), 70); this.noise(t, .3, .22, 'bandpass', 1500, .8, F, 420); }
    else if (name === 'fels') { this.osc('sine', 84, t, .45, E(.6, .45, .001), 30); this.noise(t, .4, .4, 'lowpass', 1300, .7, F, 130); this.noise(t + .1, .3, .14, 'bandpass', 900, 1, F, 300); }
    else if (name === 'sirene') { const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = .8; const e = E(.26, 1.7, .25); this.spaeter(f, t + 1.75); f.connect(e); e.connect(this.verb); for (const d of [1, 1.006]) { const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330 * d, t); o.frequency.linearRampToValueAtTime(620 * d, t + .7); o.frequency.linearRampToValueAtTime(340 * d, t + 1.7); o.connect(f); o.start(t); o.stop(t + 1.75); } }
    else if (name === 'dammbruch') { this.noise(t, 3.2, .7 * v, 'lowpass', 1500, .5, F, 90); this.osc('sine', 58, t, 2.2, E(.75, 2.2, .004), 22); for (let i = 0; i < 7; i++) this.noise(t + i * .11 + Math.random() * .05, .14, .34 * v, 'bandpass', 350 + Math.random() * 900, 1.3, F, 160); this.clank(t + .05, .2 * v); }
    else if (name === 'schwall') { this.noise(t, 2.2, .5, 'bandpass', 700, .5, F, 2400); this.osc('sine', 70, t, 1.2, E(.4, 1.2, .02), 34); }
    else if (name === 'stromaus') { this.osc('sawtooth', 220, t, 1.5, E(.3, 1.5, .01), 24); this.osc('square', 110, t, 1.2, E(.14, 1.2, .01), 20); this.noise(t, .5, .4, 'lowpass', 2400, .7, F, 90); this.clank(t, .3); }
    else if (name === 'stroman') { this.osc('sine', 60, t, 1.1, E(.7, 1.1, .01), 40); this.osc('sawtooth', 55, t, 1.2, E(.16, 1.2, .3), 440); this.noise(t, 1, .3, 'bandpass', 500, .8, F, 6000); }
    else if (name === 'rakete') { const d = Math.random() * .03; this.osc('sine', 96, t + d, .5, E(.26, .5, .002), 34); this.noise(t + d, .5, .16 * v, 'lowpass', 1300, .5, F, 120); for (let i = 0; i < 5; i++) this.noise(t + .24 + i * .06 + Math.random() * .05, .035, .05 * v, 'highpass', 3600, .6, F); }
    else if (name === 'kanone') { this.osc('sine', 130, t, 1.3, E(.95, 1.3, .001), 24); this.noise(t, 1.4, .8, 'lowpass', 3200, .6, F, 70); this.noise(t, .12, .4, 'highpass', 1500, .6, F); this.clank(t, .3); }
    else if (name === 'geheim') [69, 74, 77, 81, 86, 89].forEach((n, i) => { const e = this.env(t + i * .075, .11, .6, F, .004); e.connect(this.echo); this.osc('sine', hz(n), t + i * .075, .55, e); this.osc('triangle', hz(n + 12), t + i * .075, .3, this.env(t + i * .075, .03, .3, F, .004)); });
    else if (name === 'bumper') { const n = [72, 75, 79, 82][Math.random() * 4 | 0]; this.osc('square', hz(n), t, .09, E(.10, .09, .001)); this.osc('sine', hz(n + 12), t, .3, E(.16, .3, .001)); this.osc('sine', 150, t, .1, E(.4, .1, .001), 60); }
    else if (name === 'kasse') { for (let i = 0; i < 14; i++) { const q = t + i * .055, n = [84, 88, 91, 96][i % 4] + (i > 7 ? 5 : 0), e = this.env(q, .1 * v, .26, F, .001); e.connect(this.echo); this.osc('sine', hz(n), q, .24, e); this.osc('sine', hz(n) * 2.76, q, .07, this.env(q, .05 * v, .07, F, .001)); } this.clank(t, .2); }
    else if (name === 'walze') { this.osc('square', 320, t, .05, E(.22, .05, .001), 160); this.clank(t, .16); }
    else if (name === 'multi') [79, 86, 91].forEach((n, i) => { const q = t + i * .06, e = this.env(q, .14, .5, F, .001); e.connect(this.echo); this.osc('sine', hz(n), q, .45, e); this.osc('triangle', hz(n) * 2, q, .2, this.env(q, .05, .2, F, .001)); });
    else if (name === 'tilt') { [70, 66, 61, 54].forEach((n, i) => this.osc('square', hz(n), t + .12 + i * .16, .2, this.env(t + .12 + i * .16, .14, .2, F), hz(n - 3))); this.osc('sawtooth', 160, t, 1.2, E(.2, 1.2, .01), 26); }
    else if (name === 'tap') { this.osc('triangle', 520, t, .07, E(.2, .07, .001), 760); }
    else if (name === 'feder') { this.osc('triangle', 180, t, .34, E(.5, .34, .002), 900); this.osc('sine', 90, t, .22, E(.6, .22, .002), 300); this.noise(t, .4, .2, 'bandpass', 600, .9, F, 3400); }
    else if (name === 'star') { const e = E(.16, .7, .002); e.connect(this.echo); this.osc('sine', hz(86), t, .6, e); this.osc('sine', hz(93), t + .06, .5, e); }
  }
}
