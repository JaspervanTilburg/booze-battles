# 🍻 BoozeBattles

Drinking leaderboard PWA. Friends send a photo of their drink in a chat; "Jasper" (Claude vision) answers with a joke in Dutch, identifies the drink and estimates volume/ABV; stats and ranks update automatically.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) · Supabase (Postgres, PostGIS, Auth, Storage, RLS) · Claude API (Sonnet 5.6) · Vercel.

## Setup
1. Create a free Supabase project. Run the files in `supabase/migrations/` in order in the SQL editor.
2. In Supabase Auth settings, add `http://localhost:3000/auth/callback` (and your production URL) as redirect URLs. Turn off "Allow new users to sign up": accounts are created by accepting an invitation.
3. In Supabase Auth, set up custom SMTP. The built-in mailer only delivers to members of your Supabase team, so friends would not get login links. Gmail works: `smtp.gmail.com`, port 465, your address and an [app password](https://myaccount.google.com/apppasswords).
4. `cp .env.example .env.local` and fill in the keys, using the same SMTP details for invitation emails.
5. On a new project, add yourself under Authentication > Users, then allow that account to create groups:
   `update profiles set can_create_groups = true where id = (select id from auth.users where email = '<you>');`
6. `npm run dev`, open http://localhost:3000, sign in, create a group and invite people from Group > Manage.
7. Set a monthly spend limit in the Anthropic console.

## Deployment
Every push to `main` deploys to production:
- **App:** Vercel's GitHub integration builds and releases it. Production has the variables from `.env.example`, without `APP_URL`. A failed build leaves the current version live.
- **Database:** Supabase's GitHub integration (working directory `.`, "Deploy to production" on) applies new files in `supabase/migrations/`.

The two run independently, so a migration must also work with the previous version of the app. Change the production schema only through new migration files, never in the SQL editor.

## Access
- Only accounts with `profiles.can_create_groups` can create groups. The flag can only be set in SQL.
- An emailed invitation (single use, 7 days) is the only way to join a group or get an account.
- Group admins invite, edit, promote and remove members. The group's creator cannot be demoted or removed.
- Removing a member keeps their account and drinks but takes them off the leaderboard.
- Location sharing is on by default; members can turn it off under Profile. Friends see a confirmed bar, or otherwise the city and an area of about 1 km. Exact coordinates are never readable through the API: a new column on `drinks` stays hidden until a migration grants it.

## Layout
- `supabase/migrations/` schema, RLS, leaderboard views
- `src/lib/ai/analyze.ts` Jasper's prompt and the model call; `src/lib/ai/judgement.ts` the shape of his answer
- `src/app/api/analyze` auth + rate-limited AI endpoint; `src/app/api/drinks` saves confirmed drinks
- `src/app/map` friends' uploads of the last 24 hours, with MapLibre and [OpenFreeMap](https://openfreemap.org) (no key needed)
- `src/app/api/places` finds the city and nearby bars with [Photon](https://photon.komoot.io) (OpenStreetMap, no key needed); `src/lib/photon.ts` the lookups
- `scripts/backfill-cities.mjs` fills in missing cities, also for drinks saved while Photon was down
- `src/app/globals.css` color palette; `src/components/ui.tsx` shared buttons, fields and cards
- `src/proxy.ts` session refresh and login gate
- `src/app/upload` chat: photo, verdict, one optional reply, save

## Next
Profile pages, category charts, feed, map, push notifications, flag UI.
