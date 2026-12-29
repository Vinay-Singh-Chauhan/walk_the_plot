// The picture, as a page: `window.seek(t)` draws the video exactly as it looks at second t. render.mjs takes one
// picture per frame, so nothing here may depend on real time.
import { BEAT, DURATION, STOP } from './timeline.mjs';

const root = document.getElementById('stage');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const out = (k) => 1 - (1 - clamp(k)) ** 3;
const inOut = (k) => ((k = clamp(k)), k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const pop = (k) => ((k = clamp(k)), k === 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2); // small overshoot
const el = (html, parent = root) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return parent.appendChild(t.content.firstChild);
};
const draws = [];
const on = (fn) => draws.push(fn);

/** Walking time: seconds of the video in which the walker walks. It holds still during the stop. */
const walked = (t) => t - (clamp(t, STOP[0], STOP[1]) - STOP[0]);
const walking = (t) => (t > 5.4 && t < STOP[0]) || (t >= STOP[1] && t < 72.4) || (t > 90 && t < 112);

// ---------- Icons ----------
const icon = (body, size = 96, view = 48) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 ${view} ${view}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const SHOE = '<path d="M14 6c5 0 8 5 8 11 0 4-1 6-1 9h-13c0-3-2-5-2-9C6 11 9 6 14 6Z M8 31h13c1 6-1 11-6 11s-8-5-7-11Z" fill="currentColor" stroke="none"/>';
const ICONS = {
  weights: icon('<path d="M6 18v12M12 13v22M36 13v22M42 18v12M12 24h24"/>'),
  mirror: icon('<ellipse cx="24" cy="19" rx="12" ry="15"/><path d="M24 34v10M16 44h16M19 15l5-5"/>'),
  bell: icon('<path d="M12 34c3-3 3-7 3-13a9 9 0 0 1 18 0c0 6 0 10 3 13H12ZM21 40a3 3 0 0 0 6 0M24 8v4"/>'),
  feet: icon(`<g transform="translate(-3 3) rotate(-8 14 24)">${SHOE}</g><g transform="translate(20 -3) rotate(8 14 24)">${SHOE}</g>`),
};

// ---------- Backdrop: the phone's own picture, melted into light ----------
const glow = document.getElementById('glow').getContext('2d');
const phoneImg = document.getElementById('screen');
window.paintGlow = () => {
  glow.drawImage(phoneImg, 0, 0, phoneImg.naturalWidth, phoneImg.naturalHeight * 0.55, 0, 0, 24, 14);
};

// ---------- The phone ----------
const phone = document.getElementById('phone');
// [second, x of the centre, scale, tilt]
const POSES = [
  [0, 960, 1.0, 0], [5.0, 960, 1.0, 0], [5.8, 440, 0.94, -3], [13.4, 440, 0.94, -3], [14.2, 440, 0.98, 0], [38.0, 440, 0.98, 0],
  [38.8, 1480, 0.98, 2], [42.7, 1480, 0.98, 2], [43.4, 440, 0.98, 0], [72.2, 440, 0.98, 0], [73.0, 1500, 0.98, 2],
  [79.2, 1500, 0.98, 2], [80.0, 440, 0.98, 0], [91.8, 440, 0.98, 0], [92.6, 960, 0.98, 0], [106.8, 960, 0.98, 0],
  [107.4, 440, 0.98, -3], [110.8, 440, 0.98, -3], [111.6, 380, 0.9, -5], [DURATION, 380, 0.9, -5],
];
on((t) => {
  let i = POSES.findLastIndex((p) => p[0] <= t);
  const a = POSES[i];
  const b = POSES[Math.min(i + 1, POSES.length - 1)];
  const k = b[0] === a[0] ? 0 : inOut((t - a[0]) / (b[0] - a[0]));
  const step = walking(t) ? (walked(t) / BEAT) * Math.PI : 0;
  const bounce = walking(t) ? -Math.abs(Math.sin(step)) * 7 : 0;
  const sway = walking(t) ? Math.sin(step) * 0.45 : 0;
  const rise = (1 - out(t / 0.9)) * 700;
  const jolt = t > STOP[0] && t < STOP[0] + 0.45 ? Math.sin((t - STOP[0]) * 50) * 12 * (1 - (t - STOP[0]) / 0.45) : 0;
  phone.style.transform = `translate(${lerp(a[1], b[1], k) - 219 + jolt}px, ${22 + bounce + rise}px) rotate(${lerp(a[3], b[3], k) + sway}deg) scale(${lerp(a[2], b[2], k)})`;
});

