/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { definePluginSettings } from "@api/Settings";
import { getCurrentChannel, insertTextIntoChatInputBox, sendMessage } from "@utils/discord";
import { Logger } from "@utils/Logger";
import { OptionType } from "@utils/types";
import { showToast } from "@webpack/common";

import { createCategory, GifEntry, recordUse } from "./library";
import { getLibrary, mutate } from "./storage";

export const settings = definePluginSettings({
    closeOnSend: {
        type: OptionType.BOOLEAN,
        description: "Close the library after sending a GIF",
        default: true,
    },
    clickAction: {
        type: OptionType.SELECT,
        description: "What clicking a GIF does. Shift+click does the other one",
        options: [
            { label: "Send it immediately", value: "send", default: true },
            { label: "Insert the link into the message box", value: "insert" },
        ],
    },
});

const logger = new Logger("GifLibrary");

/** Returns true if the GIF was sent or inserted */
export async function useGif(gif: GifEntry, shift: boolean): Promise<boolean> {
    const insert = (settings.store.clickAction === "insert") !== shift;

    try {
        if (insert) {
            insertTextIntoChatInputBox(gif.url + " ");
        } else {
            const channel = getCurrentChannel();
            if (!channel) {
                showToast({ text: "Open a channel or DM first to send a GIF", variant: "critical" });
                return false;
            }
            await sendMessage(channel.id, { content: gif.url });
        }
    } catch (e) {
        logger.error("Failed to send GIF", e);
        showToast({ text: "Couldn't send that GIF, see the console for details", variant: "critical" });
        return false;
    }

    mutate(lib => recordUse(lib, gif.id));
    return true;
}

export function errorToast(e: unknown) {
    showToast({ text: e instanceof Error ? e.message : String(e), variant: "critical" });
}

/** Finds a category by name or creates it, returns its id */
export function ensureCategory(name: string): string {
    const res = createCategory(getLibrary(), name);
    if (res.created) mutate(() => res.library);
    return res.id;
}
