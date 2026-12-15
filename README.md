# studium-web

Web app for **Studium Bibliotheca Sapientia**, a learning management system that looks like one library at two times of day: dark academia at night, cottagecore in the morning. Vite, React 19, Tailwind CSS 4, TanStack Query, Motion and React Three Fiber, on Vercel.

The API, database and the full deployment guide are in the [studium-api](https://github.com/EztelTechMagePriest/Studium-Bibliotheca-Sapientia-API) repository ([DEPLOY.md](https://github.com/EztelTechMagePriest/Studium-Bibliotheca-Sapientia-API/blob/main/DEPLOY.md)).

## Run it locally (PowerShell)

Start the local Supabase and the API first (see the API's README), then:

```powershell
pnpm install
Copy-Item .env.example .env     # local values below
pnpm dev                        # http://localhost:5173
```

```
VITE_API_URL=http://localhost:3000/api/v1
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_PUBLISHABLE_KEY=<the publishable key `supabase start` printed>
```

Every `VITE_` value ends up in the browser. Never put a secret key here; the app refuses to start with one.

Seed accounts (password `Sapere-aude-local`): `student1@studium.test`, `instructor@studium.test`, `admin@studium.test`. `/kit` shows every component in development.

## Commands

| Command                       | What it does                                                                                                                                                                                                                                             |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                    | Run the app with hot reload                                                                                                                                                                                                                              |
| `pnpm build`, `pnpm preview`  | Production build, and serve it                                                                                                                                                                                                                           |
| `pnpm typecheck`, `pnpm lint` | Types, ESLint and Prettier                                                                                                                                                                                                                               |
| `pnpm test`                   | 90 unit tests, including every color contrast pair in both themes                                                                                                                                                                                        |
| `pnpm test:e2e`               | 38 browser tests in Chrome against the local stack (starts the API and web servers if needed): the full course journey, realtime chat, accounts and email, admin, and accessibility (axe on 20 screens in both themes, keyboard, reduced motion, 320 px) |
| `pnpm check:csp`              | Builds for production and walks Chrome through the app under the real Content Security Policy                                                                                                                                                            |
| `pnpm lighthouse`             | Builds and scores the landing and catalog pages (targets: Performance 90, Accessibility 95)                                                                                                                                                              |
| `pnpm render:stills`          | Re-renders the landing scene's still images (needs `pnpm dev`)                                                                                                                                                                                           |

`check:csp` and `lighthouse` serve on port 5173, the origin the local API allows: stop `pnpm dev` first. CI runs typecheck, lint, unit tests and the build on every push; run the browser tests before a release.

## Layout

```
src/
  app/          routes and guards, auth (session and profile), layout
  components/   the kit: actions, forms, feedback, overlays, data, themed ornaments, illustrations, 3D
  pages/        one folder per area: auth, course, study, teach, admin
  lib/          API client, queries, uploads, realtime, dates, motion tokens
  index.css     theme tokens for both themes (the contrast test reads them)
e2e/            Playwright tests and their cleanup
scripts/        CSP check, Lighthouse, still renderer, production server
vercel.json     headers (CSP with the production hosts) and the single-page rewrite
```

**Performance rules:** the landing and catalog load with the shell (184 KB compressed); every other page loads on demand. Three.js (241 KB) loads only when a scene is on screen and the visitor has interacted; until then a still image of the same scene shows. Reduced motion, data saver, low memory, no WebGL or a slow frame rate keep the still.

**If a host changes** (a new API or Supabase URL), update `connect-src`, `img-src` and `media-src` in `vercel.json`, or the browser will block it.

Vercel's Hobby plan allows personal, non-commercial use only.
