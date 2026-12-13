/**
 * Line drawings of one landmark per city, for the top of each city page. Drawn here in code
 * (original art), in the page's ink colour with a purple measure line underneath.
 */
const G = 220; // ground line
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const rect = (x, y, w, h, c = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${c ? ` class="${c}"` : ''}/>`;
const line = (x1, y1, x2, y2, c = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${c ? ` class="${c}"` : ''}/>`;
const path = (d, c = '') => `<path d="${d}"${c ? ` class="${c}"` : ''}/>`;
/** A rounded dome of half-width r sitting on y, with a finial. */
const dome = (cx, y, r) => path(`M${cx - r} ${y}C${cx - r} ${y - r * 1.35} ${cx + r} ${y - r * 1.35} ${cx + r} ${y}Z`)
  + line(cx, y - r, cx, y - r - 12) + `<circle cx="${cx}" cy="${y - r - 13}" r="2"/>`;
/** An arched opening with its foot on y. */
const arch = (x, y, w, h, c = 'thin') => path(`M${x} ${y}V${y - h + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${y}`, c);

const vidhanaSoudha = () =>
  rect(60, 150, 140, 70) + rect(400, 150, 140, 70) + rect(200, 110, 200, 110)
  + rect(36, 126, 36, 94) + rect(528, 126, 36, 94) + dome(54, 126, 15) + dome(546, 126, 15)
  + range(10, i => arch(72 + i * 12.5, 208, 7, 38)) + range(10, i => arch(410 + i * 12.5, 208, 7, 38))
  + rect(212, 122, 176, 10, 'thin') + range(10, i => rect(220 + i * 17.3, 132, 5, 68))
  + rect(206, 200, 188, 8, 'thin') + rect(196, 208, 208, 12, 'thin')
  + rect(260, 90, 80, 20) + range(6, i => rect(268 + i * 12, 96, 4, 14, 'thin')) + dome(300, 90, 34)
  + dome(215, 110, 11) + dome(385, 110, 11);

const charminar = () => {
  const minar = x => rect(x, 52, 24, 168) + [84, 118, 176].map(y => rect(x - 4, y, 32, 5)).join('')
    + rect(x + 3, 38, 18, 14, 'thin') + dome(x + 12, 38, 11)
    + range(3, i => line(x + 6 + i * 6, 124, x + 6 + i * 6, 174, 'thin'));
  return minar(196) + minar(380) + rect(220, 100, 160, 120) + rect(220, 100, 160, 14, 'thin')
    + range(9, i => arch(228 + i * 16.6, 112, 10, 11))
    + path('M262 220V176q0-34 38-50q38 16 38 50v44') + path('M270 220V178q0-28 30-41q30 13 30 41v42', 'thin')
    + arch(228, 172, 24, 34) + arch(348, 172, 24, 34) + arch(228, 216, 24, 34) + arch(348, 216, 24, 34)
    + rect(272, 74, 56, 26, 'thin') + dome(300, 74, 20);
};

const indiaGate = () =>
  rect(214, 82, 56, 138) + rect(330, 82, 56, 138) + rect(206, 68, 188, 14) + rect(222, 48, 156, 20)
  + rect(246, 36, 108, 12, 'thin') + path('M270 36q30-18 60 0') + path('M270 220V128a30 30 0 0 1 60 0v92')
  + arch(228, 220, 28, 62) + arch(344, 220, 28, 62) + line(214, 140, 270, 140, 'thin') + line(330, 140, 386, 140, 'thin')
  + range(11, i => rect(232 + i * 12.8, 54, 6, 8, 'thin')) + rect(186, 208, 28, 12, 'thin') + rect(386, 208, 28, 12, 'thin');

const gatewayOfIndia = () => {
  const turret = x => rect(x, 74, 18, 146) + dome(x + 9, 74, 10) + line(x, 110, x + 18, 110, 'thin') + line(x, 160, x + 18, 160, 'thin');
  const wing = x => rect(x, 130, 86, 90) + arch(x + 10, 220, 28, 56) + arch(x + 48, 220, 28, 56)
    + range(7, i => rect(x + 9 + i * 10.5, 138, 6, 14, 'thin')) + dome(x + 43, 130, 16);
  return wing(112) + wing(402) + turret(200) + turret(246) + turret(336) + turret(382)
    + rect(218, 92, 164, 128) + rect(218, 92, 164, 14, 'thin') + range(12, i => rect(226 + i * 13, 110, 7, 12, 'thin'))
    + path('M266 220V168q0-28 34-44q34 16 34 44v52') + path('M274 220V170q0-22 26-35q26 13 26 35v50', 'thin')
    + rect(264, 76, 72, 16, 'thin') + dome(300, 76, 22);
};

const shaniwarWada = () => {
  const bastion = x => path(`M${x} 220L${x + 10} 92H${x + 82}L${x + 92} 220`) + range(5, i => rect(x + 12 + i * 15, 80, 9, 12))
    + line(x + 6, 140, x + 86, 140, 'thin') + line(x + 3, 180, x + 89, 180, 'thin') + arch(x + 36, 132, 18, 24);
  return bastion(120) + bastion(388) + rect(210, 108, 180, 112) + range(12, i => rect(214 + i * 14.6, 96, 9, 12))
    + path('M258 220V168q4-34 42-46q38 12 42 46v52') + line(300, 122, 300, 220, 'thin')
    + range(4, i => line(262 + i * 10, 150, 262 + i * 10, 220, 'thin')) + range(4, i => line(308 + i * 10, 150, 308 + i * 10, 220, 'thin'))
    + rect(248, 62, 104, 46) + range(4, i => arch(256 + i * 23, 100, 16, 26)) + path('M240 62H360L346 46H254Z')
    + arch(222, 200, 20, 40) + arch(358, 200, 20, 40);
};

const goldenGate = () => {
  const tower = x => rect(x, 44, 9, 176) + rect(x + 23, 44, 9, 176) + [56, 92, 128].map(y => rect(x + 9, y, 14, 7)).join('')
    + rect(x - 6, 208, 44, 12, 'thin');
  const cable = 'M30 164Q110 156 166 48Q300 236 414 48Q470 156 570 164';
  // Hangers from the cable down to the deck, following each curve.
  const q = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c;
  const hang = (p0, p1, p2, n) => range(n, i => { const t = (i + 1) / (n + 1); return line(q(p0[0], p1[0], p2[0], t).toFixed(1), q(p0[1], p1[1], p2[1], t).toFixed(1), q(p0[0], p1[0], p2[0], t).toFixed(1), 168, 'thin'); });
  return tower(150) + tower(398) + path(cable) + hang([30, 164], [110, 156], [166, 48], 7)
    + hang([166, 48], [300, 236], [414, 48], 14) + hang([414, 48], [470, 156], [570, 164], 7)
    + line(30, 168, 570, 168) + line(30, 176, 570, 176, 'thin')
    + range(12, i => path(`M${40 + i * 44} ${198 + (i % 3) * 7}q9-5 18 0t18 0`, 'thin'));
};

const ART = {
  bangalore: [vidhanaSoudha, 'Vidhana Soudha · Bengaluru'],
  hyderabad: [charminar, 'Charminar · Hyderabad'],
  'delhi-ncr': [indiaGate, 'India Gate · New Delhi'],
  mumbai: [gatewayOfIndia, 'Gateway of India · Mumbai'],
  pune: [shaniwarWada, 'Shaniwar Wada · Pune'],
  usa: [goldenGate, 'Golden Gate Bridge · San Francisco'],
};

export function cityArt(slug) {
  const [draw, caption] = ART[slug];
  return `<svg class="art" viewBox="0 0 600 270" role="img" aria-label="Line drawing of ${caption}">
${line(20, G, 580, G, 'ground')}${range(46, i => line(30 + i * 12, G, 22 + i * 12, G + 8, 'thin'))}
${draw()}
<g class="measure">${line(40, 242, 560, 242)}${line(34, 248, 46, 236)}${line(554, 248, 566, 236)}</g>
<text x="300" y="262" text-anchor="middle">${caption.toUpperCase()}</text></svg>`;
}
