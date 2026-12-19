/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { UserSettingsProtoStore } from "@webpack/common";

import { isVideoUrl, normalizeUrl } from "./library";

export interface DiscordFavorite {
    url: string;
    src: string;
    video: boolean;
    order: number;
}

const FORMAT_VIDEO = 2;

/**
 * Reads the GIFs saved in Discord's own "Favorites" tab. This is read-only on purpose,
 * Discord's favorites are never modified so its picker keeps behaving exactly as before.
 */
export function getDiscordFavorites(): DiscordFavorite[] {
    const favorites = UserSettingsProtoStore?.frecencyWithoutFetchingLatest?.favoriteGifs?.gifs;
    if (!favorites || typeof favorites !== "object") return [];

    const entries: [string, any][] = favorites instanceof Map ? [...favorites] : Object.entries(favorites);

    const result: DiscordFavorite[] = [];
    for (const [key, gif] of entries) {
        const url = normalizeUrl(String(gif?.url ?? key));
        if (!url) continue;

        const src = normalizeUrl(String(gif?.src ?? "")) ?? url;
        result.push({
            url,
            src,
            video: gif?.format === FORMAT_VIDEO || gif?.format === "VIDEO" || isVideoUrl(src),
            order: Number(gif?.order) || 0,
        });
    }

    return result.sort((a, b) => b.order - a.order);
}
