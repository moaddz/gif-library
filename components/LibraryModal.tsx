/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { Button } from "@components/Button";
import { DeleteIcon, PencilIcon, PlusIcon } from "@components/Icons";
import { confirmAction } from "@utils/discord";
import { classes } from "@utils/misc";
import { RenderModalProps } from "@vencord/discord-types";
import { Modal, openModal, TextInput, useMemo, useState } from "@webpack/common";

import { settings, useGif } from "../actions";
import { allTags, createCategory, deleteCategory, removeGifs, renameCategory } from "../library";
import { ALL, countByCategory, searchGifs, UNCATEGORIZED } from "../search";
import { mutate, useLibrary } from "../storage";
import { AddGifsModal } from "./AddGifsModal";
import { BulkKind, BulkModal } from "./BulkModals";
import { Chip, cl, Preview } from "./common";
import { EditGifModal } from "./EditGifModal";
import { exportToFile, startImport } from "./ImportExportModal";
import { ImportFavoritesModal } from "./ImportFavoritesModal";
import { PromptModal } from "./PromptModal";

const PAGE = 90;

export function LibraryModal(props: RenderModalProps) {
    const lib = useLibrary();
    const [query, setQuery] = useState("");
    const [category, setCategory] = useState(ALL);
    const [selecting, setSelecting] = useState(false);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [limit, setLimit] = useState(PAGE);

    const counts = useMemo(() => countByCategory(lib), [lib]);
    const topTags = useMemo(() => allTags(lib).slice(0, 14), [lib]);
    const results = useMemo(() => searchGifs(lib, { query, category }), [lib, query, category]);

    // a category can disappear (deleted here or by an import), fall back instead of showing nothing
    const activeCategory = category === ALL || category === UNCATEGORIZED || lib.categories.some(c => c.id === category) ? category : ALL;
    const ids = [...selected].filter(id => lib.gifs[id]);

    function setFilter(next: string) {
        setCategory(next);
        setLimit(PAGE);
    }

    function search(value: string) {
        setQuery(value);
        setLimit(PAGE);
    }

    function toggle(id: string) {
        setSelected(s => {
            const next = new Set(s);
            if (!next.delete(id)) next.add(id);
            return next;
        });
    }

    function exitSelecting() {
        setSelecting(false);
        setSelected(new Set());
    }

    async function onCardClick(e: React.MouseEvent, id: string) {
        if (selecting) return toggle(id);
        const insertMode = (settings.store.clickAction === "insert") !== e.shiftKey;
        const ok = await useGif(lib.gifs[id], e.shiftKey);
        // inserting always closes so you can keep typing, sending only closes if the setting says so
        if (ok && (insertMode || settings.store.closeOnSend)) props.onClose();
    }

    function newCategory() {
        openModal(p => (
            <PromptModal
                {...p}
                title="New category"
                placeholder="e.g. Reactions"
                confirmText="Create"
                onSubmit={name => mutate(l => createCategory(l, name).library)}
            />
        ));
    }

    function bulk(kind: BulkKind) {
        openModal(p => <BulkModal {...p} kind={kind} ids={ids} onDone={exitSelecting} />);
    }

    async function bulkDelete() {
        const ok = await confirmAction({
            title: `Remove ${ids.length} GIF${ids.length === 1 ? "" : "s"}?`,
            subtitle: "They're only removed from your organized library. Your Discord favorites are not touched.",
            confirmText: "Remove",
            variant: "critical-primary",
        });
        if (!ok) return;
        mutate(l => removeGifs(l, ids));
        exitSelecting();
    }

    const activeName = activeCategory === ALL ? "All GIFs"
        : activeCategory === UNCATEGORIZED ? "Uncategorized"
            : lib.categories.find(c => c.id === activeCategory)?.name;

    return (
        <Modal
            {...props}
            size="xl"
            title="GIF Library"
            subtitle={`${counts.all} GIF${counts.all === 1 ? "" : "s"}`}
            actions={[{ text: "Close", variant: "secondary", onClick: props.onClose }]}
        >
            <div className={cl("root")}>
                <div className={cl("toolbar")}>
                    <div className={cl("search")}>
                        <TextInput
                            autoFocus
                            clearable
                            value={query}
                            onChange={search}
                            placeholder="Search names, tags, categories, notes…  (use #tag for tags only)"
                        />
                    </div>
                    <Button size="small" variant="primary" onClick={() => openModal(p => <AddGifsModal {...p} initialCategory={lib.categories.some(c => c.id === activeCategory) ? activeCategory : undefined} />)}>
                        <PlusIcon width={16} height={16} /> Add
                    </Button>
                    <Button size="small" variant="secondary" onClick={() => openModal(p => <ImportFavoritesModal {...p} />)}>From favorites</Button>
                    <Button size="small" variant={selecting ? "positive" : "secondary"} onClick={() => selecting ? exitSelecting() : setSelecting(true)}>
                        {selecting ? "Done selecting" : "Select"}
                    </Button>
                    <Button size="small" variant="secondary" onClick={exportToFile}>Export</Button>
                    <Button size="small" variant="secondary" onClick={() => startImport(render => openModal(render))}>Import</Button>
                </div>

                {selecting && (
                    <div className={cl("bulk")}>
                        <span>{ids.length} selected</span>
                        <Button size="small" variant="secondary" onClick={() => setSelected(new Set(results.map(g => g.id)))}>Select all {results.length}</Button>
                        <Button size="small" variant="secondary" disabled={!ids.length} onClick={() => bulk("add-category")}>Add to category</Button>
                        <Button size="small" variant="secondary" disabled={!ids.length} onClick={() => bulk("move-category")}>Move to…</Button>
                        <Button size="small" variant="secondary" disabled={!ids.length} onClick={() => bulk("remove-category")}>Remove from category</Button>
                        <Button size="small" variant="secondary" disabled={!ids.length} onClick={() => bulk("add-tags")}>Add tags</Button>
                        <Button size="small" variant="secondary" disabled={!ids.length} onClick={() => bulk("remove-tags")}>Remove tags</Button>
                        <Button size="small" variant="dangerSecondary" disabled={!ids.length} onClick={bulkDelete}>Delete</Button>
                    </div>
                )}

                <div className={cl("body")}>
                    <nav className={cl("sidebar")} aria-label="Categories">
                        <SidebarItem active={activeCategory === ALL} onClick={() => setFilter(ALL)} label="All" count={counts.all} />
                        <SidebarItem active={activeCategory === UNCATEGORIZED} onClick={() => setFilter(UNCATEGORIZED)} label="Uncategorized" count={counts.uncategorized} />
                        <div className={cl("sidebar-sep")} />
                        {lib.categories.map(c => (
                            <SidebarItem
                                key={c.id}
                                active={activeCategory === c.id}
                                onClick={() => setFilter(c.id)}
                                label={c.name}
                                count={counts.byId.get(c.id) ?? 0}
                                actions={<>
                                    <button type="button" title="Rename" onClick={e => {
                                        e.stopPropagation();
                                        openModal(p => (
                                            <PromptModal
                                                {...p}
                                                title="Rename category"
                                                initialValue={c.name}
                                                confirmText="Rename"
                                                onSubmit={name => mutate(l => renameCategory(l, c.id, name))}
                                            />
                                        ));
                                    }}><PencilIcon width={14} height={14} /></button>
                                    <button type="button" title="Delete" onClick={async e => {
                                        e.stopPropagation();
                                        const ok = await confirmAction({
                                            title: `Delete "${c.name}"?`,
                                            subtitle: "The GIFs in it are kept, they just won't be in this category anymore.",
                                            confirmText: "Delete category",
                                            variant: "critical-primary",
                                        });
                                        if (ok) mutate(l => deleteCategory(l, c.id));
                                    }}><DeleteIcon width={14} height={14} /></button>
                                </>}
                            />
                        ))}
                        <button type="button" className={cl("new-category")} onClick={newCategory}>
                            <PlusIcon width={14} height={14} /> New category
                        </button>
                    </nav>

                    <div className={cl("main")}>
                        {topTags.length > 0 && (
                            <div className={cl("tags")}>
                                {topTags.map(t => (
                                    <Chip key={t.tag} active={query.trim() === "#" + t.tag} onClick={() => search(query.trim() === "#" + t.tag ? "" : "#" + t.tag)}>
                                        #{t.tag} <span className={cl("count")}>{t.count}</span>
                                    </Chip>
                                ))}
                            </div>
                        )}

                        {results.length === 0 ? (
                            <div className={cl("empty")}>
                                {counts.all === 0
                                    ? "Your library is empty. Use “From favorites” to import your Discord favorites, or “Add” to paste links."
                                    : `No GIFs match${query ? ` “${query}”` : ""} in ${activeName}.`}
                            </div>
                        ) : (
                            <div
                                className={cl("grid")}
                                onScroll={e => {
                                    const el = e.currentTarget;
                                    if (el.scrollHeight - el.scrollTop - el.clientHeight < 400) setLimit(l => l + PAGE);
                                }}
                            >
                                {results.slice(0, limit).map(gif => (
                                    <div
                                        key={gif.id}
                                        role="button"
                                        tabIndex={0}
                                        className={classes(cl("card"), selected.has(gif.id) && cl("card-selected"))}
                                        title={gif.name}
                                        onClick={e => onCardClick(e, gif.id)}
                                        onKeyDown={e => {
                                            if (e.key === "Enter" || e.key === " ") {
                                                e.preventDefault();
                                                onCardClick(e as unknown as React.MouseEvent, gif.id);
                                            }
                                        }}
                                    >
                                        <Preview gif={gif} />
                                        <div className={cl("card-name")}>{gif.name || "Untitled"}</div>
                                        {!selecting && (
                                            <button
                                                type="button"
                                                className={cl("card-edit")}
                                                title="Edit"
                                                onClick={e => {
                                                    e.stopPropagation();
                                                    openModal(p => <EditGifModal {...p} id={gif.id} />);
                                                }}
                                            >
                                                <PencilIcon width={14} height={14} />
                                            </button>
                                        )}
                                        {selecting && <div className={cl("card-check")}>{selected.has(gif.id) ? "✓" : ""}</div>}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Modal>
    );
}

function SidebarItem({ active, label, count, onClick, actions }: {
    active: boolean; label: string; count: number; onClick(): void; actions?: React.ReactNode;
}) {
    return (
        <div className={classes(cl("cat"), active && cl("cat-on"))} role="button" tabIndex={0} onClick={onClick} onKeyDown={e => e.key === "Enter" && onClick()}>
            <span className={cl("cat-name")}>{label}</span>
            <span className={cl("cat-actions")}>{actions}</span>
            <span className={cl("count")}>{count}</span>
        </div>
    );
}
