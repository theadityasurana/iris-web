import type { InboundEmail, SentEmail } from '@/lib/resend';
import type { MailItem } from '@/lib/mail-classify';

/** Threads shown on one inbox page. */
export const INBOX_PAGE_SIZE = 20;

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Escape LIKE wildcards so a typed % or _ is matched literally. */
export function escapeIlike(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function mailMatchesQuery(item: MailItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const d = item.data as InboundEmail & SentEmail;
  const html = item.kind === 'inbound' && d.body_html ? stripHtmlToText(d.body_html) : '';
  return [d.subject, d.from_email, d.from_name, d.to_email, d.body_text, html]
    .some(v => (v || '').toLowerCase().includes(q));
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize) || 1);
  const safePage = total === 0 ? 0 : Math.min(Math.max(0, page), pageCount - 1);
  const start = safePage * pageSize;
  const pageItems = items.slice(start, start + pageSize);
  return {
    pageItems,
    page: safePage,
    pageCount,
    from: total === 0 ? 0 : start + 1,
    to: total === 0 ? 0 : start + pageItems.length,
    total,
  };
}

export function pageIndexForId(ids: string[], id: string, pageSize: number): number {
  const i = ids.indexOf(id);
  return i < 0 ? 0 : Math.floor(i / pageSize);
}
