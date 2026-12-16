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

// Tuning In (a high-frequency unit cleared, step n of expect): a power-up. Voices of a warm add9
// chord come in one after another, each sliding up into tune, through a filter that opens (the
// sound brightens), with a run of bells speeding up underneath, then it holds the chord (a
// plateau, with a gentle shimmer) for the card's words to be said over, until powerDown(). The
// further along, the more voices, the brighter and the longer the climb; 100% powers up fullest,
// landing with a boom and a burst of bells. Resolves when it reaches the plateau.
var CHORD = [48, 55, 60, 64, 67, 72, 74, 76, 79, 84, 88];
var held = null;
// How long the climb to the plateau takes, in seconds (the card's bars rise over the same time).
export function tuneRise(n, expect) { return 1.2 + 0.8 * Math.min(1, n / expect); }
export function tuneIn(n, expect) {
  powerDown(0.15);
  var p = Math.min(1, n / expect), last = p >= 1, rise = tuneRise(n, expect);
  if (!ctx) return Promise.resolve();
  play(function (t) {
    var bus = ctx.createGain(), lp = ctx.createBiquadFilter(), trem = ctx.createOscillator(), tg = ctx.createGain(), oscs = [];
    lp.type = "lowpass"; lp.Q.value = 0.8;
    lp.frequency.setValueAtTime(250, t); lp.frequency.exponentialRampToValueAtTime(1400 + 4200 * p, t + rise);
    bus.gain.value = 1;
    trem.frequency.value = 5; tg.gain.value = 0; tg.gain.setValueAtTime(0, t + rise); tg.gain.linearRampToValueAtTime(0.12, t + rise + 0.6);
    trem.connect(tg).connect(bus.gain); trem.start(t); oscs.push(trem);
    lp.connect(bus).connect(out);
    var count = Math.round(4 + 7 * p);
    CHORD.slice(0, count).forEach(function (m, i) {
      var at = t + i * rise / count * 0.85, f = 440 * Math.pow(2, (m - 69) / 12);
      ["triangle", "sine"].forEach(function (type, k) {
        var osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = type; osc.frequency.value = f * (k ? 2 : 1);
        osc.detune.setValueAtTime(-120, at); osc.detune.linearRampToValueAtTime(k ? 3 : -3, at + 0.5); // sliding up into tune (octave voice a hair sharp, base a hair flat: a gentle chorus)
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime((k ? 0.01 : 0.026) * (m < 56 ? 1.3 : 1), at + 0.45);
        osc.connect(g).connect(lp); osc.start(at); oscs.push(osc);
      });
    });
    // The bells underneath, speeding up into the plateau.
    var bells = Math.round(5 + 9 * p), x = 0;
    for (var i = 0; i < bells; i++) {
      var k = i / bells; x = rise * (1 - Math.pow(1 - k, 1.8)) * 0.95;
      note([72, 76, 79, 84, 88, 91, 96][i % 7] + (i >= 7 ? 12 : 0) * (p > 0.6 ? 1 : 0), t + x, BELL, 0.035, 0.35);
    }
    // Landing on the plateau: a soft chord of bells; at 100% a boom and a burst.
    [72, 76, 79, 84].forEach(function (m) { note(m + (p > 0.5 ? 12 : 0), t + rise, BELL, 0.05, 1.4, true); });
    if (last) {
      boom(t + rise);
      [84, 86, 88, 91, 93, 96, 98, 100, 103, 108].forEach(function (m, j) { note(m, t + rise + 0.05 + j * 0.045, BELL, 0.045, 0.8, true); });
    }
    held = { bus: bus, oscs: oscs, until: t + rise + 9 };
    oscs.forEach(function (o) { o.stop(held.until + 1.6); }); // a safety stop if powerDown never comes
    bus.gain.setValueAtTime(1, held.until); bus.gain.linearRampToValueAtTime(0.0001, held.until + 1.5);
  });
  return new Promise(function (r) { setTimeout(r, rise * 1000 + 100); });
}
// Fades out the power-up's plateau (after its card's words, or when the card goes).
export function powerDown(fade) {
  if (!held || !ctx) return;
  var h = held, t = ctx.currentTime, f = fade || 1.4;
  held = null;
  try {
    h.bus.gain.cancelScheduledValues(t); h.bus.gain.setValueAtTime(h.bus.gain.value, t); h.bus.gain.linearRampToValueAtTime(0.0001, t + f);
    h.oscs.forEach(function (o) { try { o.stop(t + f + 0.05); } catch (e) {} });
  } catch (e) {}
}

