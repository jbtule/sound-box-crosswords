import { ENTRANCES } from "./entrances.js";

// Achievements: worked out from saved progress, and kept once earned (nothing is ever
// taken away, so there are no streaks to lose). No DOM here; app.js shows them.
//
// state = {
//   packs:    [{ id, name, done, total, firsts, hard }]  per pack: words spelled at least once
//             (done) and words ever spelled right on the first try (firsts); hard: a hard mode
//             pack (hard = true in its packs file)
//   hard:     puzzles finished in a hard mode pack
//   clean:    puzzles finished with no try-agains
//   comeback: words spelled right on the first try after an earlier miss
//   days:     ["YYYY-MM-DD", ...] local days with a finished puzzle
//   edition:  the grade's name ("3rd grade"), for Champion of Champions and Legend of Legends
//   secret:   { listener, twofer, shared, look, peek, words, qwerty, weekend, thanksgiving, winter, summer, entrances } counts for the
//             secret achievements (SECRETS)
// }

var TIERS = {
  clean: [1, 5, 10, 25, 50, 100],
  comeback: [1, 5, 10, 25, 50],
  days: [1, 3, 7, 14, 30, 60, 100]
};

// Each track is a little picture story that gets bigger tier by tier (same order as
// TIERS), so the emoji shows the progress even before the name is read. The detail line
// says plainly what it took, for grown-ups.
var LABELS = {
  // Practice days: a plant that grows a little each day you show up, and never shrinks.
  days: { tiers: [["🌱", "Seed Planted"], ["🌿", "Sprouting Up"], ["🪴", "Taking Root"], ["🌳", "Mighty Oak"], ["🌲", "Evergreen"], ["🏞️", "Into the Wild"], ["🌍", "World Tree"]],
    detail: function (n) { return n + (n === 1 ? " day" : " days") + " of practice, done"; } },
  // Clean solves (no try-agains): a trip through space.
  clean: { tiers: [["🚀", "Liftoff"], ["🛰️", "In Orbit"], ["🌙", "Moonwalker"], ["🪐", "Ring Runner"], ["☄️", "Comet Rider"], ["🌌", "Galactic Legend"]],
    detail: function (n) { return n + " flawless " + (n === 1 ? "puzzle" : "puzzles"); } }, // flawless: no try-agains
  // Comebacks (right after an earlier miss): not giving up. ("We Can Do It" is Rosie the Riveter's
  // poster, with her 💪: the one place the app says "we".)
  comeback: { tiers: [["🏀", "Bounce Back"], ["💪", "We Can Do It"], ["🧗", "Summit Climber"], ["🦸", "Spelling Hero"], ["🐉", "Dragon Heart"]],
    detail: function (n) { return n + (n === 1 ? " word" : " words") + " missed, then mastered"; } } // right on the first try after an earlier miss
};

// Tuning In: a group of packs with theme = "frequency" and an expected number of units
// (`expect`, its [[group]] in the packs file: the high-frequency lists for the year). Each unit
// cleared (its Champion) is a step, "Tuning In" with how far along, as a percent; every unit
// is High Frequency. Its card shows the steps as a frequency graph (`freq`) and plays a chord.
var TUNE = { icon: "📻", title: "Tuning In", last: { icon: "📡", title: "High Frequency" } };
function tunePct(n, expect) { return Math.round(n / expect * 100); }
export function tuneItem(t, n) {
  var last = n >= t.expect, pct = tunePct(n, t.expect);
  return { id: "freq:" + t.id + ":" + n, icon: last ? TUNE.last.icon : TUNE.icon, title: last ? TUNE.last.title : TUNE.title,
    detail: last ? "Every " + t.name.toLowerCase() + " unit, 100% tuned in" : pct + "% tuned in: " + n + " of " + t.expect + " " + t.name.toLowerCase() + " units",
    goal: n, have: t.cleared, freq: { n: n, expect: t.expect }, track: "freq:" + t.id,
    spoken: last ? [TUNE.last.title + "!", "Every unit, all tuned in"] : [TUNE.title + "!", pct + " percent tuned in"] };
}

