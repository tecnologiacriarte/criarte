// Ícones de traço compartilhados entre a interface React e o demonstrador.
export const iconPaths: Record<string, string> = {
  dashboard: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  calendar: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2 M8 14h2 M14 14h2 M8 18h2',
  conversas: 'M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l-3 2v-9.5A8.5 8.5 0 0 1 10.5 4h2a8.5 8.5 0 0 1 8.5 7.5 M7 11h10 M7 15h6',
  funil: 'M3 4h18l-7 8v7l-4 2v-9z',
  contacts: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M18 8a3 3 0 0 1 0 6 M22 21v-2a4 4 0 0 0-3-3.87',
  reminders: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  records: 'M3 7h7l2 2h9v11H3z M3 7V4h6l2 3 M8 14h8 M8 17h5',
  contract: 'M14 2H5v20h14V7z M14 2v6h5 M8 12h8 M8 16h8 M8 19h4',
  sales: 'M3 7h18l-2 14H5z M8 8V6a4 4 0 0 1 8 0v2 M9 14l2 2 4-4',
  users: 'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2 M12 9a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  arrowRight: 'M4 12h16 M14 6l6 6-6 6',
  arrowUpRight: 'M6 18 18 6 M6 6h12v12',
  plus: 'M12 5v14 M5 12h14',
  logout: 'M9 3H4v18h5 M9 12h12 M16 7l5 5-5 5',
  school: 'M3 10 12 4l9 6v11H3z M9 21v-7h6v7 M8 10h.01 M16 10h.01 M12 1v3',
  check: 'M5 12l4 4L19 6',
  clock: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0 M12 6v6l4 2',
  eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7S2 12 2 12 M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  eyeOff: 'M3 3l18 18 M10.6 5.1A11 11 0 0 1 12 5c7 0 10 7 10 7a17 17 0 0 1-3 4 M6.2 6.2A18 18 0 0 0 2 12s3 7 10 7a12 12 0 0 0 5.8-1.8 M10 10a3 3 0 0 0 4 4',
  menu: 'M4 6h16 M4 12h16 M4 18h16',
  close: 'M6 6l12 12 M18 6 6 18',
  sun: 'M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M4.93 4.93l1.42 1.42 M17.65 17.65l1.42 1.42 M4.93 19.07l1.42-1.42 M17.65 6.35l1.42-1.42',
  moon: 'M20.9 13.1A9 9 0 0 1 10.9 3.1 9 9 0 1 0 20.9 13.1Z',
};

export function iconMarkup(name: string, size = 20) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${iconPaths[name] || iconPaths.school}"/></svg>`;
}
