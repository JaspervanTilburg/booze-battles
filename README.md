# 🍻 BoozeBattle

Drinking leaderboard PWA. Friends photo their drink; Claude vision identifies it, categorises it and estimates volume/ABV; stats and ranks update automatically.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind) · Supabase (Postgres, PostGIS, Auth, Storage, RLS) · Claude API (Haiku 5.5, escalating to Sonnet 5.5 on low confidence) · Vercel.

## Setup
1. Create a free Supabase project. Run `supabase/migrations/0001_init.sql` in the SQL editor.
2. In Supabase Auth settings, add `http://localhost:3000/auth/callback` (and your production URL) as redirect URLs. Consider disabling public signups once your friends have joined.
3. `cp .env.example .env.local` and fill in the keys.
4. `npm run dev`, open http://localhost:3000, sign in, create a group, share the invite code.
5. Deploy on Vercel with the same env vars. Set a monthly spend limit in the Anthropic console.

## Layout
- `supabase/migrations/` schema, RLS, leaderboard views, companion-detection trigger
- `src/lib/ai/analyze.ts` image analysis (structured output via tool use)
- `src/app/api/analyze` auth + rate-limited AI endpoint; `src/app/api/drinks` saves confirmed drinks
- `src/proxy.ts` session refresh and login gate
- `src/app/upload` camera, analyse, confirm/edit, save

## Next
Profile pages, category charts, feed, map, push notifications, flag UI, group switcher.