// Radio Rookie: the lighter track, for a group with theme = "signal" (Kindergarten's high-frequency
// words), so it never shows 3rd grade's Tuning In or its payoff. With fewer than 5 lists expected
// (`expect`) it counts words done (state.tune's `words`, `wordsDone`) every 10%, up to all of them
// (SIGNAL_PCT), so the steps stay the same as words are added; otherwise lists cleared. Each step is Radio Rookie, the last Loud and Clear. Its card: still bars (`freq.lite`) and a
// theremin finding its note (chime.js theremin), no percent.
var SIGNAL = { icon: "📻", title: "Radio Rookie", last: { icon: "🎧", title: "Loud and Clear" } };
var SIGNAL_PCT = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]; // several crossed in one puzzle: only the latest card shows
// Each step: [what's shown and said (a percent, or a list count), how many words or lists it takes].
function signalGoals(t) {
  if (t.expect >= 5) { for (var g = [], n = 1; n <= t.expect; n++) g.push([n, n]); return g; }
  return t.words > 0 ? SIGNAL_PCT.map(function (p) { return [p, Math.ceil(t.words * p / 100)]; }) : [];
}
export function signalItem(t, i) {
  var goals = signalGoals(t), mark = goals[i][0], last = i === goals.length - 1, byWords = t.expect < 5, nm = t.name.toLowerCase();
  return { id: "signal:" + t.id + ":" + (last ? "all" : mark), icon: last ? SIGNAL.last.icon : SIGNAL.icon, title: last ? SIGNAL.last.title : SIGNAL.title,
    detail: last ? "Every " + nm + (byWords ? " word" : " list") : byWords ? mark + "% of the " + nm + " words" : mark + " of " + t.expect + " " + nm + " lists",
    goal: goals[i][1], have: byWords ? t.wordsDone : t.cleared, freq: { n: i + 1, expect: goals.length, lite: true }, track: "signal:" + t.id,
    spoken: last ? [SIGNAL.last.title + "!", "Every " + (byWords ? "word" : "list") + ", loud and clear"]
      : [SIGNAL.title + "!", byWords ? mark + " percent of the words" : mark + " " + nm + " lists"] };
}

// Secret achievements: shown as ??? in the 🏆 sheet until earned, and their card says
// "Secret achievement!". Each counts something in state.secret.
var SECRETS = [
  { key: "listener", goal: 1, icon: "👂", title: "Good Listener", detail: "Listened close to every word in a puzzle" },
  { key: "twofer", goal: 1, icon: "✌️", title: "Two for One", detail: "Finished two words with one move" },
  { key: "words", goal: 100, icon: "💯", title: "Triple Digits", detail: "100 words spelled right" },
  { key: "weekend", goal: 1, icon: "📅", title: "Weekend Speller", detail: "Spelled on a weekend" },
  // Holidays: a puzzle finished in one of these stretches (holidaysOn), any year.
  { key: "thanksgiving", goal: 1, icon: "🦃", title: "Gobble Gobble", detail: "Practiced spelling between bites of turkey" },
  { key: "winter", goal: 1, icon: "⛄", title: "Snow Much Fun", detail: "Kept spelling sharp over winter break, snow or no snow" },
  { key: "summer", goal: 1, icon: "🏖️", title: "Summer Speller", detail: "Practiced spelling in the summer sun. Now that's dedication!" },
  { key: "qwerty", goal: 5, icon: "⌨️", title: "Touch Typist", detail: "5 puzzles typed on the QWERTY keys" },
  { key: "shared", goal: 1, icon: "📣", title: "Show-Off", detail: "Shared an achievement" },
  { key: "look", goal: 1, icon: "🎨", title: "New Look", detail: "Picked a fresh color scheme" },
  { key: "peek", goal: 1, icon: "👀", title: "Collector's Eye", detail: "Checked out the collection" },
  // Every new-puzzle entrance seen to the end; it unlocks the Director tab (pick the entrances' order).
  { key: "entrances", goal: ENTRANCES.length, icon: "🍿", title: "Front Row Seat", detail: "Saw every way the boxes arrive" }
];
// The holiday secrets a local date falls in: Thanksgiving weekend (the 4th Thursday of
// November through Sunday), winter break (Dec 24 to Jan 1) and summer (June 1 to Aug 14).
export function holidaysOn(d) {
  var m = d.getMonth(), day = d.getDate(), out = [];
  if (m === 10) {
    var thu = 1 + (4 - new Date(d.getFullYear(), 10, 1).getDay() + 7) % 7 + 21; // 4th Thursday
    if (day >= thu && day <= thu + 3) out.push("thanksgiving");
  }
  if ((m === 11 && day >= 24) || (m === 0 && day === 1)) out.push("winter");
  if (m === 5 || m === 6 || (m === 7 && day <= 14)) out.push("summer");
  return out;
}
// The whole grade at once, for grades with at least this many packs (Custom and hard mode
// packs don't count).
var GRAND_MIN = 5;
// Put In the Practice: a school pack with a test date, played on this many different days
// before it, at least one of them in the week before it (the 7 days before), with every word done.
var PRACTICE_DAYS = 3;
// Legend Loading…: more than this share of a pack's words right on the first try.
var LOADING = 0.6;
// Hard mode: finishing any puzzle in a hard pack (🥋 on its chip). Listed in grades that have one.
var HARD = { icon: "🥋", title: "Hard Mode", detail: "Took on the toughest words and won" };

