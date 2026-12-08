import type { Project, ProjectCategory } from './types'

/*
 * ✏️ Nina — your projects.
 * Each one stands on the page of its category (a strip of film on Explore, a
 * program on Build, a book on Lead, a print on Keep) and opens to read, with
 * its story and numbers. Order here = order on its page.
 *
 * This site is public and carries no photos and no names: no people, schools,
 * organisations, towns or dates that would point at someone. Keep it that way
 * when you add to it (docs/EDITING.md, "Keeping it anonymous").
 */

/** Your four ways to 🔗 connect */
export const categories: ProjectCategory[] = [
  {
    id: 'explorations',
    label: 'Explorations',
    emoji: '🧭',
    color: 'var(--coral-400)',
    blurb: 'Exploring my roots and my own reflection, from interviewing my grandmother about her life to shaving my head to embrace my authentic self.',
  },
  {
    id: 'initiatives',
    label: 'Initiatives',
    emoji: '🚀',
    color: 'var(--lavender-500)',
    blurb: 'Ideas I turned into action: bringing water pumps to a rural town with a non-profit I co-founded, and merging martial arts with AI at a student-led startup.',
  },
  {
    id: 'leadership',
    label: 'Leadership',
    emoji: '🤝',
    color: 'var(--mint-400)',
    blurb: 'Creating spaces where people feel heard, feel accepted and feel connected, through human libraries, an anti-racism council, East Asian bondings, philosophy talks and more.',
  },
  {
    id: 'pursuits',
    label: 'Long-Term Pursuits',
    emoji: '💫',
    color: 'var(--butter-400)',
    blurb: 'The things I keep coming back to: dance, basketball, robotics, Chinese traditional poetry, my band, and workshops with my mom at a rural factory.',
  },
]

