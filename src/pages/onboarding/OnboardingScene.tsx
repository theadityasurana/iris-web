// Coordinates in the same 2172 × 724 illustration as the public hero.
const buildings = [
  [0, 218, 0], [218, 377, 239], [377, 510, 348],
  [510, 703, 510], [1702, 1829, 348], [1829, 1985, 154], [1985, 2172, 0],
] as const;
const streetWidth = buildings.reduce((sum, [x, end]) => sum + end - x, 0);

// Numbers are tile positions in the 16-column, 9-row homepage logo sheet.
const signs = {
  Google: 'google', NVIDIA: 'nvidia', OpenAI: 91, Linear: 70, Notion: 88, Figma: 45,
  LinkedIn: 71, Uber: 130, Stripe: 122, Replit: 104, Perplexity: 93, Supabase: 124,
} as const;
type Company = keyof typeof signs;
const details = ['target', 'globe', 'picnic', 'files', 'safe', 'typewriter', 'friends', 'telescope'] as const;
type Scene = typeof details[number] | 'street' | 'campus' | 'board' | 'mail' | 'desk';

// Use stored step numbers so skipping a referral never changes the closing scene.
export const scenes: Record<number, { art: Scene; companies: Company[]; right?: boolean }> = {
  1: { art: 'street', companies: ['Stripe', 'Notion', 'Figma', 'Linear', 'OpenAI', 'NVIDIA', 'Google'] },
  2: { art: 'desk', companies: ['Notion', 'Figma', 'Google'] },
  3: { art: 'mail', companies: ['LinkedIn', 'OpenAI', 'Stripe'], right: true },
  4: { art: 'campus', companies: ['NVIDIA', 'Google', 'OpenAI'], right: true },
  5: { art: 'board', companies: ['Google', 'OpenAI', 'NVIDIA'] },
  6: { art: 'target', companies: ['Google', 'Uber', 'OpenAI'] },
  7: { art: 'globe', companies: ['LinkedIn', 'Stripe', 'Uber'], right: true },
  8: { art: 'picnic', companies: ['OpenAI', 'Replit', 'Linear'], right: true },
  9: { art: 'files', companies: ['Figma', 'Notion', 'Stripe'] },
  10: { art: 'safe', companies: ['NVIDIA', 'Replit', 'Linear'] },
  11: { art: 'typewriter', companies: ['NVIDIA', 'Google', 'OpenAI'], right: true },
  12: { art: 'friends', companies: ['Figma', 'Google', 'LinkedIn'], right: true },
  13: { art: 'telescope', companies: ['OpenAI', 'NVIDIA', 'Google'] },
};

function CompanySign({ name, delay }: { name: Company; delay: number }) {
  const tile = signs[name];
  const position = typeof tile === 'number'
    ? `${tile % 16 / 15 * 100}% ${Math.floor(tile / 16) / 8 * 100}%`
    : undefined;
  return <span className={`ob-sign ${position ? '' : 'ob-' + tile}`} title={name}
    style={{ backgroundPosition: position, animationDelay: delay + 'ms' }} />;
}

export function OnboardingScene({ step }: { step: number }) {
  const { art, companies } = scenes[step];
  if (art !== 'street') {
    const detail = details.some(name => name === art);
    return (
      <div className={`ob-illustration ob-${art}${detail ? ' ob-detail' : ''}`} aria-hidden="true">
        {companies.map((name, i) => <CompanySign key={name} name={name} delay={280 + i * 140} />)}
      </div>
    );
  }
  return <CompanyStreet />;
}

export function CompanyStreet() {
  const { companies } = scenes[1];
  return (
    <>
      <svg className="ob-plane" viewBox="0 0 172 100" aria-hidden="true">
        <path d="M3 94Q94 51 63 42C36 37 60 94 129 26" fill="none" stroke="#9b7c78" strokeDasharray="4 4" />
        <path fill="#f78255" d="M112 20L166 3 144 39 133 26Z" />
        <path fill="#cc4529" d="M166 3L133 26 129 39 126 24Z" />
        <path fill="#923326" d="M129 39L133 26 139 32Z" />
      </svg>
      <div className="ob-street" aria-hidden="true">
        {buildings.map(([x, end, top], i) => {
          const width = end - x;
          const height = 724 - top;
          return (
            <div className="ob-building" key={x} style={{
              width: width / streetWidth * 100 + '%',
              aspectRatio: width / height,
              backgroundSize: `${2172 / width * 100}% ${724 / height * 100}%`,
              backgroundPosition: `${x / (2172 - width) * 100}% bottom`,
              animationDelay: Math.abs(3 - i) * 65 + 'ms',
            }}>
              <CompanySign name={companies[i]} delay={320 + Math.abs(3 - i) * 65} />
            </div>
          );
        })}
      </div>
    </>
  );
}