function tierItem(track, i, have) {
  var l = LABELS[track], n = TIERS[track][i];
  return { id: track + ":" + n, icon: l.tiers[i][0], title: l.tiers[i][1], detail: l.detail(n), goal: n, have: have };
}

// Every achievement that could be shown: [{ id, icon, title, detail, goal, have, met }],
// plus `pack` (its id) and `total` (its size) on a pack's Champion, Legend Loading… and Legend, and `hard` on hard mode ones (the cards
// add "Hard mode" to the grade line). Their detail shows the pack's size
// ("Cleared all 23 words in Blends"); what's said stays the same for every pack ("Cleared every word in
// this pack"), so a pack needs no recording beyond its name.
// For tiered tracks that's each tier up to and including the first one not yet met.
export function catalog(state) {
  var out = [];
  state.packs.forEach(function (p) {
    if (p.total < 3) return;
    out.push({ id: "pack:" + p.id, icon: "🏆", title: p.name + " Champion", detail: "Cleared all " + p.total + " words in " + p.name, goal: p.total, have: p.done, total: p.total, pack: p.id, hard: !!p.hard,
      spoken: ["Champion!", p.name, "Cleared every word in this pack"] });
    // Then a Legend: every word right on the first try (at some point, not all at once).
    // Shown once Champion is reached, as the next goal; not for the Custom list ("mine").
    // Legend Loading… comes first, over 60% of the way there, since Legend can be a long way
    // off. Neither unlocks colors (palettes count pack: achievements only).
    if (p.done >= p.total && p.id !== "mine") {
      out.push({ id: "loading:" + p.id, icon: "⏳", title: p.name + " Legend Loading…", detail: "Over 60% of the " + p.total + " words in " + p.name + ", first try",
        goal: Math.floor(p.total * LOADING) + 1, have: p.firsts || 0, total: p.total, pack: p.id, hard: !!p.hard,
        spoken: ["Legend... loading!", p.name, "Over 60 percent of the words, first try!"] });
      out.push({ id: "legend:" + p.id, icon: "🌟", title: p.name + " Legend", detail: "All " + p.total + " words in " + p.name + ", first try, no misses", goal: p.total, have: p.firsts || 0, total: p.total, pack: p.id, hard: !!p.hard,
        spoken: ["Legend!", p.name, "Every word, first try. No misses."] });
    }
  });
  // Put In the Practice: for a pack with a test date (school lists), practice on different
  // days before it, every word done. Listed until the test day is over, or once earned
  // (state.earned); after the test it quietly goes, with nothing missed.
  state.packs.forEach(function (p) {
    if (!p.test) return;
    var id = "practice:" + p.id;
    if ((state.today || "") > p.test && !(state.earned && state.earned[id])) return;
    var d = p.testDays || 0, wk = p.testWeek || 0, left = p.total - p.done;
    var todo = [];
    if (!wk) todo.push("1 in the week before the test");
    if (left > 0) todo.push(left + (left === 1 ? " word" : " words") + " to go");
    out.push({ id: id, icon: "💪", title: "Put In the Practice", detail: "Practiced " + p.name + " on " + PRACTICE_DAYS + " days, including the week before the test",
      goal: PRACTICE_DAYS, have: d, total: p.total, pack: p.id, met: d >= PRACTICE_DAYS && wk > 0 && left <= 0,
      progress: Math.min(d, PRACTICE_DAYS) + " of " + PRACTICE_DAYS + " days" + (todo.length ? " · still: " + todo.join(", ") : ""),
      spoken: ["Put in the practice!", p.name, "Practiced on " + PRACTICE_DAYS + " days, including the week before the test"] });
  });
  // Champion of Champions: every pack's Champion; then Legend of Legends: every pack's Legend.
  // On screen they name the grade; what's said is the same for every grade.
  var real = state.packs.filter(function (p) { return p.id !== "mine" && !p.hard && p.total > 0; });
  if (real.length >= GRAND_MIN) {
    var champs = real.filter(function (p) { return p.done >= p.total; }).length;
    var legends = real.filter(function (p) { return (p.firsts || 0) >= p.total; }).length;
    var where = state.edition ? " in " + state.edition : "";
    // A view of another edition shares its saved achievements but has fewer packs, so its
    // grand ones are its own (state.grand: ":<edition id>"); the base's keep their plain ids.
    var g = state.grand || "";
    out.push({ id: "grand:champion" + g, icon: "👑", title: "Champion of Champions", detail: "Conquered every pack" + where, goal: real.length, have: champs,
      spoken: ["Champion of Champions!", "Conquered every pack"] });
    if (champs >= real.length) {
      out.push({ id: "grand:legend" + g, icon: "🌠", title: "Legend of Legends", detail: "Every pack" + where + ", first try, no misses", goal: real.length, have: legends,
        spoken: ["Legend of Legends!", "Every pack. Every word. First try."] });
    }
  }
  // Tuning In (state.tune: [{ id, name, expect, cleared }]): each step up to the next one not met.
  (state.tune || []).forEach(function (t) {
    if (t.theme === "signal") {
      var goals = signalGoals(t);
      for (var i = 0; i < goals.length; i++) { var s = signalItem(t, i); out.push(s); if (s.have < s.goal) break; }
      return;
    }
    for (var n = 1; n <= t.expect; n++) { out.push(tuneItem(t, n)); if (t.cleared < n) break; }
  });
  if (state.packs.some(function (p) { return p.hard; })) {
    out.push({ id: "hard:mode", icon: HARD.icon, title: HARD.title, detail: HARD.detail, goal: 1, have: state.hard || 0, hard: true });
  }
  var have = { clean: state.clean, comeback: state.comeback, days: state.days.length };
  Object.keys(TIERS).forEach(function (track) {
    for (var i = 0; i < TIERS[track].length; i++) {
      var n = TIERS[track][i];
      out.push(tierItem(track, i, have[track]));
      if (have[track] < n) break; // only the next goal, not every future tier
    }
  });
  var sec = state.secret || {};
  SECRETS.forEach(function (x) {
    out.push({ id: "secret:" + x.key, icon: x.icon, title: x.title, detail: x.detail, goal: x.goal, have: sec[x.key] || 0, secret: true });
  });
  out.forEach(function (a) { if (a.met === undefined) a.met = a.have >= a.goal; });
  return out;
}

