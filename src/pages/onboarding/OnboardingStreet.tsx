// Coordinates in the same 2172 × 724 illustration as the public hero.
const buildings = [
  [0, 218, 0], [218, 377, 239], [377, 510, 348],
  [510, 703, 510], [1702, 1829, 348], [1829, 1985, 154], [1985, 2172, 0],
] as const;
const streetWidth = buildings.reduce((sum, [x, end]) => sum + end - x, 0);

// Tile positions in the 16-column, 9-row company logo sheet used by the homepage.
const signs = [
  ['Linear', 70], ['Notion', 88], ['Lovable', 74], ['Figma', 45],
  ['Airtable', 4], ['LinkedIn', 71], ['Uber', 130], ['Stripe', 122],
  ['OpenAI', 91], ['Replit', 104], ['Perplexity', 93], ['Supabase', 124],
] as const;

export function OnboardingStreet({ step }: { step: number }) {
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
          const [name, tile] = signs[(step + i) % signs.length];
          return (
            <div className="ob-building" key={x} style={{
              width: width / streetWidth * 100 + '%',
              aspectRatio: width / height,
              backgroundSize: `${2172 / width * 100}% ${724 / height * 100}%`,
              backgroundPosition: `${x / (2172 - width) * 100}% bottom`,
              animationDelay: Math.abs(3 - i) * 65 + 'ms',
            }}>
              <span title={name} style={{
                backgroundPosition: `${tile % 16 / 15 * 100}% ${Math.floor(tile / 16) / 8 * 100}%`,
                animationDelay: 320 + Math.abs(3 - i) * 65 + 'ms',
              }} />
            </div>
          );
        })}
      </div>
    </>
  );
}
