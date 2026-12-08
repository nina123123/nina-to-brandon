import type { Profile } from './types'

/*
 * ✏️ Nina — your About-me content.
 *
 * This site is public and anonymous on purpose: a first name only, no age, no
 * hometown, no school or organisation by name, no photos. Keep it that way
 * when you edit (docs/EDITING.md, "Keeping it anonymous").
 */
export const profile: Profile = {
  name: 'Nina',
  fullName: 'Nina',
  tagline: 'builder · connector 🔗',
  superpower: 'to 🔗 connect, with my passion for change and my genuineness towards the people around me',
  intro: ['Hello! I\'m Nina.', 'I connect with entrepreneurship, leadership, and action!'],
  describedAs: ['bright', 'talkative', 'brave', 'extroverted', 'thoughtful'],
  bio: [
    'In a poem about myself, written in the Chinese Traditional Style, I described myself as "born into twin realms of language and culture", seeking "to be both compassionate and true."',
    'At school, I led an anti-racism council, bringing together 25 representatives for weekly discussions. I was one of four leaders of an 84-member East Asian regional group, organized Human Libraries, and shared Laozi\'s philosophy of water at a philosophy symposium. During COVID-19, I also taught Korean literature online to elementary school children.',
    'I like turning ideas into action. I co-founded a small non-profit to fight water poverty in a rural town: we won an award grant, and I travelled there to facilitate the installation of 4 water pumps. Our next project, a Digital Knowledge Hub, won its funding at a pitch. I was also the Development Team Leader at a student-led startup that merges martial arts with AI. Before that, I spent four years on a robotics team as the main coder and assist engineer.',
    'Outside of all that, I\'m happiest dancing: K-pop, Chinese traditional, hip hop and more. I also play point guard on the basketball court, write Chinese traditional poetry, and have my own self-created band. With my mom, I\'ve run Positive Life Experience Workshops at a rural factory since 2020, because whatever we learned that could be helpful, we wanted to share with the community around us.',
  ],
  currently: [
    { label: 'building', value: 'this little sky (you are here!)' },
    { label: 'superpower', value: 'connecting people 🔗' },
  ],
  // front: the short teaser on the card; back: the whole fact
  funFacts: [
    { front: 'i shaved my head for a fundraiser ✂️', back: 'I shaved my head in a fundraising head-shave challenge for a dog rescue organization. My first dance after the shave (Chili) made me realize how much confidence I have in myself.' },
    { front: 'the shortest & the fastest 🏀', back: 'I was the shortest player on my basketball team, but also the fastest. I went from sitting on the bench to starting point guard, then became captain of my school\'s girls\' varsity team and won my first MVP award.' },
    { front: '200+ sachets in my suitcase 🧳', back: 'For a culture week workshop, I carried 200+ Chinese traditional sachets, with the raw ingredients inside, all the way to school in my suitcase.' },
    { front: '40 sensors + 40 wristbands ✈️', back: 'I carried 40 sensors and 40 wristbands back to school in my luggage so our startup team could record real punches and kicks to train our AI.' },
    { front: 'robots coded in Scratch 🤖', back: 'As lead coder (in Scratch!), I helped my robotics team win Champion, 3rd Place and Spirit Awards, plus scholarships.' },
    { front: 'poems in three styles ✍️', back: 'I write poetry in Modern Korean, Modern Chinese and Traditional Chinese styles. Once I set the lyrics of a famous Chinese poem to the Korean song \'In-yeon 인연\' and performed it with my own Chinese traditional + K-pop choreography.' },
    { front: 'i founded a K-pop dance club 💃', back: 'I founded a K-pop dance club at school and taught my members Lovesick Girls by BLACKPINK.' },
    { front: 'the youngest pitcher in a room of 20 entrepreneurs', back: 'At a local alliance of entrepreneurs, I pitched our startup as the youngest person in a room with 20 other entrepreneurs.' },
  ],
  // the pile of cards on the Connect page: drawn, not photographed
  moments: [
    { emoji: '👋', caption: 'Hi, I\'m Nina', colors: ['#2d3a7c', '#c98bb5'] },
    { emoji: '🏀', caption: 'Playing point guard', colors: ['#F6CDBE', '#CBD5E6'] },
    { emoji: '⌛', caption: 'Connecting across generations', colors: ['#C9DDF2', '#F2DCCB'] },
    { emoji: '✂️', caption: 'Unafraid to be myself', colors: ['#F6D3D1', '#FFF2BF'] },
    { emoji: '🤖', caption: 'Pitching our startup', colors: ['#F6D9D3', '#F2E8D8'] },
    { emoji: '🎵', caption: 'With my self-created band', colors: ['#F7C8E3', '#CFC8F7'] },
  ],
  languages: ['Korean', 'Chinese (Mandarin)', 'English'],
}
