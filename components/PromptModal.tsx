/*
 * Vencord, a Discord client mod
 * Copyright (c) 2026 Vendicated and contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { RenderModalProps } from "@vencord/discord-types";
import { Modal, TextInput, useState } from "@webpack/common";

import { errorToast } from "../actions";

interface PromptProps extends RenderModalProps {
    title: string;
    confirmText: string;
    initialValue?: string;
    placeholder?: string;
    /** may throw, the error is shown to the user and the prompt stays open */
    onSubmit(value: string): void;
}

export function PromptModal({ title, confirmText, initialValue = "", placeholder, onSubmit, ...props }: PromptProps) {
    const [value, setValue] = useState(initialValue);

    function submit() {
        if (!value.trim()) return;
        try {
            onSubmit(value);
            props.onClose();
        } catch (e) {
            errorToast(e);
        }
    }

    return (
        <Modal
            {...props}
            size="sm"
            title={title}
            actions={[
                { text: "Cancel", variant: "secondary", onClick: props.onClose },
                { text: confirmText, variant: "primary", onClick: submit, disabled: !value.trim() },
            ]}
        >
            <TextInput
                autoFocus
                value={value}
                placeholder={placeholder}
                maxLength={100}
                onChange={setValue}
                onKeyDown={e => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        submit();
                    }
                }}
            />
        </Modal>
    );
}
