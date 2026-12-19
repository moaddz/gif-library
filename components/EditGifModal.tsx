/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Heading } from "@components/Heading";
import { copyWithToast, confirmAction } from "@utils/discord";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, TextArea, TextInput, useState } from "@webpack/common";

import { allTags, normalizeTags, removeGifs, updateGif } from "../library";
import { mutate, useLibrary } from "../storage";
import { Chip, CategoryChips, cl, Preview } from "./common";

export function EditGifModal({ id, ...props }: RenderModalProps & { id: string; }) {
    const lib = useLibrary();
    const gif = lib.gifs[id];

    const [name, setName] = useState(gif?.name ?? "");
    const [categories, setCategories] = useState<string[]>(gif?.categories ?? []);
    const [tags, setTags] = useState(gif?.tags.join(", ") ?? "");
    const [notes, setNotes] = useState(gif?.notes ?? "");

    if (!gif) {
        return <Modal {...props} title="Edit GIF" actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}>GIF no longer exists.</Modal>;
    }

    const current = normalizeTags(tags);
    const suggestions = allTags(lib).filter(t => !current.includes(t.tag)).slice(0, 12);

    function save() {
        mutate(l => updateGif(l, id, { name, categories, tags: normalizeTags(tags), notes }));
        props.onClose();
    }

    async function remove() {
        const ok = await confirmAction({
            title: "Remove from library?",
            subtitle: "The GIF is only removed from your organized library. Your Discord favorites are not touched.",
            confirmText: "Remove",
            variant: "critical-primary",
        });
        if (!ok) return;
        mutate(l => removeGifs(l, [id]));
        props.onClose();
    }

    return (
        <Modal
            {...props}
            title="Edit GIF"
            actions={[
                { text: "Remove", variant: "critical-primary", onClick: remove },
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: "Save", variant: "primary", onClick: save },
            ]}
        >
            <div className={cl("edit")}>
                <div className={cl("edit-preview")}><Preview gif={gif} /></div>

                <Heading>Name</Heading>
                <TextInput value={name} onChange={setName} placeholder="e.g. Disappointed anime girl" maxLength={100} />

                <Heading>Categories</Heading>
                <CategoryChips lib={lib} selected={categories} onChange={setCategories} />

                <Heading>Tags</Heading>
                <TextInput value={tags} onChange={setTags} placeholder="laughing, anime, sarcastic (comma separated)" />
                {suggestions.length > 0 && (
                    <div className={cl("chips")}>
                        {suggestions.map(s => (
                            <Chip key={s.tag} onClick={() => setTags([...current, s.tag].join(", "))}>+ {s.tag}</Chip>
                        ))}
                    </div>
                )}

                <Heading>Notes</Heading>
                <TextArea value={notes} onChange={setNotes} placeholder="Optional, searchable" rows={2} />

                <Heading>Link</Heading>
                <div className={cl("link")} onClick={() => copyWithToast(gif.url, "Link copied!")} title="Click to copy">{gif.url}</div>
            </div>
        </Modal>
    );
}