// Radio Rookie (Kindergarten's lighter track, step n of count): a theremin playing a phrase that
// grows a little each step, over soft chords (I, IV, V), and Loud and Clear plays all of it, home
// onto a held major chord. The theremin: a sine with a soft octave that swoops into its first note,
// glides between notes, and swells its vibrato on the held ones. Resolves when done, like sparkle().
var PHRASE = [[67, "I"], [72, "I"], [76, "IV"], [74, "IV"], [79, "V"], [77, "V"], [76, "I"], [72, "I"]];
var PAD = { I: [48, 55, 64], IV: [53, 60, 69], V: [55, 62, 71] };
export function theremin(n, count) {
  var last = n >= count, k = count > 1 ? (n - 1) / (count - 1) : 1;
  var notes = last ? PHRASE.length : Math.max(2, Math.round(2 + k * (PHRASE.length - 3))), step = 0.3;
  var hold = last ? 1.3 : 0.7, end = 0.15 + notes * step + hold;
  play(function (t) {
    var hz = function (m) { return 440 * Math.pow(2, (m - 69) / 12); };
    var lp = ctx.createBiquadFilter(), env = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
    lp.type = "lowpass"; lp.frequency.value = 2600;
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.085, t + 0.14);
    env.gain.setValueAtTime(0.085, t + end - 0.5); env.gain.linearRampToValueAtTime(0.0001, t + end);
    lfo.frequency.value = 5.5; depth.gain.setValueAtTime(6, t);
    lfo.connect(depth); lp.connect(env).connect(out);
    var at = function (i) { return t + 0.15 + i * step; };
    [[1, 1], [2, 0.16]].forEach(function (h) {
      var osc = ctx.createOscillator(), g = ctx.createGain(), f = osc.frequency;
      osc.type = "sine"; g.gain.value = h[1];
      f.setValueAtTime(hz(PHRASE[0][0] - 7) * h[0], t); // the swoop up into the first note
      for (var i = 0; i < notes; i++) f.setTargetAtTime(hz(PHRASE[i][0]) * h[0], at(i), i ? 0.045 : 0.06); // glides
      depth.connect(osc.detune);
      osc.connect(g).connect(lp); osc.start(t); osc.stop(t + end + 0.05);
    });
    for (var i = 0; i < notes; i++) { // vibrato swells on each note, most on the last
      depth.gain.setValueAtTime(6, at(i)); depth.gain.linearRampToValueAtTime(i === notes - 1 ? 34 : 18, at(i) + (i === notes - 1 ? 0.6 : step * 0.9));
    }
    lfo.start(t); lfo.stop(t + end + 0.05);
    // The chords under it: a soft pad, changing with the phrase's harmony.
    var cur = null;
    for (var j = 0; j <= notes; j++) {
      var ch = j < notes ? PHRASE[j][1] : null;
      if (ch === cur) continue;
      var from = j ? at(j) : t + 0.1;
      if (cur) padNotes(PAD[cur], chordStart, from + 0.05, 0.018);
      cur = ch; var chordStart = from;
    }
    if (cur) padNotes(PAD[cur], chordStart, t + end, 0.018);
    if (last) [60, 64, 67, 72].forEach(function (m) { note(m + 12, at(notes - 1), BELL, 0.03, 1.6, true); }); // home
  });
  return new Promise(function (r) { setTimeout(r, ctx ? end * 1000 : 0); });
}
// A soft chord from t0 to t1: sines that swell in and fade out.
function padNotes(notes, t0, t1, level) {
  notes.forEach(function (m) {
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = "triangle"; osc.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(level, t0 + 0.15);
    g.gain.setValueAtTime(level, Math.max(t0 + 0.15, t1 - 0.2)); g.gain.linearRampToValueAtTime(0.0001, t1);
    osc.connect(g).connect(out); osc.start(t0); osc.stop(t1 + 0.05);
  });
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
