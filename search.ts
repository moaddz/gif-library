/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { GifEntry, Library } from "./library";

export const ALL = "__all";
export const UNCATEGORIZED = "__none";

export interface Filter {
    query: string;
    /** a category id, ALL or UNCATEGORIZED */
    category: string;
}

function wordStarts(text: string, token: string) {
    return text.startsWith(token) || text.includes(" " + token);
}

function scoreToken(gif: GifEntry, categoryNames: string[], token: string): number {
    // "#tag" restricts the match to tags
    if (token.startsWith("#")) {
        const tag = token.slice(1);
        if (!tag) return 0;
        if (gif.tags.includes(tag)) return 5;
        return gif.tags.some(t => t.startsWith(tag)) ? 3 : -1;
    }

    const name = gif.name.toLowerCase();
    let best = -1;
    const bump = (score: number) => { if (score > best) best = score; };

    if (name === token) bump(8);
    else if (wordStarts(name, token)) bump(6);
    else if (name.includes(token)) bump(3);

    for (const tag of gif.tags) {
        if (tag === token) bump(7);
        else if (wordStarts(tag, token)) bump(5);
        else if (tag.includes(token)) bump(2.5);
    }

    for (const cat of categoryNames) {
        if (cat === token) bump(4);
        else if (cat.includes(token)) bump(2);
    }

    if (gif.notes.toLowerCase().includes(token)) bump(1.5);
    // Tenor/Giphy links contain a description of the gif, a useful last resort
    if (gif.url.toLowerCase().includes(token)) bump(0.5);

    return best;
}

/**
 * Every whitespace separated token must match something (AND semantics),
 * results are ranked by where they matched: name > tags > categories > notes > url
 */
export function searchGifs(lib: Library, { query, category }: Filter): GifEntry[] {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    const catNames = new Map(lib.categories.map(c => [c.id, c.name.toLowerCase()]));

    const results: { gif: GifEntry; score: number; }[] = [];
    for (const gif of Object.values(lib.gifs)) {
        if (category === UNCATEGORIZED ? gif.categories.length > 0 : category !== ALL && !gif.categories.includes(category))
            continue;

        let total = 0;
        const names = gif.categories.map(c => catNames.get(c)).filter(Boolean) as string[];
        let ok = true;
        for (const token of tokens) {
            const score = scoreToken(gif, names, token);
            if (score < 0) { ok = false; break; }
            total += score;
        }
        if (ok) results.push({ gif, score: total });
    }

    results.sort((a, b) =>
        b.score - a.score
        || b.gif.useCount - a.gif.useCount
        || b.gif.addedAt - a.gif.addedAt
        || a.gif.id.localeCompare(b.gif.id)
    );
    return results.map(r => r.gif);
}

export function countByCategory(lib: Library): { all: number; uncategorized: number; byId: Map<string, number>; } {
    const byId = new Map<string, number>();
    let all = 0;
    let uncategorized = 0;
    for (const gif of Object.values(lib.gifs)) {
        all++;
        if (!gif.categories.length) uncategorized++;
        for (const c of gif.categories) byId.set(c, (byId.get(c) ?? 0) + 1);
    }
    return { all, uncategorized, byId };
}
