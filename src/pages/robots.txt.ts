import { url } from '@/server/site'; export const GET = ({ site }: { site: URL }) => new Response(`User-agent: *\nAllow: /\nSitemap: ${new URL(url('sitemap.xml'), site).href}\n`);
