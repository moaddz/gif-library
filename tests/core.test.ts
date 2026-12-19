import assert from "node:assert/strict";
import { test } from "node:test";

import * as L from "../library";
import { ALL, countByCategory, searchGifs, UNCATEGORIZED } from "../search";

const TENOR = "https://tenor.com/view/stars-glitters-sparkles-purple-shiny-gif-17171909";

function seeded() {
    let lib = L.emptyLibrary();
    const anime = L.createCategory(lib, "Anime"); lib = anime.library;
    const react = L.createCategory(lib, "Reactions"); lib = react.library;
    lib = L.addGif(lib, { url: TENOR, name: "Sparkly cat", categories: [anime.id, react.id], tags: ["Happy", "#sparkle"] }).library;
    lib = L.addGif(lib, { url: "https://media.tenor.com/abc/confused-guy.gif", name: "Confused guy", categories: [react.id], tags: ["confused", "huh"], notes: "blinking meme" }).library;
    lib = L.addGif(lib, { url: "https://example.com/x/laugh.gif", name: "Big laugh" }).library;
    return { lib, anime: anime.id, react: react.id };
}

test("normalizeUrl", () => {
    assert.equal(L.normalizeUrl("  //media.tenor.com/a/b.gif#frag "), "https://media.tenor.com/a/b.gif");
    assert.equal(L.normalizeUrl("https://tenor.com/view/x-gif-1/"), "https://tenor.com/view/x-gif-1");
    assert.equal(L.normalizeUrl("javascript:alert(1)"), null);
    assert.equal(L.normalizeUrl("not a url"), null);
});

test("nameFromUrl", () => {
    assert.equal(L.nameFromUrl(TENOR), "stars glitters sparkles purple shiny");
    assert.equal(L.nameFromUrl("https://giphy.com/gifs/cat-funny-l0HlBO7eyXzSZkJri"), "cat funny");
    assert.equal(L.nameFromUrl("https://cdn.discordapp.com/attachments/1/2/my_cool-gif.gif?ex=1"), "my cool gif");
    assert.equal(L.nameFromUrl("https://media.tenor.com/9d8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b/mp4"), "");
});

test("tags are normalized and deduped", () => {
    assert.deepEqual(L.normalizeTags("Happy, #happy ,  LOL\nlol,"), ["happy", "lol"]);
});

test("adding the same gif twice never duplicates, it merges", () => {
    const { lib, anime } = seeded();
    const res = L.addGif(lib, { url: TENOR + "/", tags: ["new"], categories: [anime] });
    assert.equal(res.added, false);
    assert.equal(Object.keys(res.library.gifs).length, 3);
    const gif = res.library.gifs[res.id];
    assert.ok(gif.tags.includes("new") && gif.tags.includes("happy"));
    assert.equal(gif.name, "Sparkly cat", "existing name is kept");
});

test("invalid url is rejected", () => {
    assert.throws(() => L.addGif(L.emptyLibrary(), { url: "nope" }));
});

test("unknown category ids are dropped", () => {
    const res = L.addGif(L.emptyLibrary(), { url: TENOR, categories: ["ghost"] });
    assert.deepEqual(res.library.gifs[res.id].categories, []);
});

test("categories: create (case-insensitive unique), rename, delete keeps gifs", () => {
    let { lib, anime, react } = seeded();
    const dup = L.createCategory(lib, "  anime ");
    assert.equal(dup.created, false);
    assert.equal(dup.id, anime);
    assert.throws(() => L.renameCategory(lib, react, "ANIME"));
    lib = L.renameCategory(lib, react, "Reaction GIFs");
    assert.equal(lib.categories.find(c => c.id === react)!.name, "Reaction GIFs");
    lib = L.deleteCategory(lib, anime);
    assert.equal(lib.categories.length, 1);
    assert.equal(Object.keys(lib.gifs).length, 3);
    assert.ok(Object.values(lib.gifs).every(g => !g.categories.includes(anime)));
});

test("a gif can belong to several categories; bulk ops", () => {
    const { lib, anime, react } = seeded();
    const ids = Object.keys(lib.gifs);
    let next = L.addCategoryToGifs(lib, ids, anime);
    assert.ok(Object.values(next.gifs).every(g => g.categories.includes(anime)));
    assert.deepEqual(next.gifs[L.normalizeUrl(TENOR)!].categories.sort(), [anime, react].sort());
    next = L.removeCategoryFromGifs(next, ids, anime);
    assert.ok(Object.values(next.gifs).every(g => !g.categories.includes(anime)));
    next = L.moveGifsToCategory(next, ids, react);
    assert.ok(Object.values(next.gifs).every(g => g.categories.length === 1 && g.categories[0] === react));
    next = L.addTagsToGifs(next, ids, "A, b");
    assert.ok(Object.values(next.gifs).every(g => g.tags.includes("a") && g.tags.includes("b")));
    next = L.removeTagsFromGifs(next, ids, ["a"]);
    assert.ok(Object.values(next.gifs).every(g => !g.tags.includes("a") && g.tags.includes("b")));
    next = L.removeGifs(next, ids.slice(0, 2));
    assert.equal(Object.keys(next.gifs).length, 1);
});

