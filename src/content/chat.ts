import type { ChatScript } from './types'

/*
 * ✏️ Nina — the Ask page. Visitors tap a question and you
 * "reply" with these bubbles. Keep the answers free of names, places and dates
 * that would point at you (docs/EDITING.md, "Keeping it anonymous").
 */
export const chat: ChatScript = {
  greeting: ['hiii 👋', 'i\'m nina! pick a question and i\'ll answer 💬'],
  questions: [
    {
      id: 'who',
      q: 'who are you?',
      a: [
        'hiii i\'m nina 👋',
        'i was born into twin realms of language and culture',
        'and i love to connect: people, ideas and action 🔗',
      ],
      openApp: 'about',
      openLabel: 'open about me',
    },
    {
      id: 'superpower',
      q: 'what\'s your superpower?',
      a: [
        'to connect 🔗',
        'with my passion for change and being genuine with the people around me',
        'i connect with entrepreneurship, leadership and action!',
      ],
      openApp: 'projects',
      openLabel: 'see how i connect',
    },
    {
      id: 'proudest',
      q: 'what are you proudest of?',
      a: [
        'ooh hard to pick one, but the water pumps are way up there 💧',
        'my co-founder and i started a small non-profit to fight water poverty in a rural town, with 4 water pumps',
        'we won an award grant for it, and i travelled there to help with the installation',
      ],
      openProjectId: 'water-pumps',
      openLabel: 'open the water pumps',
    },
    {
      id: 'tech',
      q: 'built anything techy?',
      a: [
        'yes!! i led the development team at a student-led startup merging martial arts with ai 🤖',
        'we rewrote the sensor\'s code so it connects straight to our app, then trained the ai on punch & kick data from taekwondo black belts',
        'i wasn\'t the best coder or designer on the team, but i was the best at connecting everyone',
      ],
      openProjectId: 'martial-arts-ai',
      openLabel: 'open martial arts × ai',
    },
    {
      id: 'hobbies',
      q: 'what do you do for fun?',
      a: [
        'dance, always 💃 i dance simply because i love it',
        'k-pop, chinese traditional, hip hop, locking… i love trying new genres',
        'also basketball, chinese traditional poem writing, and my band',
      ],
      openProjectId: 'dance',
      openLabel: 'see my dance journey',
    },
    {
      id: 'fun-fact',
      q: 'tell me a fun fact!',
      a: [
        'i was the shortest on my basketball team but also the fastest 🏀',
        'at first i mostly sat on the bench, then i became point guard in the starting 5',
        'later i was captain of my school\'s girls varsity team and won my first mvp award',
      ],
      openProjectId: 'basketball',
      openLabel: 'open basketball',
    },
    {
      id: 'headshave',
      q: 'wait, you shaved your head??',
      a: [
        'yep! it was a fundraising head-shave challenge 🧑‍🦲',
        'i raised money for a dog rescue organization, and wanted to push back on toxic beauty standards in east asia',
        'my first dance after the shave made me realize the confidence i have in myself',
      ],
      openProjectId: 'headshave',
      openLabel: 'open headshave',
    },
    {
      id: 'roots',
      q: 'why cross-generational connection?',
      a: [
        'it started with homework for a school course: film a documentary about your roots',
        'i went back to my mom\'s hometown and interviewed my grandmother about her life ⌛',
        'since then i notice her more and feel so much closer to her, so my mom and i brought the idea to a factory workshop too',
      ],
      openProjectId: 'cross-generational-connection',
      openLabel: 'open cross-generational connection',
    },
    {
      id: 'site',
      q: 'wait, what is this place?',
      a: [
        'it\'s my personal website… but make it a night sky ✨',
        'every page is one verb: connect, explore, build, lead, keep, go, listen, play. some things are hidden 👀',
      ],
    },
    {
      id: 'secret',
      q: 'any secrets?',
      a: ['try the konami code… ↑ ↑ ↓ ↓ ← → ← → B A', 'you didn\'t hear it from me 🤫'],
    },
    {
      id: 'collab',
      q: 'how can we collab?',
      a: [
        'omg yes let\'s connect!! 🔗',
        'i connect with entrepreneurship, leadership and action, so if you have an idea for change i\'d love to hear it',
        'leave me a note on the leave page: every note goes up as a firework 🎆',
      ],
      openApp: 'contact',
      openLabel: 'read my letter',
    },
  ],
}
