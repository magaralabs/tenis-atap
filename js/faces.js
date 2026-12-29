// Empat pemain orisinal + empat lawan memakai wajah yang sama di HP dan di papan skor.
const CHARS = [
  { id: 'oren', name: 'Oren', kind: 'Kucing oren', color: '#ee7d22', dark: '#b9500e', light: '#ffe3bd', shirt: '#1d6f8c' },
  { id: 'embek', name: 'Embek', kind: 'Kambing', color: '#efe6d6', dark: '#b7a68c', light: '#fffaf0', shirt: '#c8323c' },
  { id: 'jago', name: 'Jago', kind: 'Ayam jago', color: '#a63a1e', dark: '#6b1f12', light: '#f4c04a', shirt: '#2a4d9b' },
  { id: 'cicak', name: 'Cici', kind: 'Cicak', color: '#a9b84a', dark: '#6d7c26', light: '#eef0b4', shirt: '#7d3c98' },
];
const eye = (x, y, r = 5) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.35}" fill="#2a1712"/><circle cx="${x + r * .35}" cy="${y - r * .5}" r="${r * .36}" fill="#fff"/>`;
const FACES = {
  oren: (c) => `<path d="M17 45 14 11 41 27zM83 45 86 11 59 27z" fill="${c.color}"/><path d="M21 36 20 20 33 28zM79 36 80 20 67 28z" fill="#ffb5a0"/><ellipse cx="50" cy="55" rx="39" ry="34" fill="${c.color}"/><path d="M44 22h12l-3 15h-6zM12 52l15 3-14 5zM88 52l-15 3 14 5z" fill="${c.dark}"/><ellipse cx="50" cy="68" rx="19" ry="14" fill="${c.light}"/>${eye(33, 51)}${eye(67, 51)}<path d="M45 61h10l-5 5z" fill="#c2453a"/><path d="M50 66v4m0 0q-6 6-10 1m10-1q6 6 10 1" stroke="#2a1712" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  embek: (c) => `<path d="M34 30Q22 20 24 5q12 6 18 22zM66 30Q78 20 76 5q-12 6-18 22z" fill="#8a7458"/><path d="M26 44Q4 40 3 58q14 8 25 0zM74 44q22-4 23 14-14 8-25 0z" fill="${c.dark}"/><path d="M50 22c22 0 27 18 24 36-2 18-12 30-24 30S28 76 26 58C23 40 28 22 50 22z" fill="${c.color}"/><path d="M38 27q12-12 24 0-4 9-12 7-8 2-12-7z" fill="#fff"/><ellipse cx="50" cy="71" rx="15" ry="13" fill="#e9bfa9"/><path d="M44 84q6 18 12 0z" fill="${c.dark}"/>${eye(37, 50, 4.6)}${eye(63, 50, 4.6)}<circle cx="45" cy="68" r="1.9" fill="#6d3d31"/><circle cx="55" cy="68" r="1.9" fill="#6d3d31"/><path d="M44 76q6 4 12 0" stroke="#6d3d31" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  jago: (c) => `<path d="M35 26Q28 8 41 13 46-2 54 11q13-6 11 14z" fill="#e0262b"/><path d="M50 18c24 0 32 18 30 38-1 20-13 32-30 32S21 76 20 56C18 36 26 18 50 18z" fill="${c.color}"/><path d="M22 66q28 22 56 0-2 22-28 23-26-1-28-23z" fill="${c.light}"/><ellipse cx="34" cy="46" rx="10" ry="11" fill="#fff"/><ellipse cx="66" cy="46" rx="10" ry="11" fill="#fff"/>${eye(36, 47, 4.4)}${eye(64, 47, 4.4)}<path d="M50 48 36 60q14 10 28 0z" fill="#ffb81c"/><path d="M37 60q13 8 26 0l-13 9z" fill="#d98a06"/><path d="M42 68q8 24 16 0-8 5-16 0z" fill="#e0262b"/><path d="m24 34 13 4M76 34l-13 4" stroke="${c.dark}" stroke-width="4" stroke-linecap="round"/>`,
  cicak: (c) => `<ellipse cx="50" cy="60" rx="43" ry="29" fill="${c.color}"/><circle cx="25" cy="36" r="17" fill="${c.color}"/><circle cx="75" cy="36" r="17" fill="${c.color}"/><circle cx="25" cy="35" r="12" fill="#fff6c9"/><circle cx="75" cy="35" r="12" fill="#fff6c9"/><ellipse cx="27" cy="36" rx="4.4" ry="9" fill="#241910"/><ellipse cx="73" cy="36" rx="4.4" ry="9" fill="#241910"/><circle cx="29" cy="31" r="2" fill="#fff"/><circle cx="75" cy="31" r="2" fill="#fff"/><path d="M12 66q38 30 76 0-6 24-38 24T12 66z" fill="${c.light}"/><path d="M13 64q37 23 74 0" stroke="#4d5a17" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M45 53h.1M55 53h.1" stroke="#4d5a17" stroke-width="3.6" stroke-linecap="round"/><g fill="${c.dark}"><circle cx="50" cy="38" r="3"/><circle cx="41" cy="43" r="2.2"/><circle cx="60" cy="43" r="2.2"/></g>`,
};
const face = (i) => { const c = CHARS[i] || CHARS[0]; return `<svg viewBox="-2 -4 104 104" aria-hidden="true">${FACES[c.id](c)}</svg>`; };
const FOES = [
  { char: 3, name: 'Cici', level: 'Santai', stage: 'pagi', speed: 1.45, react: .42, T: 1.66, spread: .45, err: .13, serve: .15 },
  { char: 1, name: 'Embek', level: 'Lumayan', stage: 'senja', speed: 1.85, react: .32, T: 1.4, spread: .75, err: .07, serve: .5 },
  { char: 2, name: 'Jago', level: 'Galak', stage: 'malam', speed: 2.5, react: .22, T: 1.14, spread: 1, err: .04, serve: .9 },
];
const LENGTHS = [1, 3, 5];
