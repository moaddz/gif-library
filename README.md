# GIF Library for Vencord

A personal, searchable GIF library for Discord. Organize the GIFs you already use into categories and tags, then find any of them in seconds instead of scrolling through hundreds.

> An unofficial [Vencord](https://vencord.dev) userplugin. Not affiliated with or endorsed by Discord or the Vencord team.

## Features

- **Instant search** across names, tags, categories, notes and link text. Every word must match, and `#tag` searches tags only.
- **Categories and tags, with no rigid structure.** A GIF can belong to any number of categories and carry any number of tags.
- **Bulk organizing.** Select many GIFs, then add or move categories, add or remove tags, or delete in one go.
- **Import your Discord favorites** (read-only, your favorites are never changed), add GIFs by pasting links, or right-click any GIF in chat and choose **Add to GIF Library**.
- **Send straight from the library.** Click to send, Shift+click to insert the link into your message box (configurable).
- **Your data stays yours.** Stored locally, with JSON export and import (merge or replace) for backups and moving between machines.
- **Graceful with bad links.** Broken previews show a placeholder, and expired Discord file links are renewed automatically.
- **Keyboard friendly.** GIF tiles and categories can be focused and activated from the keyboard.

## Install

Custom plugins need Vencord built from source. Follow the [official guide](https://docs.vencord.dev/installing/custom-plugins/) for the prerequisites (Git, Node.js, pnpm), then:

```sh
git clone https://github.com/Vendicated/Vencord.git
cd Vencord
mkdir src/userplugins        # skip if it already exists
cd src/userplugins
git clone https://github.com/moaddz/gif-library gifLibrary
cd ../..
pnpm install
pnpm build
pnpm inject
```

Restart Discord fully (quit it from the system tray), then enable **GifLibrary** under **Settings → Vencord → Plugins**. A GIF Library button appears in the chat bar.

To update the plugin later, run `git pull` inside `src/userplugins/gifLibrary`, then `pnpm build` and `pnpm inject` again.

## Using it

| Goal | How |
| --- | --- |
| Open the library | Chat bar button |
| Import your favorites | **From favorites** |
| Add by link | **Add**, one link per line |
| Add from chat | Right-click a GIF in a message, **Add to GIF Library** |
| Search | Just type. Use `#tag` to match tags only |
| Browse | Category sidebar and tag chips |
| Send | Click a GIF (Shift+click inserts the link instead) |
| Edit one | Hover a GIF and click the pencil |
| Edit many | **Select**, pick GIFs, then use the bulk actions |
| Back up / restore | **Export** and **Import** (JSON) |

## Privacy

Everything lives on your computer in Vencord's local storage. The plugin sends no data to any server of its own. Thumbnails load from the sites the GIFs come from, and when a Discord file link has expired the plugin asks Discord's own API for a fresh one.

## How it works

The library is a separate window opened from a chat bar button. It deliberately does **not** patch Discord's built-in GIF picker, so it relies only on stable Vencord APIs and doesn't change Discord's behaviour. See [ARCHITECTURE.md](ARCHITECTURE.md) for the reasoning and file layout.

## Known limitations

- Thumbnails for pasted Tenor or Giphy *page* links can't be derived without those services' APIs, so such GIFs show a placeholder (still searchable and sendable). GIFs imported from favorites or added from chat have previews.
- Reading favorites depends on Discord's internal settings store. If a Discord update changes it, **From favorites** may find nothing, and the rest of the plugin is unaffected.
- Custom plugins are not supported by the Vencord team and may stop working after Discord or Vencord updates. Using client mods may be against Discord's Terms of Service, so use this at your own discretion.

## Development

The data and search logic (`library.ts`, `search.ts`) has no Discord dependencies and is unit tested. With the plugin in `src/userplugins/gifLibrary` of a Vencord checkout:

```sh
node --import tsx --test src/userplugins/gifLibrary/tests/core.test.ts
pnpm test:ts && pnpm lint
```

See [CONTRIBUTING.md](CONTRIBUTING.md) to get involved.

## Acknowledgements

This plugin was made with the assistance of Claude.

## License

GPL-3.0-or-later, the same license as Vencord. See [LICENSE](LICENSE).