// What an achievement card says aloud: a few short lines, each recorded on its own. A pack
// achievement says what it is, then the pack, then what it took ("Champion!" "Unit 3."
// "Cleared every word in this pack."), so a new pack only needs its name recorded; the others say
// their title (as an exclamation, like all titles) and detail.
export function spokenParts(a) {
  return a.spoken || [a.title + "!", a.detail];
}

// Every line a card can say, for the given packs ([{ id, name }]): "New achievement!" and
// "Secret achievement!" (a new card), "Achievement!" (👂 on a card, in app.js), the fixed words, each pack's name, and
// each tier's title and detail, so the audio build can record them all
// (scripts/audio/build.mjs). The check keeps this in step with catalog().
export function spokenLines(packs, tunes) {
  var out = ["New achievement!", "Secret achievement!", "Achievement!", "Champion!", "Legend... loading!", "Over 60 percent of the words, first try!", "Legend!", "Cleared every word in this pack", "Every word, first try. No misses.",
    "Champion of Champions!", "Conquered every pack", "Legend of Legends!", "Every pack. Every word. First try.",
    "Put in the practice!", "Practiced on " + PRACTICE_DAYS + " days, including the week before the test"];
  packs.forEach(function (p) { out.push(p.name); });
  Object.keys(TIERS).forEach(function (track) {
    TIERS[track].forEach(function (n, i) { var t = tierItem(track, i, 0); out.push(t.title + "!", t.detail); });
  });
  SECRETS.forEach(function (x) { out.push(x.title + "!", x.detail); });
  out.push(HARD.title + "!", HARD.detail);
  // Tuning In and Radio Rookie: tunes, [{ theme, name, expect, words }] (a number: a frequency track's expect).
  (tunes || []).forEach(function (t) {
    if (typeof t === "number") t = { theme: "frequency", expect: t };
    if (t.theme === "signal") {
      var base = { id: "", name: t.name, expect: t.expect, words: t.words, wordsDone: 0, cleared: 0 };
      signalGoals(base).forEach(function (g, i) { spokenParts(signalItem(base, i)).forEach(function (l) { out.push(l); }); });
      return;
    }
    for (var n = 1; n <= t.expect; n++) spokenParts(tuneItem({ id: "", name: "", expect: t.expect, cleared: 0 }, n)).forEach(function (l) { out.push(l); });
  });
  return out.filter(function (x, i) { return out.indexOf(x) === i; });
}

// Records newly met achievements in `earned` ({ id: timestamp }) and returns them.
export function award(state, earned, now) {
  return catalog(state).filter(function (a) {
    if (!a.met || earned[a.id]) return false;
    earned[a.id] = now;
    return true;
  });
}

// "YYYY-MM-DD" for a time, in local time (a practice day is the player's day).
export function dayKey(t) {
  var d = new Date(t);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

// How many of the last 7 days (today included) had practice.
export function daysThisWeek(days, now) {
  var set = {}, n = 0;
  days.forEach(function (d) { set[d] = true; });
  for (var i = 0; i < 7; i++) if (set[dayKey(now - i * 86400000)]) n++;
  return n;
}
