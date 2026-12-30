/** Menu and header behaviour shared by every site. */
const menu = document.getElementById('menu') as HTMLDialogElement, btn = document.getElementById('menu-btn')!, head = document.querySelector('.lh')!;
btn.addEventListener('click', () => { if (!menu.open) menu.showModal(); });
menu.querySelector('[data-menu-close]')!.addEventListener('click', () => menu.close());
menu.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) menu.close(); });
menu.addEventListener('close', () => btn.focus({ preventScroll: true }));
const solid = () => head.classList.toggle('solid', scrollY > 24); addEventListener('scroll', solid, { passive: true }); solid();
