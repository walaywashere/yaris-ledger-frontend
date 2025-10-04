# Yaris Sales Ledger Frontend (Rewrite)

## Overview

React 19 + Vite application following the dark, Manila-first design system defined in the rewrite plan. Components are organized by domain, with shared primitives sourced from the shadcn/ui library.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 5173. |
| `npm run build` | Run semantic versioning then create a production build. |
| `npm run preview` | Preview the production build locally. |
| `npm run lint` | Lint the source files with ESLint + Tailwind rules. |
| `npm run format` | Format files using Prettier. |
| `npm run typecheck` | Type-check the project via TypeScript. |
| `npm run shadcn` | Access the shadcn/ui CLI to generate component primitives. |

## Directory Structure

```
src/
  components/
    common/     # Shared shadcn-powered UI primitives
    layout/     # Layout shell, navigation, headers
    sales/      # Sales feature components
    customers/  # Customer feature components
  pages/        # Route-level components (Today, Reports, Admin, etc.)
  hooks/        # Custom React hooks
  services/     # API clients and caching layers
  context/      # Global providers (Auth, Notifications, Version)
  utils/        # Helpers (dates, formatting, timezone)
  constants/    # Constant values and enums
  styles/       # Global Tailwind stylesheets
```

## Versioning

The build script invokes `scripts/auto-semantic-version.js`, mirroring the current production workflow. Deployments on Vercel will publish build metadata to the backend `/api/version` endpoint so the UI can display the active version badge.

## Next Steps

- Initialize the shadcn/ui CLI (`npm run shadcn init`) and scaffold the Button, Card, Dialog, Sheet, Tabs, and Input primitives.
- Implement the Authentication shell and Layout to preserve the existing page hierarchy.
- Wire the Version context provider to the backend version endpoint once it is available in Phase 2.