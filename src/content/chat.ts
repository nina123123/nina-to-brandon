import type { ChatScript } from './types'

/*
 * ✏️ Nina — the Ask page. Visitors tap a question and you
 * "reply" with these bubbles. Answers are drawn from your old site.
 */
export const chat: ChatScript = {
  greeting: ['hiii 👋', 'i\'m nina! pick a question and i\'ll answer 💬'],
  questions: [
    {
      id: 'who',
      q: 'who are you?',
      a: [
        'hiii i\'m nina 👋',
        'also ja in, or ziyin. ziyin yuan on paper lol',
        'i\'m from south korea & china, born into twin realms of language and culture',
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
        'ooh hard to pick one, but sikao is way up there 💧',
        'aman jayswal and i co-founded it to fight water poverty in kachorwa, a small town in rural southern nepal, with 4 water pumps',
        'we were one of 22 uwc teams funded out of 125 by gomakeadifference, and i went to nepal in july 2024 to help with the installation',
      ],
      openProjectId: 'sikao',
      openLabel: 'open sikao',
    },
    {
      id: 'tech',
      q: 'built anything techy?',
      a: [
        'yes!! i led the development team at set-up sensei, a student-led startup merging martial arts with ai 🤖',
        'we rewrote the sensor\'s code so it connects straight to our app, then trained the ai on punch & kick data from taekwondo black belts',
        'i wasn\'t the best coder or designer on the team, but i was the best at connecting everyone',
      ],
      openProjectId: 'set-up-sensei',
      openLabel: 'open set-up sensei',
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
        'i\'m 158cm, so i was the shortest on my basketball team but also the fastest 🏀',
        'in grade 7 i mostly sat on the bench, then i became point guard in the starting 5',
        'in grade 10 i was captain of the qais girls varsity team and won my first mvp award',
      ],
      openProjectId: 'basketball',
      openLabel: 'open basketball',
    },
    {
      id: 'headshave',
      q: 'wait, you shaved your head??',
      a: [
        'yep! it was a fundraising head-shave challenge 🧑‍🦲',
        'i raised £135 for the little dog rescue organization, and wanted to push back on toxic beauty standards in east asia',
        'my first dance after the shave made me realize the confidence i have in myself',
      ],
      openProjectId: 'amnesty-headshave',
      openLabel: 'open amnesty headshave',
    },
    {
      id: 'roots',
      q: 'why cross-generational connection?',
      a: [
        'it started with homework for my chinese class: film a documentary about your roots',
        'i went all the way back to zibo, my mom\'s hometown, and interviewed my grandmother about her life ⌛',
        'since then i notice her more and feel so much closer to her, so we brought the idea to my mom\'s factory workshop too',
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
        'drop me a message or sign my guestbook',
      ],
      openApp: 'contact',
      openLabel: 'read my letter',
    },
  ],
}
