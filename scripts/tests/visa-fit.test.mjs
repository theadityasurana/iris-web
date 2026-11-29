import test from 'node:test';
import assert from 'node:assert/strict';
import { visaFit, needsVisaSponsorship, applyVisaFit } from '../../src/pages/jobs/visaFit.ts';

const us = (detailedRequirements, extra = {}) => ({ locCountries: ['United States'], jobTitle: 'Data Scientist', detailedRequirements, ...extra });

test('clearance requirements are blocked', () => {
  for (const t of [
    'Active TS/SCI with Full Scope Polygraph required.',
    'Must hold a Top Secret clearance.',
    'Candidates must be able to obtain and maintain a Secret security clearance.',
    'This position requires a DOE Q clearance.',
    'Must be clearable to the Secret level.',
  ]) assert.equal(visaFit(us(t)), 'blocked', t);
});

test('citizenship, green card and ITAR requirements are blocked', () => {
  for (const t of [
    'Must be a U.S. citizen.',
    'US citizenship is required for this role.',
    'Open to U.S. Citizens or Green Card holders.',
    'Applicants must be U.S. persons as defined by ITAR.',
  ]) assert.equal(visaFit(us(t)), 'blocked', t);
});

test('no-sponsorship statements are blocked', () => {
  for (const t of [
    'We are unable to sponsor visas at this time.',
    'This company does not sponsor H-1B.',
    'Visa sponsorship is not available for this position.',
    'No visa sponsorship.',
    'Candidates must be authorized to work in the US without the need for current or future sponsorship.',
  ]) assert.equal(visaFit(us(t)), 'blocked', t);
});

test('job tags decide when present', () => {
  assert.equal(visaFit(us('', { workAuthorization: 'US Citizen or Green Card holder only' })), 'blocked');
  assert.equal(visaFit(us('', { workAuthorization: 'Must be authorized to work (no sponsorship)' })), 'blocked');
  assert.equal(visaFit(us('', { workAuthorization: 'Will sponsor work visa (H1B, etc.)' })), 'sponsors');
});

test('sponsoring jobs are recognised', () => {
  for (const t of ['Visa sponsorship is available.', 'We sponsor H-1B visas.', 'H-1B transfers welcome.'])
    assert.equal(visaFit(us(t)), 'sponsors', t);
});

test('ordinary jobs and Public Trust stay', () => {
  assert.equal(visaFit(us('Build dashboards in SQL and Python.')), 'unknown');
  assert.equal(visaFit(us('Ability to obtain a Public Trust.')), 'unknown');
  assert.equal(visaFit(us('Must be able to obtain and maintain a Public Trust clearance.')), 'unknown');
  assert.equal(visaFit(us('Equal opportunity employer. Employee Polygraph Protection Act poster.')), 'unknown');
  assert.equal(visaFit(us('Applicants who do not require sponsorship and those who do are welcome.')), 'unknown');
});

test('non-US jobs are never judged', () => {
  assert.equal(visaFit({ locCountries: ['India'], detailedRequirements: 'No visa sponsorship.' }), 'unknown');
});

test('who needs sponsorship', () => {
  assert.equal(needsVisaSponsorship({ needsSponsorship: 'true', workAuthorizationStatus: 'H-1B' }), true);
  assert.equal(needsVisaSponsorship({ needsSponsorship: true }), true);
  assert.equal(needsVisaSponsorship({ needsSponsorship: false, workAuthorizationStatus: 'OPT' }), true);
  assert.equal(needsVisaSponsorship({ needsSponsorship: false, workAuthorizationStatus: 'US Citizen' }), false);
  assert.equal(needsVisaSponsorship({ needsSponsorship: true, workAuthorizationStatus: 'US Citizen' }), false);
  assert.equal(needsVisaSponsorship(null), false);
});

test('applyVisaFit: sponsors first, blocked dropped, rest in order; others untouched', () => {
  const a = us('SQL'), b = us('Must be a US citizen.'), c = us('Visa sponsorship available.'), d = us('Python');
  assert.deepEqual(applyVisaFit([a, b, c, d], { needsSponsorship: true }), [c, a, d]);
  assert.deepEqual(applyVisaFit([a, b, c, d], { needsSponsorship: false }), [a, b, c, d]);
});
