/**
 * Website inbox listing. The shared fetchInboundEmails helper stops at 50 rows
 * (the mobile app's page), which hid older mail and made search miss it.
 * This loads every inbound row the list needs, in pages, without the HTML body.
 */
import { isNetworkError } from '@/lib/offline';
import { supabase } from '@/lib/supabase';
import type { InboundEmail } from '@/lib/resend';
import { escapeIlike } from '@web/pages/inbox/inboxList';

const LIST_COLS = 'id, user_id, from_email, from_name, to_email, subject, body_text, message_id, thread_id, is_starred, is_archived, is_read, received_at';
const CHUNK = 200;

const asBool = (v: unknown) => v === true;

function normalize(row: Record<string, unknown>): InboundEmail {
  return {
    ...(row as unknown as InboundEmail),
    is_starred: asBool(row.is_starred),
    is_archived: asBool(row.is_archived),
    is_read: asBool(row.is_read),
  };
}

async function fetchRange<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += CHUNK) {
    const { data, error } = await build(from, from + CHUNK - 1);
    if (error) {
      if (isNetworkError(error)) throw error;
      return rows;
    }
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < CHUNK) break;
  }
  return rows;
}

/** Every inbound email for the list and client-side search (no HTML body). */
export async function fetchInboxList(userId: string): Promise<InboundEmail[]> {
  try {
    const rows = await fetchRange<Record<string, unknown>>((from, to) =>
      supabase
        .from('inbound_emails')
        .select(LIST_COLS)
        .eq('user_id', userId)
        .order('received_at', { ascending: false })
        .range(from, to),
    );
    return rows.map(normalize);
  } catch (e) {
    if (isNetworkError(e)) throw e;
    return [];
  }
}

/** IDs whose HTML body contains the query, for mail whose plain text is empty. */
export async function fetchInboxHtmlMatchIds(userId: string, query: string): Promise<string[]> {
  const q = query.trim();
  if (!q) return [];
  const pattern = `%${escapeIlike(q)}%`;
  try {
    const rows = await fetchRange<{ id: string }>((from, to) =>
      supabase
        .from('inbound_emails')
        .select('id')
        .eq('user_id', userId)
        .ilike('body_html', pattern)
        .range(from, to),
    );
    return rows.map(r => r.id);
  } catch (e) {
    if (isNetworkError(e)) throw e;
    return [];
  }
}
