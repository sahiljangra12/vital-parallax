/** Menu and header behaviour shared by every site. */
const menu = document.getElementById('menu') as HTMLDialogElement, btn = document.getElementById('menu-btn')!, head = document.querySelector('.lh')!;
btn.addEventListener('click', () => { if (!menu.open) menu.showModal(); });
menu.querySelector('[data-menu-close]')!.addEventListener('click', () => menu.close());
menu.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) menu.close(); });
menu.addEventListener('close', () => btn.focus({ preventScroll: true }));
const solid = () => head.classList.toggle('solid', scrollY > 24); addEventListener('scroll', solid, { passive: true }); solid();
/** The light and dark switch in the header. Sites with their own switch in the footer keep it: this one presses it. */
const root = document.documentElement, key = (head as HTMLElement).dataset.themeKey, own = document.querySelector<HTMLButtonElement>('.lf-theme');
const bar = () => { const m = document.querySelector<HTMLMetaElement>('meta[name=theme-color]'); if (m) m.content = root.dataset.theme === 'light' ? '#FFFFFF' : '#000000'; };
const flip = () => { root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light'; try { localStorage.setItem(key!, root.dataset.theme); } catch { /* storage is blocked */ } dispatchEvent(new Event('themechange')); };
if (key) own?.addEventListener('click', flip);
bar(); new MutationObserver(bar).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
document.querySelectorAll<HTMLButtonElement>('[data-theme-switch]').forEach((b) => b.addEventListener('click', () => (key ? flip() : own?.click())));
