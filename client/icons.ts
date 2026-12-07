import type { Hero } from '../shared/game.js';

const svg = (body: string, size = 32) => `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${body}</svg>`;

export function portrait(hero: Hero) {
  if (hero === 'ghostwire') return svg(`
    <path d="M5 41l4-10 10-5h10l10 5 4 10z" fill="#244144" stroke="#111a24" stroke-width="2"/>
    <path d="m10 32 9-4 4 7-6 4H7zm18-2 10 1 3 7H31z" fill="#367b6d"/>
    <path d="M11 25 13 15l6-7 8-2 7 4 4 9-2 11-8 6-10-2z" fill="#2d645e" stroke="#111a24" stroke-width="2"/>
    <path d="m16 21 5-8 8-2 5 6-2 12-5 4-8-3z" fill="#121f2a"/>
    <path d="m18 23 7 1 7-4m-11 8h4m3-2 3-1" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"/>
    <path d="m12 36 8-4 9 7" stroke="#64c7ae" stroke-width="2" fill="none"/>
  `, 48);
  if (hero === 'bulwark') return svg(`
    <path d="M2 41l4-11 10-4h16l10 4 4 11z" fill="#875447" stroke="#111a24" stroke-width="2"/>
    <path d="m6 31 10-3 2 9H4zm26-3 10 3 2 6H30z" fill="#f4c9a2" stroke="#342526" stroke-width="1.5"/>
    <path d="m12 15 6-6h13l6 6-2 16-5 4H18l-5-5z" fill="#a05a42" stroke="#111a24" stroke-width="2"/>
    <path d="m13 15 6-4h11l6 5-2 4-20 1z" fill="#e8c2a4"/>
    <path d="m14 21 6-2h12l3 2-2 6H17z" fill="#2d2d37"/>
    <path d="m18 22 6 2 8-3m-11 10h7" stroke="currentColor" stroke-width="2.05" fill="none"/>
  `, 48);
  return hero === 'volt' ? svg(`
    <path d="M5 41 7 31l10-5h14l10 5 2 10z" fill="#9d7d36" stroke="#111a24" stroke-width="2"/>
    <path d="m10 29 8 2-3 7h-9zm21 2 8-2 4 9h-9z" fill="currentColor"/>
    <path d="m15 13 10-5 9 5 2 12-6 8H18l-6-9z" fill="currentColor" stroke="#111a24" stroke-width="2"/>
    <path d="m14 19 7 2 4-2 10-2-1 8-6 4-9-2z" fill="#263746"/>
    <path d="m18 22 5 2 8-4" stroke="#fff2b5" stroke-width="1.8" fill="none"/>
    <path d="m22 11 5 1-4 5 1-4z" fill="#fff4b5"/>
  `, 48) : svg(`
    <path d="M5 41 9 31l9-5h12l9 5 4 10z" fill="#7554aa" stroke="#111a24" stroke-width="2"/>
    <path d="m9 31 8 2-3 6H6zm22 2 8-2 3 8h-8z" fill="currentColor"/>
    <path d="M12 21C12 6 36 5 36 20l-2 9-9 5-10-5z" fill="currentColor" stroke="#111a24" stroke-width="2"/>
    <path d="M19 9c-8 8-6 17 2 23l-6-3-3-8 1-7z" fill="#7153ad"/>
    <path d="m21 17 13-2-1 10-7 3-6-4z" fill="#272b48"/>
    <path d="m24 22 6-2" stroke="#f9ddff" stroke-width="1.8"/>
  `, 48);
}

export function abilityIcon(hero: Hero, slot: 'shift' | 'ability') {
  if (hero === 'ghostwire' || hero === 'bulwark') {
    const path = hero === 'ghostwire' ? (slot === 'shift' ? 'M2 20h11m-7 5h21m-7-7 7 7-7 4M9 14l6-4 4 4 7 1m-5-7a2 2 0 1 1 4 0 2 2 0 1 1-4 0'
      : 'M5 23v-6l5-3 5 3v6m2 3h10v-5l-5-3m-14-7a2 2 0 1 1 4 0 2 2 0 1 1-4 0m12 2a2 2 0 1 1 4 0 2 2 0 1 1-4 0M2 28h27')
      : (slot === 'shift' ? 'M13 4l12 4v8c0 5-5 9-12 12C7 25 3 21 3 16V8zM9 16h10m-4-4 4 4-4 4'
      : 'M3 24 8 8h16l5 16zm6-10h15M6 19h20m-13-11-2 16m8-16 2 16');
    return svg(`<path d="${path}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  if (hero === 'volt' && slot === 'shift') {
    return svg('<path d="M3 9h9M2 14h7m-5 5h5m5-12h8l-5 7h11L14 27l4-10H9z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  if (hero === 'volt') {
    return svg('<path d="m2 25 8-9 5 3 8-12 1 6 6-7M16 18l3 6 5-2M9 14l-3-2 2-5" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  if (slot === 'shift') {
    return svg('<path d="M15 4a12 12 0 0 0-3 23m5 1a12 12 0 0 0 3-23M10 16h12m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>');
  }
  return svg('<path d="M16 4c10 0 15 12 8 19-5 5-14 3-15-3m7 8C6 28 1 16 8 9c5-5 14-3 15 3m-11 3c2-4 9-2 8 2-1 4-7 4-8 1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>');
}

export function speaker(muted: boolean) {
  return svg(`<path d="M3 12h5l6-5v18l-6-5H3z M${muted ? '20 12l7 8m0-8-7 8' : '20 11c3 3 3 7 0 10m4-14c6 5 6 13 0 18'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`);
}
