const paths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
  computers:
    '<rect x="4" y="3" width="16" height="13" rx="1"/><path d="m4 16-3 4h22l-3-4M9 20h6"/>',
  headphones: '<path d="M4 14v-3a8 8 0 0 1 16 0v3M4 12H3v7h4v-7H4Zm16 0h1v7h-4v-7h3Z"/>',
  chargers:
    '<rect x="5" y="8" width="11" height="12" rx="2"/><path d="M8 8V3m5 5V3m3 11h3a2 2 0 0 1 2 2v5M11 11l-2 4h4l-2 3"/>',
  rooms: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 21V8l9-3v16m-4-8h1"/>',
  classrooms:
    '<rect x="3" y="3" width="18" height="12" rx="1"/><path d="M8 15v6m8-6v6M5 21h14M6 7h8m-8 4h5"/>',
  events:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 2 1.4 2.7 3 .4-2.2 2.1.5 3-2.7-1.4-2.7 1.4.5-3-2.2-2.1 3-.4Z"/>',
  parking: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 18V6h4a4 4 0 0 1 0 8H9"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 5h6"/>',
  box: '<path d="m12 3 9 5v9l-9 5-9-5V8l9-5Zm0 9v10M3 8l9 4 9-4M7.5 5.5l9 5"/>',
  history: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6m3-4v6l4 2"/>',
  users:
    '<circle cx="9" cy="7" r="4"/><path d="M2 21v-3a7 7 0 0 1 14 0v3M17 4a4 4 0 0 1 0 8m1 3a6 6 0 0 1 4 6"/>',
  logout: '<path d="M9 3H4v18h5m5-14 5 5-5 5M8 12h13"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  pin: '<path d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
  card: '<rect x="2" y="4" width="20" height="16" rx="2"/><circle cx="8" cy="10" r="2"/><path d="M5 16a3 3 0 0 1 6 0m3-7h5m-5 4h5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.box}</svg>`;
export function illustration(category) {
  if (category === 'computers')
    return '<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="30" y="13" width="100" height="68" rx="5" fill="#363c53"/><rect x="36" y="19" width="88" height="55" rx="1" fill="#aabbd7"/><path d="m36 74 88-55v55Z" fill="#768baa"/><path d="M30 81h100l21 17H9Z" fill="#b7becb"/><path d="M9 98h142l-5 5H14Z" fill="#747d92"/><path d="M63 87h34l6 6H57Z" fill="#9199ad"/></svg>';
  if (category === 'headphones')
    return '<svg viewBox="0 0 160 110" aria-hidden="true"><path d="M43 70V49a37 37 0 0 1 74 0v21" fill="none" stroke="#42445d" stroke-width="12"/><path d="M43 48a37 37 0 0 1 74 0" fill="none" stroke="#79758c" stroke-width="5"/><rect x="30" y="55" width="28" height="43" rx="10" fill="#3e4055"/><rect x="102" y="55" width="28" height="43" rx="10" fill="#3e4055"/><rect x="48" y="60" width="10" height="33" rx="4" fill="#777187"/><rect x="102" y="60" width="10" height="33" rx="4" fill="#777187"/></svg>';
  if (category === 'chargers')
    return '<svg viewBox="0 0 160 110" aria-hidden="true"><path d="M86 76h26c29 0 29-46 1-46h-6" fill="none" stroke="#7f8597" stroke-width="5"/><rect x="38" y="31" width="52" height="59" rx="10" fill="#fefefe" stroke="#b9bdca" stroke-width="2"/><path d="M50 31V14m25 17V14" stroke="#798294" stroke-width="6"/><path d="m67 45-12 19h15l-8 15" fill="none" stroke="#9b81b8" stroke-width="3"/><rect x="97" y="24" width="14" height="13" rx="3" fill="#4e5368"/></svg>';
  return `<svg viewBox="0 0 160 110" aria-hidden="true"><rect x="30" y="12" width="100" height="86" rx="12" fill="#e9e0f3"/>${category === 'parking' ? '<rect x="48" y="22" width="64" height="65" rx="8" fill="#7f60a5"/><path d="M70 76V34h15a12 12 0 0 1 0 24H70" stroke="white" stroke-width="7" fill="none"/>' : category === 'events' ? '<rect x="44" y="30" width="72" height="58" rx="5" fill="white" stroke="#9c83b6" stroke-width="2"/><path d="M44 45h72M60 22v16m40-16v16" stroke="#82609f" stroke-width="5"/><path d="m80 53 5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2Z" fill="#ae8bce"/>' : '<rect x="45" y="27" width="70" height="37" rx="3" fill="#7e679c"/><path d="M55 37h48m-48 9h34" stroke="#d1c0e0" stroke-width="3"/><path d="M42 83h76M54 76v19m52-19v19" stroke="#9d8cae" stroke-width="5"/><rect x="52" y="70" width="56" height="9" rx="3" fill="#c2b2d2"/>'}</svg>`;
}
