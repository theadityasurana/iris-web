/** Pure helpers for paging and enriching the website applications list. */
export const APPLICATION_PAGE_SIZE = 200;

export async function collectPages<T>(
  fetchPage: (from: number, to: number) => Promise<T[]>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += APPLICATION_PAGE_SIZE) {
    const batch = await fetchPage(from, from + APPLICATION_PAGE_SIZE - 1);
    rows.push(...batch);
    if (batch.length < APPLICATION_PAGE_SIZE) break;
  }
  return rows;
}

export function chunkList<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export function enrichApplications<T extends { company_name?: string | null }>(
  applications: T[],
  companies: { name?: string | null; logo_url?: string | null; website?: string | null }[],
): (T & { company_logo_url: string | null })[] {
  const companyDataMap = new Map<string, { logo_url?: string; website?: string }>();
  for (const company of companies) {
    if (!company.name) continue;
    companyDataMap.set(company.name.toLowerCase(), {
      logo_url: company.logo_url ?? undefined,
      website: company.website ?? undefined,
    });
  }
  return applications.map((app) => {
    const companyKey = (app.company_name || '').toLowerCase();
    const companyData = companyDataMap.get(companyKey);
    let logoUrl: string | null = companyData?.logo_url || null;
    if (!logoUrl) {
      const domain = companyData?.website
        ? companyData.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
        : (app.company_name || '').toLowerCase().replace(/[^a-z0-9]/g, '') + '.com';
      logoUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`;
    }
    return { ...app, company_logo_url: logoUrl };
  });
}
