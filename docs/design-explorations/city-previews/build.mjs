// Link preview images (1200x630) for the six city pages, three styles each.
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { cityArt } from '/Users/adityasurana7/Desktop/iris-web/functions/_lib/city-art.js'
const sharp = createRequire('/Users/adityasurana7/Desktop/nextquark-dashboard/package.json')('sharp')
const OUT = '/Users/adityasurana7/Desktop/iris-web/public/media/city'
fs.mkdirSync(OUT, { recursive: true })

const logo = (await sharp('/Users/adityasurana7/Desktop/iris-web/public/logo.webp').resize(128, 128).png().toBuffer()).toString('base64')
const CITIES = {
  bangalore: { name: 'Bangalore', poster: '#1f6f54' },
  hyderabad: { name: 'Hyderabad', poster: '#a5452b' },
  'delhi-ncr': { name: 'Delhi NCR', poster: '#8a3553' },
  mumbai: { name: 'Mumbai', poster: '#1d4e89' },
  pune: { name: 'Pune', poster: '#8a5a12' },
  usa: { name: 'the USA', poster: '#b23a2e' },
}
const SERIF = `font-family="Georgia, 'Times New Roman', serif"`
const SANS = `font-family="Helvetica, Arial, sans-serif"`

/** The landmark, without its caption and measure line, scaled into the image. */
function art(slug, x, y, scale, ink, accent) {
  const inner = cityArt(slug).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
    .replace(/<g class="measure">[\s\S]*?<\/g>/, '').replace(/<text[\s\S]*?<\/text>/, '')
  return `<style>.a rect,.a path,.a line,.a circle{fill:none;stroke:${ink};stroke-width:${(2.4 / scale).toFixed(2)};stroke-linejoin:round}
.a .thin{stroke-width:${(1.2 / scale).toFixed(2)}}.a .ground{stroke:${accent}}</style><g class="a" transform="translate(${x} ${y}) scale(${scale})">${inner}</g>`
}
const brand = (x, y, color) => `<image x="${x}" y="${y}" width="52" height="52" href="data:image/png;base64,${logo}"/><text x="${x + 66}" y="${y + 38}" ${SERIF} font-size="36" fill="${color}">Iris</text>`
const svg = body => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">${body}</svg>`

const STYLES = {
  // A: the look of the pages themselves.
  'a-drawing': (slug, c, count) => svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6dffb"/><stop offset=".75" stop-color="#f8f5ef"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>${brand(64, 48, '#23201b')}
<text x="64" y="250" ${SERIF} font-size="50" fill="#4e4a41">Jobs in</text>
<text x="60" y="350" ${SERIF} font-size="${c.name.length > 8 ? 88 : 100}" fill="#23201b">${c.name}</text>
${count ? `<text x="64" y="428" ${SANS} font-size="44" fill="#23201b" font-weight="bold">${count} Jobs</text>` : ''}
<text x="66" y="${count ? 478 : 420}" ${SANS} font-size="27" fill="#5536c4" font-weight="bold">Let an AI apply for you</text>
<text x="66" y="580" ${SANS} font-size="23" fill="#797366">irisjobs.live/${slug}</text>
${art(slug, 500, 140, 1.2, '#23201b', '#5536c4')}`),

  // B: the city at night.
  'b-night': (slug, c) => svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d0b1f"/><stop offset="1" stop-color="#2a1f55"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>
${Array.from({ length: 70 }, (_, i) => `<circle cx="${(i * 211 + 37) % 1200}" cy="${(i * 97 + 19) % 300}" r="${i % 5 === 0 ? 2 : 1}" fill="#fff" opacity="${0.25 + (i % 4) * 0.15}"/>`).join('')}
<circle cx="1070" cy="120" r="46" fill="#f3c98b"/><circle cx="1090" cy="106" r="42" fill="#15112f"/>
${brand(64, 48, '#fffdf9')}
<text x="600" y="150" text-anchor="middle" ${SERIF} font-size="80" fill="#fffdf9">Jobs in ${c.name}</text>
<text x="600" y="200" text-anchor="middle" ${SANS} font-size="25" fill="#c9bfee">Swipe right. AI applies for you.</text>
${art(slug, 270, 250, 1.1, '#f3c98b', '#f3c98b')}
<text x="600" y="600" text-anchor="middle" ${SANS} font-size="23" fill="#a99fd0">irisjobs.live/${slug}</text>`),

  // C: a bold travel poster.
  'c-poster': (slug, c) => svg(`<rect width="1200" height="630" fill="${c.poster}"/>
<rect x="22" y="22" width="1156" height="586" fill="none" stroke="#fff4dd" stroke-width="3"/>
<circle cx="860" cy="300" r="215" fill="#fff4dd" opacity=".16"/>
${brand(64, 56, '#fff4dd')}
<text x="64" y="420" ${SANS} font-size="34" font-weight="bold" letter-spacing="8" fill="#fff4dd" opacity=".85">JOBS IN</text>
<text x="60" y="530" ${SERIF} font-size="${c.name.length > 8 ? 92 : 108}" fill="#fff4dd">${c.name.replace(/^the /, '')}</text>
<text x="1136" y="570" text-anchor="end" ${SANS} font-size="23" fill="#fff4dd" opacity=".85">irisjobs.live/${slug}</text>
${art(slug, 500, 110, 1.18, '#fff4dd', '#fff4dd')}`),
}

// The published design: city, landmark and the home page's headline.
const published = (slug, c) => svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6dffb"/><stop offset=".75" stop-color="#f8f5ef"/></linearGradient></defs>
<rect width="1200" height="630" fill="url(#g)"/>${brand(56, 40, '#23201b')}
<text x="1144" y="76" text-anchor="end" ${SANS} font-size="23" fill="#797366">irisjobs.live/${slug}</text>
<text x="56" y="194" ${SERIF} font-size="76" fill="#23201b">Jobs in ${c.name}</text>
<text x="58" y="284" ${SERIF} font-size="38" fill="#23201b">Be the first to apply to every</text>
<text x="58" y="332" ${SERIF} font-size="38" fill="#23201b">job that fits you. <tspan font-style="italic" fill="#5536c4">Hands off.</tspan></text>
<text x="58" y="420" ${SANS} font-size="24" fill="#4e4a41">Iris watches 14,400+ companies’ career pages</text>
<text x="58" y="456" ${SANS} font-size="24" fill="#4e4a41">and sends a tailored résumé when a role that</text>
<text x="58" y="492" ${SANS} font-size="24" fill="#4e4a41">fits you goes up.</text>
${art(slug, 600, 220, 0.98, '#23201b', '#5536c4')}`)

for (const [slug, c] of Object.entries(CITIES)) {
  await sharp(Buffer.from(published(slug, c))).jpeg({ quality: 88 }).toFile(`${OUT}/${slug}.jpg`)
}
console.log(fs.readdirSync(OUT).join(' '))
