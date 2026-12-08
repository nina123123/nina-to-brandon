/// <reference types="vite/client" />

/*
 * Environment variables read by the site (all optional). The two Supabase ones
 * serve the guestbook, the like count and the arcade leaderboards (lib/supabase.ts).
 * The live values go in the committed `.env.production` (or the repo's Actions
 * Variables); for local dev put them in `.env.local` (never committed).
 * See docs/GUESTBOOK.md.
 *
 *   VITE_SUPABASE_URL=https://xxxx.supabase.co
 *   VITE_SUPABASE_ANON_KEY=sb_publishable_...
 *   VITE_GUESTBOOK_TABLE=guestbook
 *
 * Without the URL and key the guestbook keeps notes on the visitor's device, the
 * like button shows no number and the games (Hoops, Flags) keep scores on the
 * visitor's device.
 */
interface ImportMetaEnv {
  /** Supabase project URL, e.g. https://abcd1234.supabase.co */
  readonly VITE_SUPABASE_URL?: string
  /** Supabase anon / publishable (public) key. Safe to ship: row level security guards the table. */
  readonly VITE_SUPABASE_ANON_KEY?: string
  /** Guestbook table name (default guestbook, created by supabase/guestbook.sql) */
  readonly VITE_GUESTBOOK_TABLE?: string
  /** Who hosts this build, for the privacy note (default Vercel; the GitHub Pages build says "GitHub Pages") */
  readonly VITE_HOST?: string
  /** 'off': this host can't run the chat's function (GitHub Pages), so the Ask page keeps to the written answers */
  readonly VITE_CHAT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
