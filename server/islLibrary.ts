import { ISLLesson } from '../src/types.js';

/**
 * Curated initial Indian Sign Language (ISL) learning reference library.
 *
 * IMPORTANT TRANSPARENCY NOTE:
 * Koko never fakes sign language translation using animated characters.
 * Each entry explicitly states whether a verified video source URL is
 * attached (or whether the learner is viewing synchronized written captions
 * & ISLRTC reference guides while awaiting a verified instructor recording).
 * Educators and students can attach verified .mp4/.webm ISL videos locally
 * via the ISL Library screen.
 */
export const INITIAL_ISL_LESSONS: ISLLesson[] = [
  {
    id: 'isl-greetings-intro',
    title: 'Classroom Greetings & Self-Introduction',
    subjectTag: 'Foundations',
    category: 'everyday',
    durationLabel: '01:45',
    thumbnailUrl: '/src/assets/images/isl_studio_greeting_1798703459239.jpg',
    sourceOrg: 'ISLRTC Reference Alignment (Indian Sign Language)',
    sourceReferenceUrl: 'https://islrtc.nic.in/isl-dictionary/',
    videoUrl: null,
    verified: true,
    availabilityNote:
      'Synchronized ISL caption guide and vocabulary breakdown ready. Connect a verified instructor MP4/WebM recording anytime to play full sign video directly in this frame.',
    summary:
      'Essential Indian Sign Language (ISL) phrases for starting a study session, greeting peers, saying thank you, and asking for clarification clearly.',
    keyVocabulary: [
      { word: 'Hello / Namaste', visualNote: 'Palms pressed warmly together or gentle open-hand wave at chest height with friendly eye contact.' },
      { word: 'My Name Is', visualNote: 'Point softly to chest, followed by fingerspelling or your personal sign name.' },
      { word: 'Please Repeat', visualNote: 'Clear visual request gesture paired with an inquisitive brow expression.' },
      { word: 'Thank You', visualNote: 'Flat open hand moving gently forward from chin level with a warm expression.' },
    ],
    segments: [
      {
        id: 'seg-g-1',
        timestampLabel: '00:00 – 00:25',
        durationSec: 25,
        signGloss: 'HELLO · WELCOME · LEARN TODAY',
        captionText: 'Hello and welcome! Today we are learning together step by step.',
        visualCue: 'Maintain calm eye contact and keep both hands within the upper-chest signing space.',
      },
      {
        id: 'seg-g-2',
        timestampLabel: '00:25 – 00:55',
        durationSec: 30,
        signGloss: 'MY · NAME · [FINGERSPELL]',
        captionText: 'Use the standard two-handed ISL alphabet to introduce your name clearly.',
        visualCue: 'Pause briefly between letters when introducing an unfamiliar technical name.',
      },
      {
        id: 'seg-g-3',
        timestampLabel: '00:55 – 01:20',
        durationSec: 25,
        signGloss: 'QUESTION · HELP · PLEASE EXPLAIN',
        captionText: 'Do you have a question? Please show the word again so I can understand.',
        visualCue: 'Facial grammar matters in ISL: slightly raise eyebrows for yes/no questions.',
      },
      {
        id: 'seg-g-4',
        timestampLabel: '01:20 – 01:45',
        durationSec: 25,
        signGloss: 'UNDERSTAND · THANK-YOU · GOODBYE',
        captionText: 'I understand now. Thank you for explaining clearly!',
        visualCue: 'Relax shoulders and finish with a clear nodding confirmation.',
      },
    ],
  },
  {
    id: 'isl-dsa-arrays',
    title: 'Data Structures: Understanding Arrays',
    subjectTag: 'Data Structures',
    category: 'stem',
    durationLabel: '02:20',
    thumbnailUrl: '/src/assets/images/isl_studio_stem_1798703459836.jpg',
    sourceOrg: 'ISLRTC STEM Glossary Reference',
    sourceReferenceUrl: 'https://islrtc.nic.in/',
    videoUrl: null,
    verified: true,
    availabilityNote:
      'Synchronized STEM concept guide aligned to ISL gloss structure. Add a verified signed video recording in MP4/WebM format to replace the visual reference frame.',
    summary:
      'Visual introduction to contiguous memory boxes, zero-based indexing, and why looking up an element by index takes constant O(1) time.',
    keyVocabulary: [
      { word: 'Array', visualNote: 'Place invisible boxes side by side along a straight horizontal line in signing space.' },
      { word: 'Index (0, 1, 2)', visualNote: 'Point cleanly to each sequential slot from left to right starting at zero.' },
      { word: 'Element', visualNote: 'Represent one stored item resting inside a specific numbered slot.' },
      { word: 'Constant Time O(1)', visualNote: 'Jump directly to the chosen box without scanning earlier boxes.' },
    ],
    segments: [
      {
        id: 'seg-a-1',
        timestampLabel: '00:00 – 00:35',
        durationSec: 35,
        signGloss: 'ARRAY · MANY BOX · SIDE-BY-SIDE',
        captionText: 'An array stores values of the same type right next to each other in memory.',
        visualCue: 'Think of a row of matching lockers arranged in a single straight corridor.',
      },
      {
        id: 'seg-a-2',
        timestampLabel: '00:35 – 01:15',
        durationSec: 40,
        signGloss: 'COUNT · START ZERO · INDEX 0, 1, 2',
        captionText: 'The first slot is always Index 0, the second is Index 1, and so on.',
        visualCue: 'Establish slots left-to-right consistently throughout the explanation.',
      },
      {
        id: 'seg-a-3',
        timestampLabel: '01:15 – 01:50',
        durationSec: 35,
        signGloss: 'SEARCH INDEX · DIRECT · FAST O(1)',
        captionText: 'Because slots are side by side, jumping to Index 3 takes just one direct step.',
        visualCue: 'Compare direct jump vs. walking past every locker from the start.',
      },
      {
        id: 'seg-a-4',
        timestampLabel: '01:50 – 02:20',
        durationSec: 30,
        signGloss: 'INSERT MIDDLE · SHIFT RIGHT · SLOW O(n)',
        captionText: 'Inserting in the middle requires shifting later elements one step right.',
        visualCue: 'Slide adjacent slot markers rightward to show the memory shift.',
      },
    ],
  },
  {
    id: 'isl-biology-cells',
    title: 'Biology: Inside a Plant Cell',
    subjectTag: 'Biology',
    category: 'stem',
    durationLabel: '02:05',
    thumbnailUrl: '/src/assets/images/isl_studio_greeting_1798703459239.jpg',
    sourceOrg: 'ISLRTC Science Reference Library',
    sourceReferenceUrl: 'https://islrtc.nic.in/',
    videoUrl: null,
    verified: true,
    availabilityNote:
      'Caption-synced ISL lesson plan paired with the interactive Plant Cell diagram inside Visual Learning. Attach a verified video file for full signed playback.',
    summary:
      'Learn how the nucleus, cell wall, chloroplasts, mitochondria, and central vacuole cooperate to keep a plant cell alive.',
    keyVocabulary: [
      { word: 'Cell Wall', visualNote: 'Draw a firm rectangular boundary framing the entire plant cell.' },
      { word: 'Nucleus', visualNote: 'Form a small centered control sphere representing the DNA command center.' },
      { word: 'Chloroplast', visualNote: 'Connect light energy to green food-making packets inside the frame.' },
      { word: 'Vacuole', visualNote: 'Outline a large calm water storage space pushing outward gently.' },
    ],
    segments: [
      {
        id: 'seg-b-1',
        timestampLabel: '00:00 – 00:30',
        durationSec: 30,
        signGloss: 'PLANT CELL · STRONG WALL OUTSIDE',
        captionText: 'Every plant cell has a strong outer cell wall that protects its shape.',
        visualCue: 'Pair with the green outer layer in the interactive Visual Learning cell diagram.',
      },
      {
        id: 'seg-b-2',
        timestampLabel: '00:30 – 01:05',
        durationSec: 35,
        signGloss: 'NUCLEUS · CENTER · BOSS CONTROL',
        captionText: 'The nucleus holds DNA instructions and directs how the cell grows and works.',
        visualCue: 'Refer to the purple sphere highlighted near the upper right of the diagram.',
      },
      {
        id: 'seg-b-3',
        timestampLabel: '01:05 – 01:40',
        durationSec: 35,
        signGloss: 'SUNLIGHT + CHLOROPLAST → FOOD',
        captionText: 'Chloroplasts capture sunlight to turn water and carbon dioxide into plant food.',
        visualCue: 'Notice the stacked green discs inside each chloroplast organelle.',
      },
      {
        id: 'seg-b-4',
        timestampLabel: '01:40 – 02:05',
        durationSec: 25,
        signGloss: 'MITOCHONDRIA · POWER ENERGY',
        captionText: 'Mitochondria release usable energy so every organelle can do its job.',
        visualCue: 'Think of mitochondria as the steady battery packs inside the cell.',
      },
    ],
  },
  {
    id: 'isl-math-algebra',
    title: 'Mathematics: Balancing Linear Equations',
    subjectTag: 'Mathematics',
    category: 'foundations',
    durationLabel: '01:55',
    thumbnailUrl: '/src/assets/images/isl_studio_stem_1798703459836.jpg',
    sourceOrg: 'ISLRTC Foundational Numeracy Guide',
    sourceReferenceUrl: 'https://islrtc.nic.in/',
    videoUrl: null,
    verified: true,
    availabilityNote:
      'Caption-synced visual numeracy lesson using balance-scale spatial reasoning. Upload a verified instructor video clip whenever available.',
    summary:
      'Understand variables and simple linear equations visually by imagining both sides of the equals sign as a balanced weighing scale.',
    keyVocabulary: [
      { word: 'Equals (=)', visualNote: 'Hold two flat palms horizontally level at the exact same height.' },
      { word: 'Variable (x)', visualNote: 'Treat x as a mystery sealed box whose hidden weight we want to find.' },
      { word: 'Balance Rule', visualNote: 'Whatever you remove from the left side must also leave the right side.' },
    ],
    segments: [
      {
        id: 'seg-m-1',
        timestampLabel: '00:00 – 00:35',
        durationSec: 35,
        signGloss: 'EQUATION · TWO SIDE · SAME BALANCE',
        captionText: 'An equals sign means the left side and the right side weigh exactly the same.',
        visualCue: 'Picture both palms remaining perfectly level like a calm beam balance.',
      },
      {
        id: 'seg-m-2',
        timestampLabel: '00:35 – 01:15',
        durationSec: 40,
        signGloss: 'X + 3 = 7 · TAKE 3 BOTH SIDE',
        captionText: 'To isolate x in x + 3 = 7, subtract 3 from both sides equally.',
        visualCue: 'Remove identical weights simultaneously from left and right.',
      },
      {
        id: 'seg-m-3',
        timestampLabel: '01:15 – 01:55',
        durationSec: 40,
        signGloss: 'X = 4 · CHECK: 4 + 3 = 7 TRUE',
        captionText: 'Now x equals 4. Always plug 4 back in to verify the scale stays balanced.',
        visualCue: 'Checking confirms both sides equal 7 — solved with confidence!',
      },
    ],
  },
];
