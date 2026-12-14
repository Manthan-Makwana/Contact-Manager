# ContactX

Enterprise Contact Management Application built with React, TypeScript, Vite, Tailwind CSS, Radix UI, TanStack Table, React Hook Form, Zod, Express, and MongoDB/Mongoose.

## Architecture

- `client/`: React + TypeScript + Vite frontend (`@tanstack/react-table`, `@radix-ui/*`, `react-hook-form`, `zod`, `axios`, `lucide-react`, `@fontsource/inter`).
- `server/`: Node.js + Express + Mongoose REST API (`zod` validation, CSV export, bulk deletion, automatic initial sample seeding).

## Getting Started

1. Configure MongoDB (defaults to `mongodb://127.0.0.1:27017/contactx`; override via `server/.env` based on `server/.env.example`).
2. Install dependencies:
   ```bash
   npm install
   npm --prefix server install
   npm --prefix client install
   ```
3. Start both API (`:4000`) and Vite dev server (`:5173`):
   ```bash
   npm run dev
   ```
4. Build and run tests:
   ```bash
   npm run build
   npm test
   ```
