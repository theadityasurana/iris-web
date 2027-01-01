import { PLAN_CONFIGS, TRIAL_PLAN, type BillingPeriod, type WebPricingRegion } from '@/lib/billing';
import { LIFETIME_PRICE, TOPUP, quarterlySavings, fetchRegion } from '@web/lib/webPrices';
import './pricing.css';
import '@web/styles/savings.css';

const credits = document.querySelector<HTMLInputElement>('#credits')!;
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-period]');
let period: BillingPeriod = 'monthly';
Object.assign(credits, { min: TOPUP.min, max: TOPUP.max, step: TOPUP.step, value: 25 });

function render(region: WebPricingRegion) {
  const money = (value: number) => new Intl.NumberFormat(region === 'IN' ? 'en-IN' : 'en-US', {
    style: 'currency', currency: region === 'IN' ? 'INR' : 'USD',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 2,
  }).format(value);
  const quarterly = period === 'quarterly';
  const maxSaving = Math.max(...PLAN_CONFIGS.map(plan => quarterlySavings(plan.pricing[region]).percent));
  document.querySelector('.savings-note')!.textContent = `Save up to ${maxSaving}% with quarterly billing compared with three monthly payments.`;
  buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
  document.querySelector('#tiers')!.innerHTML = PLAN_CONFIGS.map(plan => {
    const price = plan.pricing[region];
    const total = price[period];
    const { baseline, percent } = quarterlySavings(price);
    return `<article class="${plan.mostPopular ? 'featured' : ''}">
      <h2>${plan.label}${plan.mostPopular ? '<span>Most popular</span>' : ''}</h2>
      <p>${plan.creditsPerMonth} applications per month</p>
      ${quarterly ? `<div class="savings-line"><s>${money(baseline)}</s><b>${percent}% off</b></div>` : ''}
      <strong>${money(total)} <small>/ ${quarterly ? 'quarter' : 'month'}</small></strong>
      <p>${money(total / (plan.creditsPerMonth * (quarterly ? 3 : 1)))} per application</p>
      <ul><li>Personalized job feed</li><li>Applications submitted for you</li><li>Inbox and application tracker</li>
        ${['pro', 'ultra'].includes(plan.id) ? '<li>Interview guarantee</li>' : ''}</ul>
      <a class="action" href="/app/plans?offer=${plan.id}&amp;period=${period}">View ${plan.label}</a>
    </article>`;
  }).join('');
  const { days, credits: count, pricing } = TRIAL_PLAN;
  document.querySelector('#free')!.textContent = money(0);
  document.querySelector('#trial')!.textContent = money(pricing[region].price) + ' every ' + days + ' days';
  document.querySelector('#trial-info')!.textContent = `${count} applications every ${days} days. Renews automatically every ${days} days until you cancel.`;
  document.querySelector('#once')!.textContent = money(LIFETIME_PRICE[region].price) + ' once';
  document.querySelector<HTMLElement>('#topup')!.hidden = region !== 'IN';
  document.querySelector('#rate')!.textContent = `${money(TOPUP.perCredit)} per application. Credits never expire.`;
  document.querySelector('output')!.textContent = credits.value + ' applications · ' + money(credits.valueAsNumber * TOPUP.perCredit);
}

fetchRegion().then(region => {
  buttons.forEach(b => b.onclick = () => {
    period = b.dataset.period as BillingPeriod;
    render(region);
  });
  credits.oninput = () => render(region);
  render(region);
  document.querySelector<HTMLElement>('.savings-note')!.hidden = false;
});
