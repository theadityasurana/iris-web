/**
 * How city-page jobs are sorted into fields, by title. A job goes to the first field whose
 * pattern matches (in ORDER), so the counts add up to the total; "other" takes the rest.
 * The same function sorts the tile counts and the listings, so the two always agree.
 */
export const ORDER = ['software', 'core', 'marketing', 'sales', 'finance', 'people', 'operations', 'product'];

export const PATTERNS = {
  software: '\\b(software|developer|sde|sdet|devops|sre|site reliability|full[ -]?stack|front[ -]?end|back[ -]?end|data (engineer|scientist|science)|machine learning|ml|ai engineer|cloud|security engineer|cyber|qa|test engineer|android|ios|platform engineer|infrastructure|technical staff|programmer|architect)\\b',
  core: '\\b(mechanical|electrical|civil|electronics|hardware|firmware|vlsi|asic|rtl|manufacturing|chemical|structural|nurse|nursing|doctor|physician|clinical|medical|pharmacist|therapist|technician)\\b',
  marketing: '\\b(marketing|designer|design|content|seo|brand|creative|copywriter|social media|communications|growth)\\b',
  sales: '\\b(sales|business development|account executive|account manager|bdr|sdr|partnerships|pre[- ]?sales|relationship manager)\\b',
  finance: '\\b(finance|financial|accountant|accounting|accounts|audit|auditor|tax|treasury|payroll|credit|risk)\\b',
  people: '\\b(hr|human resources|recruiter|recruiting|talent|people|customer (support|success|service)|support|legal|counsel|compliance)\\b',
  operations: '\\b(operations|supply chain|logistics|procurement|warehouse|inventory|sourcing|buyer|facilities)\\b',
  product: '\\b(product|program manager|project manager|analyst|analytics|consultant|sap|scrum)\\b',
};

/** Shown on the field tiles, in this order. */
export const FIELDS = {
  software: { name: 'Software & Data', roles: 'Developers, DevOps, data, AI, QA' },
  product: { name: 'Product & Analytics', roles: 'Product, programme, analyst, consulting' },
  sales: { name: 'Sales & Business', roles: 'Sales, business development, accounts' },
  marketing: { name: 'Marketing & Design', roles: 'Marketing, design, content, growth' },
  finance: { name: 'Finance & Accounts', roles: 'Finance, accounting, audit, risk' },
  operations: { name: 'Operations & Supply Chain', roles: 'Operations, logistics, procurement' },
  people: { name: 'HR, Support & Legal', roles: 'Recruiting, customer success, legal' },
  core: { name: 'Engineering & Healthcare', roles: 'Mechanical, electrical, civil, clinical' },
  other: { name: 'Everything else', roles: 'Roles that fit none of the above' },
};

const REGEX = ORDER.map(k => [k, new RegExp(PATTERNS[k], 'i')]);

export const fieldOf = title => REGEX.find(([, re]) => re.test(title))?.[0] ?? 'other';
