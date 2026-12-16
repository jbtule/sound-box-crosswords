// Loads the word-list editions (editions.toml) and their packs (packs.toml and
// editions/*.toml, all in the format described at the top of packs.toml). "smol-toml"
// resolves through the import map in the browser, and from node_modules in Node.
import { parse } from "smol-toml";

// Said after a pack's name when it's picked (app.js switchPack), for the 🏫 and 🥋 on its chip.
// Recorded phrases (scripts/audio/build.mjs PHRASES includes them).
export const PACK_KINDS = { school: "School list.", hard: "Hard mode." };

// Always last: the custom list, saved in localStorage.
const MINE = { name: "Custom", note: "Your own word list. Change it in Settings.", list: "" };

// TOML text → { packs: { id: { name, note, list, group, chip, ... } } in file order, starter: "...",
// groups: [{ id, name }] }. Groups (optional) gather packs into labeled rows of chips; a grouped
// pack's chip shows its short `chip` label ("4"), the row's heading the rest.
export function readPacks(text) {
  var data = parse(text), packs = {};
  (data.pack || []).forEach(function (p) { packs[p.id] = { name: p.name, note: p.note, list: p.words, school: p.school === true, hard: p.hard === true, test: typeof p.test === "string" ? p.test : null, start: typeof p.start === "string" ? p.start : null, hidden: p.hidden === true, group: typeof p.group === "string" ? p.group : null, chip: typeof p.chip === "string" ? p.chip : null }; });
  packs.mine = MINE;
  var groups = (data.group || []).map(function (g) { return { id: g.id, name: g.name, theme: typeof g.theme === "string" ? g.theme : null, expect: typeof g.expect === "number" ? g.expect : null }; });
  return { packs: packs, starter: data.custom ? data.custom.words.trim() : "", groups: groups };
}

// TOML text → [{ id, name, short, file, keyboard, soundItOut, base, noSchool }] in offer order.
// `name` is what picking shows: the grade's name, then its optional class ("3rd grade SA/G 26-27");
// cards show `short`, without the class.
// An edition with view_of = "<id>" is another view of that one (`base`): the same packs file,
// leaving out its school lists (school = false, `noSchool`), and it saves with the base (one
// progress, set of achievements, collection, colors and settings for both; one sync record,
// under the base's id). So it takes the base's letter pad and Sound it out too. A class's own
// edition (its school lists, then the grade's packs) can so have a plain grade beside it.
export function readEditions(text) {
  var eds = (parse(text).edition || []).map(function (e) {
    var name = typeof e.class === "string" && e.class.trim() ? e.name + " " + e.class.trim() : e.name;
    return { id: e.id, name: name, short: e.short || e.name, file: e.file, keyboard: e.keyboard || "qwerty", soundItOut: e.sound_it_out === true, raw: e };
  });
  eds.forEach(function (ed) {
    if (ed.raw.view_of === undefined) return;
    var base = eds.find(function (b) { return b.id === ed.raw.view_of && b.raw.view_of === undefined; });
    if (!base) throw new Error("edition " + ed.id + ": view_of \"" + ed.raw.view_of + "\", which isn't an edition with packs of its own");
    ed.base = base; ed.file = base.file; ed.keyboard = base.keyboard; ed.soundItOut = base.soundItOut; ed.noSchool = ed.raw.school === false;
  });
  return eds;
}
// The edition an edition saves with: its base, or itself.
export function savesWith(edition) { return edition.base || edition; }
// The editions that keep saved data of their own (every one that extends nothing).
export function savedGrades(editions) { return editions.filter(function (ed) { return !ed.base; }); }

// Where an edition's saved data lives. packs.toml's edition keeps the plain prefix it had
// before there were editions, so existing progress stays put. A view of another uses its base's.
export function storagePrefix(edition) {
  edition = savesWith(edition);
  return edition.file === "packs.toml" ? "sbx:" : "sbx:" + edition.id + ":";
}

// The packs an edition shows, from its packs file's: a view with school = false leaves out the school lists.
export function editionPacks(edition, data) {
  if (!edition.noSchool) return data;
  var packs = {};
  Object.keys(data.packs).forEach(function (id) { if (!data.packs[id].school) packs[id] = data.packs[id]; });
  return { packs: packs, starter: data.starter, groups: data.groups };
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
export async function loadEditionPacks(edition) { return editionPacks(edition, await loadPacks(edition.file)); }
