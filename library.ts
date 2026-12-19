/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

// Pure data layer: no Discord or Vencord imports so it can be unit tested in plain Node.

export const LIBRARY_VERSION = 1;

export interface Category {
    id: string;
    name: string;
}

export interface GifEntry {
    /** Normalized url, doubles as the unique key so the same GIF can never be stored twice */
    id: string;
    /** What gets sent in chat. Discord turns Tenor/Giphy page links and direct media links into GIF embeds */
    url: string;
    /** Media used for the thumbnail */
    src: string;
    video: boolean;
    name: string;
    categories: string[];
    tags: string[];
    notes: string;
    addedAt: number;
    lastUsedAt: number;
    useCount: number;
}

export interface Library {
    version: number;
    categories: Category[];
    gifs: Record<string, GifEntry>;
}

export interface NewGif {
    url: string;
    src?: string;
    video?: boolean;
    name?: string;
    categories?: string[];
    tags?: string[];
    notes?: string;
}

export type GifPatch = Partial<Pick<GifEntry, "name" | "categories" | "tags" | "notes">>;

export function emptyLibrary(): Library {
    return { version: LIBRARY_VERSION, categories: [], gifs: {} };
}

export function normalizeUrl(raw: string): string | null {
    let value = raw.trim();
    if (value.startsWith("//")) value = "https:" + value;

    try {
        const url = new URL(value);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        url.hash = "";
        // trailing slashes are never significant for gif page links
        if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, "");
        return url.toString();
    } catch {
        return null;
    }
}

/**
 * One link per line. A line holding several links separated by spaces is split too,
 * but any other line is kept whole so a mistyped line counts as one invalid entry
 */
