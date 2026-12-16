// Our own drawings of well-known meme set-ups, with chess pieces as the people. Used by post-card.html (d.scene, d.labels).
(() => {
  const INK = '#12100e', L = `stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"`;
  // A piece with a head. x, y = middle of its foot; look = how far the face is turned (-1 left … 1 right).
  const piece = ({ x, y, s = 1, tilt = 0, head = 0, fill, dark, look = 0, king, face }) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${tilt})">
    <ellipse cx="0" cy="4" rx="165" ry="26" fill="#0003"/>
    <path d="M-92-70C-84-190-44-250-42-350H42C44-250 84-190 92-70Z" fill="${fill}" ${L}/>
    <path d="M30-345C34-250 66-190 74-76H92C84-190 44-250 42-350Z" fill="${dark}"/>
    <rect x="-112" y="-96" width="224" height="46" rx="20" fill="${fill}" ${L}/><rect x="-138" y="-56" width="276" height="58" rx="22" fill="${fill}" ${L}/>
    <g transform="rotate(${head} 0 -360)">
      ${king ? `<path d="M0-716V-622M-34-684H34" fill="none" stroke="${INK}" stroke-width="36" stroke-linecap="round"/><path d="M0-716V-622M-34-684H34" fill="none" stroke="${fill}" stroke-width="18" stroke-linecap="round"/><path d="M-96-530C-130-600-60-650 0-606C60-650 130-600 96-530Z" fill="${fill}" ${L}/>`
      : `<path d="M-92-520L-128-636L-66-584L-40-664L0-590L40-664L66-584L128-636L92-520Z" fill="${fill}" ${L}/>${[[-128, -642], [-40, -670], [40, -670], [128, -642]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="17" fill="${fill}" ${L}/>`).join('')}`}
      <rect x="-118" y="-560" width="236" height="206" rx="98" fill="${fill}" ${L}/>
      <rect x="-104" y="-560" width="208" height="38" rx="18" fill="${dark}" ${L}/>
      <g transform="translate(${look * 42} -458)">${face}</g>
    </g>
    <rect x="-84" y="-372" width="168" height="36" rx="18" fill="${dark}" ${L}/>
  </g>`;
  const eyes = (dx, dy = 0, r = 25) => [-42, 42].map((a) => `<ellipse cx="${a}" cy="-8" rx="${r}" ry="${r + 3}" fill="#fff" stroke="${INK}" stroke-width="7"/><circle cx="${a + dx}" cy="${-8 + dy}" r="11" fill="${INK}"/>`).join('');
  const line = (p, w = 9) => `<path d="${p}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const FACE = {
    // the other queen: pleased, eyes shut
    charm: `${line('M-64-4Q-42-28-20-4M20-4Q42-28 64-4')}${line('M-66-6l-12-10M66-6l12-10', 7)}<circle cx="-70" cy="28" r="15" fill="#c22f2499"/><circle cx="70" cy="28" r="15" fill="#c22f2499"/><path d="M-30 28Q0 64 30 28Z" fill="#fff" ${L}/>`,
    // the king: brows up, whistling
    whistle: `${eyes(-13)}${line('M-68-48Q-46-62-22-50M22-52Q46-64 66-48')}<ellipse cx="-12" cy="48" rx="13" ry="16" fill="${INK}"/>`,
    // his own queen: cannot believe it
    shock: `${eyes(-13)}${line('M-70-54L-20-36M70-54L20-36', 12)}<path d="M-30 62Q-34 24 0 24Q34 24 30 62Q0 48-30 62Z" fill="${INK}" ${L}/>`,
    // smiling through it: worried brows, too many teeth
    // sure of himself: one brow up, half a smile
    smug: `${eyes(10)}${line('M-70-40L-20-40M20-52Q46-70 70-50', 12)}${line('M-34 44Q10 62 42 30', 10)}`,
    // cannot choose: eyes wide, wobbly mouth
    sweat: `${eyes(0, -6, 29)}${line('M-72-36L-24-58M72-36L24-58', 10)}${line('M-44 48Q-30 32-15 48T15 48T44 48', 9)}`,
    pain: `${[-42, 42].map((a) => `<path d="M${a - 24}-6Q${a}-26 ${a + 24}-6Q${a} 8 ${a - 24}-6Z" fill="#fff" stroke="${INK}" stroke-width="7"/><circle cx="${a}" cy="-8" r="9" fill="${INK}"/>`).join('')}${line('M-72-32L-24-54M72-32L24-54', 10)}${line('M-62 16Q-44 24-26 16M62 16Q44 24 26 16', 5)}<path d="M-54 32Q0 46 54 32Q44 76 0 76Q-44 76-54 32Z" fill="#fff" ${L}/>${line('M-26 42V68M0 42V74M26 42V68M-46 56H46', 4)}`,
  };
  const CREAM = { fill: '#f4efe6', dark: '#d3c8b4' }, RED = { fill: '#ff6a5a', dark: '#d1402f' }, BLUE = { fill: '#8fb8d8', dark: '#5f8db2' };
  const floor = (a, b) => Array.from({ length: 4 }, (_, r) => { const y = [700, 750, 830, 950, 1200], w = (v) => 130 + (v - 700) * .55;
    return Array.from({ length: 14 }, (_, c) => { const k = c - 7, p = (v, n) => `${540 + n * w(v)},${v}`; return `<polygon points="${p(y[r], k)} ${p(y[r], k + 1)} ${p(y[r + 1], k + 1)} ${p(y[r + 1], k)}" fill="${(r + c) % 2 ? a : b}"/>`; }).join(''); }).join('');
  // A street of rooks, so it still reads as a street
  const street = (wall, far) => `<rect y="-200" width="1080" height="910" fill="${far}"/>${[[-70, 330, 120], [215, 210, 250], [500, 190, 300], [790, 340, 90]].map(([x, w, t]) => `<path d="M${x} 710V${t}h${w * .2}v46h${w * .2}v-46h${w * .2}v46h${w * .2}v-46h${w * .2}V710Z" fill="${wall}"/>${[0, 1, 2].map((i) => `<rect x="${x + w * .2}" y="${t + 110 + i * 130}" width="${w * .2}" height="62" rx="20" fill="${far}"/><rect x="${x + w * .6}" y="${t + 110 + i * 130}" width="${w * .2}" height="62" rx="20" fill="${far}"/>`).join('')}`).join('')}`;
  const SCENE = {
    distracted: { wm: 1140, box: '0 -170 1080 1350', at: [[262, 800], [585, 640], [845, 800]], svg: `${street('#e3c9a8', '#f6e7cf')}${floor('#b98d63', '#f0dcbd')}
      ${piece({ x: 868, y: 930, s: .98, tilt: 2, head: -5, look: -1, face: FACE.shock, ...BLUE })}
      ${piece({ x: 585, y: 920, s: 1.1, tilt: 5, head: -14, look: -.85, king: 1, face: FACE.whistle, ...CREAM })}
      <path d="M655 620Q735 735 808 628" fill="none" stroke="${INK}" stroke-width="44" stroke-linecap="round"/><path d="M655 620Q735 735 808 628" fill="none" stroke="#f4efe6" stroke-width="26" stroke-linecap="round"/>
      ${piece({ x: 246, y: 1020, s: 1.14, tilt: -1, head: 3, look: -.35, face: FACE.charm, ...RED })}` },
    pain: { wm: 1040, light: 1, box: '0 0 1080 1080', at: [], svg: `<rect width="1080" height="1100" fill="#dfe6e2"/><rect x="90" y="70" width="300" height="330" rx="10" fill="#fff" stroke="#b9c6bf" stroke-width="14"/><path d="M240 70V400M90 235H390" stroke="#b9c6bf" stroke-width="12"/>
      <rect x="0" y="520" width="1080" height="580" fill="#c3cfc8"/>
      ${piece({ x: 640, y: 1010, s: 1.14, head: 4, look: -.15, king: 1, face: FACE.pain, ...CREAM })}
      <rect x="-20" y="850" width="1120" height="260" fill="#8a5a3a" ${L}/>
      <path d="M130 850L96 600Q94 580 114 580H440Q458 580 462 598L500 850Z" fill="#4a4f57" ${L}/><circle cx="292" cy="715" r="28" fill="#8d949d"/><rect x="120" y="838" width="470" height="30" rx="14" fill="#6b727c" ${L}/>
      <path d="M690 690Q800 690 872 790" fill="none" stroke="${INK}" stroke-width="50" stroke-linecap="round"/><path d="M690 690Q800 690 872 790" fill="none" stroke="#f4efe6" stroke-width="32" stroke-linecap="round"/>
      <path d="M930 735h34q34 0 34 38t-34 38h-34" fill="none" ${L} stroke-width="16"/><path d="M810 705H935L922 850H823Z" fill="#ff6a2f" ${L}/>` },
    // A king behind a table with his opinion on a sign
    mind: { wm: 1310, box: '0 0 1080 1350', at: [[540, 985]], cls: 'sg', svg: `<rect width="1080" height="1350" fill="#cfe3ea"/><path d="M720 640V250h44v46h44v-46h44v46h44v-46h44V640Z" fill="#b4cdd6"/><rect y="610" width="1080" height="740" fill="#8fb27a"/><path d="M0 1230H1080V1350H0Z" fill="#d8cfbd"/>
      ${piece({ x: 350, y: 1010, s: 1.12, tilt: -2, head: -4, look: .4, king: 1, face: FACE.smug, ...CREAM })}
      <path d="M790 655h34q34 0 34 38t-34 38h-34" fill="none" ${L} stroke-width="16"/><path d="M670 625H795L782 780H683Z" fill="#ff6a2f" ${L}/>
      <path d="M110 830V1270M970 830V1270" ${L} stroke-width="30"/><rect x="40" y="775" width="1000" height="56" rx="12" fill="#8a5a3a" ${L}/><rect x="100" y="850" width="880" height="370" rx="8" fill="#fff" ${L}/>` },
    // Two buttons above, the king who has to pick one below
    buttons: { wm: 1310, box: '0 0 1080 1350', at: [[290, 195], [790, 195]], svg: `<rect width="1080" height="660" fill="#8fb8d8"/><path d="M60 300H1020L1090 670H-10Z" fill="#dfe6e2" ${L}/>
      ${[290, 790].map((x) => `<ellipse cx="${x}" cy="470" rx="160" ry="74" fill="#8d949d" ${L}/><path d="M${x - 116} 400V456A116 50 0 0 0 ${x + 116} 456V400Z" fill="#b3261e" ${L}/><ellipse cx="${x}" cy="400" rx="116" ry="50" fill="#ff4a3a" ${L}/>`).join('')}
      <rect y="660" width="1080" height="690" fill="#f0dcbd"/><path d="M0 660H1080" ${L} stroke-width="14"/>
      ${piece({ x: 540, y: 1440, s: .98, head: 3, king: 1, face: FACE.sweat, ...CREAM })}
      ${[[372, 900, 1], [336, 1030, .8], [716, 880, .9], [752, 1010, 1.1], [690, 780, .7]].map(([x, y, s]) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-40Q30 4 0 22Q-30 4 0-40Z" fill="#5fb4e8" ${L} stroke-width="7"/>`).join('')}` },
  };
  window.memeScene = (name, labels = []) => `<svg class="ph" viewBox="${SCENE[name].box}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENE[name].svg}${labels.map((t, i) => { const [x, y] = SCENE[name].at[i], rows = t.split('\n'); return `<text x="${x}" y="${y}" class="${SCENE[name].cls || 'lb'}">${rows.map((r, k) => `<tspan x="${x}" dy="${k ? (SCENE[name].cls ? 88 : 58) : 0}">${r.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</tspan>`).join('')}</text>`; }).join('')}<text x="1044" y="${SCENE[name].wm}" class="wm"${SCENE[name].light ? ' style="fill:#f4efe6"' : ''}>chesslabs.gg</text></svg>`;
})();
