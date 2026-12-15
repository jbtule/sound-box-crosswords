// Loads the word-list editions (editions.toml) and their packs (packs.toml and
// editions/*.toml, all in the format described at the top of packs.toml). "smol-toml"
// resolves through the import map in the browser, and from node_modules in Node.
import { parse } from "smol-toml";

// Said after a pack's name when it's picked (app.js switchPack), for the 🏫 and 🥋 on its chip.
// Recorded phrases (scripts/audio/build.mjs PHRASES includes them).
export const PACK_KINDS = { school: "School list.", hard: "Hard mode." };

// Always last: the custom list, saved in localStorage.
const MINE = { name: "Custom", note: "Your own word list. Change it in Settings.", list: "" };

// TOML text → { packs: { id: { name, note, list } } in file order, starter: "..." }.
export function readPacks(text) {
  var data = parse(text), packs = {};
  (data.pack || []).forEach(function (p) { packs[p.id] = { name: p.name, note: p.note, list: p.words, school: p.school === true, hard: p.hard === true, test: typeof p.test === "string" ? p.test : null }; });
  packs.mine = MINE;
  return { packs: packs, starter: data.custom ? data.custom.words.trim() : "" };
}

// TOML text → [{ id, name, file, keyboard, soundItOut, base }] in offer order.
// An edition with extends = "<id>" builds on that one (`base`): its own packs come first, then
// all of the base's, and it saves with the base (one progress, set of achievements, collection,
// colors and settings for both; one sync record, under the base's id). So it takes the base's
// letter pad and Sound it out too. Only an edition that extends nothing can be a base.
export function readEditions(text) {
  var eds = (parse(text).edition || []).map(function (e) {
    return { id: e.id, name: e.name, short: e.short || e.name, file: e.file, keyboard: e.keyboard || "qwerty", soundItOut: e.sound_it_out === true, raw: e };
  });
  eds.forEach(function (ed) {
    if (ed.raw.extends === undefined) return;
    var base = eds.find(function (b) { return b.id === ed.raw.extends && b.raw.extends === undefined; });
    if (!base) throw new Error("edition " + ed.id + ": extends \"" + ed.raw.extends + "\", which isn't an edition that extends nothing");
    ed.base = base; ed.keyboard = base.keyboard; ed.soundItOut = base.soundItOut;
  });
  return eds;
}
// The edition an edition saves with: its base, or itself.
export function savesWith(edition) { return edition.base || edition; }
// The editions that keep saved data of their own (every one that extends nothing).
export function savedGrades(editions) { return editions.filter(function (ed) { return !ed.base; }); }

// Where an edition's saved data lives. packs.toml's edition keeps the plain prefix it had
// before there were editions, so existing progress stays put. One that extends another uses its base's.
export function storagePrefix(edition) {
  edition = savesWith(edition);
  return edition.file === "packs.toml" ? "sbx:" : "sbx:" + edition.id + ":";
}

// Two packs files as one: the first's packs, then the second's (Custom stays last), the
// first's Custom starter, else the second's.
export function joinPacks(own, base) {
  var packs = {};
  [own, base].forEach(function (d) { Object.keys(d.packs).forEach(function (id) { if (id !== "mine") packs[id] = d.packs[id]; }); });
  packs.mine = MINE;
  return { packs: packs, starter: own.starter || base.starter };
}

// Fetches a site file, carrying this module's ?v= cache-busting stamp (added at deploy).
async function fetchText(file) {
  var url = new URL("../" + file, import.meta.url);
  url.search = new URL(import.meta.url).search;
  var res = await fetch(url);
  if (!res.ok) throw new Error(file + ": HTTP " + res.status);
  return res.text();
}

export async function loadEditions() { return readEditions(await fetchText("editions.toml")); }
export async function loadPacks(file) { return readPacks(await fetchText(file || "packs.toml")); }
// An edition's packs, with its base's after its own.
export async function loadEditionPacks(edition) {
  if (!edition.base) return loadPacks(edition.file);
  var both = await Promise.all([loadPacks(edition.file), loadPacks(edition.base.file)]);
  return joinPacks(both[0], both[1]);
}
