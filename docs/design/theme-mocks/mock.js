const q = new URLSearchParams(location.search);
const theme = q.get('theme') ?? 'dusk', screen = q.get('screen') ?? 'walk';
document.body.className = `${theme} ${screen}${theme === 'predawn' ? ' dusk' : ''}`;
const ic = {
  pause: '<rect x="6" y="4" width="4.500" height="16" rx="1.500" fill="currentColor"/><rect x="13.500" y="4" width="4.500" height="16" rx="1.500" fill="currentColor"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  steps: '<ellipse cx="8.500" cy="9.500" rx="2.600" ry="4"/><circle cx="8.500" cy="15.800" r="1.400" fill="currentColor"/><ellipse cx="15.500" cy="7.500" rx="2.600" ry="4"/><circle cx="15.500" cy="13.800" r="1.400" fill="currentColor"/>',
  desk: '<rect x="3" y="4.500" width="18" height="12" rx="2"/><path d="M8.500 20.500h7M12 16.500v4"/>',
  check: '<path d="M5 12.500 9.500 17 19 7.500"/>',
  go: '<path d="M5 12h13M12.500 5.500 19 12l-6.500 6.500"/>',
  lamp: '<path d="M6 21h7M9.500 21V6.500Q9.500 3 13 3h4"/><path d="M14.500 5h6l1.500 6h-9z"/><path d="M17.500 5l-1.500 3 2.500 1-1.500 2"/>',
  bell: '<path d="M6 17Q7 15 7 11Q7 6 12 6Q17 6 17 11Q17 15 18 17Z" fill="currentColor"/><path d="M12 6V3.500M10 20q2 1.500 4 0"/>',
};
const i = (n) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ic[n]}</svg>`;
const lyrics = (a, b, c) => `<p class="near">${a}</p><p class="now">${b}</p><p class="near">${c}</p>`;
const head = screen === 'clue'
  ? `<header><span class="tag good">${i('check')}Clue added</span></header>`
  : `<header><span class="brand">${i('bell')}<span><b>${screen === 'walk' ? 'The Missing Bell' : 'Walk the Plot'}</b><small>${screen === 'walk' ? 'Beat 2 of 7' : 'Case 1, audio walk'}</small></span></span>${screen === 'walk' ? `<span class="tag">${i('steps')}420 steps</span>` : '<span class="lang"><b>English</b><span>हिन्दी</span></span>'}</header>`;
const body = {
  walk: `<section class="say">${tara(theme)}<div><p class="who">Inspector Tara</p>${lyrics('Aaj ki walk aam nahi hai.', 'Community hall ke bahar ki peetal ki ghanti gayab ho gayi hai.', 'Har roz subah wahi bajti thi.')}</div></section>
    <ul class="stats"><li>02:14</li><li>1 clue</li><li>1 draft</li></ul>
    <div class="row"><button class="soft">${i('pause')}Pause</button><button class="stop">${i('close')}End</button></div>
    <p class="foot">Stop anywhere to cross. Tara waits for you.</p>`,
  clue: `<p class="tab">Case notebook</p><section class="find"><span class="badge">${i('lamp')}</span><div><h1>Broken streetlight</h1><p>This moves the case forward.</p></div></section>
    <section class="say">${tara(theme)}<div><p class="who">Inspector Tara</p>${lyrics('Light band.', 'Isiliye kisi ne chehra nahi dekha.', 'Andhera sabse bada bahana hai.')}</div></section>
    <p class="note">${i('check')}<span>Report draft saved. You can check it at the end.</span></p>
    <button class="main">Keep walking${i('go')}</button>`,
  welcome: `<h1>Walk to move the story.</h1><h2>Talk to fix your street.</h2>
    <p class="lead">Inspector Tara guides you through a 10-minute mystery. Tell her what you see on the road to unlock clues and draft street reports.</p>
    <button class="main">${i('steps')}Start walking</button><button class="soft">${i('desk')}Try at your desk</button>
    <p class="foot">Use one earbud and watch traffic first.</p>`,
}[screen];
document.getElementById('app').innerHTML = `${scene(theme, screen)}${head}<main>${body}</main>`;
