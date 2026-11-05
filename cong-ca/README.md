# Cong ca

React 18, Vite 8, Tailwind CSS 3 and Bootstrap 5.

## Development

Use Node.js 24 (`nvm use`, see `.nvmrc`) and pnpm:

```sh
pnpm install
pnpm start
```

All package scripts check Node before running. If the terminal uses an older
Node version, they load nvm and select the installed version from `.nvmrc`
automatically, including in a new terminal. If Node 24 is not installed yet,
run `nvm install` once in this directory.

The development URL is `http://localhost:3000/`. Port 3000 must be available.
Set `VITE_API_URL` in `.env.development.local` to override the API URL from `.env`.
Client environment variables are public: do not put secrets in `VITE_*` values.

JSX in existing `src/**/*.js` files is supported by `vite.config.mjs`.
SCSS uses Sass Embedded 1.79.6 to speed up compilation while preserving the
existing CSS output. Restart the development server after dependency changes.

`src/index.css` generates Tailwind classes and places the compiled Bootstrap
theme at `@bootstrap-styles`. The PostCSS plugin in `scripts/bootstrap-styles.cjs`
caches the theme and its prefixes until an imported SCSS file changes. This
keeps JSX saves from recompiling Bootstrap and preserves the existing cascade.
Restart the dev server after editing the PostCSS configuration or this plugin.

## Validation

```sh
pnpm run lint
pnpm test
pnpm run build
pnpm run preview
```

Tests run with Vitest and jsdom. `pnpm run test:watch` starts watch mode.
ESLint runs separately from the development server and before production builds.

## Deployment

Upload the contents of `build/` to `/Admin/UserWork/`.
Production preview uses `http://localhost:4173/Admin/UserWork/`.
Configure the web server to fall back to `/Admin/UserWork/index.html` for
client routes under `/Admin/UserWork/`, without rewriting static files.

Production continues to use the parent application's `window.top` authentication,
configuration and API domain. SpreadJS and FileSaver scripts are loaded from
`/admin/SpreadJSExcelIO/13/` on the same origin; previewing those features requires
the host application's scripts and globals.

Bootstrap's `print-color-adjust` correction is persisted in
`patches/bootstrap@5.1.3.patch` through pnpm's `patchedDependencies`.
