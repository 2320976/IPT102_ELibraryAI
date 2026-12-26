# Deployment

The website is a Next.js app. Supabase holds the accounts, the catalog, the download cards, and the private `books` bucket. Wasmer is the planned host for the website. `Dockerfile` builds the same app and checks `GET /api/health`. The phone app is built with EAS.

## Supabase

1. Create a project.
2. Apply every file in `supabase/migrations/` in order (`supabase db push`).
3. Run `supabase/dev-seed.sql`, or let the website insert the catalog the first time `/api/books` is called with the service role key set.
4. Copy the project URL, anon key, and service role key into the website environment. The service role key stays on the server.

Email confirmation must be on, here and in the hosted project (Authentication, Providers, Email). The administrator role is given to `ADMIN_EMAIL` only after that address is confirmed; with confirmation off, whoever registers it first could become administrator. Locally, confirmation mail appears at http://localhost:54324.

## Wasmer

Import the repository with the Node preset.

- Install: `npm install --prefix web`
- Build: `npm run build --prefix web`
- Start: `npm run start --prefix web`

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAIL`, and `GEMINI_API_KEY`. Set `TRUSTED_PROXY_HOPS` to the number of proxies in front of the site (default 1) so rate limits use the real client address. Do not enable Wasmer's MySQL database. This app does not read `DB_HOST`.

Point the phone app's `EXPO_PUBLIC_API_URL` at the Wasmer URL.

## Android binary

```powershell
cd android
npx eas build -p android --profile preview
```

`preview` and `production` in `eas.json` produce an APK.
