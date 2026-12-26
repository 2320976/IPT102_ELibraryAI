# Security

| Risk | Control |
|---|---|
| Passwords | Supabase Auth stores them. The app never keeps a password. |
| Session theft | The website uses HTTP-only Supabase cookies. The phone app keeps the session in Expo SecureStore. |
| Other people's rows | Row-level security. Readers can see the public catalog and only their own downloads and favorites. |
| Book files | The `books` bucket is private. A download returns a signed URL that lasts 60 seconds. |
| EPUB scripts | HTML entries are sanitized before the file is stored. |
| Administrators | An admin session cannot download or save books. Admin routes check `profiles.role`. The role goes to `ADMIN_EMAIL` only once that address is confirmed, so email confirmation must stay on. |
| Download limit | `take_download` counts the card and records the download in one locked database step. Parallel requests cannot pass the same check. Readers cannot insert download rows themselves. |
| Guest carry-over | `claim_guest` copies a guest card once. Calling it again, or from a second account, copies nothing. |
| Row-level security | Admin checks go through `is_admin()` and `my_role()` (security definer), so policies on `profiles` do not recurse. Readers can update only their own name. |
| Rate limits | Counters live in Postgres (`rate_hit`), shared by every instance and kept across restarts. The caller's address is the entry our own proxy added to `x-forwarded-for` (`TRUSTED_PROXY_HOPS`, default 1). Sign-in and reset limits are Supabase Auth's own. |
| Assistant key | `GEMINI_API_KEY` is read only inside `POST /api/assistant`. |
| Browser headers | The website sends HSTS, a content security policy, and frame blocking. `/api` answers cross-origin reads from the phone app. |
| Service role | `SUPABASE_SERVICE_ROLE_KEY` is server-only. It is not prefixed with `NEXT_PUBLIC_` or `EXPO_PUBLIC_`. |

Guest cards are counted by a random `X-Guest-Id`. Clearing app data starts a new guest card. A reader card cannot be reset that way.
