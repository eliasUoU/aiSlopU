// Small engraved signs for everything a tank can carry and do. 20x20, drawn as strokes ([0]) and solid parts ([1]).
const NS = 'http://www.w3.org/2000/svg';
const S = {
  // guns
  mourner: ['M3 10h9M12 7.5h5v5h-5z', 'M3 7h4v6H3z'], nail: ['M2 10h16M2 7v6', 'M15 8l4 2-4 2z'], scatter: ['M3 10h5M9 9l6-4M9 10h7M9 11l6 4', 'M15 3.5h3v3h-3zM16 8.5h3v3h-3zM15 13.5h3v3h-3z'],
  skipper: ['M2 5l5 10 5-10 4 9', 'M14.4 12.4h3.6v3.6h-3.6z'], censer: ['M10 1v5M6 6h8M5 9h10l-2 7H7z', 'M8 10.5h4l-1 3.5H9z'], psalm: ['M3 7h11M3 13h11', 'M14 5l4 2-4 2zM14 11l4 2-4 2z'],
  vigil: ['M1 11h18M5 11v5M8 8h6v3', 'M1 9h4v4H1z'], ashhose: ['M2 10h5M7 8v4', 'M8 10c3-5 6-5 11-6-2 3-2 9 0 12-5-1-8-1-11-6z'], mortar: ['M4 16l5-8M9 17l5-8M9 8l5 1M3 17h9', 'M13 2h4v4h-4z'],
  splitbell: ['M10 17v-7M10 10L4 4M10 10l6-6M10 10V3', 'M8 14h4v4H8z'], gaff: ['M2 10h13M15 10l-3-4M15 10l-3 4M15 10h4M2 10c0 3 1 5 3 6', ''], wicks: ['M5 9v8M10 7v10M15 9v8', 'M5 3c2 2.5 1.5 5 0 5s-2-2.5 0-5zM10 1c2 2.5 1.5 5 0 5s-2-2.5 0-5zM15 3c2 2.5 1.5 5 0 5s-2-2.5 0-5z'],
  gutter: ['M10 4a6 6 0 1 0 .1 0M2 18h16M10 8a2 2 0 1 0 .1 0', 'M10 4l3-3v4zM16 10l3 3h-4zM4 10L1 7h4z'], shackle: ['M6 6.5a1.500 2 45 1 0 .1 0M8.500 9a1.500 2 45 1 0 .1 0M11 11.500a1.500 2 45 1 0 .1 0', 'M1 2h5v5H1zM14 13h5v5h-5z'],
  winch: ['M8 4a6 6 0 1 0 .1 0M8 10l5-6M14 10h5', 'M12 2l4 1-2 3zM6.500 8.500h3v3h-3z'], revenant: ['M2 5h11a5 5 0 0 1 0 10H6', 'M8 11v8l-6-4z'], glass: ['M3 2h14v16H3zM10 9L3 4M10 9l7-4M10 9l-3 9M10 9l6 9', 'M8 7l4 0-1 4-3-1z'],
  // passive arms
  hive: ['M10 1v3M5 8h10M4 12h12', 'M7 4h6l3 5-1 6-3 3H8l-3-3-1-5zM9 13v3h2v-3z'], toller: ['M1 8c2-4 5-4 7-2M19 8c-2-4-5-4-7-2M5 15h10', 'M10 4c4 0 3 6 5 10H5c2-4 1-10 5-10zM9 16h2v2H9z'], magpie: ['M6 17l2-4M10 17v-4', 'M1 8l5-1c1-4 6-4 7-1l6 8-7-2c-3 2-7 1-8-3zM1 11a1.500 1.500 0 1 0 .1 0z'],
  hound: ['M4 11l-2 6M7 12v5M13 12l1 5M15 11l3 5M4 9L1 5', 'M3 8h10l2-4 1 2 3 1-1 3h-3l-2 3H4z'], spindle: ['M1 19L8 12', 'M12 2l1.500 2.500 3-.5-.5 3L19 8.500 16 10l.5 3-3-.5L12 15l-1.500-2.500-3 .5.5-3L5 8.500 8 7l-.5-3 3 .5z'], warden: ['M2 10a8 8 0 0 1 4-7M14 17a8 8 0 0 0 4-7', 'M10 3l5 2v5c0 4-2 6-5 7-3-1-5-3-5-7V5z'],
  rattle: ['M4 16h12M7 16l1-5h4l1 5M10 9l7-5M11 11l7-5', 'M6 8h6v4H6z'], flail: ['M3 17l3-3M7 13l2-2M10 10l1-1', 'M14.5 2.5l1 1.7 2-.2-.2 2 1.7 1-1.7 1 .2 2-2-.2-1 1.7-1-1.7-2 .2.2-2-1.7-1 1.7-1-.2-2 2 .2z'], crow: ['M12 13l-1 4M9 13v4', 'M2 11c4 0 4-6 9-6 2 0 3 1 3.5 2L19 8l-4 1c0 4-3 5-6 5-3 0-4-1-7-3z'],
  bellows: ['M3 5l10 3v4L3 15zM6 6v8M9 7v6', 'M13 9h6v2h-6z'], lamp: ['M10 1v3M6 5h8M6 5l-1 9h10l-1-9M4 17h12', 'M10 7c2 2.5 2 5 0 5s-2-2.5 0-5z'], dripper: ['M3 4h14v4H3z', 'M10 10c3 4 3 7 0 7s-3-3 0-7z'],
  mirror: ['M4 3h9v14H4zM16 6l3-3M16 10h3M16 14l3 3', 'M6 5h3L6 11z'], stitcher: ['M3 17L15 5M4 7l4 4M8 3l4 4M12 13l4 4', 'M14 2l4 4-3 1-2-2z'],
  // items
  grease: ['M7 2h6v3H7zM5 7h10v10H5z', 'M10 9c2.5 3 2 5.5 0 5.5S7.5 12 10 9z'], casket: ['M7 2h6l3 5-3 11H7L4 7z', 'M9 6h2v2h2v2h-2v4H9v-4H7V8h2z'], satchel: ['M3 7h14v10H3zM6 7c0-6 8-6 8 0', 'M8 10h4v4H8z'],
  wide: ['M10 6V1M10 19v-5M6 10H1M19 10h-5M4 4l3 3M16 16l-3-3M16 4l-3 3M4 16l3-3', 'M8 8h4v4H8z'], draught: ['M2 6h10c4 0 4-4 1-4M2 10h14M2 14h9c4 0 4 4 1 4', ''], echo: ['M3 4l5 11 4-11M13 10a4 4 0 0 1 0 6M16 8a7 7 0 0 1 0 10', ''],
  ram: ['M2 4h9v12H2zM2 4l9 12M11 4L2 16', 'M12 6l7 4-7 4z'], pull: ['M10 10c0-2 3-2 3 0 0 4-6 4-6 0 0-6 9-6 9 0 0 8-12 8-12 0C4 5 6 2 10 2', ''], spare: ['M3 3v14M17 3v14M3 17h14', 'M5 15V8l1.5-2L8 8v7zM9 15V8l1.5-2L12 8v7zM13 15V8l1.5-2L16 8v7z'],
  penny: ['M10 3a7 7 0 1 1-5 2M5 1v4h4', 'M9 7h2v6H9z'], door: ['M6 2h8l3 5-3 11H6L3 7z', 'M9 5h2v3h3v2h-3v5H9v-5H6V8h3z'], rivets: ['M3 3h14v14H3z', 'M5 5h3v3H5zM12 5h3v3h-3zM5 12h3v3H5zM12 12h3v3h-3z'],
  casing: ['M4 17V8l6-6 6 6v9zM4 13h12', 'M8 15V9l2-2 2 2v6z'], chill: ['M10 1v18M2 5.5l16 9M18 5.5l-16 9M7 2l3 3 3-3M7 18l3-3 3 3', ''], oath: ['M2 9a5 5 0 1 0 10 0A5 5 0 1 0 2 9M8 11a5 5 0 1 0 10 0A5 5 0 1 0 8 11', ''],
  share: ['M10 9V3M10 9l-6 5M10 9l6 5', 'M8 1h4v4H8zM2 13h4v4H2zM14 13h4v4h-4z'], gears: ['M10 5a5 5 0 1 0 .1 0M10 1v4M10 15v4M1 10h4M15 10h4M3.5 3.5l3 3M13.5 13.5l3 3M16.5 3.5l-3 3M6.5 13.5l-3 3', 'M8.5 8.5h3v3h-3z'], spurs: ['M2 14h16', 'M2 13l2-7 2 7zM8 13l2-7 2 7zM14 13l2-7 2 7z'],
  psalter: ['M10 5c-2-2-5-2-8-1v12c3-1 6-1 8 1 2-2 5-2 8-1V4c-3-1-6-1-8 1zM10 5v12', 'M4 7h4v1.5H4zM12 7h4v1.5h-4zM4 10.5h4V12H4z'], thorns: ['M1 13h18', 'M3 13L2 4l4 9zM8.5 13L10 2l1.5 11zM14 13l4-9-1 9z'], tally: ['M4 3v14M8 3v14M12 3v14M16 3v14M1 14L19 6', ''],
  widowbell: ['M10 1v2M3 15h14c-3-3-2-6-3-9-1-3-7-3-8 0-1 3 0 6-3 9z', 'M8 16h4v3H8z'], saint: ['M10 1a4 2 0 1 0 .1 0', 'M10 6a2.5 2.5 0 1 1-.1 0zM5 18c0-5 2-6 5-6s5 1 5 6z'], crown: ['M3 17h14M3 17V9l4 4 3-6 3 6 4-4v8', 'M3 3c1.5 2 1 4 0 4s-1.5-2 0-4zM10 1c1.5 2 1 4 0 4S8.5 3 10 1zM17 3c1.5 2 1 4 0 4s-1.5-2 0-4z'],
  engine: ['M10 17C2 11 2 4 6 4c2 0 4 2 4 3 0-1 2-3 4-3 4 0 4 7-4 13z', 'M8 8h4l-1 6H9z'], plate: ['M4 18V8c0-8 12-8 12 0v10zM10 2v16M4 11h12', 'M12 12h2v2h-2z'], racer: ['M1 6h5M1 10h7M1 14h5', 'M8 4h4l7 6-7 6H8l5-6z'],
  glut: ['M3 6h14v8H3zM7 6v8M13 6v8', 'M8 8h4v4H8z'], hair: ['M3 6h14M12 6c0 6-2 8-5 9', 'M3 4h3v5H3z'], fever: ['M7 3v9a4 4 0 1 0 6 0V3c0-2-6-2-6 0z', 'M9 7h2v6h1.5v3h-5v-3H9z'],
  blind: ['M2 10c5-7 11-7 16 0-5 7-11 7-16 0zM3 17L17 3', 'M8 8h4v4H8z'], pact: ['M5 2h10v16H5zM8 6h4M8 9h4', 'M8 12h4v4H8z'], magnet: ['M4 2v9a6 6 0 0 0 12 0V2h-4v9a2 2 0 0 1-4 0V2z', 'M4 2h4v3H4zM12 2h4v3h-4z'],
  tithe: ['M2 8h16v9H2zM4 8l2-4h8l2 4', 'M7 11h6v2H7z'], candle: ['M7 9h6v9H7zM10 9V7', 'M10 1c2.5 3 1.5 5.5 0 5.5S7.5 4 10 1z'], lead: ['M4 2h12v16H4zM7 2v16', 'M9 6h5v2H9zM9 10h5v2H9z'],
  chainbox: ['M3 8h14v9H3zM10 8v9M6 1h3v4H6zM11 3h3v5h-3z', ''], map: ['M2 4l5-2 6 2 5-2v14l-5 2-6-2-5 2zM7 2v14M13 4v14', ''], key: ['M6 6a4 4 0 1 0 .1 0M9 12l8 0M14 12v4M17 12v3', ''],
  canary: ['M8 15l-1 4M11 15l1 4', 'M3 7c0-4 6-5 7-1l8 8c-6 2-14 2-14-5L1 8z'], alms: ['M2 8h16c0 6-4 9-8 9S2 14 2 8z', 'M8 2h4v4H8z'], shroud: ['M10 2C4 2 4 8 4 18l3-2 3 2 3-2 3 2C16 8 16 2 10 2z', 'M7 8h2v2H7zM11 8h2v2h-2z'],
  root: ['M10 1v8M10 9c-1 5-5 4-6 9M10 9c1 5 5 4 6 9M10 9v10', ''], lantern: ['M10 1v3M5 5h10l1 4-1 8H5L4 9z', ''],
  metronome: ['M7 2h6l3 16H4zM10 15L15 3M5 13h10', 'M12 7l3 1-1 3-3-1z'], splint: ['M2 8h9v9H2zM2 8l9 9M11 8l-9 9', 'M12 7l6-5-4 7zM13 10l6 1-6 1z'], kneel: ['M2 17h16M5 17v-4h10v4', 'M8 2h4v7h3l-5 4-5-4h3z'], cinders: ['M2 6h16', 'M3 9c2 3 2 7 0 8-2-1-2-5 0-8zM10 7c3 4 3 9 0 11-3-2-3-7 0-11zM17 9c2 3 2 7 0 8-2-1-2-5 0-8z'],
  lastword: ['M3 3h14v10H9l-4 5v-5H3z', 'M9 5h2v4H9zM9 10h2v2H9z'], twin: ['M8 10h4', 'M1 10l5-3v6zM19 10l-5-3v6z'], moth: ['M10 5v11M10 5L8 1M10 5l2-4', 'M9 7L1 4l1 8 7-1zM11 7l8-3-1 8-7-1zM9 12l-5 5 5-2zM11 12l5 5-5-2z'], poacher: ['M10 1v9M7 1h6', 'M6 9h8v5l-4 5-4-5z'],
  hourglass: ['M4 2h12M4 18h12M5 2c0 5 4 6 4 8s-4 3-4 8M15 2c0 5-4 6-4 8s4 3 4 8M12 7l4 3', 'M7 17c0-3 6-3 6 0zM8 5h4l-2 3z'], needle: ['M10 2a8 8 0 1 0 .1 0', 'M14 5l-3 6-5 4 3-6z'], die: ['M4 5l10-2 3 11-11 3z', 'M7 7h2v2H7zM12 6h2v2h-2zM8 13h2v2H8zM13 11h2v2h-2z'], nerves: ['M10 19v-7M10 12L4 8M10 12l6-4M4 8L1 9M4 8l0-5M16 8l3 1M16 8V3', 'M8 10h4v4H8z'],
  drum: ['M3 7v8c0 4 14 4 14 0V7M3 7a7 3 0 1 0 14 0 7 3 0 1 0-14 0M3 9l4 8M17 9l-4 8', 'M13 4l5-4 1 1-5 5z'], leech: ['M6 2h8M5 5h10v13H5z', 'M7 15c0-3 5-2 4-5s-3-1-2-3 5 0 4 3 0 7-6 5z'], ledger: ['M3 2h14v16H3zM6 2v16M9 6h5M9 9h5', 'M9 12h5v3H9z'], dowser: ['M10 1v2M10 5v2M10 9v2', 'M10 12l4 4-4 4-4-4z'],
  pawn: ['M3 5h14v10H3zM13 5v10', 'M6 7a1.500 1.500 0 1 0 .1 0zM10 7a1.500 1.500 0 1 0 .1 0zM8 11a1.500 1.500 0 1 0 .1 0z'], bread: ['M2 13c-1-9 17-9 16 0v3H2zM7 8l2 4M11 7l2 4', ''],
  // The Long Below: supplies and kinds of room
  scrap: ['M3 7l5-4 5 2-1 5-6 1zM9 12l5-2 3 4-3 4-5-1z', 'M3 13h4v4H3z'], armor: ['M10 2l7 2.5v5c0 4.5-3.5 7-7 8.5-3.5-1.5-7-4-7-8.5v-5z', 'M9 6h2v8H9z'], life: ['M10 1v3M5 7l2-3h6l2 3M4 7h12l-2 11H6z', 'M10 8.5c2.6 3 2 6 0 6s-2.6-3 0-6z'],
  kstart: ['M3 3v14h14M3 3h4v4h4v4h4v4h2', ''], kfight: ['M4 4l12 12M16 4L4 16', 'M2 2l5 1-4 4zM18 2l-5 1 4 4z'], khard: ['M4 10a6 6 0 1 1 12 0v3h-3v4H7v-4H4z', 'M6.5 8.5h3v3h-3zM10.5 8.5h3v3h-3z'], kcache: ['M2 7h16v10H2zM2 7l3-4h10l3 4', 'M8 9h4v4H8z'],
  kshop: ['M1 4h3l2 9h10l2-7H5', 'M6 15h3v3H6zM13 15h3v3h-3z'], kshrine: ['M3 18h14M5 18v-5h10v5', 'M10 2c3 3.5 2.4 8 0 8S7 5.500 10 2z'], kvault: ['M4 9h12v9H4zM6.500 9V6a3.500 3.500 0 0 1 7 0v3', 'M9 11.500h2v4H9z'], ksecret: ['M2 10c5-7 11-7 16 0-5 7-11 7-16 0z', 'M8 8h4v4H8z'],
  kboss: ['M4 11a6 5 0 1 1 12 0v3h-3v4H7v-4H4zM4 6L3 1l4 3 3-3 3 3 4-3-1 5', 'M6.500 9.500h3v3h-3zM10.500 9.500h3v3h-3z'],
  klift: ['M3 18V5l7-3 7 3v13M10 2v5', 'M7.5 7.500h5l1.500 3-1.500 6.500h-5L6 10.500z'],
  // abilities, in class order
  skill0: ['M2 17h16M5 17V8M10 17V5M15 17V8', 'M5 2c2 2.5 1.5 5 0 5S3 4.5 5 2zM10 0c2 2.5 1.5 5 0 5S8 2.5 10 0zM15 2c2 2.5 1.5 5 0 5s-2-2.5 0-5z'], skill1: ['M1 6h6M1 10h6M1 14h6', 'M9 3l10 7-10 7z'],
  skill2: ['M2 10h6M1 5h4M1 15h4', 'M7 3h4l6 7-6 7H7l5-7z'], skill3: ['M1 8h18M4 12h1M15 12h1M7 16h1M13 15h1', 'M8 1h4v5h3l-5 6-5-6h3z'],
};
/** An engraved sign by key; unknown keys get a plain rivet. */
export function icon(key, cls = '') {
  const s = document.createElementNS(NS, 'svg'), [a, b] = S[key] || ['M10 4a6 6 0 1 0 .1 0', 'M8.5 8.5h3v3h-3z'];
  s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico ' + cls);
  s.innerHTML = `<path d="${a}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>${b ? `<path d="${b}" fill="currentColor"/>` : ''}`;
  return s;
}
export const hasIcon = key => Object.hasOwn(S, key);
