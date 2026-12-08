import type { Profile } from './types'

/*
 * ✏️ Nina — your About-me content (from your old site's About Me page).
 */
export const profile: Profile = {
  name: 'Nina',
  fullName: 'Nina (Ja In Won)',
  aka: 'Ja In, Ziyin or Nina',
  age: 19,
  tagline: '19 · builder · connector 🔗',
  origin: 'South Korea & China 🇰🇷🇨🇳',
  superpower: 'to 🔗 connect, with my passion for change and my genuineness towards the people around me',
  intro: [
    'Hello! I\'m Ja In, and you can also call me Ziyin or Nina.',
    'I connect with entrepreneurship, leadership, and action!',
  ],
  describedAs: ['bright', 'talkative', 'brave', 'extroverted', 'thoughtful'],
  bio: [
    'In a poem about myself, written in the Chinese Traditional Style, I described myself as "born into twin realms of language and culture", seeking "to be both compassionate and true."',
    'My school journey has taken me from Qingdao Amerasia International School (QAIS) to UWC Changshu China and then UWC Atlantic College in Wales. At Atlantic, I led ARDEI (Anti-Racism, Diversity, Equity, Inclusivity), bringing together 25 representatives for weekly discussions. I was one of four East Asian Regional (National) Leaders for an 84-member group, organized Human Libraries with United World Youth, and shared Laozi\'s philosophy of water at Symposium. During COVID-19, I also taught Korean literature online to Korean elementary school children.',
    'I like turning ideas into action. I co-founded NGO Sikao with Aman Jayswal to fight water poverty in rural Southern Nepal. We were one of 22 UWC teams (out of 125) to win a GoMakeADifference Award, and in July 2024 I travelled to Nepal to facilitate the installation of 4 water pumps in Kachorwa. For our 2025 Digital Knowledge Hub, we won £10,000 at the Lighthouse Pitch. I was also the Development Team Leader at Set-Up Sensei, a student-led startup that merges martial arts with AI. Before that, I spent four years on a robotics team as the main coder and assist engineer.',
    'Outside of all that, I\'m happiest dancing: K-pop, Chinese traditional, hip hop and more. I also play point guard on the basketball court, write Chinese traditional poetry, and have my own self-created band. With my mom, I\'ve run Positive Life Experience Workshops at her factory since 2020, because whatever we learned that could be helpful, we wanted to share with the community around us.',
  ],
  currently: [
    { label: 'building', value: 'this little sky (you are here!)' },
    { label: 'superpower', value: 'connecting people 🔗' },
    { label: 'from', value: 'South Korea & China 🇰🇷🇨🇳' },
  ],
  // front: the short teaser on the card; back: the whole fact
  funFacts: [
    { front: '£135 raised by shaving my head ✂️', back: 'I shaved my head in a fundraising head-shave challenge and raised £135 for the Little Dog Rescue Organization. My first dance after the shave (Chili) made me realize how much confidence I have in myself.' },
    { front: '158 cm: the shortest & the fastest 🏀', back: 'At 158 cm I was the shortest player on my basketball team, but also the fastest. I went from sitting on the bench in Grade 7 to starting point guard, then became captain of the QAIS Girls Basketball Varsity Team and won my first MVP award.' },
    { front: '200+ sachets in my suitcase 🧳', back: 'For a UWC Week workshop, I carried 200+ Chinese traditional sachets, with the raw ingredients inside, all the way from China to Wales in my suitcase.' },
    { front: '40 sensors + 40 wristbands ✈️', back: 'I brought 40 sensors and 40 wristbands from China back to the UK so our Set-Up Sensei team could record real punches and kicks to train our AI.' },
    { front: '¥30,000 in robotics scholarships 🤖', back: 'As lead coder (in Scratch!), I helped my MakeX robotics team win Champion, 3rd Place and Spirit Awards, plus ¥30,000 in scholarships.' },
    { front: 'poems in three styles ✍️', back: 'I write poetry in Modern Korean, Modern Chinese and Traditional Chinese styles. Once I set the lyrics of a famous Chinese poem to the Korean song \'In-yeon 인연\' and performed it with my own Chinese traditional + K-pop choreography.' },
    { front: 'i founded a K-pop dance club 💃', back: 'In 9th grade in Qingdao I founded a K-pop dance club and taught my members Lovesick Girls by BLACKPINK.' },
    { front: 'the youngest pitcher in a room of 20 entrepreneurs', back: 'At the Qingdao Entrepreneurship Alliance, I pitched Set-Up Sensei as the youngest person in a room with 20 other entrepreneurs.' },
  ],
  avatar: 'media/about/avatar.webp',
  avatarAlt: 'Nina smiling in a mirror selfie, with shoulder-length dark hair, pearl earrings and a light-blue sweater',
  photos: [
    {
      src: 'media/basketball/drive.webp',
      alt: 'Nina, in a white T-shirt, drives toward the basket with the ball',
      caption: 'Playing point guard 🏀',
    },
    {
      src: 'media/about/h2.webp',
      focus: '50% 6%',
      alt: 'Nina in profile, wrapped in the flags of China and South Korea',
      caption: 'From South Korea & China 🇰🇷🇨🇳',
    },
    {
      src: 'media/about/h3.webp',
      focus: '56% 50%',
      alt: 'Nina smiling as she leans her head on the shoulder of an elderly woman, outdoors in bright winter sun',
      caption: 'Connecting across generations ⌛',
    },
    {
      src: 'media/about/h4.webp',
      alt: 'Nina smiling with her eyes lowered while a friend shaves her head with clippers, as classmates gather around filming on their phones',
      caption: 'Amnesty Headshave: unafraid to be myself',
    },
    {
      src: 'media/about/h5.webp',
      focus: '92% 50%',
      alt: 'Nina in a pink cardigan and headband presenting a Set-up Sensei slide on a large screen',
      caption: 'Pitching Set-Up Sensei 🤖',
    },
    {
      src: 'media/about/h6.webp',
      alt: 'Nina holding a keyboard in a music studio, next to three bandmates with guitars and a drum',
      caption: 'With my self-created band 🎵',
    },
  ],
  languages: ['Korean', 'Chinese (Mandarin)', 'English'],
}
