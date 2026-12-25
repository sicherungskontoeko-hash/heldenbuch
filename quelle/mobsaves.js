/* ---------- Rettungswürfe der Monster (STÄ, GES, KON, INT, WEI, CHA) aus dem SRD 5.2.1; nur Gegner ohne Eintrag brauchen den Bonus von Hand ---------- */
const MOB_SAVES = {
  wundenspiegel: [4, 2, 4, -1, 2, -2],
  acolyte: [2, 0, 1, 0, 2, 0],
  'adult-red': [8, 6, 7, 3, 7, 6],
  'air-elemental': [2, 5, 2, -2, 0, -2],
  'animated-armor': [2, 0, 1, -5, -4, -5],
  ankheg: [3, 0, 2, -5, 1, -2],
  archmage: [0, 2, 1, 9, 6, 3],
  assassin: [0, 7, 2, 6, 0, 0],
  'awakened-tree': [4, -2, 2, 0, 0, -2],
  balor: [8, 2, 12, 5, 9, 6],
  bandit: [0, 1, 1, 0, 0, 0],
  'bandit-captain': [4, 5, 2, 2, 2, 2],
  'barbed-devil': [6, 3, 7, 1, 5, 5],
  basilisk: [3, -1, 2, -4, -1, -2],
  berserker: [3, 1, 3, -1, 0, -1],
  'black-bear': [2, 1, 2, -4, 1, -2],
  'black-pudding': [3, -3, 3, -5, -2, -5],
  'black-wyrmling': [2, 4, 1, 0, 2, 1],
  'blue-wyrmling': [3, 2, 2, 1, 2, 2],
  boar: [1, 0, 2, -4, -1, -3],
  'bone-devil': [8, 3, 4, 5, 6, 7],
  'brown-bear': [3, 1, 2, -4, 1, -2],
  bugbear: [2, 2, 1, -1, 0, -1],
  centaur: [4, 2, 2, -1, 1, 0],
  chimera: [4, 0, 4, -4, 2, 0],
  'clay-golem': [5, -1, 4, -4, -1, -5],
  'cloud-giant': [8, 0, 10, 1, 7, 3],
  commoner: [0, 0, 0, 0, 0, 0],
  couatl: [3, 5, 5, 4, 7, 4],
  crocodile: [2, 0, 3, -4, 0, -3],
  'cult-fanatic': [0, 2, 1, 0, 4, 1],
  cultist: [0, 1, 0, 0, 2, 0],
  darkmantle: [3, 1, 1, -4, 0, -3],
  deva: [4, 4, 4, 3, 9, 9],
  'dire-wolf': [3, 2, 2, -4, 1, -2],
  djinni: [5, 6, 6, 2, 7, 5],
  doppelganger: [0, 4, 2, 0, 1, 2],
  drow: [0, 2, 0, 0, 0, 1],
  druid: [0, 1, 1, 1, 3, 0],
  dryad: [0, 1, 0, 2, 2, 4],
  duergar: [2, 0, 2, 0, 0, -1],
  'dust-mephit': [-3, 2, 0, -1, 0, 0],
  'earth-elemental': [5, -1, 5, -3, 0, -3],
  efreeti: [6, 1, 7, 3, 6, 8],
  ettin: [5, -1, 3, -2, 0, -1],
  'fire-elemental': [0, 3, 3, -2, 0, -2],
  'fire-giant': [7, 3, 10, 0, 2, 5],
  'flesh-golem': [4, -1, 4, -2, 0, -3],
  'flying-sword': [1, 4, 0, -5, -3, -5],
  'frost-giant': [6, -1, 8, -1, 3, 4],
  gargoyle: [2, 0, 3, -2, 0, -2],
  'gelatinous-cube': [2, -4, 5, -5, -2, -5],
  ghast: [3, 3, 0, 0, 2, -1],
  ghost: [-2, 1, 0, 0, 1, 3],
  ghoul: [1, 2, 0, -2, 0, -2],
  'giant-constrictor': [4, 2, 1, -5, 0, -4],
  'giant-crab': [1, 1, 0, -5, -1, -4],
  'giant-eagle': [3, 3, 1, -1, 2, 0],
  'giant-frog': [1, 1, 0, -4, 0, -4],
  'giant-goat': [5, 1, 1, -4, 1, -2],
  'giant-octopus': [3, 1, 1, -3, 0, -3],
  'giant-owl': [1, 2, 1, 0, 4, 0],
  'giant-rat': [-2, 5, 0, -4, 0, -3],
  'giant-scorpion': [3, 1, 2, -5, -1, -4],
  'giant-spider': [2, 3, 1, -4, 0, -3],
  'giant-toad': [2, 1, 1, -4, 0, -4],
  'gibbering-mouther': [0, -1, 3, -4, 0, -2],
  gladiator: [7, 5, 6, 0, 4, 2],
  gnoll: [2, 1, 0, -2, 0, -2],
  goblin: [-1, 2, 0, 0, -1, -1],
  'goblin-boss': [0, 2, 0, 0, -1, 0],
  'gray-ooze': [1, -2, 3, -5, -2, -4],
  'green-hag': [4, 1, 3, 1, 2, 2],
  'green-wyrmling': [2, 3, 1, 2, 2, 1],
  grick: [2, 2, 0, -4, 2, -3],
  griffon: [4, 2, 3, -4, 1, -1],
  guard: [1, 1, 1, 0, 0, 0],
  harpy: [1, 1, 1, -2, 0, 1],
  'hell-hound': [3, 1, 2, -2, 1, -2],
  hezrou: [7, 3, 8, -3, 4, 1],
  'hill-giant': [5, -1, 4, -3, -1, -2],
  hippogriff: [3, 1, 1, -4, 1, -1],
  hobgoblin: [1, 1, 1, 0, 0, -1],
  homunculus: [-3, 2, 2, 0, 2, 0],
  'hunter-shark': [4, 2, 2, -5, 0, -3],
  hydra: [5, 1, 5, -4, 0, -2],
  'ice-mephit': [-2, 1, 0, -1, 0, 1],
  imp: [-2, 3, 1, 0, 1, 2],
  'iron-golem': [7, -1, 5, -4, 0, -5],
  jackal: [-1, 2, 0, -4, 1, -2],
  knight: [3, 0, 4, 0, 2, 2],
  kobold: [-2, 2, -1, -1, -2, -1],
  lamia: [3, 1, 2, 2, 2, 3],
  lich: [0, 10, 10, 12, 9, 3],
  lion: [3, 2, 0, -4, 1, -1],
  lizardfolk: [2, 0, 1, -2, 1, -2],
  mage: [-1, 2, 0, 6, 4, 0],
  mammoth: [10, -1, 8, -4, 0, -2],
  manticore: [3, 3, 3, -2, 1, -1],
  mastiff: [1, 2, 1, -4, 3, -2],
  medusa: [0, 3, 3, 1, 4, 2],
  merfolk: [0, 1, 1, 0, 2, 1],
  mimic: [3, 1, 2, -3, 1, -1],
  minotaur: [4, 0, 3, -2, 3, -1],
  mummy: [3, -1, 2, -2, 3, 1],
  'mummy-lord': [4, 0, 3, 5, 9, 3],
  'night-hag': [4, 2, 3, 3, 2, 3],
  nightmare: [4, 2, 3, 0, 1, 2],
  noble: [0, 1, 0, 1, 2, 3],
  'ochre-jelly': [2, -2, 2, -4, -2, -5],
  ogre: [4, -1, 3, -3, -2, -2],
  'ogre-zombie': [4, -2, 4, -4, 0, -3],
  orc: [3, 1, 3, -2, 0, 0],
  otyugh: [3, 0, 7, -2, 1, -2],
  owlbear: [5, 1, 3, -4, 1, -2],
  panther: [2, 3, 0, -4, 2, -2],
  pegasus: [4, 4, 5, 0, 4, 3],
  'pit-fiend': [8, 8, 7, 6, 10, 7],
  plesiosaurus: [4, 2, 3, -4, 1, -3],
  'polar-bear': [5, 2, 3, -4, 1, -2],
  priest: [3, 0, 1, 1, 3, 1],
  'purple-worm': [9, -2, 11, -5, 4, -3],
  quasit: [-3, 3, 0, -2, 0, 0],
  'red-wyrmling': [4, 2, 3, 1, 2, 2],
  'reef-shark': [2, 2, 1, -5, 0, -3],
  remorhaz: [7, 1, 5, -3, 0, -3],
  roc: [9, 4, 5, -4, 4, -1],
  roper: [4, -1, 3, -2, 3, -2],
  'rug-of-smothering': [3, 2, 0, -5, -4, -5],
  'rust-monster': [1, 1, 1, -4, 1, -2],
  sahuagin: [1, 0, 1, 1, 1, -1],
  satyr: [1, 3, 0, 1, 0, 2],
  scout: [0, 2, 1, 0, 1, 0],
  'sea-hag': [3, 1, 3, 1, 1, 1],
  shadow: [-2, 2, 1, -2, 0, -1],
  'shambling-mound': [4, -1, 3, -3, 0, -3],
  'shield-guardian': [4, -1, 4, -2, 0, -4],
  skeleton: [0, 3, 2, -2, -1, -3],
  specter: [-5, 2, 0, 0, 0, 0],
  sprite: [-4, 4, 0, 2, 1, 0],
  spy: [0, 2, 0, 1, 2, 3],
  stirge: [-3, 3, 0, -4, -1, -2],
  'stone-giant': [6, 5, 8, 0, 4, -1],
  'stone-golem': [6, -1, 5, -4, 0, -5],
  succubus: [-1, 3, 1, 2, 1, 5],
  'swarm-of-rats': [-1, 2, -1, -4, 0, -4],
  thug: [2, 1, 2, 0, 0, 0],
  treant: [6, -1, 5, 1, 3, 1],
  'tribal-warrior': [1, 0, 0, -1, 0, -1],
  troll: [4, 1, 5, -2, -1, -2],
  unicorn: [4, 2, 2, 0, 3, 3],
  vampire: [4, 9, 9, 3, 7, 9],
  'vampire-spawn': [3, 6, 3, 0, 3, 1],
  veteran: [3, 1, 2, 0, 0, 0],
  'violet-fungus': [-4, -5, 0, -5, -4, -5],
  vrock: [3, 5, 4, -1, 4, 2],
  'water-elemental': [4, 2, 4, -3, 0, -1],
  wererat: [0, 3, 1, 0, 0, -1],
  werewolf: [3, 2, 2, 0, 0, 0],
  'white-wyrmling': [2, 2, 2, -3, 2, 0],
  wight: [2, 2, 3, 0, 1, 2],
  'will-o-wisp': [-5, 9, 0, 1, 2, 0],
  'winter-wolf': [4, 1, 2, -2, 1, -1],
  wolf: [2, 2, 1, -4, 1, -2],
  wraith: [-2, 3, 3, 1, 2, 2],
  wyvern: [4, 0, 3, -3, 1, -2],
  'young-black': [4, 5, 3, 1, 3, 2],
  'young-red': [6, 4, 5, 2, 4, 4],
  'young-white': [4, 3, 4, 2, 3, 1],
  zombie: [1, -2, 3, -4, 0, -3]
};
/* ---------- Immun (i), resistent (r), verwundbar (v) gegen Schadensarten aus dem SRD 5.2.1 (PO 25.12.) ---------- */
const MOB_DMG = {
  'adult-red': { i: 'Feuer' },
  'air-elemental': { i: 'Gift Schall', r: 'Wucht Blitz Stich Hieb' },
  'animated-armor': { i: 'Gift Psychisch' },
  archmage: { i: 'Psychisch' },
  assassin: { r: 'Gift' },
  'awakened-tree': { r: 'Wucht Stich', v: 'Feuer' },
  balor: { i: 'Feuer Gift', r: 'Kälte Blitz' },
  'barbed-devil': { i: 'Feuer Gift', r: 'Kälte' },
  'black-pudding': { i: 'Säure Kälte Blitz Hieb' },
  'black-wyrmling': { i: 'Säure' },
  'blue-wyrmling': { i: 'Blitz' },
  'bone-devil': { i: 'Feuer Gift', r: 'Kälte' },
  'clay-golem': { i: 'Säure Gift Psychisch', r: 'Wucht Stich Hieb' },
  couatl: { i: 'Psychisch Gleissend', r: 'Wucht Stich Hieb' },
  deva: { r: 'Gleissend' },
  djinni: { i: 'Blitz Schall' },
  'dust-mephit': { i: 'Gift', v: 'Feuer' },
  'earth-elemental': { i: 'Gift', v: 'Schall' },
  efreeti: { i: 'Feuer' },
  'fire-elemental': { i: 'Feuer Gift', r: 'Wucht Stich Hieb' },
  'fire-giant': { i: 'Feuer' },
  'flesh-golem': { i: 'Blitz Gift' },
  'flying-sword': { i: 'Gift Psychisch' },
  'frost-giant': { i: 'Kälte' },
  gargoyle: { i: 'Gift' },
  'gelatinous-cube': { i: 'Säure' },
  ghast: { i: 'Gift', r: 'Nekrotisch' },
  ghost: { i: 'Nekrotisch Gift', r: 'Säure Wucht Kälte Feuer Blitz Stich Hieb Schall' },
  ghoul: { i: 'Gift' },
  'giant-eagle': { r: 'Nekrotisch Gleissend' },
  'giant-owl': { r: 'Nekrotisch Gleissend' },
  'gray-ooze': { r: 'Säure Kälte Feuer' },
  'green-wyrmling': { i: 'Gift' },
  'hell-hound': { i: 'Feuer' },
  hezrou: { i: 'Gift', r: 'Kälte Feuer Blitz' },
  homunculus: { i: 'Gift' },
  'ice-mephit': { i: 'Kälte Gift', v: 'Feuer' },
  imp: { i: 'Feuer Gift', r: 'Kälte' },
  'iron-golem': { i: 'Feuer Gift Psychisch' },
  lich: { i: 'Nekrotisch Gift', r: 'Kälte Blitz' },
  mimic: { i: 'Säure' },
  mummy: { i: 'Nekrotisch Gift', v: 'Feuer' },
  'mummy-lord': { i: 'Nekrotisch Gift', v: 'Feuer' },
  'night-hag': { r: 'Kälte Feuer' },
  nightmare: { i: 'Feuer' },
  'ochre-jelly': { i: 'Blitz Hieb', r: 'Säure' },
  'ogre-zombie': { i: 'Gift' },
  'pit-fiend': { i: 'Feuer Gift', r: 'Kälte' },
  'polar-bear': { r: 'Kälte' },
  quasit: { i: 'Gift', r: 'Kälte Feuer Blitz' },
  'red-wyrmling': { i: 'Feuer' },
  remorhaz: { i: 'Kälte Feuer' },
  'rug-of-smothering': { i: 'Gift Psychisch' },
  sahuagin: { r: 'Säure Kälte' },
  shadow: { i: 'Nekrotisch Gift', r: 'Säure Kälte Feuer Blitz Schall', v: 'Gleissend' },
  'shambling-mound': { i: 'Blitz', r: 'Kälte Feuer' },
  'shield-guardian': { i: 'Gift' },
  skeleton: { i: 'Gift', v: 'Wucht' },
  specter: { i: 'Nekrotisch Gift', r: 'Säure Wucht Kälte Feuer Blitz Stich Hieb Schall' },
  'stone-golem': { i: 'Gift Psychisch' },
  succubus: { r: 'Kälte Feuer Gift Psychisch' },
  'swarm-of-rats': { r: 'Wucht Stich Hieb' },
  treant: { r: 'Wucht Stich', v: 'Feuer' },
  unicorn: { i: 'Gift' },
  vampire: { r: 'Nekrotisch' },
  'vampire-spawn': { r: 'Nekrotisch' },
  vrock: { i: 'Gift', r: 'Kälte Feuer Blitz' },
  'water-elemental': { i: 'Gift', r: 'Säure Feuer' },
  'white-wyrmling': { i: 'Kälte' },
  wight: { i: 'Gift', r: 'Nekrotisch' },
  'will-o-wisp': { i: 'Blitz Gift', r: 'Säure Wucht Kälte Feuer Nekrotisch Stich Hieb' },
  'winter-wolf': { i: 'Kälte' },
  wraith: { i: 'Nekrotisch Gift', r: 'Säure Wucht Kälte Feuer Stich Hieb' },
  'young-black': { i: 'Säure' },
  'young-red': { i: 'Feuer' },
  'young-white': { i: 'Kälte' },
  zombie: { i: 'Gift' }
};
function mobDmgText(mid) {
  const d = Object.hasOwn(MOB_DMG, mid || '') ? MOB_DMG[mid] : null;
  if (!d) return '';
  return [
    ['Immun', d.i],
    ['Resistent', d.r],
    ['Verwundbar', d.v]
  ]
    .filter((x) => x[1])
    .map(([l, x]) => l + ' gegen ' + x.split(' ').join(', '))
    .join(' · ');
}
const MSAVE_AB = ['STÄ', 'GES', 'KON', 'INT', 'WEI', 'CHA'];
/* Shared NSC saving throws: only known SRD statblocks; SL chooses target and optional advantage/disadvantage. */
const NPC_SAVE_MODES = ['roll', 'rollAdv', 'rollDis'];
function npcSaveSpec(n, ab) {
  const ai = MSAVE_AB.indexOf(ab),
    v = n && Object.hasOwn(MOB_SAVES, n.mid) ? MOB_SAVES[n.mid] : null;
  if (ai < 0 || !Array.isArray(v) || !Number.isSafeInteger(v[ai])) return null;
  const cs = npcConds(n),
    ef = effList().filter((e) => e.tgt === 'n:' + n.id);
  return {
    bonus: v[ai] - (ai === 1 && ef.some((e) => e.spell === 'slow') ? 2 : 0),
    auto: ai <= 1 && cs.some((k) => COND[k]?.fx?.autofail),
    dis: ai === 1 && (cs.includes('restrained') || ef.some((e) => e.spell === 'irresistible-dance')),
    bane: ef.some((e) => e.spell === 'bane')
  };
}
function npcSaveOptions(key, ab) {
  const s = npcSaveSpec(tgtNpc(key), ab);
  if (!s) return '';
  return (
    '<option value="roll">Digital würfeln (' +
    sgn(s.bonus) +
    ')</option><option value="rollAdv">Digital + Vorteil</option><option value="rollDis">Digital + Nachteil</option>'
  );
}
function npcSaveCan(key, ab, mode) {
  return (
    NPC_SAVE_MODES.includes(mode) && damageTableTargets().some((t) => t.key === key) && !!npcSaveSpec(tgtNpc(key), ab)
  );
}
function npcSaveResult(key, ab, dc, mode) {
  if (!npcSaveCan(key, ab, mode) || !Number.isSafeInteger(dc) || dc < 1 || dc > 100) return null;
  const n = tgtNpc(key),
    s = npcSaveSpec(n, ab);
  if (s.auto) return { key, save: 'fail', detail: n.name + ': ' + ab + ' misslingt automatisch' };
  const adv = mode === 'rollAdv',
    dis = mode === 'rollDis' || s.dis;
  const r = [1 + Math.floor(rnd() * 20)];
  if (adv !== dis) r.push(1 + Math.floor(rnd() * 20));
  const nat = adv && !dis ? Math.max(...r) : dis && !adv ? Math.min(...r) : r[0];
  const bane = s.bane ? 1 + Math.floor(rnd() * 4) : 0,
    total = nat + s.bonus - bane;
  return {
    key,
    save: total >= dc ? 'ok' : 'fail',
    detail:
      n.name +
      ': ' +
      r.join('/') +
      (r.length > 1 ? ' → ' + nat : '') +
      ' ' +
      sgn(s.bonus) +
      (bane ? ' −' + bane + ' (Verderben)' : '') +
      ' = ' +
      total +
      ' · ' +
      (total >= dc ? 'geschafft' : 'misslungen')
  };
}
function npcSaveResolveList(o, selected) {
  const rolled = selected.filter((x) => NPC_SAVE_MODES.includes(x.save));
  if (!rolled.length) return selected;
  const cache = o.saveRolls || (o.saveRolls = new Map()),
    fresh = [];
  for (const x of rolled) {
    if (cache.has(x.key)) continue;
    const r = o.singleRolled?.key === x.key ? o.singleRolled : npcSaveResult(x.key, o.ab, o.dc, x.save);
    if (!r) return null;
    cache.set(x.key, r);
    fresh.push(r);
  }
  if (fresh.length)
    pushLog({
      label: o.label + ' · ' + o.ab + '-Rettungswürfe (SG ' + o.dc + ')',
      total: fresh.filter((x) => x.save === 'ok').length + '/' + fresh.length,
      detail: fresh.map((x) => x.detail).join(' · '),
      cid: o.cid,
      share: true
    });
  return selected.map((x) => (NPC_SAVE_MODES.includes(x.save) ? cache.get(x.key) : x));
}
function npcSavePreview(o, selected, prefix) {
  const results = npcSaveResolveList(o, selected);
  if (!results) return false;
  for (const x of results) {
    const el = $('#' + prefix + o.areaKeys.indexOf(x.key));
    if (el) el.value = x.save;
  }
  bannerToast(
    'Rettungswürfe ausgewertet',
    'Ergebnisse prüfen und anschliessend bestätigen. Manuelle Korrektur möglich.'
  );
  return true;
}
function mobSaveRow(mid, name) {
  const v = mid && MOB_SAVES[mid];
  if (!v) return '';
  return (
    '<div class="msaves"><span>Rettungswürfe</span>' +
    v
      .map(
        (b, i) =>
          '<button class="rb sm" data-act="xroll" data-mod="' +
          esc(b) +
          '" data-label="' +
          esc(name) +
          ': ' +
          MSAVE_AB[i] +
          '-Rettungswurf" title="' +
          MSAVE_AB[i] +
          '-Rettungswurf würfeln">' +
          MSAVE_AB[i] +
          ' ' +
          sgn(b) +
          '</button>'
      )
      .join('') +
    '</div>' +
    (mobDmgText(mid) ? '<p class="hint mdmg">' + esc(mobDmgText(mid)) + '</p>' : '')
  );
}
