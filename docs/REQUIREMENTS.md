# Requirements coverage

| # | Requirement | Where it lives |
|---|---|---|
| 1 | 200+ books | `web/data/catalog.json`, seeded into `books` |
| 2 | Guest limit of 5 | `POST /api/download` |
| 3 | Reader limit of 10, guest downloads carry over | `POST /api/me` after sign-up |
| 4 | Registration, sign-in, sign-out, password reset | Supabase Auth, `/login`, `/register`, `/forgot`, `/reset` |
| 5 | Search and category filters | Catalog on `/` and the Expo home screen |
| 6 | Book page and a legal download | `/book/[id]`, signed URL from the private `books` bucket |
| 7 | Assistant in both apps | `POST /api/assistant` (Gemini) |
| 8 | My Library and favorites | `/library` and the Expo library screen |
| 9 | The same records on both clients | Supabase, reached through the website API |
| 10 | Administrator desk | `/admin` |
| 11 | Shared database and API | `supabase/migrations`, `web/src/app/api` |
| 12 | Security, tests, cloud | `docs/SECURITY.md`, `supabase/tests`, GitHub Actions, Wasmer notes in `docs/DEPLOYMENT.md` |
