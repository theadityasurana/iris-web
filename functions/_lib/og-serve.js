import { HERO_ASSET } from './share-image.js';

// Older shares can still point to /og/{job,search,invite}/…jpg.
export function serveJpeg({ request, env }) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
  return env.ASSETS.fetch(new Request(new URL(HERO_ASSET, request.url), { method: request.method }));
}
