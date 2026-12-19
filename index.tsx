/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import "./styles.css";

import { ChatBarButton, ChatBarButtonFactory } from "@api/ChatButtons";
import { findGroupChildrenByChildId, NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin, { IconComponent } from "@utils/types";
import { Menu, openModal, showToast } from "@webpack/common";

import { settings } from "./actions";
import { EditGifModal } from "./components/EditGifModal";
import { LibraryModal } from "./components/LibraryModal";
import { addGif, isVideoUrl, normalizeUrl } from "./library";
import { flushSave, getLibrary, loadLibrary, mutate } from "./storage";

const GifLibraryIcon: IconComponent = ({ height = 20, width = 20, className }) => (
    <svg aria-hidden="true" role="img" width={width} height={height} className={className} viewBox="0 0 24 24">
        <path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm0 2v12h16V6H4zm2.5 2.5h3.2v1.3H8v4.4h1.2v-1.2h-.9V12h2.4v3.4c-.5.5-1.3.8-2.2.8-1.6 0-2.6-1.2-2.6-3.8 0-2.3.9-3.9 2.6-3.9zM12.2 8.5h1.4v7.6h-1.4V8.5zm2.5 0h4v1.3h-2.6v1.9h2.2V13h-2.2v3.1h-1.4V8.5z" />
    </svg>
);

const GifLibraryButton: ChatBarButtonFactory = ({ isAnyChat, type }) => {
    if (!isAnyChat || type.gifs?.allowSending === false) return null;

    return (
        <ChatBarButton
            tooltip="GIF Library"
            onClick={() => openModal(props => <LibraryModal {...props} />)}
            buttonProps={{ "aria-haspopup": "dialog" }}
        >
            <GifLibraryIcon />
        </ChatBarButton>
    );
};

const looksLikeGif = (url: string, contentType?: string) =>
    /gif|video\//i.test(contentType ?? "") || /\.(gif|gifv|webp|apng|mp4)(\?|$)/i.test(url) || /(tenor|giphy|klipy)\.com/i.test(url);

const messageContextMenu: NavContextMenuPatchCallback = (children, props: { itemHref?: string; itemSrc?: string; mediaItem?: { contentType?: string; }; }) => {
    try {
        const link = props?.itemHref ?? props?.itemSrc;
        const id = link && normalizeUrl(link);
        if (!id || !looksLikeGif(id, props.mediaItem?.contentType)) return;

        const existing = getLibrary().gifs[id];
        const item = (
            <Menu.MenuItem
                id="vc-gl-add"
                key="vc-gl-add"
                label={existing ? "Edit in GIF Library" : "Add to GIF Library"}
                action={() => {
                    if (!existing) {
                        const src = normalizeUrl(props.itemSrc ?? id) ?? id;
                        mutate(lib => addGif(lib, { url: id, src, video: isVideoUrl(src) }).library);
                        showToast({ text: "Added to your GIF Library", variant: "success" });
                    }
                    openModal(p => <EditGifModal {...p} id={id} />);
                }}
            />
        );

        const group = findGroupChildrenByChildId("copy-native-link", children) ?? findGroupChildrenByChildId("save-image", children);
        if (group) group.push(item);
        else children.push(item);
    } catch (e) {
        console.error("[GifLibrary] context menu patch failed", e);
    }
};

export default definePlugin({
    name: "GifLibrary",
    description: "A personal, searchable GIF library with categories, tags and bulk organizing. Adds a button to the chat bar",
    tags: ["Media", "Chat", "Organisation"],
    authors: [{ name: "Mouadh", id: 0n }],
    settings,

    chatBarButton: {
        icon: GifLibraryIcon,
        render: GifLibraryButton
    },

    contextMenus: {
        "message": messageContextMenu
    },

    async start() {
        await loadLibrary();
    },

    stop() {
        return flushSave();
    }
});
