/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Logger } from "@utils/Logger";
import { RestAPI } from "@webpack/common";

import { isExpiringSrc, updateSources } from "./library";
import { mutate } from "./storage";

const logger = new Logger("GifLibrary");
const BATCH = 50;

// each link is only attempted once per session so a link that can't be renewed never loops
const attempted = new Set<string>();
const queue = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Asks Discord for a fresh version of an expired attachment link and saves it. Safe to call repeatedly */
export function requestRefresh(src: string) {
    if (!isExpiringSrc(src) || attempted.has(src)) return;
    attempted.add(src);
    queue.add(src);
    clearTimeout(timer);
    timer = setTimeout(flush, 150);
}

async function flush() {
    const all = [...queue];
    queue.clear();

    for (let i = 0; i < all.length; i += BATCH) {
        const chunk = all.slice(i, i + BATCH);
        try {
            const { body } = await RestAPI.post({
                url: "/attachments/refresh-urls",
                body: { attachment_urls: chunk },
            });
            const map = new Map<string, string>();
            for (const entry of body?.refreshed_urls ?? []) {
                if (typeof entry?.original === "string" && typeof entry?.refreshed === "string") map.set(entry.original, entry.refreshed);
            }
            if (map.size) mutate(lib => updateSources(lib, map));
        } catch (e) {
            logger.warn("Couldn't refresh expired thumbnail links", e);
        }
    }
}
