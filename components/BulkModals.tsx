/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Heading } from "@components/Heading";
import { Paragraph } from "@components/Paragraph";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, TextInput, useState } from "@webpack/common";

import { addCategoryToGifs, addTagsToGifs, moveGifsToCategory, normalizeTags, removeCategoryFromGifs, removeTagsFromGifs } from "../library";
import { mutate, useLibrary } from "../storage";
import { CategoryChips, Chip, cl } from "./common";

export type BulkKind = "add-category" | "move-category" | "remove-category" | "add-tags" | "remove-tags";

const TITLES: Record<BulkKind, string> = {
    "add-category": "Add to categories",
    "move-category": "Move to category",
    "remove-category": "Remove from categories",
    "add-tags": "Add tags",
    "remove-tags": "Remove tags",
};

interface BulkProps extends RenderModalProps {
    kind: BulkKind;
    ids: string[];
    onDone(): void;
}

export function BulkModal({ kind, ids, onDone, ...props }: BulkProps) {
    const lib = useLibrary();
    const [categories, setCategories] = useState<string[]>([]);
    const [tags, setTags] = useState("");

    const isCategory = kind.endsWith("category");
    // for removals only offer what the selected GIFs actually have
    const present = new Set<string>();
    const presentTags = new Set<string>();
    for (const id of ids) {
        lib.gifs[id]?.categories.forEach(c => present.add(c));
        lib.gifs[id]?.tags.forEach(t => presentTags.add(t));
    }

    const selectedTags = normalizeTags(tags);
    const canApply = isCategory ? categories.length > 0 : selectedTags.length > 0;

    function apply() {
        mutate(l => {
            switch (kind) {
                case "add-category": return categories.reduce((acc, c) => addCategoryToGifs(acc, ids, c), l);
                case "move-category": return moveGifsToCategory(l, ids, categories[categories.length - 1]);
                case "remove-category": return categories.reduce((acc, c) => removeCategoryFromGifs(acc, ids, c), l);
                case "add-tags": return addTagsToGifs(l, ids, selectedTags);
                case "remove-tags": return removeTagsFromGifs(l, ids, selectedTags);
            }
        });
        onDone();
        props.onClose();
    }

    return (
        <Modal
            {...props}
            title={`${TITLES[kind]} (${ids.length} GIF${ids.length === 1 ? "" : "s"})`}
            actions={[
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: "Apply", variant: "primary", onClick: apply, disabled: !canApply },
            ]}
        >
            <div className={cl("edit")}>
                {kind === "move-category" && <Paragraph>Replaces all existing categories of the selected GIFs with the one you pick.</Paragraph>}

                {isCategory && kind !== "remove-category" && (
                    <CategoryChips
                        lib={lib}
                        selected={categories}
                        // a move can only target one category
                        onChange={ids => setCategories(kind === "move-category" ? ids.slice(-1) : ids)}
                    />
                )}

                {kind === "remove-category" && (
                    <div className={cl("chips")}>
                        {lib.categories.filter(c => present.has(c.id)).map(c => (
                            <Chip
                                key={c.id}
                                active={categories.includes(c.id)}
                                onClick={() => setCategories(s => s.includes(c.id) ? s.filter(x => x !== c.id) : [...s, c.id])}
                            >
                                {c.name}
                            </Chip>
                        ))}
                        {present.size === 0 && <Paragraph>None of the selected GIFs are in a category.</Paragraph>}
                    </div>
                )}

                {!isCategory && (
                    <>
                        <Heading>Tags</Heading>
                        <TextInput value={tags} onChange={setTags} placeholder="comma separated" autoFocus />
                        {kind === "remove-tags" && (
                            <div className={cl("chips")}>
                                {[...presentTags].sort().map(t => (
                                    <Chip key={t} active={selectedTags.includes(t)} onClick={() => setTags(normalizeTags(selectedTags.includes(t) ? selectedTags.filter(x => x !== t) : [...selectedTags, t]).join(", "))}>
                                        {t}
                                    </Chip>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>
        </Modal>
    );
}
