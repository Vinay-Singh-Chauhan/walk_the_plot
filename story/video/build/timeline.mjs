// The whole edit: what the phone shows, what is heard, and when. Times are seconds in the video.
// `shots`: [from, take, second in that take, speed]. Speed 0 holds one frame.
export const DURATION = 120;
export const FPS = 30;
export const BEAT = 60 / 112; // the walking pace, shared by the music, the phone's bounce and the footprints

const PACK = (lang) => `app/public/packs/gayab-ghanti-demo-${lang}/v1`;
export const STOP = [24.28, 28.1]; // the walker stops: story, music, footprints and bounce all stop

export const shots = [
  [0, 'live', 0, 1],
  [5.4, 'live', 9.4, 1],
  [7.85, 'looks', 'look-morning', 0],
  [9.25, 'looks', 'look-dusk', 0],
  [13.7, 'live', 13.2, 1],
  [16.2, 'live', 15.8, 0],
  [19.0, 'stopgo', 0, 1],
  [28.1, 'stopgo', 11.78, 1],
  [31.7, 'cases', 'solved-0', 0],
  [33.6, 'cases', 'solved-1', 0],
  [34.6, 'cases', 'solved-2', 0],
  [35.6, 'cases', 'solved-3', 0],
  [36.6, 'cases', 'solved-4', 0],
  [38.2, 'live', 20.3, 1],
  [43.2, 'live', 25.34, 1],
  [59.5, 'live', 41.6, 0],
  [64.4, 'report', 3.6, 1],
  [69.8, 'report', 14.4, 1],
  [72.4, 'case', 'accusation', 1, 0.6],
  [77.4, 'case', 'accuse', 0, -0.2],
  [79.4, 'live', 46.65, 0],
  [79.76, 'live', 46.65, 1],
  [90.0, 'live', 68.0, 1],
  [92.0, 'languages', 'lang-mr', 0],
  [92.6, 'languages', 'lang-gu', 0],
  [93.2, 'languages', 'lang-kn', 0],
  [93.8, 'languages', 'lang-ml', 0],
  [94.4, 'languages', 'lang-pa', 0],
  [95.0, 'languages', 'lang-od', 0],
  [95.6, 'languages', 'lang-hi', 0],
  [98.5, 'languages', 'lang-ta', 0],
  [101.25, 'languages', 'lang-bn', 0],
  [104.15, 'languages', 'lang-te', 0],
  [107.0, 'looks', 'look-morning', 0],
  [108.0, 'looks', 'look-comic', 0],
  [109.0, 'looks', 'look-predawn', 0],
  [110.0, 'looks', 'look-dusk', 0],
];

const n = (id, at, from = 0, to) => ({ at, file: `story/video/build/out/narration/${id}.wav`, from, to, voice: true, gain: 1.05 });
const live = (file, at, from = 0, to) => ({ at, file: `story/video/build/out/live/sounds/${file}`, from, to, voice: true });
const hello = (lang, at, to) => ({ at, file: `${PACK(lang)}/audio/demo_intro.mp3`, from: 0, to, voice: true });
const bell = (at) => ({ at, file: `${PACK('en')}/sfx/bell.wav`, gain: 0.7 });

export const sounds = [
  bell(0.1),
  live('s2.mp3', 1.41),
  n('gym', 5.9),
  n('trick', 13.8),
  // Tara's first line, cut where the live app cut it and picked up where the app picked it up.
  { at: 18.4, file: 'story/video/build/out/stopgo/sounds/s1.mp3', from: 0, to: 5.88, voice: true },
  n('nosteps', 25.1),
  { at: 28.14, file: 'story/video/build/out/stopgo/sounds/s1.mp3', from: 5.8, voice: true },
  n('unlock', 31.9),
  n('talk', 38.4),
  live('s4.mp3', 43.2),
  live('s5.wav', 46.87),
  live('s6.mp3', 47.41),
  live('s7.mp3', 51.11, 0, 1.16),
  live('s8.mp3', 52.27),
  n('two', 59.7),
  n('send', 65.0),
  n('quiz', 72.6, 0, 2.36),
  n('quiz', 76.2, 2.48, 2.88),
  n('quiz', 77.2, 2.96, 3.4),
  n('quiz', 78.2, 3.48),
  live('s10.mp3', 79.4),
  bell(90.0),
  n('languages', 92.2),
  hello('hi', 95.6, 2.9),
  hello('ta', 98.5, 2.75),
  hello('bn', 101.25, 2.88),
  hello('te', 104.15, 2.8),
  n('end', 111.2),
];

export const captions = [
  [1.41, 5.3, "TARA: Did you hear that? That was the bell's last sound."],
  [5.9, 13.6, 'Meet your new gym! Your morning walk! Your evening walk! All you need is a mystery, and your own two feet!'],
  [13.8, 18.3, "Here's the trick. Keep walking, and the story plays. Stop, and it stops too!"],
  [18.4, 24.28, "TARA: Hello, assistant. I am Inspector Tara. The community hall's brass bell is missing."],
  [25.1, 27.8, 'See? No steps, no story!'],
  [28.3, 31.6, 'TARA: Come, let us look for clues from your desk.'],
  [31.9, 36.9, "Solve one case, and the next one unlocks. So tomorrow morning, you'll actually want to get up!"],
  [38.4, 43.1, "And here's your second superpower. Tara asks what you see. You just talk!"],
  [43.2, 46.9, 'TARA: The thief ran with a cart. How is the road ahead?'],
  [47.4, 51.1, "WALKER (recorded sample): There's a big pothole here, and the streetlight is off too."],
  [52.27, 59.5, 'TARA: A pothole! The cart must have got stuck here. Look at the wheel marks. This case is not straight.'],
  [59.7, 64.2, 'One sentence! Tara gets her clue, and your street gets two reports.'],
  [65.0, 68.5, 'Check it, send it, and give that pothole a very bad day!'],
  [72.6, 79.1, 'Your turn, detective! Who stole the bell? Three! Two! One!'],
  [79.4, 84.9, 'TARA: Here is the real twist. Nobody stole the bell. Ramu Kaka took it to be repaired.'],
  [84.9, 90.0, "TARA: It had been broken for months. Things don't break in a day. We stop looking."],
  [92.2, 95.5, 'And she tells her stories in eleven languages!'],
  [95.6, 98.5, 'TARA, in Hindi: Hello, assistant. I am Inspector Tara.'],
  [98.5, 101.2, 'TARA, in Tamil: Hello, assistant. I am Inspector Tara.'],
  [101.25, 104.1, 'TARA, in Bengali: Hello, assistant. I am Inspector Tara.'],
  [104.15, 107.0, 'TARA, in Telugu: Hello, assistant. I am Inspector Tara.'],
  [111.2, 115.4, 'Walk the Plot! Get up, get walking, and get talking. Chalo!'],
];