// ---------- Footprints: the progress bar, walked one step at a time ----------
const PRINTS = 58;
const trail = el('<div class="trail"></div>');
const prints = Array.from({ length: PRINTS }, (_, i) => el(`<i style="left:${40 + i * 32}px;top:${i % 2 ? 22 : 0}px">${icon(SHOE, 26, 48)}</i>`, trail));
on((t) => {
  const reached = (walked(t) / walked(DURATION - 1)) * PRINTS;
  prints.forEach((p, i) => {
    const k = clamp(reached - i);
    p.style.color = k > 0 ? '#ffc371' : '#3d5068';
    p.style.transform = `rotate(90deg) scale(${k > 0 && k < 1 ? 1 + 0.6 * Math.sin(k * Math.PI) : 1})`;
  });
});

// ---------- Text that pops in word by word ----------
/** Shows `node` between two times, with a quick way in and out. */
function show(node, from, to, { enter = 'pop', delay = 0 } = {}) {
  on((t) => {
    const k = clamp((t - from - delay) / 0.45);
    const bye = clamp((to - t) / 0.25);
    node.style.visibility = t >= from + delay && t < to ? 'visible' : 'hidden';
    node.style.opacity = Math.min(clamp(k * 2.5), bye);
    const tilt = Number(node.dataset.tilt ?? 0);
    node.style.transform = enter === 'pop' ? `scale(${lerp(0.6, 1, pop(k))}) rotate(${tilt}deg)` : enter === 'up' ? `translateY(${(1 - out(k)) * 50}px)` : `translateX(${(1 - out(k)) * 90}px)`;
  });
  return node;
}
function words(text, cls, from, to, { x, y, w = 1000, gap = 0.09, times } = {}) {
  const box = el(`<div class="${cls} box" style="left:${x}px;top:${y}px;width:${w}px"></div>`);
  text.split(' ').forEach((raw, i) => {
    const word = raw.replace('|', '');
    if (raw.startsWith('|')) el('<br>', box);
    const span = el(`<span class="word">${word}</span>`, box);
    box.append(' ');
    show(span, from, to, { delay: times ? times[i] - from : i * gap });
  });
  return box;
}
const block = (html, from, to, { x, y, w = 1000, enter = 'up', delay = 0 } = {}) =>
  show(el(`<div class="box" style="left:${x}px;top:${y}px;width:${w}px">${html}</div>`), from, to, { enter, delay });

const X = 800;
// ---------- 1. The missing sound ----------
block(`<div class="big-bell">${ICONS.bell}</div>`, 0.05, 5.1, { x: 230, y: 330, w: 260, enter: 'pop' });
const ringing = root.querySelector('.big-bell');
on((t) => (ringing.style.transform = `rotate(${Math.sin(t * 22) * 24 * Math.exp(-t * 1.6)}deg)`));
words('Did you hear that?', 'title', 1.45, 5.1, { x: 1290, y: 380, w: 560, times: [1.5, 1.7, 1.9, 2.1] });

// ---------- 2. The new gym ----------
words('Meet your new gym!', 'title huge', 5.9, 13.4, { x: X, y: 130, times: [5.95, 6.2, 6.4, 6.65] });
const GYM = [['weights', 'No weights', 7.3, true], ['mirror', 'No mirrors', 8.3, true], ['bell', 'A missing bell', 9.3], ['feet', 'Your own two feet', 10.75]];
GYM.forEach(([name, label, at, crossed], i) => {
  const node = block(`<div class="tile">${ICONS[name]}<b>${label}</b>${crossed ? '<svg class="cross" viewBox="0 0 100 100"><path d="M14 14 86 86" pathLength="1"/></svg>' : ''}</div>`, at, 13.4, { x: X + (i % 2) * 490, y: 460 + Math.floor(i / 2) * 230, w: 460, enter: 'pop' });
  if (crossed) on((t) => (node.querySelector('path[pathLength]').style.strokeDashoffset = 1 - out((t - at - 0.45) / 0.3)));
});

