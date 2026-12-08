import { COUNTRIES, LOOKALIKES, TWINS, type Country } from './countries'

/*
 * The Flags quiz with no React in it: which flag comes next, the four names to
 * choose from, the score and the clock.
 *
 * A round is 60 seconds of thinking time: the clock runs only while a question
 * is waiting for an answer (not while its flag loads, nor during the moment
 * that shows whether an answer was right). A right answer is 1 point, or 2 once
 * you're on fire (five right in a row); a wrong one costs 3 seconds and the
 * streak. No flag comes up twice in a round.
 *
 * It starts easy: well-known flags with well-known names to choose from. As
 * the round goes on, harder flags come in and the wrong answers get sneakier:
 * flags that look alike (LOOKALIKES), then neighbours from the same part of
 * the world. Two near-identical flags (TWINS) are never offered together.
 */

export const ROUND = 60
export const PENALTY = 3
export const FIRE_AT = 5
export const CHOICES = 4

export type Question = {
  /** 0 for the round's first question */
  n: number
  flag: Country
  /** the four names to choose from, the right one among them */
  choices: Country[]
}

export type Answer = { right: boolean; points: number; flag: Country; picked: Country; fire: boolean }

const byCode = new Map(COUNTRIES.map((c) => [c.code, c]))

/** code → the codes that share a group with it */
function pairs(groups: string[][]): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  for (const g of groups)
    for (const a of g)
      for (const b of g) {
        if (a === b) continue
        if (!m.has(a)) m.set(a, new Set())
        m.get(a)!.add(b)
      }
  return m
}
const ALIKE = pairs(LOOKALIKES)
const TWIN = pairs(TWINS)

/** How likely the n-th question's flag is from tier 1, 2 or 3 */
function tierWeights(n: number): [number, number, number] {
  if (n < 6) return [1, 0, 0]
  if (n < 14) return [0.7, 0.3, 0]
  if (n < 24) return [0.3, 0.5, 0.2]
  return [0.1, 0.4, 0.5]
}

/** How many look-alikes the n-th question's wrong answers may include */
const sneaky = (n: number) => (n < 5 ? 0 : n < 12 ? 1 : n < 22 ? 2 : 3)

export class Quiz {
  private readonly rand: () => number
  private readonly asked = new Set<string>()
  n = 0
  score = 0
  streak = 0
  bestStreak = 0
  right = 0
  wrong = 0
  timeLeft = ROUND
  /** the flags missed, with the name picked instead (for the review at the end) */
  missed: { flag: Country; picked: Country }[] = []

  constructor(rand: () => number = Math.random) {
    this.rand = rand
  }

  /** Five right in a row: every right answer counts double until a wrong one */
  get onFire() {
    return this.streak >= FIRE_AT
  }

  get over() {
    return this.timeLeft <= 0
  }

  /** Seconds pass (only call it while a question is waiting for its answer) */
  tick(dt: number) {
    this.timeLeft = Math.max(0, this.timeLeft - dt)
  }

  /** The next question: a flag not asked yet this round, and four names */
  next(): Question {
    const n = this.n++
    const flag = this.pickFlag(n)
    this.asked.add(flag.code)
    return { n, flag, choices: this.shuffle([flag, ...this.wrongAnswers(flag, n)]) }
  }

  answer(q: Question, code: string): Answer {
    const picked = byCode.get(code) ?? q.flag
    const right = code === q.flag.code
    if (right) {
      const fire = this.onFire
      const points = fire ? 2 : 1
      this.score += points
      this.streak++
      this.bestStreak = Math.max(this.bestStreak, this.streak)
      this.right++
      // fire: this answer lit it
      return { right, points, flag: q.flag, picked, fire: !fire && this.onFire }
    }
    this.streak = 0
    this.wrong++
    this.timeLeft = Math.max(0, this.timeLeft - PENALTY)
    this.missed.push({ flag: q.flag, picked })
    return { right, points: 0, flag: q.flag, picked, fire: false }
  }

  private pick<T>(list: T[]): T {
    return list[Math.floor(this.rand() * list.length)]
  }

  private shuffle<T>(list: T[]): T[] {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }

  private pickFlag(n: number): Country {
    const fresh = COUNTRIES.filter((c) => !this.asked.has(c.code))
    const pools = ([1, 2, 3] as const).map((t) => fresh.filter((c) => c.tier === t))
    const w = tierWeights(n).map((x, i) => (pools[i].length ? x : 0))
    const total = w.reduce((a, b) => a + b, 0)
    // a tier that's run out hands its turn to the others (and if every weighted one has, anything left goes)
    if (!total) return this.pick(fresh.length ? fresh : COUNTRIES)
    let r = this.rand() * total
    for (let i = 0; i < 3; i++) {
      if (r < w[i]) return this.pick(pools[i])
      r -= w[i]
    }
    return this.pick(pools[w.findLastIndex((x) => x > 0)])
  }

  /** Three wrong names for this flag: look-alikes first (later on), then neighbours, then anything */
  private wrongAnswers(flag: Country, n: number): Country[] {
    const out: Country[] = []
    const taken = new Set([flag.code, ...(TWIN.get(flag.code) ?? [])])
    const take = (list: Country[], max: number) => {
      for (const c of this.shuffle(list)) {
        if (out.length >= CHOICES - 1 || max <= 0) return
        if (taken.has(c.code)) continue
        out.push(c)
        taken.add(c.code)
        max--
      }
    }
    const alike = [...(ALIKE.get(flag.code) ?? [])].map((code) => byCode.get(code)!).filter(Boolean)
    if (n < 5) {
      // the first questions: famous names that don't look like it, so it's about knowing the flag at all
      take(
        COUNTRIES.filter((c) => c.tier === 1 && !ALIKE.get(flag.code)?.has(c.code)),
        CHOICES,
      )
    } else {
      take(alike, sneaky(n))
      // neighbours get likelier as the round goes on
      if (this.rand() < Math.min(0.9, 0.3 + n * 0.03)) take(COUNTRIES.filter((c) => c.region === flag.region && c.tier <= 2 + (n >= 14 ? 1 : 0)), CHOICES)
      take(
        COUNTRIES.filter((c) => c.tier <= (n < 14 ? 2 : 3)),
        CHOICES,
      )
    }
    // (only a near-empty list could leave it short)
    take(COUNTRIES, CHOICES)
    return out
  }
}
