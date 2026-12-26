// One lane in simple perspective, drawn in five hands. World units: X across, v up from eye level, z away.
const VPX = 180;
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((x, i) => Math.round(x + (hex(b)[i] - x) * t).toString(16).padStart(2, '0')).join('');
const f1 = (n) => n.toFixed(1);
const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647));

const T = {
  dusk: {
    sky: ['#2f2558', '#7a4474', '#e07a5f', '#ffc98a'], haze: '#d98a6a', road: '#5a3c5c', road2: '#6b4866', kerb: '#8a5a6c', line: '#4a3050',
    walls: ['#5b3a66', '#7a4a63', '#4a3560', '#8a5560', '#5f4270', '#744860'], lit: '#ffcf7d', unlit: '#3a2850', trim: '#a56a72',
    awn: [['#c4553f', '#f0c08c'], ['#4d6a6a', '#e8c79a'], ['#8d3f5e', '#f0b98a']], pole: '#241a3a', glow: '#ffc46b', cloth: ['#c4553f', '#3f6a70', '#d9954f', '#7d4a86'], skin: '#8a5444', hair: '#1f1630', leaf: '#33405a', litShare: 0.62,
  },
  predawn: {
    sky: ['#060a18', '#0d1a33', '#1d3a52', '#7c6a78'], haze: '#23394e', road: '#111a2b', road2: '#162136', kerb: '#1d2b42', line: '#0b1322',
    walls: ['#152038', '#1a2740', '#121b31', '#1e2c46', '#162239', '#1b2a42'], lit: '#e0a868', unlit: '#0b1223', trim: '#2a3c58',
    awn: [['#2b2f4a', '#3d4a66'], ['#1f3a48', '#36536a'], ['#33294a', '#454466']], pole: '#050914', glow: '#f0b56e', cloth: ['#2a3a58', '#33475f', '#3b3a5c', '#26384f'], skin: '#4a3d48', hair: '#060a14', leaf: '#14263a', litShare: 0.12,
  },
  anime: {
    sky: ['#2f8fe0', '#63b7f2', '#aee0fa', '#eefaff'], haze: '#d8f0fb', road: '#c9c4bd', road2: '#d6d1c8', kerb: '#ebe5da', line: '#aca69f', ink: '#5a4a55', inkW: 1.1,
    walls: ['#fff3dc', '#f7d9c4', '#e4eef0', '#ffe9a8', '#f3cfc4', '#dcebd8'], lit: '#8fc9e8', unlit: '#7db4d6', trim: '#c98f6a',
    awn: [['#ef6f6c', '#ffffff'], ['#3fa796', '#ffffff'], ['#f2a93b', '#fff6e0']], pole: '#6e7f8c', glow: '#fff2b0', cloth: ['#ef6f6c', '#3f8fd0', '#f2b632', '#4fae7b'], skin: '#d99a72', hair: '#3d2b33', leaf: '#4fae5b', litShare: 1,
  },
  comic: {
    sky: ['#f6c445', '#f6c445', '#f9d877', '#fbe9b0'], haze: '#f3dfae', road: '#f3e6c8', road2: '#f3e6c8', kerb: '#e6cf9c', line: '#17130f', ink: '#17130f', inkW: 2.4,
    walls: ['#d23b2c', '#1f7f7c', '#f0e0b8', '#e9a12e', '#1f7f7c', '#d23b2c'], lit: '#fff3cf', unlit: '#17130f', trim: '#f0e0b8',
    awn: [['#17130f', '#fff3cf'], ['#d23b2c', '#fff3cf'], ['#1f7f7c', '#fff3cf']], pole: '#17130f', glow: '#fff3cf', cloth: ['#d23b2c', '#1f7f7c', '#17130f', '#e9a12e'], skin: '#c98552', hair: '#17130f', leaf: '#1f7f7c', litShare: 0.45,
  },
  truck: {
    sky: ['#cfe6ef', '#e9f0e6', '#fbe9cf', '#ffd9a8'], haze: '#fbe6cc', road: '#ead9c5', road2: '#f3e7d8', kerb: '#f7cdb0', line: '#c9ad88',
    walls: ['#f7b8c4', '#ffd36b', '#8fd0c4', '#f4a259', '#b8a4e3', '#ff9f9f'], lit: '#fff4d6', unlit: '#6b2a5b', trim: '#d6246e',
    awn: [['#d6246e', '#ffd02e'], ['#0f8f5f', '#fff4d6'], ['#1b57b8', '#ffd02e']], pole: '#3b2f4a', glow: '#ffe08a', cloth: ['#d6246e', '#0f8f5f', '#1b57b8', '#f28a1c'], skin: '#a9693f', hair: '#2b2138', leaf: '#0f8f5f', litShare: 0.6,
  },
};

