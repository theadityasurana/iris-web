import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heroCopy, VARIANTS } from '../../functions/_lib/landing-variant.js';

const home = readFileSync(new URL('../../public/index.html', import.meta.url), 'utf8');

for (const [key, v] of Object.entries(VARIANTS)) {
  test(`/${key}: only the hero copy changes`, () => {
    const out = heroCopy(home, v);
    assert.ok(out.includes(`<h1 class="headline" id="page-title">${v.headline}</h1>`));
    assert.ok(out.includes(`<p class="sub" id="page-bio">${v.bio}</p>`));
    assert.ok(out.includes('<div class="lc-num">18,000+</div><div class="lc-lbl">sponsoring companies</div>'));
    assert.ok(out.includes('jobs open to sponsorship'));
    assert.ok(out.includes('The <strong class="tj">Tinder for jobs</strong> with an AI that applies'));
    assert.ok(!out.includes('partner companies'));
  });
}
