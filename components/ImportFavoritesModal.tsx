/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, showToast, useMemo, useState } from "@webpack/common";

import { getDiscordFavorites } from "../favorites";
import { addGif } from "../library";
import { getLibrary, mutate, useLibrary } from "../storage";
import { CategoryChips, cl } from "./common";

export function ImportFavoritesModal(props: RenderModalProps) {
    const lib = useLibrary();
    const [categories, setCategories] = useState<string[]>([]);
    const favorites = useMemo(() => getDiscordFavorites(), []);
    const fresh = favorites.filter(f => !lib.gifs[f.url]);

    function run() {
        let next = getLibrary();
        for (const fav of fresh) {
            try {
                next = addGif(next, { url: fav.url, src: fav.src, video: fav.video, categories }).library;
            } catch { /* skipped, the url was validated already so this can't normally happen */ }
        }
        mutate(() => next);
        showToast({ text: `Imported ${fresh.length} GIF${fresh.length === 1 ? "" : "s"} from your Discord favorites`, variant: "success" });
        props.onClose();
    }

    return (
        <Modal
            {...props}
            title="Import Discord favorites"
            actions={[
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: fresh.length ? `Import ${fresh.length}` : "Nothing to import", variant: "primary", onClick: run, disabled: !fresh.length },
            ]}
        >
            <div className={cl("edit")}>
                <Paragraph>
                    {favorites.length === 0
                        ? "Couldn't find any GIFs in your Discord favorites. If you do have some, they may not have loaded yet, try again in a moment."
                        : `Found ${favorites.length} favorite GIF${favorites.length === 1 ? "" : "s"}, ${favorites.length - fresh.length} already in your library.`}
                    {" "}Your Discord favorites are only read, never changed.
                </Paragraph>
                {fresh.length > 0 && (
                    <>
                        <Heading>Put the new ones in</Heading>
                        <CategoryChips lib={lib} selected={categories} onChange={setCategories} />
                        <Paragraph>Names are filled in from the link where possible. You can select several GIFs afterwards to categorize and tag them in one go.</Paragraph>
                    </>
                )}
            </div>
        </Modal>
    );
}
