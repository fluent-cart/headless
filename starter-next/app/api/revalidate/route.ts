/**
 * The store's rebuild hook: FluentCart POSTs {reason, product_ids, sent_at} here about 60 s after a
 * product, price or stock change. Set the hook URL to https://your-site/api/revalidate?secret=<FCT_REVALIDATE_SECRET>
 * (FluentCart → Settings → Storefront API → Rebuild hooks). Every catalog page is rebuilt on its next visit.
 */
import { revalidatePath } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(request: Request) {
  const secret = process.env.FCT_REVALIDATE_SECRET ?? '';
  const given = new URL(request.url).searchParams.get('secret') ?? '';
  if (!secret || !same(given, secret)) {
    return Response.json({ revalidated: false, error: 'Wrong or missing secret.' }, { status: 401 });
  }
  revalidatePath('/', 'layout');
  return Response.json({ revalidated: true });
}