test("operations are immutable", () => {
    const { lib } = seeded();
    const snapshot = JSON.stringify(lib);
    const id = Object.keys(lib.gifs)[0];
    L.updateGif(lib, id, { name: "changed", tags: ["x"] });
    L.removeGifs(lib, [id]);
    L.addTagsToGifs(lib, [id], "zzz");
    assert.equal(JSON.stringify(lib), snapshot);
});

test("search: name, tags, categories, notes, url; AND semantics; #tag", () => {
    const { lib, anime, react } = seeded();
    const f = (query: string, category = ALL) => searchGifs(lib, { query, category }).map(g => g.name);
    assert.deepEqual(f("laugh"), ["Big laugh"]);
    assert.deepEqual(f("confused"), ["Confused guy"]);
    assert.deepEqual(f("huh"), ["Confused guy"]);
    assert.deepEqual(f("blinking"), ["Confused guy"], "notes are searched");
    assert.deepEqual(f("glitters"), ["Sparkly cat"], "url slug is searched");
    assert.deepEqual(f("anime"), ["Sparkly cat"], "category names are searched");
    assert.deepEqual(f("happy sparkly"), ["Sparkly cat"]);
    assert.deepEqual(f("happy confused"), [], "all tokens must match");
    assert.deepEqual(f("#happy"), ["Sparkly cat"]);
    assert.deepEqual(f("#conf"), ["Confused guy"], "tag prefix");
    assert.deepEqual(f("#sparkly"), [], "#tag does not match names");
    assert.deepEqual(f("", UNCATEGORIZED), ["Big laugh"]);
    assert.equal(f("", react).length, 2);
    assert.equal(f("", anime).length, 1);
    assert.equal(f("").length, 3);
    assert.deepEqual(f("zzzz"), []);
});

test("search ranks name hits above url hits and favors frequently used", () => {
    let lib = L.emptyLibrary();
    lib = L.addGif(lib, { url: "https://a.com/cat.gif", name: "dog" }).library;
    lib = L.addGif(lib, { url: "https://b.com/x.gif", name: "cat" }).library;
    assert.equal(searchGifs(lib, { query: "cat", category: ALL })[0].name, "cat");
    const id = L.normalizeUrl("https://a.com/cat.gif")!;
    lib = L.recordUse(L.recordUse(lib, id), id);
    assert.equal(searchGifs(lib, { query: "", category: ALL })[0].id, id);
});

test("counts", () => {
    const { lib, anime, react } = seeded();
    const c = countByCategory(lib);
    assert.equal(c.all, 3);
    assert.equal(c.uncategorized, 1);
    assert.equal(c.byId.get(react), 2);
    assert.equal(c.byId.get(anime), 1);
});

test("export -> import round trip preserves everything", () => {
    const { lib } = seeded();
    const copy = L.parseLibrary(L.exportLibrary(lib));
    assert.equal(Object.keys(copy.gifs).length, 3);
    assert.deepEqual(copy.categories.map(c => c.name), ["Anime", "Reactions"]);
    const id = L.normalizeUrl(TENOR)!;
    const names = (l: L.Library) => l.gifs[id].categories.map(c => l.categories.find(x => x.id === c)!.name).sort();
    assert.deepEqual(names(copy), names(lib));
    assert.deepEqual(copy.gifs[id].tags, lib.gifs[id].tags);
    assert.equal(copy.gifs[id].name, "Sparkly cat");
    assert.equal(copy.gifs[L.normalizeUrl("https://media.tenor.com/abc/confused-guy.gif")!].notes, "blinking meme");
});

