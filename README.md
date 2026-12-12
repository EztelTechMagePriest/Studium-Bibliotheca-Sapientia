# studium-web

Web app for **Studium Bibliotheca Sapientia**. Vite, React 19 and Tailwind CSS v4, hosted on Vercel's free Hobby plan, which allows personal, non-commercial use only.

## Run it locally (PowerShell)

```powershell
npm i -g pnpm
pnpm install
Copy-Item .env.example .env   # then fill in the values
pnpm dev                      # http://localhost:5173
```

pnpm downloads Node 26 for this project, so your system Node version does not matter. Run the API from `studium-api` at the same time.

| Command                                    | What it does                               |
| ------------------------------------------ | ------------------------------------------ |
| `pnpm dev`                                 | Run the app and reload on changes          |
| `pnpm build`, `pnpm preview`               | Build for production, then serve the build |
| `pnpm typecheck`, `pnpm lint`, `pnpm test` | Checks                                     |

Every `VITE_` value is public. Never put a secret key here.
