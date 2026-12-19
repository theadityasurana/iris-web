// Link previews for /opt and /h1b: the top of the chosen hero render, 1200x630.
import { createRequire } from 'node:module'
const sharp = createRequire('/Users/adityasurana7/Desktop/nextquark-dashboard/package.json')('sharp')
const D = '/Users/adityasurana7/Desktop/iris-web'
for (const [k, f] of [['opt', 'opt-2-your-opt-clock-is-ticking'], ['h1b', 'h1b-3-your-sponsor-is-hiring']])
  await sharp(`${D}/docs/design-explorations/us-hero/${f}.png`).extract({ left: 0, top: 0, width: 1440, height: 756 }).resize(1200, 630).jpeg({ quality: 88 }).toFile(`${D}/public/media/us/${k}.jpg`)