export function splitLinks(text: string): string[] {
    const result: string[] = [];
    for (const line of text.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const tokens = trimmed.split(/\s+/);
        if (tokens.length > 1 && tokens.every(t => /^(https?:)?\/\//i.test(t))) result.push(...tokens);
        else result.push(trimmed);
    }
    return result;
}

/** Discord attachment links carry a signature that expires after a while, other links don't */
export function isExpiringSrc(src: string): boolean {
    try {
        const { hostname, pathname } = new URL(src);
        return (hostname === "cdn.discordapp.com" || hostname === "media.discordapp.net") && pathname.startsWith("/attachments/");
    } catch {
        return false;
    }
}

export function updateSources(lib: Library, refreshed: ReadonlyMap<string, string>): Library {
    let changed = false;
    const gifs = { ...lib.gifs };
    for (const [id, gif] of Object.entries(gifs)) {
        const next = refreshed.get(gif.src);
        const normalized = next && normalizeUrl(next);
        if (normalized && normalized !== gif.src) {
            gifs[id] = { ...gif, src: normalized };
            changed = true;
        }
    }
    return changed ? { ...lib, gifs } : lib;
}

export function isVideoUrl(src: string) {
    return /\.(mp4|webm|mov)(\?|#|$)/i.test(src) || /\/mp4(\?|$)/i.test(src) || /\/videos\//i.test(src);
}

/** Tenor/Giphy page links carry a descriptive slug that makes a decent default name */
export function nameFromUrl(raw: string): string {
    const normalized = normalizeUrl(raw);
    if (!normalized) return "";

    const { hostname, pathname } = new URL(normalized);
    let slug = decodeSafe(pathname.split("/").filter(Boolean).pop() ?? "");
    slug = slug.replace(/\.(gif|gifv|webp|png|apng|mp4|webm)$/i, "");

    if (/tenor\.com$/i.test(hostname)) {
        slug = slug.replace(/-gif(-\d+)?$/i, "");
    } else if (/giphy\.com$/i.test(hostname)) {
        const parts = slug.split("-");
        const last = parts[parts.length - 1];
        if (parts.length > 1 && /^[A-Za-z0-9]{8,}$/.test(last) && /\d|[A-Z]/.test(last)) parts.pop();
        slug = parts.join("-");
    }

    const name = slug.replace(/[-_+]+/g, " ").replace(/\s+/g, " ").trim();
    // bare ids and media format words are not useful names
    if (!name || /^(mp4|webm|gif|webp|tenor|giphy|media|video)$/i.test(name) || /^[\d\s]+$/.test(name) || (!name.includes(" ") && name.length > 24 && /\d/.test(name))) return "";
    return name;
}

function decodeSafe(value: string) {
    try {
        return decodeURIComponent(value);
    } catch {
        return value;
    }
}

export function normalizeTags(input: string | readonly string[]): string[] {
    const list = typeof input === "string" ? input.split(/[,\n]/) : input;
    const seen = new Set<string>();
    for (const raw of list) {
        const tag = String(raw).trim().replace(/^#+/, "").replace(/\s+/g, " ").toLowerCase();
        if (tag) seen.add(tag);
    }
    return [...seen];
}

function uid(prefix: string) {
    return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function union<T>(a: readonly T[], b: readonly T[]) {
    return [...new Set([...a, ...b])];
}

function cleanName(name: string) {
    return name.replace(/\s+/g, " ").trim().slice(0, 100);
}

// --- GIFs ---------------------------------------------------------------

export function addGif(lib: Library, gif: NewGif): { library: Library; id: string; added: boolean; } {
    const id = normalizeUrl(gif.url);
    if (!id) throw new Error("That doesn't look like a valid http(s) link");

    const categories = (gif.categories ?? []).filter(c => lib.categories.some(cat => cat.id === c));
    const tags = normalizeTags(gif.tags ?? []);
    const existing = lib.gifs[id];

    if (existing) {
        // adding a GIF that already exists just enriches it, nothing is duplicated or overwritten
        const merged: GifEntry = {
            ...existing,
            categories: union(existing.categories, categories),
            tags: union(existing.tags, tags),
            name: existing.name || cleanName(gif.name ?? ""),
            notes: existing.notes || (gif.notes ?? ""),
        };
        return { library: { ...lib, gifs: { ...lib.gifs, [id]: merged } }, id, added: false };
    }

    const src = gif.src ? normalizeUrl(gif.src) ?? id : id;
    const entry: GifEntry = {
        id,
        url: id,
        src,
        video: gif.video ?? isVideoUrl(src),
        name: cleanName(gif.name ?? "") || nameFromUrl(id),
        categories,
        tags,
        notes: gif.notes ?? "",
        addedAt: Date.now(),
        lastUsedAt: 0,
        useCount: 0,
    };
    return { library: { ...lib, gifs: { ...lib.gifs, [id]: entry } }, id, added: true };
}

function mapGifs(lib: Library, ids: readonly string[], fn: (gif: GifEntry) => GifEntry): Library {
    const gifs = { ...lib.gifs };
    for (const id of ids) {
        const gif = gifs[id];
        if (gif) gifs[id] = fn(gif);
    }
    return { ...lib, gifs };
}

export function updateGif(lib: Library, id: string, patch: GifPatch): Library {
    return mapGifs(lib, [id], gif => ({
        ...gif,
        name: patch.name !== undefined ? cleanName(patch.name) : gif.name,
        categories: patch.categories !== undefined
            ? patch.categories.filter(c => lib.categories.some(cat => cat.id === c))
            : gif.categories,
        tags: patch.tags !== undefined ? normalizeTags(patch.tags) : gif.tags,
        notes: patch.notes ?? gif.notes,
    }));
}

export function removeGifs(lib: Library, ids: readonly string[]): Library {
    const gifs = { ...lib.gifs };
    for (const id of ids) delete gifs[id];
    return { ...lib, gifs };
}

export function recordUse(lib: Library, id: string): Library {
    return mapGifs(lib, [id], gif => ({ ...gif, useCount: gif.useCount + 1, lastUsedAt: Date.now() }));
}

// --- Bulk operations ------------------------------------------------------

export function addCategoryToGifs(lib: Library, ids: readonly string[], categoryId: string): Library {
    if (!lib.categories.some(c => c.id === categoryId)) return lib;
    return mapGifs(lib, ids, gif => ({ ...gif, categories: union(gif.categories, [categoryId]) }));
}

export function removeCategoryFromGifs(lib: Library, ids: readonly string[], categoryId: string): Library {
    return mapGifs(lib, ids, gif => ({ ...gif, categories: gif.categories.filter(c => c !== categoryId) }));
}

/** Replaces every category of the given GIFs with just this one */
export function moveGifsToCategory(lib: Library, ids: readonly string[], categoryId: string | null): Library {
    if (categoryId !== null && !lib.categories.some(c => c.id === categoryId)) return lib;
    return mapGifs(lib, ids, gif => ({ ...gif, categories: categoryId === null ? [] : [categoryId] }));
}

export function addTagsToGifs(lib: Library, ids: readonly string[], tags: string | readonly string[]): Library {
    const add = normalizeTags(tags);
    return mapGifs(lib, ids, gif => ({ ...gif, tags: union(gif.tags, add) }));
}

export function removeTagsFromGifs(lib: Library, ids: readonly string[], tags: string | readonly string[]): Library {
    const remove = new Set(normalizeTags(tags));
    return mapGifs(lib, ids, gif => ({ ...gif, tags: gif.tags.filter(t => !remove.has(t)) }));
}

// --- Categories -----------------------------------------------------------

export function findCategoryByName(lib: Library, name: string) {
    const wanted = name.trim().toLowerCase();
    return lib.categories.find(c => c.name.toLowerCase() === wanted);
}

export function createCategory(lib: Library, name: string): { library: Library; id: string; created: boolean; } {
    const clean = cleanName(name);
    if (!clean) throw new Error("Category name can't be empty");

    const existing = findCategoryByName(lib, clean);
    if (existing) return { library: lib, id: existing.id, created: false };

    const id = uid("c_");
    return { library: { ...lib, categories: [...lib.categories, { id, name: clean }] }, id, created: true };
}

export function renameCategory(lib: Library, id: string, name: string): Library {
    const clean = cleanName(name);
    if (!clean) throw new Error("Category name can't be empty");

    const clash = findCategoryByName(lib, clean);
    if (clash && clash.id !== id) throw new Error(`A category named "${clash.name}" already exists`);

    return { ...lib, categories: lib.categories.map(c => c.id === id ? { ...c, name: clean } : c) };
}

/** GIFs that were in the category are kept, they just lose that category */
export function deleteCategory(lib: Library, id: string): Library {
    const gifs: Record<string, GifEntry> = {};
    for (const [key, gif] of Object.entries(lib.gifs)) {
        gifs[key] = gif.categories.includes(id) ? { ...gif, categories: gif.categories.filter(c => c !== id) } : gif;
    }
    return { ...lib, categories: lib.categories.filter(c => c.id !== id), gifs };
}

export function allTags(lib: Library): { tag: string; count: number; }[] {
    const counts = new Map<string, number>();
    for (const gif of Object.values(lib.gifs))
        for (const tag of gif.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

// --- Import / export ------------------------------------------------------

export function exportLibrary(lib: Library): string {
    return JSON.stringify({ ...lib, exportedAt: new Date().toISOString() }, null, 2);
}

/** Validates and sanitizes untrusted JSON. Throws a readable error if it isn't a GIF library */
export function parseLibrary(json: string, preserveIds = false): Library {
    let data: any;
    try {
        data = JSON.parse(json);
    } catch {
        throw new Error("That file isn't valid JSON");
    }

    if (!data || typeof data !== "object" || typeof data.gifs !== "object" || data.gifs === null || !Array.isArray(data.categories ?? []))
        throw new Error("That file doesn't look like a GIF library export");

    let lib = emptyLibrary();

    const idMap = new Map<string, string>();
    for (const cat of data.categories ?? []) {
        if (!cat || typeof cat.name !== "string" || !cat.name.trim()) continue;
        const res = createCategory(lib, cat.name);
        lib = res.library;
        if (typeof cat.id !== "string") continue;
        if (preserveIds && res.created && !idMap.has(cat.id)) {
            lib = { ...lib, categories: lib.categories.map(c => c.id === res.id ? { ...c, id: cat.id } : c) };
            idMap.set(cat.id, cat.id);
        } else idMap.set(cat.id, res.id);
    }

    const entries: any[] = Array.isArray(data.gifs) ? data.gifs : Object.values(data.gifs);
    for (const raw of entries) {
        if (!raw || typeof raw.url !== "string") continue;
        if (!normalizeUrl(raw.url)) continue;

        const categories = Array.isArray(raw.categories)
            ? raw.categories.map((c: unknown) => typeof c === "string" ? idMap.get(c) : undefined).filter(Boolean) as string[]
            : [];

        const { library, id } = addGif(lib, {
            url: raw.url,
            src: typeof raw.src === "string" ? raw.src : undefined,
            video: typeof raw.video === "boolean" ? raw.video : undefined,
            name: typeof raw.name === "string" ? raw.name : undefined,
            categories,
            tags: Array.isArray(raw.tags) ? raw.tags.filter((t: unknown) => typeof t === "string") : [],
            notes: typeof raw.notes === "string" ? raw.notes : "",
        });
        const num = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : 0;
        lib = {
            ...library,
            gifs: {
                ...library.gifs,
                [id]: { ...library.gifs[id], addedAt: num(raw.addedAt) || Date.now(), lastUsedAt: num(raw.lastUsedAt), useCount: num(raw.useCount) }
            }
        };
    }

    return lib;
}

/** Merge never deletes anything. Categories are matched by name, GIFs by url */
export function mergeLibraries(base: Library, incoming: Library): { library: Library; added: number; updated: number; } {
    let lib = base;
    const idMap = new Map<string, string>();
    for (const cat of incoming.categories) {
        const res = createCategory(lib, cat.name);
        lib = res.library;
        idMap.set(cat.id, res.id);
    }

    let added = 0;
    let updated = 0;
    for (const gif of Object.values(incoming.gifs)) {
        const res = addGif(lib, {
            ...gif,
            categories: gif.categories.map(c => idMap.get(c)).filter(Boolean) as string[],
        });
        lib = res.library;
        if (res.added) {
            added++;
            lib = {
                ...lib,
                gifs: { ...lib.gifs, [res.id]: { ...lib.gifs[res.id], addedAt: gif.addedAt, lastUsedAt: gif.lastUsedAt, useCount: gif.useCount } }
            };
        } else updated++;
    }
    return { library: lib, added, updated };
}
