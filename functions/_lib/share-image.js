// One header-free hero for every public card. Change the version when replacing the artwork.
export const HERO_PATH = '/media/iris-hero.jpg';
export const HERO_VERSION = 3;
export const HERO_ASSET = `/media/iris-hero-v${HERO_VERSION}.jpg`;
export const HERO_URL = `https://irisjobs.live${HERO_PATH}?iv=${HERO_VERSION}`;
const alt = 'Iris on three phones showing job details, swipe-to-apply and company discovery above an illustrated city street';

export const shareImageTags = `<meta property="og:image" content="${HERO_URL}">
<meta property="og:image:secure_url" content="${HERO_URL}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${HERO_URL}">
<meta name="twitter:image:alt" content="${alt}">`;

export function applyShareImage(html) {
  return html.replace(/<meta\s+(?:property="og:image(?::[^"]+)?"|name="twitter:(?:card|image(?::alt)?)")[^>]*>\s*/gi, '')
    .replace(/<head>(?:\s*<meta charset=[^>]+>)?/i, head => head + '\n' + shareImageTags);
}
