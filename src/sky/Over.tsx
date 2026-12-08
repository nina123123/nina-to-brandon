import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { door } from '../content/chapters'
import { links } from '../content/links'
import { profile } from '../content/profile'
import { categories, getCategory, getProject, projects } from '../content/projects'
import type { Project } from '../content/types'
import { AI_BUILT_IN } from '../lib/ninaChat'
import { playSound } from '../lib/sound'
import { Pic } from './Pic'
import { closeRoute, goToChapter, openDoor, replaceRoute, useSite, type Route } from './site'
import './over.css'

/*
 * What opens over the page: a project to read, the page about Nina, the
 * privacy note, a game, and the letter from the mailbox. Each has its own
 * address after the # (see site.ts), so Back closes it and a link opens it.
 */

const Games = lazy(() => import('./Games'))

const fmt = new Intl.NumberFormat('en-US')
const paragraphs = (text: string) => text.split(/\n{2,}/)

type Shown = { src: string; alt: string; caption?: string }

/** A photo, large, over everything. */
function Lightbox({ photo, onClose }: { photo: Shown; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={photo.alt} onClick={onClose}>
      <figure>
        <img src={photo.src} alt={photo.alt} />
        {photo.caption && <figcaption>{photo.caption}</figcaption>}
      </figure>
      <button type="button" className="lightbox__close" aria-label="Close the photo" autoFocus>
        ×
      </button>
    </div>
  )
}

const thumb = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`
const embed = (id: string) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1`

/** A video: a still until it is pressed, then YouTube's player (only then does YouTube's player load). */
function Video({ v }: { v: NonNullable<Project['videos']>[number] }) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="video">
      {playing ? (
        <iframe src={embed(v.youtubeId)} title={v.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} aria-label={`Play: ${v.title}`}>
          <img src={v.poster ?? thumb(v.youtubeId)} alt="" loading="lazy" style={v.posterFocus ? { objectPosition: v.posterFocus } : undefined} />
          <span className="video__play" aria-hidden="true" />
        </button>
      )}
      <p>{v.title}</p>
    </div>
  )
}