test("import rejects garbage and sanitizes hostile entries", () => {
    assert.throws(() => L.parseLibrary("{{{"), /valid JSON/);
    assert.throws(() => L.parseLibrary('{"hello":1}'), /doesn't look like/);
    const lib = L.parseLibrary(JSON.stringify({
        categories: [{ id: "a", name: "Ok" }, { id: "b" }, null, { id: "c", name: "   " }],
        gifs: {
            x: { url: "javascript:alert(1)", name: "evil" },
            y: { url: "https://ok.com/a.gif", name: 5, tags: ["fine", 7, null], categories: ["a", "ghost", 3], useCount: -4, addedAt: "soon" },
            z: null,
        },
    }));
    assert.deepEqual(lib.categories.map(c => c.name), ["Ok"]);
    const gifs = Object.values(lib.gifs);
    assert.equal(gifs.length, 1);
    assert.equal(gifs[0].categories.length, 1);
    assert.deepEqual(gifs[0].tags, ["fine"]);
    assert.equal(gifs[0].useCount, 0);
    assert.ok(gifs[0].addedAt > 0);
});

test("merge adds without deleting, matches categories by name, maps ids", () => {
    const { lib } = seeded();
    let other = L.emptyLibrary();
    const cat = L.createCategory(other, "reactions"); other = cat.library;
    const n = L.createCategory(other, "Brand new"); other = n.library;
    other = L.addGif(other, { url: TENOR, tags: ["extra"], categories: [cat.id] }).library;
    other = L.addGif(other, { url: "https://new.com/z.gif", name: "Zed", categories: [n.id] }).library;
    const res = L.mergeLibraries(lib, other);
    assert.equal(res.added, 1);
    assert.equal(res.updated, 1);
    assert.equal(Object.keys(res.library.gifs).length, 4);
    assert.equal(res.library.categories.length, 3, "'reactions' reuses 'Reactions'");
    assert.ok(res.library.gifs[L.normalizeUrl(TENOR)!].tags.includes("extra"));
    const zed = res.library.gifs["https://new.com/z.gif"];
    assert.equal(res.library.categories.find(c => c.id === zed.categories[0])!.name, "Brand new");
});

test("handles a large library quickly", () => {
    let lib = L.emptyLibrary();
    for (let i = 0; i < 5000; i++)
        lib = { ...lib, gifs: { ...lib.gifs, [`https://x.com/${i}.gif`]: { id: `https://x.com/${i}.gif`, url: `https://x.com/${i}.gif`, src: "", video: false, name: `gif number ${i}`, categories: [], tags: ["t" + (i % 50)], notes: "", addedAt: i, lastUsedAt: 0, useCount: 0 } } };
    const t = performance.now();
    for (let i = 0; i < 20; i++) searchGifs(lib, { query: "number 4", category: ALL });
    const per = (performance.now() - t) / 20;
    console.log(`5000 gifs: ${per.toFixed(2)}ms per search`);
    assert.ok(per < 50);
});

test("parseLibrary can preserve category ids (used when loading from disk)", () => {
    const { lib } = seeded();
    const copy = L.parseLibrary(JSON.stringify(lib), true);
    assert.deepEqual(copy.categories, lib.categories);
    assert.deepEqual(Object.values(copy.gifs).map(g => g.categories).sort(), Object.values(lib.gifs).map(g => g.categories).sort());
});

test("splitLinks: one per line, several per line only if all are links, bad lines stay whole", () => {
    assert.deepEqual(L.splitLinks("https://a.com/1.gif\n\n  https://b.com/2.gif  \r\nnot a link"), ["https://a.com/1.gif", "https://b.com/2.gif", "not a link"]);
    assert.deepEqual(L.splitLinks("https://a.com/1.gif https://b.com/2.gif"), ["https://a.com/1.gif", "https://b.com/2.gif"]);
    assert.deepEqual(L.splitLinks("https://a.com/1.gif my favourite"), ["https://a.com/1.gif my favourite"]);
    assert.deepEqual(L.splitLinks("   \n "), []);
});

test("isExpiringSrc only flags Discord attachment links", () => {
    assert.equal(L.isExpiringSrc("https://cdn.discordapp.com/attachments/1/2/a.gif?ex=1&is=2&hm=3"), true);
    assert.equal(L.isExpiringSrc("https://media.discordapp.net/attachments/1/2/a.gif?ex=1"), true);
    assert.equal(L.isExpiringSrc("https://media.discordapp.net/external/abc/https/media.tenor.com/x.gif"), false);
    assert.equal(L.isExpiringSrc("https://media.tenor.com/x.gif"), false);
    assert.equal(L.isExpiringSrc("nope"), false);
});

test("updateSources swaps refreshed thumbnails and leaves everything else", () => {
    const old = "https://cdn.discordapp.com/attachments/1/2/a.gif?ex=1";
    let lib = L.addGif(L.emptyLibrary(), { url: "https://tenor.com/view/x-gif-1", src: old, name: "A", tags: ["t"] }).library;
    lib = L.addGif(lib, { url: "https://other.com/b.gif", name: "B" }).library;
    const next = L.updateSources(lib, new Map([[L.normalizeUrl(old)!, "https://cdn.discordapp.com/attachments/1/2/a.gif?ex=99"], ["https://nothing", "https://x.com/y"]]));
    assert.equal(next.gifs["https://tenor.com/view/x-gif-1"].src, "https://cdn.discordapp.com/attachments/1/2/a.gif?ex=99");
    assert.equal(next.gifs["https://tenor.com/view/x-gif-1"].tags[0], "t");
    assert.equal(next.gifs["https://other.com/b.gif"].src, "https://other.com/b.gif");
    assert.equal(L.updateSources(lib, new Map()), lib, "no change returns the same object");
});
