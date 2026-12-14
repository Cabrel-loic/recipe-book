# Repository contribution instructions

- Read this file and any deeper `AGENTS.md` files in the area you change before editing.
- For frontend work, read `frontend/AGENTS.md` and the relevant installed Next.js guide under `frontend/node_modules/next/dist/docs/`.
- Search for and reuse existing shared managers, hooks, and components before adding UI behavior. If a reusable pattern is missing and the need extends beyond one component, create a typed shared component or manager rather than duplicating it.
- Put shared design tokens, buttons, form controls, and feedback styles in the frontend component/style system; avoid one-off duplicated CSS.
- Keep server-only configuration and secrets out of browser bundles and `NEXT_PUBLIC_*` variables.
- Validate changes with the narrowest relevant tests, lint, type-check, and build. Preserve unrelated worktree changes.
