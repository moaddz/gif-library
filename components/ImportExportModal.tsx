/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Paragraph } from "@components/Paragraph";
import { confirmAction } from "@utils/discord";
import { chooseFile, saveFile } from "@utils/web";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, showToast } from "@webpack/common";
import { ReactElement } from "react";

import { errorToast } from "../actions";
import { exportLibrary, Library, mergeLibraries, parseLibrary } from "../library";
import { getLibrary, mutate, replaceLibrary } from "../storage";
import { cl } from "./common";

function ImportPreviewModal({ incoming, ...props }: RenderModalProps & { incoming: Library; }) {
    const gifCount = Object.keys(incoming.gifs).length;

    function merge() {
        const res = mergeLibraries(getLibrary(), incoming);
        mutate(() => res.library);
        showToast({ text: `Merged: ${res.added} new GIF${res.added === 1 ? "" : "s"}, ${res.updated} already existed`, variant: "success" });
        props.onClose();
    }

    async function replace() {
        const ok = await confirmAction({
            title: "Replace your whole library?",
            subtitle: "Everything currently in your library is deleted and swapped for the file's contents. Export first if you want a backup.",
            confirmText: "Replace",
            variant: "critical-primary",
        });
        if (!ok) return;
        replaceLibrary(incoming);
        showToast({ text: "Library replaced", variant: "success" });
        props.onClose();
    }

    return (
        <Modal
            {...props}
            title="Import library"
            actions={[
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: "Replace everything", variant: "critical-primary", onClick: replace },
                { text: "Merge", variant: "primary", onClick: merge },
            ]}
        >
            <div className={cl("edit")}>
                <Paragraph>
                    The file contains {gifCount} GIF{gifCount === 1 ? "" : "s"} in {incoming.categories.length} categor{incoming.categories.length === 1 ? "y" : "ies"}.
                </Paragraph>
                <Paragraph>
                    Merge keeps everything you have and only adds or enriches. Categories are matched by name and GIFs by link, so nothing is duplicated.
                </Paragraph>
            </div>
        </Modal>
    );
}

export async function startImport(openModal: (render: (p: RenderModalProps) => ReactElement) => void) {
    const file = await chooseFile("application/json,.json");
    if (!file) return;

    try {
        const incoming = parseLibrary(await file.text());
        openModal(p => <ImportPreviewModal {...p} incoming={incoming} />);
    } catch (e) {
        errorToast(e);
    }
}

export function exportToFile() {
    const lib = getLibrary();
    const date = new Date().toISOString().slice(0, 10);
    saveFile(new File([exportLibrary(lib)], `gif-library-${date}.json`, { type: "application/json" }));
    showToast({ text: `Exported ${Object.keys(lib.gifs).length} GIFs`, variant: "success" });
}