function scene(name, screen) {
  const p = T[name];
  const VP = screen === 'clue' ? 178 : 238;
  const G = 150;
  const r = rnd(41);
  let out = '';
  const P = (X, v, z) => [VPX + X / z, VP - v / z];
  const ink = (z = 1, k = 1) => (p.ink ? ` stroke="${p.ink}" stroke-width="${f1(Math.max(0.5, (p.inkW * k) / Math.sqrt(z)))}" stroke-linejoin="round"` : '');
  const pts = (a) => a.map(([x, y]) => `${f1(x)},${f1(y)}`).join(' ');
  const poly = (a, fill, x = '') => { out += `<polygon points="${pts(a)}" fill="${fill}"${x}/>`; };
  const fog = (c, z) => mix(c, p.haze, name === 'comic' ? 0 : Math.min(0.72, Math.max(0, (z - 1) * 0.12)));
  const put = (s) => { out += s; };

  // ---- sky
  const id = `s-${name}`;
  put(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${p.sky.map((c, i) => `<stop offset="${[0, 0.42, 0.78, 1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>
  <radialGradient id="g-${name}"><stop offset="0" stop-color="${p.glow}" stop-opacity=".95"/><stop offset=".22" stop-color="${p.glow}" stop-opacity=".45"/><stop offset="1" stop-color="${p.glow}" stop-opacity="0"/></radialGradient>
  <pattern id="dots" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><circle cx="3" cy="3" r="1.45" fill="#17130f"/></pattern>
  <pattern id="dotsR" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(20)"><circle cx="3.5" cy="3.5" r="1.9" fill="#e2602f"/></pattern></defs>`);
  put(`<rect width="360" height="${VP + 6}" fill="url(#${id})"/>`);
  if (name === 'dusk') {
    put(`<circle cx="236" cy="${VP - 132}" r="17" fill="#ffe3b3"/><circle cx="229" cy="${VP - 137}" r="16" fill="#8a4c72"/>`);
    for (const [x, y, w] of [[120, 92, 120], [210, 66, 150], [150, 40, 90]]) put(`<path d="M${x - w / 2} ${VP - y}q${w / 4}-9 ${w / 2}-3t${w / 2} 2q-${w / 3} 9-${w / 2} 5t-${w / 2}-4z" fill="#ffb98a" opacity=".5"/>`);
    for (let i = 0; i < 16; i++) put(`<circle cx="${f1(110 + r() * 150)}" cy="${f1(r() * 70)}" r="${f1(0.6 + r() * 0.8)}" fill="#ffe9cf" opacity=".8"/>`);
  }
  if (name === 'predawn') {
    for (let i = 0; i < 60; i++) put(`<circle cx="${f1(60 + r() * 250)}" cy="${f1(r() * (VP - 90))}" r="${f1(0.4 + r() * 1)}" fill="#cfe0f5" opacity="${f1(0.3 + r() * 0.6)}"/>`);
    put(`<circle cx="226" cy="${VP - 118}" r="3" fill="#fff"/><circle cx="226" cy="${VP - 118}" r="12" fill="url(#g-${name})" opacity=".6"/>`);
  }
  if (name === 'anime') {
    const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-70 24C-84 22-86 4-68 2C-70-18-44-26-34-12C-30-40 8-46 18-20C32-32 56-20 50 0C70-2 76 20 60 24Z" fill="#fff"/><path d="M-70 24C-60 12-40 20-30 12C-14 20 4 6 18 14C32 6 46 16 60 24Z" fill="#cfe6f7"/></g>`;
    put(cloud(214, VP - 74, 1.15) + cloud(120, VP - 142, 0.72) + cloud(178, VP - 26, 0.6));
    put(`<path d="M118 ${VP - 180}l10-3 9 4-10 0zM140 ${VP - 172}l8-3 8 3-8 1z" fill="#fff"/>`);
  }
  if (name === 'comic') {
    for (let i = 0; i < 24; i += 2) { const a = (i / 24) * 2 * Math.PI, b = ((i + 1) / 24) * 2 * Math.PI; put(`<path d="M180 ${VP}L${f1(180 + 520 * Math.cos(a))} ${f1(VP + 520 * Math.sin(a))}L${f1(180 + 520 * Math.cos(b))} ${f1(VP + 520 * Math.sin(b))}Z" fill="#ef9f2a"/>`); }
    put(`<rect width="360" height="${VP}" fill="url(#dotsR)" opacity=".34"/><circle cx="196" cy="${VP - 78}" r="36" fill="#d23b2c"${ink(1)}/>`);
  }
  if (name === 'truck') {
    put(`<circle cx="180" cy="${VP - 46}" r="40" fill="#ffd02e"/><circle cx="180" cy="${VP - 46}" r="30" fill="#ffb01f"/>`);
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI; put(`<path d="M${f1(180 + 46 * Math.cos(a - 0.06))} ${f1(VP - 46 + 46 * Math.sin(a - 0.06))}L${f1(180 + (i % 2 ? 58 : 68) * Math.cos(a))} ${f1(VP - 46 + (i % 2 ? 58 : 68) * Math.sin(a))}L${f1(180 + 46 * Math.cos(a + 0.06))} ${f1(VP - 46 + 46 * Math.sin(a + 0.06))}Z" fill="${i % 2 ? '#d6246e' : '#f28a1c'}"/>`); }
  }
  // ---- far skyline: dome, minar, water tank
  const far = name === 'comic' ? '#17130f' : mix(p.walls[0], p.haze, 0.62);
  put(`<path d="M120 ${VP + 4}V${VP - 26}h14v-10h10v8h12v-14q12-22 24 0v12h9v-34h5v34h10v-12h16v14h12v28z" fill="${far}"/>`);

  // ---- ground
  poly([P(-900, -G, 0.22), P(900, -G, 0.22), P(190, -G, 9), P(-190, -G, 9)], p.road);
  for (const s of [-1, 1]) poly([P(s * 190, -G, 9), P(s * 190, -G, 0.22), P(s * 118, -G, 0.22), P(s * 118, -G, 9)], p.kerb, ink(1, 0.7));
  const zs = [0.24, 0.3, 0.38, 0.48, 0.6, 0.76, 0.96, 1.2, 1.5, 1.9, 2.4, 3.1, 4, 5.4];
  zs.forEach((z, i) => {
    const z2 = zs[i + 1] ?? 8;
    if (name !== 'comic' && name !== 'anime') for (let k = 0; k < 4; k++) if ((k + i) % 2) poly([P(-118 + k * 59, -G, z), P(-59 + k * 59, -G, z), P(-59 + k * 59, -G, z2), P(-118 + k * 59, -G, z2)], fog(p.road2, z2));
    const [a, b] = [P(-190, -G, z), P(190, -G, z)];
    if (name !== 'anime') put(`<path d="M${f1(a[0])} ${f1(a[1])}H${f1(b[0])}" stroke="${p.line}" stroke-width="${f1(Math.min(2, 0.9 / Math.sqrt(z)))}" opacity="${name === 'comic' ? 0.5 : 0.7}"/>`);
  });
  if (name === 'anime') {
    // shade of the houses falls across the road
    poly([P(-190, -G, 0.22), P(-20, -G, 0.22), P(-50, -G, 1), P(-20, -G, 1.4), P(-60, -G, 2.2), P(-30, -G, 3.4), P(-190, -G, 9)], '#8f9bb8', ' opacity=".5"');
    for (const z of [0.3, 0.46, 0.7, 1.1, 1.8, 3]) poly([P(4, -G, z), P(14, -G, z), P(14, -G, z * 1.25), P(4, -G, z * 1.25)], '#fff');
  }
  if (name === 'dusk' || name === 'predawn') {
    // wet stones hold the lamp light
    for (const [X, z] of [[128, 0.92], [-128, 1.45], [128, 2.3]]) { const [x, y] = P(X * 0.8, -G, z); if (screen === 'clue' && z < 1) continue; put(`<ellipse cx="${f1(x)}" cy="${f1(y + 20 / z)}" rx="${f1(58 / z)}" ry="${f1(34 / z)}" fill="url(#g-${name})" opacity="${name === 'dusk' ? 0.5 : 0.32}"/>`); }
  }

  // ---- houses, far to near
  const B = [[5, 8, 190], [3.6, 5, 235], [2.55, 3.6, 200], [1.75, 2.55, 260], [1.12, 1.75, 215], [0.5, 1.12, 285]];
  const wallQuad = (s, z0, z1, v0, v1) => [P(s * 190, v0, z0), P(s * 190, v1, z0), P(s * 190, v1, z1), P(s * 190, v0, z1)];
  const arch = (s, z0, z1, v0, v1) => { const a = [P(s * 190, v0, z0)]; const m = (z0 + z1) / 2, hw = (z1 - z0) / 2, spring = v1 - (v1 - v0) * 0.38; for (let i = 0; i <= 10; i++) { const th = Math.PI * (i / 10); a.push(P(s * 190, spring + (v1 - spring) * Math.pow(Math.sin(th), 0.8), m - hw * Math.cos(th))); } a.push(P(s * 190, v0, z1)); return a; };
  B.forEach(([z0, z1, h0], i) => {
    for (const s of [-1, 1]) {
      const h = h0 + (s > 0 ? -28 : 0) + (i % 2 ? 12 * s : 0);
      const wall = fog(p.walls[(i + (s > 0 ? 3 : 0)) % 6], z0);
      const shade = name === 'anime' ? (s < 0 ? mix(wall, '#7f93bf', 0.38) : wall) : name === 'dusk' ? mix(wall, '#1c1434', s < 0 ? 0.18 : 0.02) : wall;
      poly(wallQuad(s, z0, z1, -G, h), shade, ink(z0));
      if (name === 'comic' && s < 0) poly(wallQuad(s, z0, z1, -G, h), 'url(#dots)', ' opacity=".5"');
      const trim = fog(p.trim, z0);
      poly([P(s * 190, h, z0), P(s * 190, h + 12, z0), P(s * 190, h + 12, z1), P(s * 190, h, z1)], trim, ink(z0));
      poly(wallQuad(s, z0, z1, 34, 42), trim, ink(z0, 0.6));
      const n = i > 3 ? 3 : 2, w = (z1 - z0) / n;
      for (let c = 0; c < n; c++) for (const [a, b] of [[62, 122], [142, 194]]) {
        if (b > h - 14) continue;
        const za = z0 + w * (c + 0.24), zb = z0 + w * (c + 0.76);
        const lit = r() < p.litShare;
        poly(arch(s, za - w * 0.06, zb + w * 0.06, a - 5, b + 6), trim, ink(z0, 0.5));
        poly(arch(s, za, zb, a, b), lit ? fog(p.lit, z0) : fog(p.unlit, z0), ink(z0, 0.6));
        if (name === 'anime') poly([P(s * 190, a + 8, za), P(s * 190, a + 34, za), P(s * 190, a + 14, zb), P(s * 190, a, zb), P(s * 190, a, (za + zb) / 2)], '#d8f1fb', ' opacity=".8"');
        else { const [x, y] = P(s * 190, a, (za + zb) / 2), [, y2] = P(s * 190, b, (za + zb) / 2); put(`<path d="M${f1(x)} ${f1(y)}V${f1(y2)}" stroke="${trim}" stroke-width="${f1(1.6 / z0)}"/>`); }
      }
      // shop front and awning
      const sa = z0 + (z1 - z0) * 0.16, sb = z0 + (z1 - z0) * 0.84;
      poly(wallQuad(s, sa, sb, -G, -26), fog(name === 'predawn' ? '#0a1120' : r() < 0.7 ? p.lit : p.unlit, z0), ink(z0, 0.8));
      for (let k = 0; k < 3; k++) if (name !== 'predawn') { const zz = sa + (sb - sa) * (0.2 + k * 0.3); poly(wallQuad(s, zz, zz + (sb - sa) * 0.16, -G + 6, -G + 52 + k * 9), fog(p.cloth[(k + i) % 4], z0), ink(z0, 0.6)); }
      const [c1, c2] = p.awn[(i + (s > 0 ? 1 : 0)) % 3];
      for (let k = 0; k < 6; k++) { const za = sa + ((sb - sa) * k) / 6, zb = sa + ((sb - sa) * (k + 1)) / 6; poly([P(s * 190, -8, za), P(s * 190, -8, zb), P(s * 146, -34, zb), P(s * 146, -46, (za + zb) / 2), P(s * 146, -34, za)], fog(k % 2 ? c2 : c1, z0), ink(z0, 0.6)); }
      if (name === 'truck') for (let k = 0; k < 7; k++) { const zz = z0 + ((z1 - z0) * (k + 0.5)) / 7; const [x, y] = P(s * 190, 38, zz); put(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(4 / zz)}" fill="${['#ffd02e', '#d6246e', '#0f8f5f'][k % 3]}"/>`); }
    }
  });

  // ---- strings across the lane
  const flags = (z, v, cols) => { const a = P(-190, v, z), b = P(190, v, z), m = 34 / z; put(`<path d="M${f1(a[0])} ${f1(a[1])}Q180 ${f1(a[1] + m * 2)} ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="${p.ink ?? p.pole}" stroke-width="1"/>`); const n = 13; for (let i = 1; i < n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + 4 * m * t * (1 - t), w = 8 / Math.sqrt(z); put(`<path d="M${f1(x - w)} ${f1(y)}h${f1(w * 2)}l${f1(-w)} ${f1(w * 1.9)}z" fill="${cols[i % cols.length]}"${ink(z, 0.6)}/>`); } };
  if (name === 'dusk' || name === 'predawn') { for (const [z, v] of [[2.3, 170], [1.35, 165]]) { const a = P(-190, v, z), b = P(190, v, z), m = 40 / z; put(`<path d="M${f1(a[0])} ${f1(a[1])}Q180 ${f1(a[1] + m * 2)} ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="${p.pole}" stroke-width="1"/>`); for (let i = 1; i < 14; i++) { const t = i / 14, x = a[0] + (b[0] - a[0]) * t, y = a[1] + 4 * m * t * (1 - t) + 3; const on = name === 'dusk' || i % 4 === 0; if (on) put(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(9 / z)}" fill="url(#g-${name})"/>`); put(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(3 / z)}" fill="${on ? '#fff0c8' : '#33435e'}"/>`); } } }
  else if (name === 'anime') { for (const [z, v, k] of [[1.2, 210, 20], [1.2, 196, 26], [1.9, 220, 18]]) { const a = P(-190, v, z), b = P(190, v + 14, z); put(`<path d="M${f1(a[0])} ${f1(a[1])}Q180 ${f1(a[1] + k * 1.6)} ${f1(b[0])} ${f1(b[1])}" fill="none" stroke="#4a4453" stroke-width="1.1"/>`); } const c = ['#fff', '#ffd6d2', '#bfe3f5', '#fff', '#ffe39a']; c.forEach((q, i) => put(`<path d="M${134 + i * 19} ${VP - 118 + (i % 2)}h14l1 ${16 + (i % 3) * 4}q-8 3-16 0z" fill="${q}" stroke="#5a4a55" stroke-width=".9"/>`)); put(`<path d="M112 ${VP - 122}Q180 ${VP - 113} 250 ${VP - 122}" stroke="#5a4a55" fill="none"/>`); }
  else { flags(2.4, 170, p.cloth); flags(1.4, 172, name === 'truck' ? ['#d6246e', '#ffd02e', '#0f8f5f', '#1b57b8'] : ['#d23b2c', '#fff3cf', '#1f7f7c']); }

  // ---- people and things
  const person = (X, z, top, legs, o = {}) => { const [x, y] = P(X, -G, z), k = (o.k ?? 1) / z; put(`<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(k * 100) / 100})"${ink(1, 0.9)}><ellipse cx="0" cy="1" rx="22" ry="5" fill="#000" opacity=".22" stroke="none"/><path d="M-11 0L-8-48H8L13 0H4L0-32-4 0Z" fill="${legs}"/><path d="M-15-48Q-19-92 0-96Q19-92 15-48Q0-42-15-48Z" fill="${top}"/><path d="M-14-86Q-26-68-${o.wave ? '30-96' : '18-46'}" fill="none" stroke="${p.ink ? top : top}" stroke-width="8" stroke-linecap="round"/><rect x="-4" y="-103" width="8" height="10" fill="${p.skin}"/><circle cx="0" cy="-112" r="12" fill="${p.skin}"/><path d="M-13-110Q-15-127 0-126Q15-127 13-110Q8-119-3-118Q-11-117-13-110Z" fill="${p.hair}"/>${o.x ?? ''}</g>`); };
  const lamp = (X, z, on) => { const [x, y] = P(X, -G, z), k = 1 / z; put(`<g transform="translate(${f1(x)} ${f1(y)}) scale(${f1(k * 100) / 100})">${on && name !== 'comic' ? `<circle cx="0" cy="-232" r="${name === 'anime' || name === 'truck' ? 36 : 78}" fill="url(#g-${name})"/>` : ''}<g${ink(1, 0.9)}><path d="M-13 0L-9-20H9L13 0ZM-4-20L-3-206H3L4-20Z" fill="${p.pole}"/><path d="M-14-210H14L20-250H-20Z" fill="${on ? (name === 'predawn' ? '#ffd9a0' : '#fff0c0') : name === 'comic' ? '#8c8371' : '#3b3547'}"/><path d="M-24-250H24L0-274Z M-16-205h32v-6h-32z" fill="${p.pole}"/></g>${on ? '' : `<path d="M3-248l-7 14 9 5-8 16" fill="none" stroke="${name === 'comic' ? '#17130f' : '#ffd9cf'}" stroke-width="2.4"/>`}</g>`); };
  lamp(128, 2.3, true);
  lamp(-128, 1.45, true);
  if (name !== 'predawn') { person(-70, 3.2, p.cloth[1], p.cloth[2]); person(58, 2.6, p.cloth[0], p.cloth[3]); person(84, 2.5, p.cloth[2], p.cloth[1], { k: 0.7 }); }
  person(name === 'predawn' ? -40 : -96, name === 'predawn' ? 2.4 : 1.9, p.cloth[3], p.cloth[0]);

  if (name === 'truck') {
    // the back of a painted truck fills the left kerb
    const [x, y] = P(-96, -G, 1.06);
    put(`<g transform="translate(${f1(x)} ${f1(y)})"><ellipse cx="0" cy="2" rx="66" ry="8" fill="#000" opacity=".2"/><rect x="-50" y="-22" width="20" height="24" rx="4" fill="#2b2138"/><rect x="30" y="-22" width="20" height="24" rx="4" fill="#2b2138"/><rect x="-60" y="-176" width="120" height="158" rx="5" fill="#f28a1c"/><rect x="-54" y="-170" width="108" height="92" fill="#1b57b8"/><path d="M-54-124Q0-196 54-124V-78H-54Z" fill="#ffd02e"/><path d="M-46-118Q0-178 46-118V-82H-46Z" fill="#0f8f5f"/>
    <g transform="translate(0 -84)"><path d="M0 0C-10-14-34-16-36-34C-24-34-12-26 0-10C12-26 24-34 36-34C34-16 10-14 0 0Z" fill="#1b57b8"/>${[-28, -14, 0, 14, 28].map((q) => `<circle cx="${q}" cy="${-30 - (28 - Math.abs(q)) * 0.35}" r="5.5" fill="#ffd02e"/><circle cx="${q}" cy="${-30 - (28 - Math.abs(q)) * 0.35}" r="2.6" fill="#d6246e"/>`).join('')}<path d="M-4 0Q-8-20 0-26Q8-20 4 0Z" fill="#fff4d6"/></g>
    <rect x="-54" y="-74" width="108" height="30" fill="#d6246e"/><text x="0" y="-53" text-anchor="middle" font-family="Lilita One" font-size="15" fill="#fff4d6" stroke="#6b1440" stroke-width="2.5" paint-order="stroke">DHEERE CHALO</text>
    <rect x="-54" y="-41" width="108" height="19" fill="#fff4d6"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((q) => `<path d="M${-54 + q * 12}-22l6-19 6 19z" fill="${['#0f8f5f', '#d6246e', '#1b57b8'][q % 3]}"/>`).join('')}${[-48, -32, -16, 0, 16, 32, 48].map((q) => `<path d="M${q}-18v10" stroke="#3b2f4a"/><path d="M${q - 4}-8h8l-4 9z" fill="#ffd02e"/>`).join('')}<circle cx="-46" cy="-162" r="4" fill="#d6246e"/><circle cx="46" cy="-162" r="4" fill="#d6246e"/></g>`);
  } else if (name === 'anime') {
    // a parked cycle and potted plants
    const [x, y] = P(-134, -G, 1.05);
    put(`<g transform="translate(${f1(x + 26)} ${f1(y)})" fill="none" stroke="#3f8fd0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><g stroke="#4a4453" stroke-width="2.6"><circle cx="-30" cy="-21" r="20"/><circle cx="32" cy="-21" r="20"/></g><path d="M-30-21L-14-54H20L2-21H-30M-14-54L2-21M20-54L32-21M20-54L17-66H28"/><path d="M-22-58h15" stroke="#4a4453" stroke-width="5"/><path d="M22-64h22v16H26z" fill="#e2b27c" stroke="#8a5f3c" stroke-width="1.4"/></g>`);
    for (const [q, c] of [[-10, '#ef6f6c'], [14, '#ffd24a']]) put(`<g transform="translate(${f1(x - 26 + q)} ${f1(y - 16)})"><path d="M-8 0h16l-3 15h-10z" fill="#c9764a" stroke="#5a4a55"/><path d="M0 0C-14-8-10-24 0-28C10-24 14-8 0 0" fill="#4fae5b" stroke="#5a4a55"/><circle cx="-4" cy="-18" r="3.6" fill="${c}"/><circle cx="5" cy="-14" r="3.6" fill="${c}"/></g>`);
  } else {
    // the fruit cart
    const [x, y] = P(-122, -G, 1.08);
    const cc = name === 'comic' ? ['#e9a12e', '#d23b2c'] : name === 'dusk' ? ['#9a4a52', '#e8a45c'] : ['#1f2c46', '#35455f'];
    if (name !== 'predawn') person(-150, 1.16, name === 'comic' ? '#fff3cf' : '#d8a07a', p.cloth[1], { wave: 1 });
    put(`<g transform="translate(${f1(x + 14)} ${f1(y)})"${ink(1)}><ellipse cx="0" cy="2" rx="54" ry="6" fill="#000" opacity=".25" stroke="none"/><path d="M-46-52h96l-5 18h-86z" fill="${cc[0]}"/><path d="M-46-52h96v-5h-96z" fill="${cc[1]}"/>${[-34, -22, -10, 2, 14, 26, 38].map((q, i) => `<circle cx="${q}" cy="-63" r="7" fill="${name === 'predawn' ? '#2a3a55' : i > 3 ? (name === 'comic' ? '#1f7f7c' : '#7d8f5a') : cc[1]}"/>`).join('')}${[-28, -16, -4].map((q) => `<circle cx="${q}" cy="-74" r="7" fill="${name === 'predawn' ? '#33455f' : cc[1]}"/>`).join('')}<g fill="none" stroke="${p.pole}" stroke-width="3.4"><circle cx="-26" cy="-17" r="16"/><circle cx="30" cy="-17" r="16"/><path d="M-26-33v32M-42-17h32M30-33v32M14-17h32" stroke-width="1.6"/></g></g>`);
  }
  if (name === 'dusk' || name === 'predawn') { const [x, y] = P(150, 42, 1.5); put(`<g transform="translate(${f1(x - 4)} ${f1(y)})" fill="#130d22"><path d="M-12 0C-14-14-4-18 2-16L4-24 8-20 13-24 14-14C16-8 12-4 12 0ZM-12-1q-9 2-8 12" stroke="#130d22" stroke-width="2.5"/><circle cx="7" cy="-15.500" r="1.2" fill="#ffd67d"/><circle cx="11.500" cy="-15.500" r="1.2" fill="#ffd67d"/></g>`); }

  // ---- near lamp: out, on the clue screen
  const out1 = screen === 'clue', nearX = out1 ? 96 : 122;
  if (out1) { const [x, y] = P(nearX, -G, 0.92); const c = { dusk: '#ff8a6b', predawn: '#e0785f', anime: '#ef6f6c', comic: '#d23b2c', truck: '#d6246e' }[name]; put(`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="56" ry="14" fill="none" stroke="${c}" stroke-width="2.4" stroke-dasharray="7 5"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="34" ry="8" fill="${c}" opacity=".3"/>`); }
  lamp(nearX, 0.92, !out1);
  if (name === 'comic' && screen === 'walk') put(`<g font-family="Bangers" font-size="30" fill="#d23b2c" stroke="#17130f" stroke-width="5" paint-order="stroke" stroke-linejoin="round"><text transform="translate(150 ${VP + 112}) rotate(-9)">TAK</text><text transform="translate(196 ${VP + 142}) rotate(7)">TAK</text></g>`);
  if (name === 'comic' && out1) put(`<g transform="translate(${VPX + nearX / 0.92} ${VP + 150 / 0.92 - 262})"><path d="M0-46L9-20 34-32 22-8 46 0 22 9 32 34 8 22 0 46-9 22-34 32-22 9-46 0-22-8-34-32-9-20Z" fill="none" stroke="#17130f" stroke-width="3"/></g>`);
  if (name === 'anime') for (let i = 0; i < 9; i++) put(`<path transform="translate(${f1(r() * 360)} ${f1(90 + r() * 330)}) rotate(${f1(r() * 180)})" d="M0 0q5-5 10 0q-5 5-10 0" fill="${i % 3 ? '#7cc36a' : '#ffb3a8'}"/>`);
  if (name === 'dusk') for (let i = 0; i < 12; i++) { const x = r() * 360, y = VP + r() * 160; put(`<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="url(#g-dusk)"/><circle cx="${f1(x)}" cy="${f1(y)}" r="1.2" fill="#fff3c9"/>`); }
  if (name === 'predawn') put(`<defs><linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f8fa8" stop-opacity="0"/><stop offset=".5" stop-color="#6f8fa8" stop-opacity=".3"/><stop offset="1" stop-color="#6f8fa8" stop-opacity="0"/></linearGradient></defs><rect y="${VP - 14}" width="360" height="86" fill="url(#mist)"/>`);

  // ---- frame
  if (name === 'dusk' || name === 'predawn') { const c = name === 'dusk' ? '#1d1533' : '#04070f'; put(`<path d="M0 0H360V430H346V180Q344 96 300 62Q272 40 244 40Q214 38 180 8Q146 38 116 40Q88 40 60 62Q16 96 14 180V430H0Z" fill="${c}"/><path d="M14 430V180Q16 96 60 62Q88 40 116 40Q146 38 180 8Q214 38 244 40Q272 40 300 62Q344 96 346 180V430" fill="none" stroke="${name === 'dusk' ? '#b06a5a' : '#2c4460'}" stroke-width="1.6"/>`); }
  if (name === 'comic') put(`<path d="M0 0H360V780H0Z M8 8V772H352V8Z" fill="#17130f" fill-rule="evenodd"/>`);
  if (name === 'truck') {
    let b = ''; const cols = ['#d6246e', '#0f8f5f', '#1b57b8'];
    for (let i = 0; i < 21; i++) for (const s of [0, 1]) { const y = 34 + i * 38; b += `<g transform="translate(${s ? 351 : 9} ${y})"><path d="M0-15L8 0 0 15-8 0Z" fill="${cols[i % 3]}"/><circle r="3.6" fill="#ffd02e"/></g>`; }
    put(`<rect width="18" height="780" fill="#fff4d6"/><rect x="342" width="18" height="780" fill="#fff4d6"/><path d="M18 0V780M342 0V780" stroke="#d6246e" stroke-width="2.4"/>${b}<rect width="360" height="20" fill="#d6246e"/>`);
    for (let i = 0; i < 16; i++) put(`<path d="M${i * 24} 20a12 12 0 0 0 24 0z" fill="${['#ffd02e', '#0f8f5f', '#1b57b8', '#f28a1c'][i % 4]}"/><circle cx="${i * 24 + 12}" cy="10" r="4.500" fill="#ffd02e"/>`);
  }
  return `<svg class="scene" viewBox="0 0 360 780" width="360" height="780" aria-hidden="true">${out}</svg>`;
}

/** Inspector Tara, drawn for each theme: cap, short hair, scarf, trench coat, lens. */
function tara(name) {
  const c = {
    dusk: ['#a5674e', '#2a1c3c', '#6d4a7e', '#e0795a', '#b98a63', ''],
    predawn: ['#7a5550', '#080d1a', '#2f4668', '#4f7f94', '#3a4a63', ''],
    anime: ['#e3a67e', '#46303a', '#3f8fd0', '#ef6f6c', '#efd3a4', '#5a4a55'],
    comic: ['#c98552', '#17130f', '#1f7f7c', '#d23b2c', '#e9a12e', '#17130f'],
    truck: ['#a9693f', '#2b2138', '#1b57b8', '#d6246e', '#ffd02e', ''],
  }[name];
  const [skin, hair, cap, scarf, coat, line] = c;
  const s = line ? ` stroke="${line}" stroke-width="${name === 'comic' ? 2.6 : 1.3}" stroke-linejoin="round" stroke-linecap="round"` : '';
  const dark = mix(skin, '#2a1530', 0.32);
  const face = name === 'anime'
    ? `<g fill="#3a2630"><ellipse cx="41" cy="50" rx="4" ry="6"/><ellipse cx="60" cy="50" rx="4" ry="6"/></g><g fill="#fff"><circle cx="42.500" cy="47.500" r="1.700"/><circle cx="61.500" cy="47.500" r="1.700"/></g><path d="M36 41q5-4 10-1M55 40q5-3 10 1" fill="none" stroke="#46303a" stroke-width="1.8" stroke-linecap="round"/><path d="M47 61q4 4 8 0" fill="none" stroke="#a5543f" stroke-width="1.8" stroke-linecap="round"/><g fill="#f08a78" opacity=".55"><ellipse cx="35" cy="58" rx="4" ry="2.400"/><ellipse cx="66" cy="58" rx="4" ry="2.400"/></g>`
    : `<path d="M50 34H70V58Q66 70 51 72Z" fill="${name === 'comic' ? 'url(#dots)' : dark}" opacity="${name === 'comic' ? 0.75 : 0.55}"/><path d="M36 45q5-4 10-1M55 44q5-3 10 1" fill="none" stroke="${hair}" stroke-width="2.4" stroke-linecap="round"/><g fill="${hair}"><ellipse cx="41.500" cy="51" rx="2.600" ry="3.200"/><ellipse cx="60" cy="51" rx="2.600" ry="3.200"/></g><path d="M50 52l-2 7h4" fill="none" stroke="${dark}" stroke-width="1.6"/><path d="M45 64q6 3 11-1" fill="none" stroke="${name === 'comic' ? '#17130f' : '#7d2f35'}" stroke-width="2.2" stroke-linecap="round"/>`;
  return `<svg class="tara" viewBox="0 0 100 112" aria-hidden="true"><path d="M8 112Q8 84 34 78L66 78Q92 84 92 112Z" fill="${coat}"${s}/><path d="M34 78L50 104 66 78 72 88 56 112H44L28 88Z" fill="${mix(coat, '#2a1530', 0.22)}"${s}/><path d="M27 42Q24 70 34 74H67Q77 70 74 42Z" fill="${hair}"${s}/><rect x="43" y="66" width="15" height="16" fill="${dark}"/><path d="M31 40Q30 72 51 73Q71 72 70 40Q50 28 31 40Z" fill="${skin}"${s}/>${face}<path d="M27 48Q26 28 50 28Q75 28 74 48Q66 38 50 38Q36 38 27 48Z" fill="${hair}"/><path d="M25 34Q26 14 50 13Q75 14 76 34Q50 24 25 34Z" fill="${cap}"${s}/><path d="M22 36Q48 22 79 35Q80 40 74 40Q50 30 26 40Q20 40 22 36Z" fill="${mix(cap, '#0a0616', 0.3)}"${s}/><circle cx="50" cy="20" r="3.4" fill="${coat}"/><path d="M32 76Q50 90 69 76L72 85Q50 99 29 85Z" fill="${scarf}"${s}/><path d="M60 87L71 110H59L52 91Z" fill="${mix(scarf, '#2a0a20', 0.2)}"${s}/><g transform="translate(82 78)"><path d="M5 9L14 27" stroke="${line || mix(coat, '#2a1530', 0.6)}" stroke-width="5" stroke-linecap="round"/><circle r="11" fill="#dff1f7" fill-opacity=".55" stroke="${line || '#d99a4a'}" stroke-width="3"/><path d="M-5-3q3-5 7-4" stroke="#fff" stroke-width="2" fill="none"/></g></svg>`;
}
