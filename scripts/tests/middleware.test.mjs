import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalRedirect as r } from '../../functions/_middleware.js';

test('www pages redirect to apex, keeping path and query', () => {
  assert.equal(r('https://www.irisjobs.live/blog/x/?a=1'), 'https://irisjobs.live/blog/x/?a=1');
  assert.equal(r('https://www.irisjobs.live/'), 'https://irisjobs.live/');
});
test('mobile app link paths stay on www', () => {
  for (const p of ['/.well-known/apple-app-site-association', '/.well-known/assetlinks.json', '/job/1', '/post/1', '/invite/ABC', '/iris', '/iris/', '/download', '/download/'])
    assert.equal(r('https://www.irisjobs.live' + p), null, p);
});
test('API paths stay on www so a webhook POST is not turned into a redirect', () => {
  assert.equal(r('https://www.irisjobs.live/api/dodo/webhook'), null);
  assert.equal(r('https://www.irisjobs.live/api/dodo/confirm'), null);
});
test('other hosts are never touched', () => {
  assert.equal(r('https://irisjobs.live/blog/'), null);
  assert.equal(r('https://nextquark.in/job/1'), null);
});
test('lookalike paths still redirect', () => {
  assert.equal(r('https://www.irisjobs.live/iris-report'), 'https://irisjobs.live/iris-report');
});
test('privacy and terms subdomains go to the legal pages, whatever the path', () => {
  assert.equal(r('https://privacy.nextquark.in/'), 'https://irisjobs.live/privacy/');
  assert.equal(r('https://privacy.nextquark.in/anything?x=1'), 'https://irisjobs.live/privacy/');
  assert.equal(r('https://terms.nextquark.in/'), 'https://irisjobs.live/terms/');
});