// ---------- 3. Walk and it plays, stop and it stops ----------
words('Keep walking. |The story plays.', 'title', 14.5, 24.28, { x: X, y: 190, times: [14.55, 14.8, 15.6, 15.8, 16.0] });
const bars = block(`<div class="bars">${'<i></i>'.repeat(34)}</div>`, 18.5, 24.28, { x: X, y: 560 });
const barsAgain = block(`<div class="bars">${'<i></i>'.repeat(34)}</div>`, 28.1, 31.5, { x: X, y: 560 });
const wave = (node, live) => on((t) => node.querySelectorAll('i').forEach((b, i) => {
  const loud = live(t) ? 0.25 + 0.75 * Math.abs(Math.sin(t * 9 + i * 0.9) * Math.sin(t * 5.3 + i * 0.37)) : 0.06;
  b.style.height = `${loud * 150}px`;
}));
wave(bars, () => true);
wave(barsAgain, () => true);
block('<div class="note">Inspector Tara is speaking. Real footage of the live site: at a desk, a switch stands in for your feet.</div>', 19.4, 24.28, { x: X, y: 780, w: 900 });
const stopTitle = words('Stop.', 'title huge stop', STOP[0], STOP[1], { x: X, y: 210, gap: 0 });
void stopTitle;
words('No steps, no story!', 'title', 25.9, STOP[1], { x: X, y: 440, times: [25.95, 26.15, 27.05, 27.25] });
words('And off we go again.', 'title', 28.1, 31.5, { x: X, y: 250, gap: 0.1 });

// ---------- 4. A new case to get up for ----------
words('Solve one. |Unlock the next.', 'title', 31.9, 38.0, { x: X, y: 70, gap: 0.13 });
const CASES = ['The Missing Bell', 'The Backward Clock', 'The Dry Fountain', 'The Red Umbrella', 'The Last Lantern'];
CASES.forEach((name, i) => {
  const opens = i === 0 ? 32.0 : 32.6 + i;
  const node = block(`<div class="case"><span class="lock">${icon('<path class="shackle" d="M15 22v-6a9 9 0 0 1 18 0v6"/><rect x="10" y="22" width="28" height="20" rx="5" fill="currentColor" stroke="none"/>', 58)}</span><b>${name}</b><em>Case ${i + 1}</em></div>`, 32.1, 38.0, { x: X, y: 320 + i * 112, w: 900, enter: 'side', delay: i * 0.08 });
  const card = node.firstChild;
  const shackle = node.querySelector('.shackle');
  on((t) => {
    const k = clamp((t - opens) / 0.4);
    card.classList.toggle('open', t >= opens);
    shackle.style.transformOrigin = '33px 22px';
    shackle.style.transform = `translateY(${-5 * out(k)}px) rotate(${28 * out(k)}deg)`;
    card.style.transform = `scale(${1 + 0.06 * Math.sin(clamp((t - opens) / 0.5) * Math.PI)})`;
  });
});
block('<div class="note">A new reason to get up tomorrow.</div>', 35.2, 38.0, { x: X, y: 905 });

// ---------- 5. Talk to fix your street ----------
words('Now talk |to fix |your street.', 'title huge', 38.6, 42.8, { x: 130, y: 200, w: 1040, gap: 0.16 });
block('<div class="note">Pothole, garbage or a dead streetlight: just say it.</div>', 40.6, 42.8, { x: 130, y: 680 });

const talk = (who, from, to, y, html) => block(`<div class="bubble ${who}">${html}</div>`, from, to, { x: X, y, w: 980, enter: 'pop' });
talk('tara', 43.45, 52.1, 120, '<small>Inspector Tara</small>The thief ran with a cart. How is the road ahead?');
const said = talk('you', 47.4, 52.1, 420, '<small>Your answer</small><span class="say"></span>');
const SAY = [['Yahan', 47.45], ['bada', 47.85], ['gaddha', 48.2], ['hai,', 48.6], ['aur', 49.05], ['street', 49.6], ['light', 49.95], ['bhi', 50.25], ['band', 50.45], ['hai!', 50.7]];
SAY.forEach(([w, at]) => {
  const s = el(`<span class="word">${w}</span>`, said.querySelector('.say'));
  said.querySelector('.say').append(' ');
  show(s, at, 52.1);
});
block('<div class="note">“There\'s a big pothole here, and the streetlight is off too.”<br>At the desk, a recorded sample answers. On a walk, it\'s you.</div>', 48.0, 52.1, { x: X, y: 800, w: 960 });
const mic = block(`<div class="bars small">${'<i></i>'.repeat(22)}</div>`, 47.3, 52.1, { x: X, y: 690, w: 500 });
wave(mic, (t) => t < 51);

