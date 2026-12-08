/*
 * The site's tiny Supabase client: plain fetch against Supabase's REST API
 * (PostgREST), no SDK. The guestbook (guestbook.ts), the like button (likes.ts)
 * and the arcade leaderboards (arcade.ts) share it.
 *
 * Env: VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY (the publishable key, public
 * by design: row level security decides what it may do). Without both,
 * isConfigured() is false and nothing is ever sent: each feature keeps to the
 * visitor's own device instead. The tables and functions are made by
 * supabase/guestbook.sql and supabase/likes-arcade.sql.
 */

export function supabaseEnv() {
  // the project URL (https://<id>.supabase.co); its REST address pasted instead (…/rest/v1/) works too
  const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/i, '')
  const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()
  return { url, key }
}

/** True when both Supabase env vars are present. */
export function isConfigured(): boolean {
  const { url, key } = supabaseEnv()
  return Boolean(url && key)
}

export function supabaseHeaders(extra?: Record<string, string>): HeadersInit {
  const { key } = supabaseEnv()
  // Legacy anon keys are JWTs ("eyJ…") and also go in Authorization. Newer
  // publishable keys (sb_publishable_…) are not JWTs: sending them as a Bearer
  // token gets rejected, so they travel in `apikey` only.
  const auth: Record<string, string> = key.startsWith('eyJ') ? { Authorization: `Bearer ${key}` } : {}
  return { apikey: key, ...auth, Accept: 'application/json', ...extra }
}

/** A call that didn't work out: the HTTP status (0: no answer at all, e.g. offline or a timeout) and PostgREST's message and code. */
export class SupabaseError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, message: string, code = '') {
    super(message)
    this.name = 'SupabaseError'
    this.status = status
    this.code = code
  }
  /** The table or function isn't there (its SQL hasn't been run in this project yet) */
  get missing() {
    return this.status === 404 || this.code === 'PGRST202' || this.code === 'PGRST205' || this.code === '42P01' || this.code === '42883'
  }
}

const TIMEOUT_MS = 12_000

/**
 * One request to /rest/v1/<path> with a timeout (it covers the body too: a connection can stall after
 * the headers when a phone switches networks). Resolves with the parsed JSON body, or throws a
 * SupabaseError (an AbortError when the caller's signal cancelled it).
 */
export async function supabaseFetch(path: string, init: RequestInit & { signal?: AbortSignal } = {}): Promise<unknown> {
  if (!isConfigured()) throw new SupabaseError(0, 'not connected')
  const { url } = supabaseEnv()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  const onAbort = () => ctrl.abort()
  init.signal?.addEventListener('abort', onAbort, { once: true })

  let res: Response
  let text: string
  try {
    res = await fetch(`${url}/rest/v1/${path}`, { ...init, signal: ctrl.signal })
    text = await res.text()
  } catch (err) {
    if (init.signal?.aborted) throw err
    throw new SupabaseError(0, 'no answer')
  } finally {
    clearTimeout(timer)
    init.signal?.removeEventListener('abort', onAbort)
  }

  let body: unknown = null
  if (text) {
    try {
      body = JSON.parse(text)
    } catch {
      body = text
    }
  }
  if (!res.ok) {
    const info = (body && typeof body === 'object' ? body : {}) as { message?: unknown; code?: unknown }
    throw new SupabaseError(res.status, typeof info.message === 'string' ? info.message : '', typeof info.code === 'string' ? info.code : '')
  }
  return body
}

/** Call a database function (POST /rest/v1/rpc/<fn>) with named arguments. */
export function rpc(fn: string, args: Record<string, unknown> = {}, opts: { signal?: AbortSignal } = {}): Promise<unknown> {
  return supabaseFetch(`rpc/${fn}`, {
    method: 'POST',
    headers: supabaseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(args),
    signal: opts.signal,
  })
}
