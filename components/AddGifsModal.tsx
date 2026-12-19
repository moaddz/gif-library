/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, showToast, TextArea, TextInput, useState } from "@webpack/common";

import { getDiscordFavorites } from "../favorites";
import { addGif, normalizeTags, normalizeUrl, splitLinks } from "../library";
import { getLibrary, mutate, useLibrary } from "../storage";
import { CategoryChips, cl } from "./common";

export function AddGifsModal({ initialCategory, ...props }: RenderModalProps & { initialCategory?: string; }) {
    const lib = useLibrary();
    const [text, setText] = useState("");
    const [categories, setCategories] = useState<string[]>(initialCategory ? [initialCategory] : []);
    const [tags, setTags] = useState("");

    function add() {
        const lines = splitLinks(text);
        if (!lines.length) return;

        // Discord's favorites know the real preview for Tenor/Giphy page links
        const favorites = new Map(getDiscordFavorites().map(f => [f.url, f]));

        const invalid: string[] = [];
        let next = getLibrary();
        let added = 0;
        let merged = 0;
        for (const line of lines) {
            try {
                const fav = favorites.get(normalizeUrl(line) ?? "");
                const res = addGif(next, { url: line, src: fav?.src, video: fav?.video, categories, tags: normalizeTags(tags) });
                next = res.library;
                if (res.added) added++; else merged++;
            } catch {
                invalid.push(line);
            }
        }
        mutate(() => next);

        const parts = [`Added ${added} GIF${added === 1 ? "" : "s"}`];
        if (merged) parts.push(`${merged} already in your library`);
        if (invalid.length) parts.push(`${invalid.length} invalid link${invalid.length === 1 ? "" : "s"} skipped`);
        showToast({ text: parts.join(", "), variant: invalid.length && !added ? "critical" : "success" });

        if (invalid.length) setText(invalid.join("\n"));
        else props.onClose();
    }

    return (
        <Modal
            {...props}
            title="Add GIFs by link"
            actions={[
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: "Add", variant: "primary", onClick: add, disabled: !text.trim() },
            ]}
        >
            <div className={cl("edit")}>
                <Paragraph>Paste one or more links, one per line. Tenor and Giphy page links and direct image/video links all work.</Paragraph>
                <TextArea value={text} onChange={setText} placeholder={"https://tenor.com/view/...\nhttps://media.giphy.com/..."} rows={5} autoFocus />

                <Heading>Categories for all of them</Heading>
                <CategoryChips lib={lib} selected={categories} onChange={setCategories} />

                <Heading>Tags for all of them</Heading>
                <TextInput value={tags} onChange={setTags} placeholder="comma separated, optional" />
            </div>
        </Modal>
    );
}