function ProjectPage({ project, show }: { project: Project; show: (p: Shown) => void }) {
  const category = getCategory(project.categoryId)
  const mates = projects.filter((p) => p.categoryId === project.categoryId)
  const at = mates.indexOf(project)
  const next = mates[(at + 1) % mates.length]
  const prev = mates[(at - 1 + mates.length) % mates.length]
  const coverInStory = project.story.some((s) => s.image === project.cover)

  return (
    <article className="read">
      <header className="read__head">
        <p className="read__kicker">
          {category?.label}
          {project.year ? ` · ${project.year}` : ''}
        </p>
        <h1 className="read__title">{project.title}</h1>
        {project.subtitle && <p className="read__sub">{project.subtitle}</p>}
        <p className="read__lead">{project.summary}</p>
        {project.role && <p className="read__role">{project.role}</p>}
      </header>

      {project.stats && project.stats.length > 0 && (
        <ul className="read__stats">
          {project.stats.map((s) => (
            <li key={s.label}>
              <b>
                {s.prefix}
                {fmt.format(s.value)}
                {s.suffix}
              </b>
              <span>{s.label}</span>
            </li>
          ))}
        </ul>
      )}

      {project.cover && !coverInStory && (
        <button type="button" className="read__cover" onClick={() => show({ src: project.cover as string, alt: project.coverAlt ?? project.title })}>
          <Pic src={project.cover} alt={project.coverAlt ?? ''} focus={project.coverFocus} eager />
        </button>
      )}

      {project.story.map((s) => (
        <section key={s.heading} className="read__part">
          <h2>{s.heading}</h2>
          {paragraphs(s.body).map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {s.image && (
            <button type="button" className="read__photo" onClick={() => show({ src: s.image as string, alt: s.imageAlt ?? s.heading })}>
              <Pic src={s.image} alt={s.imageAlt ?? ''} />
            </button>
          )}
        </section>
      ))}

      {project.videos && project.videos.length > 0 && (
        <section className="read__part">
          <h2>Watch</h2>
          <div className="read__videos">
            {project.videos.map((v) => (
              <Video key={v.youtubeId} v={v} />
            ))}
          </div>
        </section>
      )}

      {project.gallery && project.gallery.length > 0 && (
        <section className="read__part">
          <h2>Photos</h2>
          <ul className="read__gallery">
            {project.gallery.map((g) => (
              <li key={g.src}>
                <button type="button" onClick={() => show(g)}>
                  <Pic src={g.src} alt={g.alt} sizes="(min-width: 700px) 330px, 46vw" />
                </button>
                {g.caption && <span>{g.caption}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {project.links && project.links.length > 0 && (
        <p className="read__links">
          {project.links.map((l) => (
            <a key={l.href} href={l.href} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
        </p>
      )}

      {mates.length > 1 && (
        <nav className="read__turn" aria-label={`More in ${category?.label ?? 'this chapter'}`}>
          <button type="button" onClick={() => replaceRoute({ kind: 'project', id: prev.id })}>
            <span>← Before</span>
            <b>{prev.title}</b>
          </button>
          <button type="button" onClick={() => replaceRoute({ kind: 'project', id: next.id })}>
            <span>Next →</span>
            <b>{next.title}</b>
          </button>
        </nav>
      )}
    </article>
  )
}

function AboutPage({ show }: { show: (p: Shown) => void }) {
  return (
    <article className="read">
      <header className="read__head">
        {profile.avatar && <Pic className="read__face" src={profile.avatar} alt={profile.avatarAlt ?? profile.name} sizes="120px" eager />}
        <p className="read__kicker">About me</p>
        <h1 className="read__title">{profile.fullName}</h1>
        {profile.aka && <p className="read__sub">{profile.aka}</p>}
        {(profile.intro ?? []).map((line) => (
          <p key={line} className="read__lead">
            {line}
          </p>
        ))}
        {profile.superpower && <p className="read__role">My superpower: {profile.superpower}</p>}
      </header>

      <ul className="read__stats">
        {profile.origin && (
          <li>
            <b>{profile.origin}</b>
            <span>where I’m from</span>
          </li>
        )}
        {profile.languages && (
          <li>
            <b>{profile.languages.join(' · ')}</b>
            <span>what I speak</span>
          </li>
        )}
        <li>
          <b>{profile.describedAs.join(' · ')}</b>
          <span>what people call me</span>
        </li>
      </ul>

      <section className="read__part">
        {profile.bio.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>

      {profile.photos && profile.photos.length > 0 && (
        <section className="read__part">
          <h2>Photos</h2>
          <ul className="read__gallery">
            {profile.photos.map((g) => (
              <li key={g.src}>
                <button type="button" onClick={() => show(g)}>
                  <Pic src={g.src} alt={g.alt} sizes="(min-width: 700px) 330px, 46vw" />
                </button>
                {g.caption && <span>{g.caption}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="read__part">
        <h2>Fun facts</h2>
        <dl className="read__facts">
          {profile.funFacts.map((f) =>
            typeof f === 'string' ? (
              <div key={f}>
                <dd>{f}</dd>
              </div>
            ) : (
              <div key={f.front}>
                <dt>{f.front}</dt>
                <dd>{f.back}</dd>
              </div>
            ),
          )}
        </dl>
      </section>

      <section className="read__part">
        <h2>Four ways I connect</h2>
        <dl className="read__facts">
          {categories.map((c) => (
            <div key={c.id}>
              <dt>{c.label}</dt>
              <dd>{c.blurb}</dd>
            </div>
          ))}
        </dl>
      </section>
    </article>
  )
}

/** Who serves this build: Vercel, unless the build says otherwise (the GitHub Pages one does). */
const HOST = import.meta.env.VITE_HOST || 'Vercel'

/** What the site does with visitors' data. Short, plain and true. */
function PrivacyPage() {
  return (
    <article className="read">
      <header className="read__head">
        <p className="read__kicker">Privacy</p>
        <h1 className="read__title">What this site keeps</h1>
      </header>
      <section className="read__part read__part--list">
        <p>
          Hosted on <b>{HOST}</b>, which keeps standard server logs (such as IP addresses).
        </p>
        <p>No ads, analytics or tracking cookies. Whether sound is on, and which pages you have lit up, stay in this browser.</p>
        <p>
          Guestbook notes are stored with <b>Supabase</b> and go up as fireworks for every visitor right away, so please leave personal info out.
        </p>
        <p>
          Likes and the games’ high scores (Hoops, Flags) are kept with Supabase too. The site asks it for the like count and the high scores once when it opens. A like is counted
          with a random id your browser keeps; a score shows the name you type with it.
        </p>
        {AI_BUILT_IN ? (
          <p>
            On the <b>Ask</b> page, the question chips are answered in Nina’s own words. Anything you type is sent, with the chat so far, to <b>Anthropic</b> (Claude) to write a
            reply from an AI version of Nina. This site doesn’t keep it.
          </p>
        ) : (
          <p>
            On the <b>Ask</b> page, every answer is one Nina wrote herself. What you type there is matched to her answers in this browser and isn’t sent anywhere.
          </p>
        )}
        <p>
          <b>Spotify</b> and <b>YouTube</b> players load only when you press play (video thumbnails come from YouTube).
        </p>
        <p>
          Questions, or a note you’d like taken down? Reach me on{' '}
          {links.map((l, i) => (
            <span key={l.id}>
              {i > 0 ? ' or ' : ''}
              <a href={l.href} target="_blank" rel="noreferrer">
                {l.label}
              </a>
            </span>
          ))}
          .
        </p>
      </section>
    </article>
  )
}

/** The letter in the mailbox by the door. */
function Letter() {
  const gate = useSite((s) => s.gate)
  const write = () => {
    closeRoute()
    if (gate === 'closed') {
      openDoor()
      window.setTimeout(() => goToChapter('leave', true), 1900)
    } else window.setTimeout(() => goToChapter('leave'), 80)
  }
  return (
    <div className="letter">
      <div className="letter__paper">
        <p className="letter__hi">Dear visitor,</p>
        {(profile.intro ?? []).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {profile.superpower && <p>My superpower is {profile.superpower}.</p>}
        <p>If you have an idea for change, or just want to say hello, I’d love to hear from you.</p>
        <p className="letter__sign">{profile.name}</p>
        <p className="letter__also">{door.also}</p>
        <div className="letter__ways">
          {links.map((l) => (
            <a key={l.id} href={l.href} target="_blank" rel="noreferrer">
              {l.label} <span>{l.handle}</span>
            </a>
          ))}
          <button type="button" onClick={write}>
            Leave a note in the sky →
          </button>
        </div>
      </div>
    </div>
  )
}

const NAMES: Record<Exclude<Route['kind'], 'none'>, string> = { project: 'Project', about: 'About Nina', privacy: 'Privacy', game: 'Game', letter: 'A letter from Nina' }

export default function Over({ route }: { route: Route }) {
  const ref = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [photo, setPhoto] = useState<Shown | null>(null)
  const key = route.kind === 'project' || route.kind === 'game' ? `${route.kind}/${route.id}` : route.kind

  // Escape closes; the keyboard starts inside
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRoute()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  // another project: back to the top, and no photo left open from the last one
  const [shownFor, setShownFor] = useState(key)
  if (shownFor !== key) {
    setShownFor(key)
    setPhoto(null)
  }
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'instant' })
  }, [key])

  if (route.kind === 'none') return null

  let body: ReactNode
  let label = NAMES[route.kind]
  if (route.kind === 'project') {
    const project = getProject(route.id)
    if (project) label = project.title
    body = project ? (
      <ProjectPage key={project.id} project={project} show={setPhoto} />
    ) : (
      <article className="read">
        <header className="read__head">
          <h1 className="read__title">Nothing here</h1>
          <p className="read__lead">That page isn’t part of this site.</p>
        </header>
      </article>
    )
  } else if (route.kind === 'about') body = <AboutPage show={setPhoto} />
  else if (route.kind === 'privacy') body = <PrivacyPage />
  else if (route.kind === 'letter') body = <Letter />
  else
    body = (
      <Suspense fallback={<p className="over__wait">Setting up the game…</p>}>
        <Games key={route.id} id={route.id} />
      </Suspense>
    )

  const close = () => {
    playSound('close')
    closeRoute()
  }

  return (
    <div ref={ref} className="over" data-kind={route.kind} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
      <div className="over__scroll" ref={scrollRef} data-keys>
        <div className="over__bar">
          <button type="button" className="over__back" onClick={close}>
            ← Back
          </button>
        </div>
        {body}
      </div>
      {photo && <Lightbox photo={photo} onClose={() => setPhoto(null)} />}
    </div>
  )
}
