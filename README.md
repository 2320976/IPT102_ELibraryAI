# QuadraLib AI

A public-domain library. Guests get 5 downloads. A reader gets 10, plus favorites and a personal library. An administrator manages the catalog and never borrows books. The website and the Android app share one Supabase project and one assistant.

## Layout

| Path | What it is |
|---|---|
| `web/` | Next.js 16 website and the HTTP API the phone app calls |
| `android/` | Expo app (Expo Router). Open it in Expo Go |
| `supabase/` | Postgres schema, row-level security, storage bucket `books`, seed, SQL tests |
| `web/data/catalog.json` | The 203 Project Gutenberg titles |

## Website

```powershell
cd web
copy ..\.env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. Fill in the Supabase URL, anon key, and service role key in `web/.env.local`. The catalog still lists the 203 titles before the database is connected. Downloads, accounts, and favorites need Supabase.

Set `ADMIN_EMAIL` to the address that should become the administrator the first time that person signs in.

## Supabase

```powershell
supabase start
supabase db reset
```

`supabase/migrations` creates the tables, policies, and the private `books` bucket. `supabase/dev-seed.sql` loads the catalog. Downloads are stored in that bucket and handed out as signed URLs that last 60 seconds. The EPUB is sanitized (scripts, frames, and inline event handlers are removed) before it is stored.

`supabase test db` runs `supabase/tests/library.sql`.

## Android, including Expo Go

This app is Expo, so Expo Go can run it.

```powershell
cd android
npm install
npx expo start
```

Scan the QR code with Expo Go. The emulator reaches the website at `http://10.0.2.2:3000`. A phone on the same Wi-Fi needs your computer's address instead. Put it in `android/.env`:

```
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

An installable APK is an EAS build, not a local Gradle command:

```powershell
cd android
npx eas build -p android --profile preview
```

That profile writes an APK (`eas.json`).

## Assistant

Both clients call `POST /api/assistant` on the website. That route is the only place Gemini is called. Set `GEMINI_API_KEY` in `web/.env.local`. Without the key, the same route answers from the catalog directly.

## Wasmer

Build the website and start it with the Supabase and Gemini variables set. Wasmer supplies `PORT`, and `next start` listens on it.

```powershell
npm install --prefix web
npm run build --prefix web
npm run start --prefix web
```

The database is Supabase, not Wasmer's MySQL add-on.