words('Saaras hears it.', 'title mid', 52.2, 59.4, { x: X, y: 130, gap: 0.12 });
words('Prism spots two problems.', 'title mid', 53.2, 59.4, { x: X, y: 240, gap: 0.12 });
const chip = (file, label, at, to, x, y) => block(`<div class="chip"><img src="../../../app/src/ui/art/${file}" alt=""><b>${label}</b></div>`, at, to, { x, y, w: 520, enter: 'pop' });
chip('clue-pothole.svg', 'Pothole', 54.2, 64.2, X, 420);
chip('clue-streetlight.svg', 'Broken streetlight', 54.7, 64.2, X + 400, 420);
talk('tara', 55.3, 59.4, 640, '<small>Inspector Tara</small>A pothole! The cart must have got stuck here. Look at the wheel marks.');

words('One sentence, |two results!', 'title', 59.7, 64.2, { x: X, y: 160, gap: 0.12 });
block('<div class="result"><b>Tara</b>gets her clue</div>', 60.7, 64.2, { x: X, y: 650, w: 440, enter: 'pop' });
block('<div class="result"><b>Your street</b>gets two reports</div>', 61.8, 64.2, { x: X + 470, y: 650, w: 480, enter: 'pop' });

// ---------- 6. Send it ----------
words('Check it. Send it.', 'title huge', 65.0, 69.7, { x: X, y: 220, times: [65.05, 65.3, 66.3, 66.55] });
block('<div class="body">Sarvam 105B drafts the complaint in Hindi or English. You read it before anyone else does.</div>', 66.4, 69.7, { x: X, y: 640, w: 940 });
words('Then it lights |up the map.', 'title huge', 69.9, 72.2, { x: X, y: 260, gap: 0.08 });
block('<div class="note">Sample data</div>', 64.6, 72.2, { x: X, y: 880 });

// ---------- 7. Your turn ----------
words('Your turn, detective!', 'title', 72.6, 79.3, { x: 110, y: 80, gap: 0.14 });
words('Who stole the bell?', 'title gold', 73.8, 79.3, { x: 110, y: 185, gap: 0.12 });
const SUSPECTS = [['A', 'Raju bhaiya', 'Has a cart'], ['B', 'Bhatia ji', 'Hated the noise'], ['C', 'Ramu Kaka', 'Is missing today']];
SUSPECTS.forEach(([key, name, why], i) => {
  const node = block(`<div class="suspect"><i>${key}</i><b>${name}</b><span>${why}</span></div>`, 74.2 + i * 0.25, 79.3, { x: 110, y: 340 + i * 180, w: 720, enter: 'side' });
  on((t) => (node.firstChild.style.transform = `rotate(${t > 76 && t < 79.3 ? Math.sin(t * 9 + i * 2) * 0.8 : 0}deg)`));
});
const ring = block('<div class="count"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88"/><circle class="run" cx="100" cy="100" r="88" pathLength="1"/></svg><b></b></div>', 76.1, 79.3, { x: 890, y: 420, w: 320, enter: 'pop' });
on((t) => {
  const left = clamp(3 - Math.floor(t - 76.2), 1, 3);
  const k = clamp((t - 76.2) % 1);
  ring.querySelector('b').textContent = left;
  ring.querySelector('b').style.transform = `scale(${lerp(1.35, 0.95, out(k * 2))})`;
  ring.querySelector('.run').style.strokeDashoffset = clamp((t - 76.2) / 3);
});