export const projects: Project[] = [
  {
    id: 'cross-generational-connection',
    title: 'Cross-Generational Connection',
    subtitle: 'Anthro → Action · documentaries & workshops',
    year: '',
    sortDate: 202208,
    categoryId: 'explorations',
    emoji: '⌛',
    colors: ['#C9DDF2', '#F2DCCB'],
    summary: 'I self-directed and edited Roots, a documentary about my roots, and started a design thinking workshop and a 2-day family documentary workshop in a rural community.',
    role: 'Director & editor · workshop initiator',
    stats: [{ label: 'documentary workshop in a rural community', value: 2, suffix: ' days' }],
    story: [
      {
        heading: 'Do you know about the lives of the elderly?',
        body: 'Many societies are facing a huge issue with how their elderly live, and there is a real lack of cross-generational communication nowadays.\n\nWelcome to my journey to connect across generations: Anthro → Action! ⌛',
      },
      {
        heading: 'Roots: my self-directed documentary',
        body: 'Roots is a documentary I self-directed and edited. It was inspired by homework for a school course, where we were asked to film a documentary about our roots.\n\nI went back to my mother\'s hometown and interviewed my grandmother about her life in the past. It was very inspiring. Since then I\'ve noticed my grandmother better, and I have a deeper connection with her.',
      },
      {
        heading: 'A design thinking workshop',
        body: 'I initiated a design thinking workshop at a summer camp, and I edited the camp\'s recap video myself 🎬.',
      },
      {
        heading: 'A 2-day documentary workshop',
        body: 'I initiated a 2-day documentary workshop in a rural community. We asked the younger generation to create a documentary about their own family, and little kids ran around to film their mothers and fathers, grandmothers and grandfathers.',
      },
      {
        heading: 'Watching together',
        body: 'At the end of the two days, we all gathered around and watched the documentaries together, and I saw both the younger and the older generation smile. (My heart melted!)\n\nThis workshop happened at a rural factory, together with my mom. The full story, and why it matters for the families there, is in my Rural Factory Workshops project 🏭.',
      },
    ],
    tags: ['documentary', 'video editing', 'design thinking', 'workshops', 'intergenerational', 'family', 'storytelling'],
    featured: true,
  },
  {
    id: 'headshave',
    title: 'Headshave',
    subtitle: 'A fundraising head-shave challenge',
    year: '',
    sortDate: 0,
    categoryId: 'explorations',
    emoji: '🧑‍🦲',
    colors: ['#F6D3D1', '#FFF2BF'],
    summary: 'I shaved my head to raise money for a dog rescue organization, helping rescue dogs from the meat trade, and to challenge toxic beauty standards in East Asia.',
    story: [
      {
        heading: 'Unafraid to be herself',
        body: '“I can’t think of any better representation of beauty than someone who is unafraid to be herself.” (Emma Stone)\n\nSo what are the reasons for my headshave? 👇',
      },
      {
        heading: 'Reason 1: Fundraise for rescue dogs',
        body: 'Some years ago I got my dream dog, a poodle. We spent four years together, and while I loved her deeply, caring for her was sometimes challenging.\n\nWhen I had to travel, my parents rehomed her. I felt regret, wondering if I’d shown her enough love.\n\nTo channel this, I joined a fundraising head-shave challenge to help rescue dogs from the meat trade, raising money for a dog rescue organization and contributing to saving more lives. 🐩',
      },
      {
        heading: 'Reason 2: Combat toxic beauty standards in East Asia',
        body: 'For a long time, K-pop dominated my life. The prestige, glamour, and perfection of the beautiful idols subtly influenced me, setting beauty standards I felt pressured to meet.\n\nMy response has been to challenge these ideals that shaped my perceptions for so long. Through my actions, I aim to show others that society’s toxic beauty standards, which often pressure people to change their appearance to fit in, are false.\n\nTrue beauty lies in embracing our authentic selves, and when we do, we can shine in our own unique way. ✨',
      },
      {
        heading: 'Not alone',
        body: 'The head-shave was a group challenge at my school, supported by a human rights organization. Many of us shaved our heads together that day, with friends gathered around.',
      },
    ],
    tags: ['fundraising', 'animal rescue', 'beauty standards', 'self-acceptance', 'courage'],
  },
  {
    id: 'water-pumps',
    title: 'Water Pumps for a Rural Town',
    subtitle: 'Water access · non-profit co-founder',
    year: '2024 – 2025',
    sortDate: 202509,
    categoryId: 'initiatives',
    emoji: '💧',
    colors: ['#FCEFC4', '#CFE5F3'],
    summary: 'I co-founded a small non-profit to fight water poverty in a rural town: we won an award grant, brought 4 water pumps to the town, then pitched a Digital Knowledge Hub.',
    role: 'Co-Founder',
    stats: [
      { label: 'water pumps for the town', value: 4 },
      { label: 'founders', value: 2 },
      { label: 'semesters focused on one project', value: 3 },
    ],
    story: [
      {
        heading: 'A two-person non-profit',
        body: 'My co-founder and I started a non-profit organization to resolve water poverty in a rural region.\n\nWith just 2 founders, we focused on one project for 3 semesters: giving a small rural town convenient water access by implementing 4 water pumps in the area.',
      },
      {
        heading: 'Preparation: the funding proposal',
        body: 'In order to earn enough money to execute the project and combat water poverty, we entered an award competition that selects meaningful and achievable student projects to fund. The application was divided into 4 sections: A: Project; B: The Plan; C: The Team; and D: Safety. With strong hope that we could solve the water poverty in the town, we sincerely worked on every section.\n\nTo further show the significance of the issue, we asked my co-founder\'s family to film a "current condition" video in the town. It contains interviews with local residents, the team\'s goal, and our plan.\n\nTo gather more feedback on how we could execute the project, we pitched our ideas during a school open day, when students\' parents come to visit. Hearing various approaches and suggestions from open-minded adults gave us valuable feedback, and we added even more detail to our planning.',
      },
      {
        heading: 'We won the award 🏆',
        body: 'After detailed examination and planning, we were chosen as one of the winners of the competition: one of the funded teams, out of more than a hundred that applied!',
      },
      {
        heading: 'The trip: facilitating the pump installation',
        body: 'During summer vacation, I travelled there to pursue the project offline.\n\nThe water pumps were installed by a local youth club, while my co-founder and I facilitated the installation progress.',
      },
      {
        heading: 'Holding the Enlightenment Workshop',
        body: 'Hoping the water pumps could last in the long term, we informed people about the importance of keeping the pump area clean and organized, what to do with the water extracted from underground, and how to clean the water.\n\nI talked about different ways to take care of the water pumps (my co-founder helped with the translation), handed out surveys, and answered the questions villagers had about the survey.\n\nI was unwell during the trip. However, I tried hard to push myself to lead the enlightenment workshop.',
      },
      {
        heading: 'Final Project Report: fresh water! 💧',
        body: 'After the trip, we worked on the Final Project Report and submitted it to the award\'s organizers to report the success of our project.\n\nAfter the final fixings, the water pumps were fully installed, with fresh water coming out.',
      },
      {
        heading: 'Next project: a Digital Knowledge Hub',
        body: 'Our next project was a Digital Knowledge Hub. In a pitch in front of funders, we won the funding for it!\n\nThen came the results 🎉: the inauguration ceremony of the hub, under a banner that reads "Bridging the Digital Divide".',
      },
    ],
    tags: ['water access', 'non-profit', 'co-founder', 'fundraising', 'community workshop'],
    featured: true,
  },
  {
    id: 'martial-arts-ai',
    title: 'Martial Arts × AI',
    subtitle: 'Student-led startup · Development Team Leader',
    year: '2023 – 2024',
    sortDate: 202409,
    categoryId: 'initiatives',
    emoji: '🤖',
    colors: ['#F6D9D3', '#F2E8D8'],
    summary: 'As Development Team Leader of a high school student-led startup merging martial arts with AI, I led a team of five building an app that uses sensors to analyze and refine punches.',
    role: 'Development Team Leader',
    stats: [
      { label: 'members on the development team I led', value: 5 },
      { label: 'sensors (plus 40 wristbands) carried back in my luggage', value: 40 },
      { label: 'other entrepreneurs in the room when I pitched', value: 20 },
      { label: 'subscription packages, from free upwards', value: 3 },
    ],
    story: [
      {
        heading: 'Martial arts × AI',
        body: 'Our startup is led by high school students and focused on merging martial arts with artificial intelligence to create innovative training solutions. As the Development Team Leader, I lead a team of five members in developing an app that integrates AI with martial arts punches, aiming to enhance training efficiency and precision for practitioners.\n\nOur app uses advanced sensor technology and AI to analyze and refine techniques, making high-quality training more accessible and personalized. So far, we\'ve created a prototype that will be launched on both Android and iOS.\n\nIn the team, I am not the best coder, nor the best graphic designer. But! I am the best at connecting my team and organizing them — plus I have knowledge of coding and design, which makes communication easier!',
      },
      {
        heading: 'Our annual report to donors & partners',
        body: 'Our report outlines the startup\'s focus on improving mental health through AI-assisted martial arts training. We aim to provide accessible training to young people, particularly in low-income communities, by combining martial arts with technology.\n\nThe app includes a virtual coach, offering real-time feedback through 3D motion trackers. Users can choose from three subscription packages, from a free one upwards, each giving different levels of access and sensor functionality.\n\nOur future plans include launching on iOS and Android, growing our social media engagement, and keeping a sustainable revenue model through merchandise and a tracker buyback program. Our timeline covers continued app development, community outreach, and team leadership transitions to ensure the startup\'s longevity and impact.',
      },
      {
        heading: 'Designing our tiger 🐯',
        body: 'Our logo is inspired by the character Master Tigress from the movie Kung Fu Panda. To design it, we began with an AI photo generator, but we were unsatisfied with the results. Nevertheless, we spotted some interesting features in the AI images that we could include in our design — for instance, the bandages on the arm.\n\nThe app also features different kinds of avatar design. Starting from the basic avatar of a tiger, users can change the tiger\'s costume based on their preference — we drew a few ideas for potential costumes. We also designed a belt, which will change color based on the user\'s level.',
      },
      {
        heading: 'Flowcharts & the first draft',
        body: 'Because I had to organize different members to be in charge of different parts of development, making flowcharts was a crucial way for us to communicate — especially when we didn\'t have time to hold team meetings. With each feature of the page explained by the graphic designer in a flowchart, it was much easier for the app designers to put those features into our app.\n\nWe then created a first-draft app demonstration video. With it, members of other departments were able to reflect on our app and give us suggestions for future plans.',
      },
      {
        heading: 'Sensors, data & training the AI',
        body: 'To keep spending as low as possible, we worked hard to find cheap and reliable sensors. After finding one, I carried 40 sensors and 40 wristbands back to school in my luggage after a summer break. Then we collected punch and kick data from schoolmates who are taekwondo black belts.\n\nTraining the AI was the hardest part, because the sensor we were using already had its own app — and downloading two apps just to use ours properly would be too much of a burden for users. So we asked the sensor company for the APK, analyzed its code, and rewrote it so the sensor could connect directly to our app. It took us a whole summer to finish training the AI.',
      },
      {
        heading: 'Spreading the word',
        body: 'When our idea first launched, we created a promotional video to recruit more members to our team and advertise our initiative to the rest of the school.\n\nTo spread our ideas further, during a summer break I pitched to a local alliance of adult entrepreneurs interested in incorporating AI into their companies. As the youngest one in the room with 20 other entrepreneurs, I received nuanced and insightful suggestions that I brought back to my team, such as incorporating multiplayer sports and combining our initiative with the metaverse.',
      },
      {
        heading: 'Teamwork & partnerships',
        body: 'To make our team more efficient, I created a shared spreadsheet that assigned detailed tasks to each member, ensuring clear responsibilities and progress tracking. Given our busy school schedules, most of the work was done during the summer break — and this task management spreadsheet proved crucial for keeping us organized and working efficiently toward our goals.\n\nTo purchase sensors, acquire a website domain and develop marketing strategies, we sought help from official institutions and formed a variety of partnerships. A local taekwondo school helped us gather professional martial arts punches to train our AI. A university let us present our ideas to its computer science department, where we received valuable feedback from people who had previously studied sensor-based punches.\n\nWe also pitched our project to funders and took part in student funding initiatives to secure funding and support.',
      },
    ],
    tags: ['entrepreneurship', 'AI', 'martial arts', 'app development', 'sensors', 'team leadership', 'mental health'],
    featured: true,
  },
  {
    id: 'human-libraries',
    title: 'Human Libraries',
    subtitle: 'Storytelling events · organizer',
    year: '2024',
    sortDate: 202411,
    categoryId: 'leadership',
    emoji: '🌏',
    colors: ['#E3D4F5', '#F6D3E6'],
    summary: 'As an organizer in a student storytelling initiative, I created comfortable, candlelit Human Libraries where 5 to 7 speakers share their personal stories. It\'s a space where you don\'t just listen to stories, you feel them.',
    role: 'Organizer',
    stats: [
      { label: 'speakers per Human Library', value: 7, prefix: '5–' },
      { label: 'story videos we film, edit & subtitle', value: 10, prefix: '5–', suffix: ' min' },
    ],
    story: [
      {
        heading: 'What we do',
        body: 'Our initiative aims to share the personal stories of youth worldwide. These stories can be about anything from a person\'s cultural background, personal identity, hobbies and initiatives to global issues that have impacted them. Often they are about transformative experiences that have played a large role in shaping the person, but they can also be stories that reimagine the mundane, or bring value and attention to it.\n\nWe mainly organize Human Libraries. We create comfortable and personalized spaces for 5 to 7 speakers to share their stories with the rest of the school, and we set up reflective and creative activities for people to take part in during the library.\n\nThe organizing process starts with selecting a general theme for the library. Then we reach out to potential speakers and help them craft their experience into a story in a way that brings out its personal elements.',
      },
      {
        heading: 'Why I became an organizer',
        body: 'Sharing stories and learning from people who are different from me is one of the main reasons I chose an international school. Experiencing different perspectives let me broaden my own and understand what makes me who I am. The initiative focuses especially on this, and that\'s what attracted me.\n\nIt is a space where you don\'t just listen to stories, you feel them. It\'s special because it lets us experience our shared humanity by immersing ourselves in someone else\'s perspective. Every human library has its own atmosphere, because it is shaped by the people who are there and the reason they gather. But there\'s always the same feeling of intimacy, of openness, of connection to others.\n\nIn every human library, people are carrying their hearts in their hands and showing their emotions on their faces. There is a kind of trust there that I have rarely seen anywhere else.',
      },
      {
        heading: 'Inside a human library 🕯️',
        body: 'Part of the magic is the decorations and the physical space. It takes place in the school library, where circles of cushions are set out on carpets. The speaker tells their story in dim light from candles and starry ceiling projections.\n\nIt\'s interactive. After the speaker has talked, the listeners ask questions and sometimes share their own experiences. It is not a lecture, a presentation or a speech. It is a moment for someone to share something they hold in their heart without fear of being judged, and to share and experience that feeling with other people. Afterwards, listeners can explore personal reflections and write notes to the speakers.\n\nIt creates an intimate space where people feel heard, they feel accepted, they feel connected. I loved this.\n\nHere\'s a glance at the kinds of stories told in human libraries:\n\n• living through a war, seen through the eyes of children\n\n• turning a school\'s food waste into compost for nearby farmers\n\n• taking part in a protest movement at home\n\n• being a woman passionate about STEAM, and overcoming the struggles that came with it\n\n• a journey in education that began in a small, isolated village',
      },
      {
        heading: 'My first human library as an organizer',
        body: 'The first human library we organized was during a STEAM conference at school. Since the stories were about STEAM, we invited people to talk about the changes they had made.\n\nScheduling meetings with each speaker to go over their story, and organizing the event, was no doubt a big commitment for me. But I really enjoyed the whole process, especially hearing the stories of so many different people!\n\nOur speakers talked about boosting STEAM study among girls, protesting against water poverty, a composting project that helps farmers, and the microaggressions a female gamer experiences.',
      },
      {
        heading: 'Beyond the library: oceans, story hunting & videos',
        body: '🌊 An ocean-themed library: this human library was about climate science. We gathered speakers from school and from outside to share ocean-related stories, including a guest speaker on an ocean protection project she took part in, and a schoolmate sharing her insights and passion for marine animals.\n\n🔎 Story hunting: breaking out of the Human Library format, we also ran story hunting events, where people gather to share their experiences through guiding questions and discussions. We offer guiding multiple-choice questions (for example: which continent do you want to visit next, and why?) and encourage discussion and sharing among our peers.\n\n🎬 To broaden our impact, we also make videos and share them on our social media. We facilitated the interviews, edited the raw cuts and added subtitles, aiming for 5–10 minute videos that tell people\'s stories effectively.',
      },
      {
        heading: 'Togetherness and Change',
        body: 'In our second year, we held a human library on the theme of "Togetherness and Change". Hearing stories from lots of the new first-years was a great chance to get to know them better, and facilitating their stories helped me build deeper connections and conversations with them.\n\nOne of my favorite stories came from a former student council chair, who spoke up for students\' mental well-being at his previous school.\n\nWe also heard a story about a grandmother, and one about leaving home during COVID-19. In the breaks, everyone joined in creative activities: a Resonation Tree and a mood-change timeline for the year.',
      },
      {
        heading: 'Impact, and what I\'ve learned',
        body: 'At the time I wrote this, we were preparing the next human library, around the theme of "Impact". From people\'s applications, there were some very insightful stories.\n\nAs organizers, we help people feel confident in themselves and in what they have to tell, and above all feel they can trust their audience and their surroundings.\n\nThat confidence carries into their everyday lives, even after their time as a speaker. Many speakers say it has been one of the most impactful experiences they\'ve had at school, because it opened them up and was the start of meaningful, lasting friendships. 💞',
      },
    ],
    tags: ['storytelling', 'human library', 'community', 'event organizing', 'video'],
    featured: true,
  },
  {
    id: 'anti-racism-council',
    title: 'Anti-Racism Council',
    subtitle: 'Anti-Racism, Diversity, Equity, Inclusivity',
    year: '2024',
    sortDate: 202411,
    categoryId: 'leadership',
    emoji: '💞',
    colors: ['#F4C9D6', '#CFE6C9'],
    summary: 'As leader of my school\'s anti-racism council, I gathered 25 representatives from regional and identity groups to meet weekly, talk through microaggressions on campus and brainstorm solutions together, so everyone feels included.',
    role: 'Leader',
    stats: [{ label: 'representatives from diverse groups', value: 25 }],
    story: [
      {
        heading: 'What the council is',
        body: 'The council stands for Anti-Racism, Diversity, Equity, and Inclusivity, and our aim is to make school a more inclusive place for students.\n\nAs its leader, I gathered 25 representatives from diverse regional groups, from LGBTQ+, from the feminist movement, and from disabilities advocacy. In our weekly meetings, we discuss microaggressions or discrimination issues spotted on campus. After rounds of sharing thoughts and discussing from diverse perspectives, we brainstorm solutions together.',
      },
      {
        heading: 'The representatives',
        body: 'The representatives come from many different groups: regional groups from around the world, alongside representatives for disabilities and for the feminist movement.',
      },
      {
        heading: 'Whole-school sessions',
        body: 'First-year orientation: to set the tone for new students, we created a presentation at the start of the year to introduce them to our unique community environment and highlight the council\'s role in fostering inclusivity.\n\nAssembly: microaggressions often occurred at the beginning of the school year because of diverse educational backgrounds, so we recognized the need to reinforce kindness through respect and avoiding assumptions. To promote this, we created a presentation highlighting potential microaggression scenarios and emphasizing the importance of coexistence.',
      },
      {
        heading: 'A conflict resolution workshop',
        body: 'Addressing conflicts between students from regions with ongoing, violent conflicts has been an incredibly challenging process.\n\nThat year, tensions ran high: simply looking at a person from the other side could tie them to emotions, leading to insecurity and anger. However, some people learned to co-exist with each other and wished that we could build a more united group on our campus.',
      },
      {
        heading: 'Finding the humanity in each other',
        body: 'While we were planning the workshop, one of the regional leaders told me about becoming best friends with a student whose religious and political opinions were exactly the opposite of his: they found the humanity in each other, put those differences to a side, and enjoyed each other as humans rather than as representatives of their countries.\n\nHis words touched me because they made me realize people\'s willingness to change. We shouldn\'t over-simplify people and their emotions based solely on the headlines.\n\nWe discussed and planned the event meticulously, so that it would stay a safe conversation for everyone.',
      },
      {
        heading: 'My reflection as a leader',
        body: 'Serving as the council\'s leader and facilitating weekly discussions taught me how vital communication is in building genuine understanding. I learned to connect with others on a personal level, which challenged my initial tendency to oversimplify. When I first entered this diverse environment, I noticed both my own assumptions and how others perceived me.\n\nOver the past year, however, I\'ve come to appreciate people as individuals beyond stereotypes and biases. By embracing authentic communication rooted in empathy and passion, I\'ve built meaningful relationships and watched as others broke through my preconceived notions, enriching the community around me.',
      },
      {
        heading: 'The essence of diversity',
        body: 'I also came to understand the importance of coexistence. In situations where there was no clear right or wrong answer, it was challenging to have one side fully agree with the other. I realized that it didn\'t matter whether our opinions aligned; the essence of diversity is in expressing differing perspectives.\n\nThe purpose of the council is to help a diverse group of people coexist within the community and feel genuinely included, not merely as representatives of their countries but as integral members of a unified community.',
      },
    ],
    tags: ['anti-racism', 'diversity & inclusion', 'conflict resolution', 'facilitation', 'student leadership', 'microaggressions'],
  },
  {
    id: 'east-asia-regional-leader',
    title: 'East Asia Regional Leader',
    subtitle: 'East Asian regional group · school community',
    year: '2024 – 2025',
    sortDate: 202502,
    categoryId: 'leadership',
    emoji: '🌟',
    colors: ['#E6DAFB', '#FAD4E4'],
    summary: 'As one of 4 leaders of our 84-member East Asian regional group at school, I organized workshops, food, dances, bondings and Regional Evenings so everyone feels they belong.',
    role: 'Regional Leader',
    stats: [
      { label: 'members in our East Asian group', value: 84 },
      { label: 'regional leaders', value: 4 },
      { label: 'sachets carried to school in my suitcase', value: 200, suffix: '+' },
      { label: 'show at our first Regional Evening', value: 2, suffix: ' hrs' },
    ],
    story: [
      {
        heading: 'Connecting Our People',
        body: 'The East Asian regional group consists of 84 members in total, with 4 leaders leading the group. I am one of them.\n\nWe are in charge of organizing bondings and events for the group: representing East Asian voices, showing East Asian culture, and connecting our people together so they feel they belong to a deliberately diverse community.',
      },
      {
        heading: 'Culture week: a traditional sachet workshop',
        body: 'During our school\'s culture week, each regional group held a workshop. We were the only regional group that started preparing for it in the summer. We ordered raw materials online, and I carried 200+ sachets, with the raw ingredients inside, all the way to school in my suitcase.\n\nAt the workshop I taught people how to make the sachets, and the attendees made their own DIY sachets. We had 3 groups of attendees in total!',
      },
      {
        heading: 'Food Fair & East Asian Dance',
        body: 'During culture week we have an annual Food Fair, where each regional group cooks its food and shares it with the rest of the school. We cooked together, made kimbap, and shared East Asian food with everyone.\n\nAnother leader and I also held a group dance for the culture day performance, and all 4 leaders organized the performance together.',
      },
      {
        heading: 'East Asian Bondings',
        body: 'Movie night (held by all the leaders): we organized an East Asian movie night to watch the Japanese anime Your Name, directed by Makoto Shinkai. We made popcorn and boba for people to enjoy as well.\n\nOutdoor bondings (held by me): we held monthly outdoor bondings with fun theatre activities, water bombs, confession... etc. We played "Who is the murderer", the mafia game and Monkey in the middle (even with eyes closed!), had a water ball throwing competition, and met each other offline for the first time with introductions.\n\nIndoor bondings (held by me): letter writing, creating awards, dance bonding and food bondings. We wrote thank-you messages to our second years over instant noodles, gave out awards like the "Best Smile Award", danced together in the dance studio, played "Who gets the Chair" in the sports hall, and ate together for Lunar New Year.',
      },
      {
        heading: 'Welcoming the first-years',
        body: 'Pre-school bonding: before school started, we wanted our first-years to adapt to the new environment more quickly, so we held an online bonding & information session. We invited all the first-years to join, ask questions and get to know each other. With slides I created, another leader and I led them as they introduced themselves.\n\nCooking bondings: the best way for East Asians to bond is through food, which we all share and all crave. Buying raw ingredients from the shop and cooking together makes us feel more like a family and makes us feel at home. Cooking our own food is economical and sustainable, and we enjoy it together, which creates stronger bonds with each other.\n\nFestival gatherings: on festival days we gathered people together during break and took a photo together to celebrate and bond.',
      },
      {
        heading: 'East Asian Regional Evening',
        body: 'At our first East Asian Regional Evening, we performed a 2-hour long show based on a creative storyline of the Zodiac race, introducing each country in between and performing cultural dances. In particular, I took the role of teaching dances and arranging one part of the evening.\n\nThe next year, we held our next East Asian Regional Evening, and I organized the whole show with the other three leaders.',
      },
    ],
    tags: ['leadership', 'community', 'culture', 'East Asia', 'events', 'food', 'dance'],
  },
  {
    id: 'symposium',
    title: 'Symposium',
    subtitle: 'Philosophy · The New Symposium',
    year: '',
    sortDate: 0,
    categoryId: 'leadership',
    emoji: '🤔',
    colors: ['#F6D7B5', '#DCEBE6'],
    summary: 'The New Symposium! 🤔 I led a session on Laozi\'s philosophy of water (上善若水), and helped with talks on validation, queer theory, a brain in a vat, A.I. love, the modern-day panopticon and The Second Sex.',
    role: 'Speaker · Philosophy of Water',
    story: [
      {
        heading: 'The New Symposium!',
        body: 'Symposium is a session at our school that shares diverse philosophical ideas and holds discussions. Below are the talks I helped with! 🤔',
      },
      {
        heading: 'My session: the Philosophy of Water 💧',
        body: 'To share more of my knowledge of Chinese philosophy, I led a session on Laozi\'s Taoist idea that "Kindness is being like Water 上善若水".\n\nIt was a bit hard to convey the depth of Laozi\'s philosophy in English: some parts of it have a cultural side that only Chinese can express with exactly the same meaning.',
      },
      {
        heading: 'All the talks',
        body: '• Philosophy of Water (a Symposium on Taoism)\n• Validation\n• Queer Theory, parts 1 & 2\n• Brain in a Vat (I wish I was one)\n• A.I. Love and Ethics\n• Modern Day Panopticon\n• The Second Sex, on Simone de Beauvoir',
      },
    ],
    tags: ['philosophy', 'public speaking', 'discussion', 'Taoism', 'queer theory', 'ethics', 'AI'],
  },
  {
    id: 'korean-language-teaching',
    title: 'Korean Language Teaching',
    subtitle: 'Weekend school teaching',
    year: 'During COVID-19',
    sortDate: 0,
    categoryId: 'leadership',
    emoji: '🇰🇷',
    colors: ['#FFE3C7', '#E3ECF7'],
    summary: 'During COVID-19, I taught elementary school children about Korean literature online, as part of a weekend school.',
    role: 'Teacher',
    story: [
      {
        heading: 'Teaching Korean literature',
        body: 'During COVID-19, I taught elementary school children about Korean literature as part of a weekend school, with the lessons held online. 🇰🇷',
      },
    ],
    tags: ['teaching', 'Korean', 'literature', 'kids', 'online', 'leadership'],
  },
  {
    id: 'student-disciplinary-board',
    title: 'Student Disciplinary Board',
    subtitle: 'Note-taker',
    year: '',
    sortDate: 202409,
    categoryId: 'leadership',
    emoji: '🏛️',
    colors: ['#D9D4EC', '#EADFCB'],
    summary: 'I was the note-taker on the Student Disciplinary Board. I organized every disciplinary meeting in detail and turned each one into detailed transcripts and action items.',
    role: 'Note-taker',
    story: [
      {
        heading: 'My role: note-taker',
        body: 'My role on the disciplinary board was note-taker. I organized every disciplinary meeting in detail and turned each one into detailed transcripts and action items.',
      },
      {
        heading: 'Introducing the board to first years',
        body: 'At the start of the year, the board introduces itself to the first years with a presentation.',
      },
      {
        heading: 'Disciplinary proposals',
        body: 'The board also writes disciplinary proposals, including one on reducing sanction levels.',
      },
    ],
    tags: ['leadership', 'student governance', 'note-taking', 'policy'],
  },
  {
    id: 'dance',
    title: 'Dance',
    subtitle: 'From my own K-pop club to teaching dance',
    year: '',
    sortDate: 202503,
    categoryId: 'pursuits',
    emoji: '💃',
    colors: ['#F2E2C4', '#F7D6D2'],
    summary: 'I dance simply because I love it — I feel tireless when my body follows the rhythm. From K-pop to Chinese traditional, hip hop, African and locking, I\'ve performed, taught and choreographed for years.',
    role: 'Dancer, teacher & choreographer',
    stats: [
      { label: 'dancers in our self-organized Talk that Talk performance', value: 11 },
      { label: 'practices with strangers met online for our Love Dive flashmob', value: 4 },
      { label: 'of weekly sessions in the K-pop club I founded', value: 1, suffix: ' month' },
      { label: 'practices for each later flashmob (Fiesta & One Spark)', value: 2 },
    ],
    story: [
      {
        heading: 'Why I dance',
        body: '“Dance is the timeless interpretation of life.” – Shah Asad Rizvi\n\nThere isn\'t much of a reason why I dance. I dance simply because I love it. I feel tireless when my body follows the rhythm. 💃\n\nAre you ready to explore my dance journey?',
      },
      {
        heading: 'Starting out: my own K-pop club',
        body: 'Early on, I created a K-pop dance club at school. We had weekly sessions for one month, and I taught my club members how to dance Lovesick Girls by BLACKPINK.\n\nThat same year, I self-choreographed for the first time: I combined the famous Korean romance song “In-yeon” (love predestined by fate) with Chinese traditional dance choreography to present the longing of the main character.\n\nFor a physical education assignment, I led my team\'s group dance, fully choreographed by myself.\n\nI also gathered with strangers I met online and performed Love Dive by IVE together, with 4 practices in total.',
      },
      {
        heading: 'Hip hop, ballet & K-pop covers',
        body: 'A friend and I both love dance, but we pursue different genres. Our piece presents the friendship between two girls through a combination of hip hop and ballet. The different music pieces were self-edited, and the dance was partially self-choreographed.\n\nI joined a selective hip hop group at school. It was my first time training professionally in hip hop, and I enjoyed the genre a lot. We practiced a series of songs as a hip hop remix, with very ordered choreography.\n\nWe also organized and performed K-pop dances by ourselves: Hype Boy by NewJeans (5 people in total), Talk that Talk by TWICE (11 people), Illusion by aespa (4 people) and Candy by NCT Dream (7 people). For Nude by (G)I-DLE and Feel My Rhythm by Red Velvet, we used the storyline of a “doll” to connect two very different songs, with an ironic ending.\n\nTogether with other musical lovers, we presented a surprise flashmob in the dining hall. And sometimes, like with Shhh by Kiss of Life, I\'m just dancing for fun.',
      },
      {
        heading: 'After shaving',
        body: 'Later, I joined a dance and choreography group at school. We performed an African dance at a conference celebrating African culture, and my friends and I also choreographed a dance together to Skeu Skeu by Jogga ft. Wilsko.\n\nChili was my first dance after the head-shave. The choreography is by the K-pop dance group Bebe. The dance made me realize the confidence I have in myself. 🧑‍🦲 On the same day, I also performed Get a Guitar by RIIZE.\n\n“In an avalanche, not a single piece of snowflake is innocent.” Our Snowflake piece holds the theme of school bullying. We covered a dance piece by a professional teenage dance group and performed it at another school to raise funds for earthquake relief.',
      },
      {
        heading: 'Sharing East Asian dance',
        body: 'During our East Asian culture week, we performed the K-pop dances Savage by aespa and Heart Shaker by TWICE, which I taught.\n\nAt the East Asian Regional Evening, we performed a BTS remix and a locking dance piece to the Japanese song “Dance the Night Away.” I also danced in a Chinese traditional dance performance.\n\nFor a competition between regional groups, I organized and led a Gangnam Style dance for the East Asian group.',
      },
      {
        heading: 'Teaching what I love',
        body: 'I taught and led Boombayah by BLACKPINK for the East Asian regional leaders, the organizers of the Regional Evening (myself included).\n\nIn my K-pop dance group, I taught Dalla Dalla by ITZY during my first open session. “Dalla Dalla” means “different” or “special.” I also taught Cheer Up by TWICE, and Sticky by Kiss of Life for a fashion show performance.\n\nDuring culture week, I organized the East Asian group\'s dance performances.',
      },
      {
        heading: 'New genres, new stages',
        body: 'I am passionate about trying new genres of dance, including Chinese traditional dance. One piece incorporated traditional and modern elements of Chinese culture, featuring the famous ancient Chinese wall paintings of Dunhuang (敦煌).\n\nAt the East Asian Regional Evening I organized, I danced the Japanese high-tech dance Six Sense and Fake Love by BTS.\n\nAt a queer fashion show, I did a gender outfit exchange with a friend and performed my self-choreographed dance to River.\n\nAnd I gathered with strangers I met online to perform Fiesta by IZ*ONE and One Spark by TWICE, with 2 practices in total for each.',
      },
    ],
    tags: ['K-pop', 'Chinese traditional dance', 'Hip hop', 'African dance', 'Locking', 'Choreography', 'Teaching', 'Flashmob', 'Performance'],
    featured: true,
  },
  {
    id: 'basketball',
    title: 'Basketball',
    subtitle: 'From the bench to point guard, captain & MVP',
    year: '',
    sortDate: 202505,
    categoryId: 'pursuits',
    emoji: '🏀',
    colors: ['#F6CDBE', '#CBD5E6'],
    summary: 'I was the shortest on my team, yet the fastest. I went from sitting on the bench to starting point guard to captain of my school\'s girls\' varsity team, and won my first MVP Award.',
    role: 'Point guard · Captain',
    stats: [
      { label: 'total court time in my first season, so I blocked every ball I could', value: 3, prefix: '2–', suffix: ' min' },
      { label: 'Starting five: I became its point guard', value: 5 },
      { label: 'MVP Award, as varsity captain', value: 1, suffix: 'st' },
    ],
    story: [
      {
        heading: 'Shortest, yet fastest',
        body: 'I was the shortest on my team, yet the fastest. 🏀\n\nI started playing basketball during lunch breaks with friends. Those casual games sparked my interest, and I\'ve loved basketball ever since.',
      },
      {
        heading: 'Craving my turn',
        body: 'Then I joined the school team. However, because of my lack of skill, I was instructed to spend most of my time sitting on the bench during competitions, craving my turn.\n\nWith only 2–3 minutes in total on the court, I tried my best to block as many balls as I could whenever I was out there.',
      },
      {
        heading: 'Off the bench, into the starting 5',
        body: 'Over the next two years, I tried harder to build my skills. By the end, I wasn\'t sitting on the bench anymore. I had become the point guard in the starting 5.\n\nAlthough short in height, I was fast and aggressive. I threw myself onto the court, unafraid of bumps and cracks. When the ball is in my hand, I will protect it till death.',
      },
      {
        heading: 'Learning to play smarter',
        body: 'After some time, I learned to play smarter. Knowing that the point guard is the key leader for organizing and guiding on the court, I always sought feedback from my coach.\n\nInstead of only knowing how to play aggressively, I learned how to run for empty spots, organize people to move into open positions, and discuss strategies using unique hand gestures on the court.',
      },
      {
        heading: 'Captain & MVP',
        body: 'Later, I became the official captain of my school\'s girls\' varsity basketball team. During the competition, I guided my team to win the championship, and I won my first MVP Award.',
      },
      {
        heading: 'Across schools, still on court',
        body: 'Later on, I kept pursuing basketball through changes of school.\n\nIt became my time to relax and clear my mind in a busy school life.',
      },
    ],
    tags: ['basketball', 'point guard', 'captain', 'MVP', 'teamwork'],
  },
  {
    id: 'rural-factory-workshops',
    title: 'Rural Factory Workshops',
    subtitle: 'Positive Life Experience Workshop · with my mom',
    year: '2020 – 2024',
    sortDate: 202407,
    categoryId: 'pursuits',
    emoji: '🏭',
    colors: ['#BFD7F2', '#F6D6C8'],
    summary: 'With my mom, I brought what we learned through our education to a rural factory: workshops on dream lists, Chinese poetry, family documentaries and values games, so workers and their families feel valued.',
    role: 'Co-organizer with my mom',
    stats: [
      { label: 'children in my online poetry class', value: 5 },
      { label: 'of kids filming family documentaries', value: 2, suffix: ' days' },
      { label: 'between our two dream lists', value: 3, suffix: ' years' },
    ],
    story: [
      {
        heading: 'Sharing what we learned',
        body: '“Whatever we learned that could be helpful, we wanted to share with the community around us.”\n\nThis was something both my mom and I strongly believed. For me, that community was my school and family; for my mom, it was the factory. She treated the workers there as friends, sharing with them the valuable insights we gained through our education.\n\nThis exchange of kindness created a ripple effect: a nurturing space where people felt valued and supported. As people felt more nurtured, they, in turn, brought this warmth back to their own families, spreading love and connection.',
      },
      {
        heading: '2020 · Dream List Creation Workshop 1',
        body: 'Our first workshop was dream list creation, one of the first things my mom and I learned. We asked people to cut up magazines and share their dreams with us.\n\nIn between, we walked through the factory together!',
      },
      {
        heading: '2021 · Poem Reading & Writing (online, due to COVID)',
        body: 'I assisted my mom as a teaching aide. For half a year, we worked with five children, reading one Chinese poem together every day. I also taught them about traditional Chinese poetry, explaining rhyme structures and helping them understand the rhythm.\n\nBy the end, they were even able to write their own poems, and they did an impressive job! You can read more in my Chinese Traditional Poem Writing project, under Long-Term Pursuits ✍️.',
      },
      {
        heading: '2022 · Seeking Roots',
        body: 'This event was inspired by homework from a school course, where we were asked to film a documentary about our roots. I went back to my mother\'s hometown and interviewed my grandmother about her life in the past. It was very inspiring: since then I\'ve noticed my grandmother more, and I have a deeper connection with her.\n\nThere is a real lack of cross-generational communication nowadays. So we brought it into our factory workshop, asking the younger generation to create a documentary of their family over 2 days. Little kids ran around filming their mothers and fathers, grandmothers and grandfathers.',
      },
      {
        heading: 'The screening: everyone smiled',
        body: 'At the end of the workshop, after two days, we all gathered around and watched the documentaries created by the younger generation. It was heart-touching. At that brief moment, I saw both the younger and the older generation smile, and my heart melted.\n\nThe aim of this workshop was to deepen the connection between the factory employees and their families. Living in a collective society, family care and bonds are so essential for a happier daily life, and they are a support system for both children and adults.',
      },
      {
        heading: '2023 · Dream List Creation Workshop 2',
        body: 'Three years after Dream List Creation Workshop 1, my mom and I created another session to update our dream lists, and to compare and contrast how they had changed over those 3 years.\n\nWe bought a lot of old magazines and had people cut out the images they liked, stick them onto an A4 page and decorate it. Not a lot of people attended this session, but that allowed us to dive deeper into sharing and to focus on each individual attendee.',
      },
      {
        heading: '2024 · Exploring Who We Are Through Games!',
        body: 'This game was suggested by my mom. She took a class that used a game to help people find out what they value most, so we brought it to the factory as well. Sitting together in a circle, we started with the story of “inviting people to eat dinner” and made selections all the way to the end, where we could see how people\'s value systems vary. It was a good chance for people to get to know themselves.\n\nMy observation: people valued friendship. Hearing people\'s stories and the choices they made, I was astonished by the kindness of humanity in their generation. Would we still have such kindness now?',
      },
    ],
    tags: ['community', 'family', 'cross-generational', 'workshops', 'Chinese poetry', 'documentary', 'with my mom'],
  },
  {
    id: 'robotics',
    title: 'Robotics',
    subtitle: 'Robotics & Coding · main coder & assist engineer',
    year: '2019 – 2024',
    sortDate: 202408,
    categoryId: 'pursuits',
    emoji: '🛠',
    colors: ['#C7DAF5', '#F6CFCB'],
    summary: 'Four years on a robotics team as main coder & assist engineer, from regional competitions to world championship awards, plus the apps I\'ve coded and the AI app team I led.',
    role: 'Main Coder & Assist Engineer',
    stats: [
      { label: 'years on a robotics team', value: 4 },
      { label: 'championship awards: Champion, 3rd Place & Spirit', value: 3 },
      { label: 'competition robots we built', value: 2 },
    ],
    story: [
      {
        heading: 'Main coder & assist engineer',
        body: 'In robotics, I was the main coder and an assist engineer. With my team, I competed at a regional robotics competition.\n\nAt the competition you could find me in the center of the huddle, guiding my teammates to decode a bug, or getting hands-on and fixing the driving system of our robot.',
      },
      {
        heading: 'The robots we built',
        body: 'Our first competition robot wore blue bumpers, and it got its own promotional video.\n\nWe also created a robot for the next season. Sadly, because of the pandemic the competition was moved online, and we didn\'t get any chances to compete :(( It still got its own promotional video, though!',
      },
      {
        heading: 'World championship 🏆',
        body: 'I was the lead coder for our team and programmed in Scratch. We worked closely together and got remarkable results at a robotics world championship: the Champion, 3rd Place and Spirit Awards!\n\nWe also won scholarships, and the competition\'s official account featured our success.',
      },
      {
        heading: 'Coding: APP development',
        body: 'Outside robotics, I also build apps with friends.\n\nA plant-care app: an APP that encourages users to water their plants regularly. It works toward the UN SDGs on sustainability, specifically Goal 13 and Goal 15. (You need a micro:bit to play the complete version.)\n\nFlag Football Teaching APP: an APP that teaches people how to play flag football virtually, with the background of the sport and how to play it.\n\nA vitamins app: an APP that tells users which vitamins they need to live a healthy lifestyle. It has a quiz that finds the specific vitamin you need, plus information on each type of vitamin.\n\nPsychology website: a website that teaches people about psychology, including its history, biological psychology and behavioral psychology.',
      },
      {
        heading: 'Leading an AI app development team',
        body: 'I also led the development team of a start-up led by high school students that aims to combine martial arts with artificial intelligence, building an APP that uses AI to power its functions.\n\nI am not the best coder on my team, nor the best designer. But I know how to communicate with people from all around the world, and I have experience leading and collaborating. My four years on a robotics team taught me how an effective development team works. So I divided the work efficiently, brought out my team\'s full potential, and finished the APP prototype with AI in only 1 semester.\n\nTo help us work efficiently, I made a shared task-management spreadsheet that gave each member detailed tasks, with clear responsibilities and progress tracking. Our school schedules were busy, so we did most of the work over the summer break, and that spreadsheet was crucial for our productivity.\n\nOur team designed the logo of our APP (a martial tiger), the avatar clothing, the belts, and flowcharts for the main and account pages. Our AI-powered prototype gives feedback on how accurate your punches are. We even asked a taekwondo black belt to put on our sensors and record punches.',
      },
      {
        heading: 'Pitching to entrepreneurs',
        body: 'To spread our initiatives and ideas, I pitched them to a local alliance of entrepreneurs during a summer break. The alliance brings together adult entrepreneurs who are interested in bringing AI into their companies in the future.\n\nI was the youngest one in the room, with 20 other entrepreneurs. They gave me nuanced and insightful suggestions that I brought back to my team, such as adding multi-player sports and combining our initiatives with the metaverse.',
      },
    ],
    tags: ['robotics', 'coding', 'AI', 'app development', 'Scratch', 'leadership'],
  },
  {
    id: 'chinese-poetry',
    title: 'Chinese Traditional Poem Writing',
    subtitle: 'Poetry & philosophy across Korean and Chinese',
    year: '',
    sortDate: 0,
    categoryId: 'pursuits',
    emoji: '✍️',
    colors: ['#D7E7EF', '#EDDFCD'],
    summary: 'I write poems in Modern Korean, Modern Chinese and traditional Chinese styles, inspired by Laozi, Kongzi, Zhuangzi and the classical poets whose emotions I let myself fully feel.',
    story: [
      {
        heading: 'Who I am, in a poem',
        body: '"Born into twin realms of language and culture, I seek to be both compassionate and true. Just as the deepest waters hold a hidden floor and the highest peaks a distant summit, even the wise stumble once, while even the humble may chance upon a truth. When my heart finds no calm, it drifts in restless waters. To find peace, I must know myself and change where needed. In this life, if fault is found, let it be mended; if none, let one strive all the more."\n\n— from 《Kindness（仁）》, Chinese Traditional Style of Writing\n\nThis is my self-introduction, written poetically in the Chinese Traditional Style of Writing.',
      },
      {
        heading: 'Why Chinese poetry',
        body: 'I have been immersed in Chinese culture since I was young, and I am driven by the beauty of Chinese traditional culture, especially its philosophy and poetry.\n\nFrom learning the ideologies of "the Hundred Schools of Thought 诸子百家" to focusing specifically on Laozi, Kongzi and Zhuangzi, I explore the meaning of life by reading their work.\n\nI also learn about Chinese history and culture through traditional poets\' works. I let myself fully feel each poet\'s emotion, and they inspire me to create my own unique poems.',
      },
      {
        heading: 'Mountain 山',
        body: 'My poetry combines multiple genres of poem writing: Modern Korean, Modern Chinese, Traditional Chinese Poetry, and the Traditional Chinese Style of Writing. Here are a few I really like:\n\n"The mountain rises, towering to the sky and grounding itself in the earth, its grandeur overwhelming and steadfast. The path up the mountain is arduous. Why is it difficult? For the path has both smooth stretches and steep ascents. Without scaling this mountain, one cannot know what lies ahead. The mountain is home to trees and grasses, forming a verdant forest that purifies all things. Without the mountain, there is no passage; without water, there is no flow. Only when mountain and water unite can true harmony be achieved. In this unity, the water nourishes the trees, and the mountain cleanses the world. Thus, all things under heaven come to be."\n\n— 《Mountain（山）》, Chinese Traditional Style of Writing',
      },
      {
        heading: 'The Curtain 帘',
        body: '"This is but a curtain, not easily forgotten,\nDrifting and fluttering before the dark rod.\nGazing at this curtain, my heart stretches endlessly,\nMy mind at ease, I lie awake, sleepless.\nThe entire room is adorned with it,\nThe curtain, yet nothing more.\nThe heart, yet nothing more."\n\n— 《The Hill Sheep Song: The Curtain（山坡羊·帘）》, Chinese Traditional Poetry Writing',
      },
      {
        heading: 'A dance piece combined with poetry',
        body: 'Combining my passion for dance with my love of poetry, I combined the Korean song "In-yeon 인연" with changed lyrics from the famous Chinese traditional poem 《Song of the River City: Dreams Recorded on the Night of the 20th Day of the First Month of Yi Mao 江城子: 乙卯年正月二十日夜记梦》.\n\nThen I performed the whole piece with my own self-choreographed mix of Chinese traditional and K-pop dance. 💃',
      },
      {
        heading: 'Symposium: the Philosophy of Water',
        body: 'To share more of my knowledge of Chinese philosophy, I led a symposium session at our school. The symposium aims to share diverse philosophical ideologies and hold discussions. I spoke about Laozi\'s Taoist idea that "Kindness is being like Water 上善若水".\n\nHowever, I found it a bit hard to convey the depth of Laozi\'s philosophy in English. Some parts of the ideology have a cultural side that only Chinese can express with exactly the same meaning.',
      },
    ],
    tags: ['poetry', 'Chinese culture', 'philosophy', 'Taoism', 'Laozi', 'Korean', 'multilingual', 'dance'],
  },
  {
    id: 'band',
    title: 'Self-Created Band',
    year: '',
    sortDate: 201909,
    categoryId: 'pursuits',
    emoji: '🎵',
    colors: ['#F7C8E3', '#CFC8F7'],
    summary: 'A band I created myself 🎵, with me on the keyboard (and sometimes at the mic).',
    story: [
      {
        heading: 'My own band',
        body: 'This is the band I created myself 🎵. Guitars, drums, and me on the keyboard.',
      },
      {
        heading: 'Under the lights',
        body: 'We\'ve played in front of glowing LED screens and on an open-air stage under a whole rig of lights.',
      },
      {
        heading: 'Keys & mic',
        body: 'You\'ll usually find me behind the keyboard, and sometimes I step up to the mic and sing.',
      },
    ],
    tags: ['music', 'band', 'keyboard', 'singing', 'performance', 'long-term pursuit'],
  },
]

export const getProject = (id: string) => projects.find((p) => p.id === id)
export const getCategory = (id: string) => categories.find((c) => c.id === id)
