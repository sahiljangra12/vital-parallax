import { released } from '@/content/research'; import { STATIC } from '@/server/routes';
export const GET = () => new Response(JSON.stringify([...STATIC.filter(s => s[0]).map(([u, t]) => ({ u, t, k: 'Page' })), { u: 'workspace/', t: 'Saved items', k: 'Page' }, ...released.map(s => ({ u: `research/${s.id}/`, t: s.title, k: 'Research' }))]), { headers: { 'content-type': 'application/json' } });
