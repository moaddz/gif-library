# Contributing

Thanks for wanting to help! Beginners and first-time contributors are very welcome. Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first.

## Ways to help

- **Report a bug** or suggest a feature using the issue templates.
- **Improve the docs**, including fixing typos and clarifying steps.
- **Send code** for an open issue, or open an issue first to talk through a bigger idea.

## Setting up

1. Build Vencord from source and put this repository in `src/userplugins/gifLibrary` (see the README).
2. Make your change.
3. Check it before opening a pull request:
   ```sh
   pnpm test:ts
   pnpm lint
   node --import tsx --test src/userplugins/gifLibrary/tests/core.test.ts
   ```

## Guidelines

- Keep the data and search logic in `library.ts` and `search.ts` free of Discord imports, and add a test for any change there.
- Follow Vencord's code style (the linter will tell you).
- Avoid adding dependencies unless there's a strong reason.
- Don't patch Discord's internals unless there's no stable alternative, and explain why in the pull request.
- Keep pull requests focused, and describe what you changed and how you tested it.
