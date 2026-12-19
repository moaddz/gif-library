/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { get, set } from "@api/DataStore";
import { Logger } from "@utils/Logger";
import { showToast, useEffect, useState } from "@webpack/common";

import { emptyLibrary, Library, parseLibrary } from "./library";

const KEY = "GifLibrary_library";
const logger = new Logger("GifLibrary");

let library: Library = emptyLibrary();
let loading: Promise<void> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;
const listeners = new Set<() => void>();

export function getLibrary() {
    return library;
}

export function loadLibrary() {
    return loading ??= (async () => {
        try {
            const raw = await get<unknown>(KEY);
            if (!raw) return;

            try {
                library = parseLibrary(JSON.stringify(raw), true);
            } catch (e) {
                // never silently throw away data we can't read, keep a copy next to it
                logger.error("Stored library is invalid, keeping a backup and starting empty", e);
                await set(`${KEY}_backup_${Date.now()}`, raw);
                showToast({ text: "GIF Library: stored data was unreadable, a backup was kept", variant: "critical" });
            }
        } catch (e) {
            logger.error("Failed to load library", e);
            showToast({ text: "GIF Library: failed to load your library", variant: "critical" });
        } finally {
            emit();
        }
    })();
}

function emit() {
    for (const l of listeners) l();
}

export async function flushSave() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    dirty = false;
    try {
        await set(KEY, library);
    } catch (e) {
        dirty = true;
        logger.error("Failed to save library", e);
        showToast({ text: "GIF Library: failed to save your changes", variant: "critical" });
    }
}

/** Applies a pure library transformation, notifies the UI and persists shortly after */
export function mutate(fn: (lib: Library) => Library) {
    library = fn(library);
    dirty = true;
    emit();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 300);
}

export function replaceLibrary(lib: Library) {
    mutate(() => lib);
}

export function useLibrary(): Library {
    const [lib, setLib] = useState(library);
    useEffect(() => {
        const listener = () => setLib(library);
        listeners.add(listener);
        listener();
        return () => void listeners.delete(listener);
    }, []);
    return lib;
}
