/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { classNameFactory } from "@utils/css";
import { classes } from "@utils/misc";
import { TextInput, useState } from "@webpack/common";

import { ensureCategory, errorToast } from "../actions";
import { requestRefresh } from "../refreshUrls";
import { GifEntry, Library } from "../library";

export const cl = classNameFactory("vc-gl-");

function hostOf(src: string) {
    try {
        return new URL(src).hostname;
    } catch {
        return "unknown host";
    }
}

type PreviewGif = Pick<GifEntry, "src" | "video" | "name">;

/** Keyed by src so a refreshed link starts over with a clean state */
export function Preview({ gif }: { gif: PreviewGif; }) {
    return <PreviewInner key={gif.src} gif={gif} />;
}

function PreviewInner({ gif }: { gif: PreviewGif; }) {
    // one automatic retry covers temporary network hiccups before giving up
    const [attempt, setAttempt] = useState(0);
    const [failed, setFailed] = useState(false);

    function onError() {
        if (attempt < 1) setTimeout(() => setAttempt(a => a + 1), 1500);
        else {
            setFailed(true);
            requestRefresh(gif.src);
        }
    }

    if (failed) {
        return (
            <div className={cl("broken")} title={gif.src}>
                Preview unavailable
                <br />
                {hostOf(gif.src)}
            </div>
        );
    }

    if (gif.video) {
        return (
            <video
                key={attempt}
                src={gif.src + "#t=0.001"}
                muted
                loop
                playsInline
                preload="metadata"
                onError={onError}
                onMouseEnter={e => void e.currentTarget.play().catch(() => { })}
                onMouseLeave={e => e.currentTarget.pause()}
            />
        );
    }

    return <img key={attempt} src={gif.src} alt={gif.name} loading="lazy" draggable={false} onError={onError} />;
}

export function Chip({ active, children, ...props }: { active?: boolean; } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
    return (
        <button type="button" {...props} className={classes(cl("chip"), active && cl("chip-on"), props.className)}>
            {children}
        </button>
    );
}

interface CategoryChipsProps {
    lib: Library;
    selected: readonly string[];
    onChange(ids: string[]): void;
    /** show a box to create categories on the spot */
    allowCreate?: boolean;
}

export function CategoryChips({ lib, selected, onChange, allowCreate = true }: CategoryChipsProps) {
    const [name, setName] = useState("");

    function toggle(id: string) {
        onChange(selected.includes(id) ? selected.filter(c => c !== id) : [...selected, id]);
    }

    function create() {
        if (!name.trim()) return;
        try {
            const id = ensureCategory(name);
            if (!selected.includes(id)) onChange([...selected, id]);
            setName("");
        } catch (e) {
            errorToast(e);
        }
    }

    return (
        <div className={cl("chips")}>
            {lib.categories.map(c => (
                <Chip key={c.id} active={selected.includes(c.id)} onClick={() => toggle(c.id)}>{c.name}</Chip>
            ))}
            {allowCreate && (
                <div className={cl("chip-new")}>
                    <TextInput
                        size="sm"
                        value={name}
                        placeholder="New category"
                        onChange={setName}
                        onKeyDown={e => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                create();
                            }
                        }}
                    />
                </div>
            )}
        </div>
    );
}
