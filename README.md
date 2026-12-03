# Open Frontend Templates Library

A self-hosted, Vite + React UI component library and interactive showcase. Components are rendered live inside isolated iframes with a thumbnail grid, full-screen preview modal, one-click code copy, and dark/light theme switching.

## Stack

- **React 19** + **Vite 8** + **Tailwind CSS v4**
- **GSAP** / **Framer Motion** / **Motion** for animations
- **Three.js** + **React Three Fiber** for 3D scenes
- **Radix UI** + **Lucide React** for accessible primitives and icons
- **Oxlint** for linting, **TypeScript** (`tsc --noEmit`) for type checking

## Getting Started

```bash
npm install
npm run dev        # start the showcase at http://localhost:5173
npm run build      # production build into dist/
npm run preview    # preview the production build
npm run lint       # oxlint
npm run typecheck  # tsc --noEmit
```

> Requires Node.js >= 20.

## Project Structure

- `src/components/elements/*.tsx` — Standalone UI components. Each file exports a default component and supports `className` and `children` where applicable.
- `src/data/registry.json` — Component catalog metadata (`id`, `title`, `description`, `categories`, `scroll`).
- `src/App.jsx` — Gallery grid, category filtering, theme management, and isolated `<iframe>` preview modal (`?preview=<id>&theme=<dark|light>`).
- `src/shims/next-image.jsx` & `src/shims/next-link.jsx` — Lightweight Vite compatibility shims for `next/image` and `next/link`.

## Adding a Component

1. Add a `.tsx` file to `src/components/elements/` with a default export.
2. Register it in `src/data/registry.json` using one of the supported categories:
   `all`, `panels`, `animations`, `buttons`, `cards`, `text`, `loaders`, `navs`, `forms`.
3. Set `"scroll": true` for scroll-driven animations so their preview container stays scrollable.
