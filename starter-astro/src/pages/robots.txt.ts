import type { APIRoute } from 'astro';

// Built once with the site. Nothing is disallowed: the per-visitor pages (account,
// checkout, receipt, status) carry <meta name="robots" content="noindex">, and a
// crawler must be allowed to fetch a page to read that.
export const prerender = true;

export const GET: APIRoute = ({ site }) => {
  const base = site ?? new URL('http://localhost:4321');
  const body = ['User-agent: *', 'Allow: /', '', `Sitemap: ${new URL('sitemap-index.xml', base).href}`, ''].join('\n');
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