// ---------- 8. The twist ----------
words('Nobody |stole the bell!', 'title huge', 80.8, 85.0, { x: X, y: 200, times: [80.95, 81.4, 81.9, 82.1] });
block('<div class="body">Ramu Kaka took it to be repaired.</div>', 82.6, 85.0, { x: X, y: 620 });
words("Things don't |break in a day.", 'title huge', 86.9, 90.0, { x: X, y: 200, gap: 0.2 });
block('<div class="body gold-text">We stop looking.</div>', 88.7, 90.0, { x: X, y: 640 });
words('Case closed!', 'title huge', 90.0, 91.9, { x: X, y: 360, gap: 0.12 });
const COLORS = ['#ffc371', '#e0705a', '#5f8f7c', '#f6efe4', '#d9964a'];
const petals = Array.from({ length: 70 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  return { node: el(`<i class="petal" style="background:${COLORS[i % 5]}"></i>`), x: 440 + (r(1) - 0.5) * 300, vx: (r(2) - 0.35) * 1300, vy: -500 - r(3) * 900, spin: (r(4) - 0.5) * 900 };
});
on((t) => {
  const s = t - 90.0;
  petals.forEach(({ node, x, vx, vy, spin }) => {
    node.style.visibility = s > 0 && s < 2.4 ? 'visible' : 'hidden';
    node.style.opacity = clamp((2.4 - s) * 2);
    node.style.transform = `translate(${x + vx * s}px, ${620 + vy * s + 800 * s * s}px) rotate(${spin * s}deg)`;
  });
});

// ---------- 9. Eleven languages ----------
words('Tara speaks 11 languages', 'title', 92.3, 106.8, { x: 90, y: 330, w: 560, gap: 0.14 });
block('<div class="note">Nine are in Beta. Native speakers, tell us what to fix!</div>', 96.0, 106.8, { x: 90, y: 690, w: 540 });
const HELLO = [['Hindi', 'नमस्ते!', 95.65, 98.45], ['Tamil', 'ஹலோ!', 98.55, 101.2], ['Bengali', 'হ্যালো!', 101.3, 104.1], ['Telugu', 'హలో!', 104.2, 106.8]];
const LIST = ['मराठी', 'ગુજરાતી', 'ಕನ್ನಡ', 'മലയാളം', 'ਪੰਜਾਬੀ', 'ଓଡ଼ିଆ'];
LIST.forEach((name, i) => block(`<div class="lang">${name}</div>`, 92.1 + i * 0.55, 95.55, { x: 1290 + (i % 2) * 280, y: 260 + Math.floor(i / 2) * 170, w: 260, enter: 'pop' }));
HELLO.forEach(([lang, word, from, to]) => block(`<div class="hello"><b>${word}</b><small>${lang}</small></div>`, from, to, { x: 1270, y: 350, w: 580, enter: 'pop' }));

// ---------- 10. Looks, then the way in ----------
['Morning', 'Comic', 'Pre-dawn', 'Dusk'].forEach((name, i) => block(`<div class="title huge">${name}</div>`, 107.2 + (i ? i - 0.2 : 0), 108.0 + i, { x: X, y: 430, enter: 'side' }));
block('<div class="kicker">Pick your look</div>', 107.1, 110.9, { x: X, y: 340 });
words('Walk the Plot', 'title brand', 111.3, DURATION + 1, { x: 700, y: 130, w: 1150, times: [111.3, 111.5, 111.7] });
block('<div class="ways"><p>Walk to move the story.</p><p>Talk to fix your street.</p></div>', 112.4, DURATION + 1, { x: 700, y: 330, w: 720 });
block('<div class="qr"><img src="out/qr.svg" alt=""></div>', 113.2, DURATION + 1, { x: 1440, y: 360, w: 360, enter: 'pop' });
block('<div class="url">walktheplot.stubdevs.in</div>', 113.0, DURATION + 1, { x: 700, y: 590, w: 720 });
block('<div class="note">Built on Sarvam: Saaras, Prism, Sarvam 105B and Bulbul<br>Hit the Gym · Sarvam Year-End Hackathon 2026 · Team stubdevs</div>', 113.8, DURATION + 1, { x: 700, y: 800, w: 1100 });
block('<div class="qr-note">Scan and start walking</div>', 113.4, DURATION + 1, { x: 1440, y: 740, w: 360 });

const curtain = document.getElementById('curtain');
on((t) => (curtain.style.opacity = Math.max(1 - t / 0.5, (t - (DURATION - 0.6)) / 0.6, 0)));
window.seek = (t) => draws.forEach((draw) => draw(t));
