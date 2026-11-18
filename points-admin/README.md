# React + Vite

## Local development

From `points-admin`, select Node.js 24 with nvm and start Vite:

```sh
nvm use
pnpm install
pnpm dev
```

Run `nvm install` from this directory if Node.js 24 is missing. If Vite reports `crypto.getRandomValues is not a function`, run `node -v` in the same terminal to check which version is active.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh
