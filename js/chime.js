// Reward sounds, synthesized with Web Audio (nothing to load), picked by ear from a dozen.
// iOS only allows audio that starts from a tap, so the audio context is created and
// resumed on the first tap; the sounds themselves play later.

var ctx = null, out = null, echo = null;

function unlock() {
  document.removeEventListener("pointerdown", unlock, true);
  document.removeEventListener("keydown", unlock, true);
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    out = ctx.createGain();
    out.gain.value = 0.9;
    out.connect(ctx.destination);
    // A soft echo (feedback delay through a low-pass) for the glitter run.
    var d = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter();
    d.delayTime.value = 0.16; fb.gain.value = 0.32; wet.gain.value = 0.35;
    lp.type = "lowpass"; lp.frequency.value = 3500;
    d.connect(lp).connect(fb).connect(d);
    lp.connect(wet).connect(out);
    echo = d;
  } catch (e) { ctx = null; }
}
document.addEventListener("pointerdown", unlock, true);
document.addEventListener("keydown", unlock, true);

// Whether sound can play now. After the app was in the background, iOS may have paused the
// audio; try to wake it, and if that needs a tap, say so (app.js then shows Continue).
export function audioAwake() {
  if (!ctx) return Promise.resolve(false);
  if (ctx.state === "running") return Promise.resolve(true);
  try { return ctx.resume().then(function () { return ctx.state === "running"; }, function () { return false; }); }
  catch (e) { return Promise.resolve(false); }
}

// The audio context and output, for other synthesized sounds (the new-puzzle entrances), once
// the first tap has made them; null before that.
export function audioOut() { return ctx ? { ctx: ctx, out: out } : null; }

// A solved puzzle: "glitter", a fast run of eight high bells up a pentatonic scale
// (G5 to C7) with an echo, about a second.
export function chime() {
  play(function (t) {
    [79, 81, 84, 86, 88, 91, 93, 96].forEach(function (m, i) {
      note(m, t + i * 0.04, BELL, 0.06, 0.4, true);
    });
  });
}

// A new achievement: "climb and chord", marimba-like C5 E5 G5 rising into a C major bell
// chord. Resolves when it's done, so the words after it ("New achievement!") don't talk
// over it.
export function sparkle() {
  play(function (t) {
    [72, 76, 79].forEach(function (m, i) { note(m, t + i * 0.09, MALLET, 0.15, 0.35); });
    [72, 76, 79, 84].forEach(function (m) { note(m, t + 0.3, BELL, 0.06, 0.9); });
  });
  return new Promise(function (r) { setTimeout(r, ctx ? 1100 : 0); });
}

// Tuning In (a high-frequency unit cleared, step n of expect), in layers that build up with the
// percent, like its picture: a dial tuning in (two beating tones sliding into one), then IV to I
// with added 9ths, strummed, its top note a step higher each unit; from 30% a bass line, from 50%
// an arpeggio, from 70% a shimmering pad, from 90% a melody. At 100% (High Frequency): a longer
// run, I V vi IV I, with every layer, a low boom and a cascade of bells. Resolves when done.
var TUNE_TOP = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93];
export function tuneIn(n, expect) {
  var p = n / expect, last = p >= 1;
  play(function (t) {
    [1.06, 0.95].forEach(function (k) { // the dial
      var osc = ctx.createOscillator(), g = ctx.createGain(), f = 523.25;
      osc.type = "sine";
      osc.frequency.setValueAtTime(f * k, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.32);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.035, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
      osc.connect(g).connect(out); osc.start(t); osc.stop(t + 0.55);
    });
    var strum = function (notes, at, level, dur) { notes.forEach(function (m, i) { note(m, at + i * 0.035, BELL, level, dur); }); };
    var C = { I: [60, 64, 67, 74], IV: [65, 69, 72, 79], V: [67, 71, 74, 79], vi: [69, 72, 76, 83] };
    var ROOT = { I: 36, IV: 41, V: 43, vi: 45 };
    var steps = last ? [["IV", 0.36], ["V", 0.66], ["vi", 0.96], ["IV", 1.26], ["I", 1.6]] : [["IV", 0.36], ["I", 0.78]];
    steps.forEach(function (st, i) {
      var end = i === steps.length - 1, dur = end ? (last ? 2.6 : 1.5) : 0.9;
      strum(C[st[0]], t + st[1], 0.042, dur);
      if (p >= 0.3) note(ROOT[st[0]], t + st[1], MALLET, 0.16, dur); // bass
      if (p >= 0.5 && (end || last)) C[st[0]].concat([C[st[0]][0] + 12]).forEach(function (m, j) { note(m + 12, t + st[1] + 0.12 + j * 0.07, MALLET, 0.06, 0.4); }); // arpeggio
      if (p >= 0.7) pad(C[st[0]], t + st[1], dur); // shimmer
    });
    var top = TUNE_TOP[Math.round((Math.min(n, expect) - 1) / Math.max(1, expect - 1) * (TUNE_TOP.length - 1))];
    var at = steps[steps.length - 1][1];
    if (!last) {
      if (p >= 0.9) [top - 5, top - 3, top].forEach(function (m, j) { note(m, t + at - 0.3 + j * 0.15, MALLET, 0.11, 0.5, true); }); // melody
      else note(top, t + at + 0.12, MALLET, 0.14, 0.9, true);
    } else {
      [79, 81, 84, 88].forEach(function (m, j) { note(m, t + 0.4 + j * 0.3, MALLET, 0.1, 0.6, true); }); // melody over the run
      boom(t + at);
      [84, 86, 88, 91, 93, 96, 98, 100].forEach(function (m, j) { note(m, t + at + 0.08 + j * 0.05, BELL, 0.05, 0.7, true); });
      [96, 100, 103, 108].forEach(function (m) { note(m, t + at + 0.6, BELL, 0.03, 1.6, true); });
    }
  });
  return new Promise(function (r) { setTimeout(r, ctx ? (last ? 3200 : 1800) : 0); });
}
// A soft sustained shimmer under a chord: two slightly detuned sines per note, swelling in and out.
function pad(notes, t, dur) {
  notes.forEach(function (m) {
    [-4, 4].forEach(function (cents) {
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = 440 * Math.pow(2, (m - 69) / 12); osc.detune.value = cents;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.012, t + 0.25); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(out); osc.start(t); osc.stop(t + dur + 0.05);
    });
  });
}
// A low boom: a sine dropping from 120 Hz to 45 Hz.
function boom(t) {
  var osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(120, t); osc.frequency.exponentialRampToValueAtTime(45, t + 0.5);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
  osc.connect(g).connect(out); osc.start(t); osc.stop(t + 1);
}

// Timbres: [wave, [frequency multiple, relative level]...].
var BELL = ["sine", [1, 1], [2, 0.25], [3.01, 0.08]];
var MALLET = ["triangle", [1, 1], [4, 0.05]];

function play(fn) {
  if (!ctx) return;
  try {
    if (ctx.state === "suspended") ctx.resume();
    fn(ctx.currentTime + 0.03);
  } catch (e) {}
}

// One note (MIDI number) at time t: a quick attack, then a bell-like decay over `dur`
// seconds (upper partials fade faster).
function note(midi, t, timbre, level, dur, withEcho) {
  var f = 440 * Math.pow(2, (midi - 69) / 12), bus = ctx.createGain();
  bus.connect(out);
  if (withEcho) bus.connect(echo);
  timbre.slice(1).forEach(function (p) {
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = timbre[0];
    osc.frequency.value = f * p[0];
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level * p[1], t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * (p[0] > 1.5 ? 0.6 : 1));
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });
}
