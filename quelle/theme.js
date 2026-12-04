/* ==== Stimmungen: ändern nur das Aussehen (Farben, Schrift, Hintergrund-Effekt), nie die Funktion ==== */
const THEMES = {
  obsidian: {
    name: 'Obsidian und Messing',
    desc: 'Schwarzer Stein, gebürstetes Messing',
    font: '"Cinzel"',
    c: {
      bg: '#161819',
      bg2: '#1B1E1F',
      surface: '#202324',
      raised: '#292D2E',
      sunk: '#0F1112',
      ink: '#EEEAE2',
      muted: '#A9AEAD',
      faint: '#7D8181',
      gold: '#C6A46C',
      'gold-hi': '#D4BD95',
      'gold-ink': '#19160F',
      ember: '#858C89',
      wine: '#C37578',
      moss: '#84A68C',
      arcane: '#91A9B9',
      'card-a': '#292D2E',
      'card-b': '#202324',
      'gold-lo': '#776547',
      res: '#A6AEAA',
      border: '#393D3D'
    },
    rgb: {
      gold: '198,164,108',
      'gold-hi': '212,189,149',
      wine: '195,117,120',
      arcane: '145,169,185',
      ember: '133,140,137',
      bg: '22,24,25',
      line: '169,174,173',
      deep: '10,11,11',
      glow1: '198,164,108',
      glow2: '133,140,137',
      glow3: '212,189,149'
    },
    fx: { mode: 'rise', colors: ['198,164,108', '166,174,170', '220,200,160'], n: 18, big: 1 }
  },
  warm: {
    name: 'Warm',
    desc: 'Räuchereiche, Kupfer, Kerzenlicht',
    font: '"Cinzel"',
    c: {
      bg: '#201613',
      bg2: '#251A16',
      surface: '#2A1E19',
      raised: '#362720',
      sunk: '#160F0D',
      ink: '#F4E5D4',
      muted: '#C4AC98',
      faint: '#937F70',
      gold: '#D59B70',
      'gold-hi': '#E0B593',
      'gold-ink': '#21140F',
      ember: '#AB7D59',
      wine: '#D47E72',
      moss: '#9CAB83',
      arcane: '#8CA9AD',
      'card-a': '#362720',
      'card-b': '#2A1E19',
      'gold-lo': '#845F46',
      res: '#B8ADA0',
      border: '#4B382E'
    },
    rgb: {
      gold: '213,155,112',
      'gold-hi': '224,181,147',
      wine: '212,126,114',
      arcane: '140,169,173',
      ember: '171,125,89',
      bg: '32,22,19',
      line: '196,172,152',
      deep: '14,10,9',
      glow1: '213,155,112',
      glow2: '171,125,89',
      glow3: '224,181,147'
    },
    fx: { mode: 'rise', colors: ['255,214,140', '226,130,60', '255,170,80'], n: 48, big: 1.25 }
  },
  episch: {
    name: 'Episch',
    desc: 'Nachtsamt und Königsgold',
    font: '"Cinzel Decorative","Cinzel"',
    c: {
      bg: '#101825',
      bg2: '#151E2F',
      surface: '#192439',
      raised: '#222F46',
      sunk: '#0B111A',
      ink: '#F0EDE7',
      muted: '#ADB9CA',
      faint: '#7E8999',
      gold: '#E0C17B',
      'gold-hi': '#E6D0A1',
      'gold-ink': '#1C180F',
      ember: '#758BA8',
      wine: '#DB8790',
      moss: '#9CBBA2',
      arcane: '#9EBBE0',
      'card-a': '#222F46',
      'card-b': '#192439',
      'gold-lo': '#827554',
      res: '#B6BFC8',
      border: '#35445C'
    },
    rgb: {
      gold: '224,193,123',
      'gold-hi': '230,208,161',
      wine: '219,135,144',
      arcane: '158,187,224',
      ember: '117,139,168',
      bg: '16,24,37',
      line: '173,185,202',
      deep: '7,11,17',
      glow1: '224,193,123',
      glow2: '117,139,168',
      glow3: '230,208,161'
    },
    fx: { mode: 'spark', colors: ['255,231,150', '255,190,90', '255,255,230'], n: 70, big: 1.35 }
  },
  gruselig: {
    name: 'Gruselig',
    desc: 'Moor, Asche, fahles Silber',
    font: '"IM Fell English SC","Cinzel"',
    c: {
      bg: '#141916',
      bg2: '#1A201C',
      surface: '#202722',
      raised: '#2A332C',
      sunk: '#0E120F',
      ink: '#E2E8DD',
      muted: '#AAB7AA',
      faint: '#7D887E',
      gold: '#B2C4A1',
      'gold-hi': '#C3D1B6',
      'gold-ink': '#162018',
      ember: '#758475',
      wine: '#CE8084',
      moss: '#9BB18A',
      arcane: '#8FB0B1',
      'card-a': '#2A332C',
      'card-b': '#202722',
      'gold-lo': '#6B7762',
      res: '#A7ADA4',
      border: '#3B473D'
    },
    rgb: {
      gold: '178,196,161',
      'gold-hi': '195,209,182',
      wine: '206,128,132',
      arcane: '143,176,177',
      ember: '117,132,117',
      bg: '20,25,22',
      line: '170,183,170',
      deep: '9,11,10',
      glow1: '178,196,161',
      glow2: '117,132,117',
      glow3: '195,209,182'
    },
    fx: { mode: 'fog', colors: ['170,200,170', '140,170,150', '190,210,190'], n: 14, big: 1.4 }
  },
  romantisch: {
    name: 'Romantisch',
    desc: 'Pflaumensamt, Perlmutt, Rosenmetall',
    font: '"Cormorant Garamond","Cinzel"',
    c: {
      bg: '#25191F',
      bg2: '#2B1E25',
      surface: '#31232B',
      raised: '#402D36',
      sunk: '#1A1216',
      ink: '#F5E8E8',
      muted: '#C8AFBA',
      faint: '#97828C',
      gold: '#DFB6A6',
      'gold-hi': '#E7C8BD',
      'gold-ink': '#27191C',
      ember: '#AF889B',
      wine: '#E18C99',
      moss: '#9EB9A1',
      arcane: '#A3B5CB',
      'card-a': '#402D36',
      'card-b': '#31232B',
      'gold-lo': '#8B6F69',
      res: '#BEB2B1',
      border: '#59404C'
    },
    rgb: {
      gold: '223,182,166',
      'gold-hi': '231,200,189',
      wine: '225,140,153',
      arcane: '163,181,203',
      ember: '175,136,155',
      bg: '37,25,31',
      line: '200,175,186',
      deep: '17,11,14',
      glow1: '223,182,166',
      glow2: '175,136,155',
      glow3: '231,200,189'
    },
    fx: { mode: 'petal', colors: ['244,160,180', '250,200,210', '230,120,150'], n: 32, big: 1.15, hearts: 0 }
  },
  lustig: {
    name: 'Lustig',
    desc: 'Tintenpetrol, Honig, Konfetti',
    font: '"Fredoka","Cinzel"',
    c: {
      bg: '#15282B',
      bg2: '#1B3033',
      surface: '#20373A',
      raised: '#2B4445',
      sunk: '#0F1C1E',
      ink: '#F7F0DE',
      muted: '#B4C7C0',
      faint: '#849793',
      gold: '#F0CB77',
      'gold-hi': '#F2D89B',
      'gold-ink': '#262010',
      ember: '#C59572',
      wine: '#EE9590',
      moss: '#A9C592',
      arcane: '#A1CADB',
      'card-a': '#2B4445',
      'card-b': '#20373A',
      'gold-lo': '#8D8255',
      res: '#B3C0B9',
      border: '#405D5D'
    },
    rgb: {
      gold: '240,203,119',
      'gold-hi': '242,216,155',
      wine: '238,149,144',
      arcane: '161,202,219',
      ember: '197,149,114',
      bg: '21,40,43',
      line: '180,199,192',
      deep: '9,18,19',
      glow1: '240,203,119',
      glow2: '197,149,114',
      glow3: '242,216,155'
    },
    fx: {
      mode: 'confetti',
      colors: ['255,210,63', '255,107,154', '79,209,197', '123,224,123', '160,140,255'],
      n: 36,
      big: 1.15
    }
  },
  kalt: {
    name: 'Kalt',
    desc: 'Gletscherschiefer, Zinn, Eislicht',
    font: '"Marcellus SC","Cinzel"',
    c: {
      bg: '#15212B',
      bg2: '#1A2834',
      surface: '#1E2F3D',
      raised: '#2A3C4C',
      sunk: '#0F171E',
      ink: '#EDF4F6',
      muted: '#ACBFCC',
      faint: '#7F909C',
      gold: '#C0D7E1',
      'gold-hi': '#D0E1E8',
      'gold-ink': '#17252E',
      ember: '#789BB1',
      wine: '#D98B9C',
      moss: '#91BCAE',
      arcane: '#8DBED9',
      'card-a': '#2A3C4C',
      'card-b': '#1E2F3D',
      'gold-lo': '#73858F',
      res: '#B4B9BF',
      border: '#405564'
    },
    rgb: {
      gold: '192,215,225',
      'gold-hi': '208,225,232',
      wine: '217,139,156',
      arcane: '141,190,217',
      ember: '120,155,177',
      bg: '21,33,43',
      line: '172,191,204',
      deep: '9,15,19',
      glow1: '192,215,225',
      glow2: '120,155,177',
      glow3: '208,225,232'
    },
    fx: { mode: 'snow', colors: ['255,255,255', '220,240,255'], n: 95, big: 1.15, gust: true }
  },
  blutig: {
    name: 'Blutig',
    desc: 'Geschwärztes Eisen, Ochsenblut, Stahl',
    font: '"Pirata One","Cinzel"',
    c: {
      bg: '#1B1114',
      bg2: '#23161A',
      surface: '#2A1B20',
      raised: '#39242A',
      sunk: '#130C0E',
      ink: '#F5E7E5',
      muted: '#C8AEB0',
      faint: '#947F81',
      gold: '#CEB8AA',
      'gold-hi': '#DCC8BF',
      'gold-ink': '#241718',
      ember: '#A55B60',
      wine: '#F18B90',
      moss: '#A5B798',
      arcane: '#A4B2C4',
      'card-a': '#39242A',
      'card-b': '#2A1B20',
      'gold-lo': '#7D6D67',
      res: '#B9AEA9',
      border: '#56353D'
    },
    rgb: {
      gold: '206,184,170',
      'gold-hi': '220,200,191',
      wine: '241,139,144',
      arcane: '164,178,196',
      ember: '165,91,96',
      bg: '27,17,20',
      line: '200,174,176',
      deep: '12,8,9',
      glow1: '206,184,170',
      glow2: '165,91,96',
      glow3: '220,200,191'
    },
    fx: { mode: 'spark', colors: ['255,80,50', '220,40,40', '255,150,80', '140,20,20'], n: 65, big: 1.25 }
  },
  mystisch: {
    name: 'Mystisch',
    desc: 'Amethystglas, Opal, Sternenlicht',
    font: '"Cinzel Decorative","Cinzel"',
    c: {
      bg: '#1C1629',
      bg2: '#241D32',
      surface: '#2B233A',
      raised: '#382D49',
      sunk: '#140F1D',
      ink: '#F1EAF8',
      muted: '#C4B7D5',
      faint: '#9287A1',
      gold: '#CDB9E8',
      'gold-hi': '#DACAEE',
      'gold-ink': '#241A34',
      ember: '#8CB7B9',
      wine: '#DF8FA9',
      moss: '#9CBEB1',
      arcane: '#9CCBCF',
      'card-a': '#382D49',
      'card-b': '#2B233A',
      'gold-lo': '#7D7092',
      res: '#B6B2BF',
      border: '#514362'
    },
    rgb: {
      gold: '205,185,232',
      'gold-hi': '218,202,238',
      wine: '223,143,169',
      arcane: '156,203,207',
      ember: '140,183,185',
      bg: '28,22,41',
      line: '196,183,213',
      deep: '13,10,18',
      glow1: '205,185,232',
      glow2: '140,183,185',
      glow3: '218,202,238'
    },
    fx: { mode: 'stars', colors: ['236,223,255', '127,216,234', '243,168,232'], n: 85, big: 1.15 }
  },
  wueste: {
    name: 'Wüste',
    desc: 'Sand, Hitze, alte Ruinen',
    font: '"Almendra","Cinzel"',
    c: {
      bg: '#19120A',
      bg2: '#20170D',
      surface: '#2A1E11',
      raised: '#352616',
      sunk: '#110C06',
      ink: '#F7ECDB',
      muted: '#CBB08D',
      faint: '#957B5B',
      gold: '#EBBA74',
      'gold-hi': '#FFE2AA',
      'gold-ink': '#2A1906',
      ember: '#DB8F4B',
      wine: '#C55A45',
      moss: '#A9B86F',
      arcane: '#D7A9C9',
      'card-a': '#352616',
      'card-b': '#21170C',
      'gold-lo': '#9A6E2E',
      res: '#BCB09F',
      border: '#4E3B25'
    },
    rgb: {
      gold: '235,186,116',
      'gold-hi': '255,226,170',
      wine: '197,90,69',
      arcane: '215,169,201',
      ember: '219,143,75',
      bg: '25,18,10',
      line: '235,186,116',
      deep: '10,7,3',
      glow1: '219,143,75',
      glow2: '255,200,120',
      glow3: '235,186,116'
    },
    fx: { mode: 'sand', colors: ['235,200,140', '210,170,110', '255,225,170'], n: 105, big: 1.15 }
  }
};

function hexLum(h) {
  h = String(h).replace('#', '');
  if (h.length === 3)
    h = h
      .split('')
      .map((x) => x + x)
      .join('');
  return [0, 2, 4]
    .map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
}
function contrast(a, b) {
  const x = hexLum(a),
    y = hexLum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
function textTone(hex, grounds) {
  const rgb = [0, 2, 4].map((i) =>
    parseInt(
      String(hex)
        .replace('#', '')
        .slice(i, i + 2),
      16
    )
  );
  const dark = grounds.every((g) => hexLum(g) < 0.2);
  for (let k = 0; k <= 20; k++) {
    const m = rgb.map((x) => Math.round(dark ? x + ((255 - x) * k) / 20 : x * (1 - k / 20)));
    const h = '#' + m.map((x) => x.toString(16).padStart(2, '0')).join('');
    if (grounds.every((g) => contrast(h, g) >= 4.6)) return h;
  }
  return dark ? '#ffffff' : '#000000';
}
/* Obsidian nutzt kein eigenes Bild: die Gletscherszene, entsättigt und gedämpft (siehe theme-fx.js), wirkt wie dunkler Stein */
if (typeof THEME_SCENES !== 'undefined' && !THEME_SCENES.obsidian && THEME_SCENES.kalt)
  THEME_SCENES.obsidian = { img: THEME_SCENES.kalt.img, pos: THEME_SCENES.kalt.pos, op: '.2' };
(function themeCss() {
  let css = '';
  for (const [k, t] of Object.entries(THEMES)) {
    const s = THEME_SCENES[k] || {};
    const v = Object.entries(t.c)
      .map(([n, x]) => '--' + n + ':' + x)
      .concat(Object.entries(t.rgb).map(([n, x]) => '--' + n + '-rgb:' + x));
    /* Textfassungen der Akzentfarben: so weit aufgehellt, dass sie auf allen Flächen 4,5:1 erreichen (WCAG AA).
       Flächen (Knöpfe, Rahmen) behalten die Originalfarbe. */
    for (const f of ['gold', 'wine', 'res'])
      if (t.c[f]) v.push('--' + f + '-t:' + textTone(t.c[f], [t.c.bg, t.c.surface, t.c.raised].filter(Boolean)));
    /* Schrift auf gefüllten Warnflächen: hell oder dunkel, je nachdem was auf dem Rotton besser lesbar ist */
    if (t.c.wine)
      v.push(
        '--on-wine:' +
          ['#ffffff', t.c['gold-ink'], '#100A08'].reduce((a, x) =>
            contrast(x, t.c.wine) > contrast(a, t.c.wine) ? x : a
          )
      );
    v.push(
      '--line:rgba(' + t.rgb.line + ',.16)',
      '--line2:rgba(' + t.rgb.line + ',.32)',
      '--f-display:' + t.font + ',"Trajan Pro","Palatino Linotype",Georgia,serif'
    );
    if (s.img)
      v.push(
        '--scene-image:var(--scene-' + k + ')',
        '--scene-pos:' + (s.pos || 'center center'),
        '--scene-opacity:' + (s.op || '.42')
      );
    css += 'html[data-theme="' + k + '"]{' + v.join(';') + '}';
  }
  css +=
    'html[data-theme="lustig"] h1,html[data-theme="lustig"] h2{letter-spacing:.01em}html[data-theme="romantisch"] h1,html[data-theme="romantisch"] h2,html[data-theme="romantisch"] h3{font-weight:700;letter-spacing:.02em}html[data-theme="blutig"] h1,html[data-theme="blutig"] h2{letter-spacing:.04em}';
  css += Object.keys(THEME_SCENES)
    .map((k) => '.tsw[data-arg="' + esc(k) + '"]{--simg:var(--scene-' + k + ')}')
    .join('');
  const st = document.createElement('style');
  st.id = 'themeCss';
  st.textContent = css;
  document.head.appendChild(st);
})();
/* Die Hintergrundbilder (zusammen 1,7 MB) kommen erst ins CSS, wenn sie gebraucht werden: das aktive Thema sofort,
   alle anderen erst, wenn die Themenauswahl offen ist. Das spart beim Start viel Arbeit. */
const SCENE_ON = {};
function sceneVars(keys) {
  const add = keys.filter((k) => !SCENE_ON[k] && THEME_SCENES[k] && THEME_SCENES[k].img);
  if (!add.length) return;
  let st = document.getElementById('sceneCss');
  if (!st) {
    st = document.createElement('style');
    st.id = 'sceneCss';
    document.head.appendChild(st);
  }
  add.forEach((k) => {
    SCENE_ON[k] = 1;
  });
  st.appendChild(
    document.createTextNode(
      ':root{' + add.map((k) => '--scene-' + k + ':url(' + THEME_SCENES[k].img + ')').join(';') + '}'
    )
  );
}
/* Neue Installationen starten mit Obsidian. Wer die App schon nutzt (es liegen Daten vor) und nie selbst eine
   Stimmung gewählt hat, behält das bisherige «Warm» – die Wahl wird beim ersten Start einmal festgehalten. */
/* Momentaufnahme beim Laden dieses Skripts, bevor der Start selbst etwas speichert */
const THEME_OLD_INSTALL = (() => {
  try {
    /* Speicherschlüssel der App (technische Kennungen, nie umbenennen): Hauptstand, Lager, eigene Einstellungen */
    const own = ['heldenbuch', 'heldenbuch_camp', 'heldenbuch_myinit', 'heldenbuch_mg', 'heldenbuch_backup_v1'];
    return Object.keys(localStorage).some(
      (k) => own.includes(k) || (/^(hb_|hbdb:)/.test(k) && k !== 'hb_theme' && k !== 'hb_fp')
    );
  } catch (e) {
    return false;
  }
})();
function themeDefault() {
  try {
    const t = THEME_OLD_INSTALL ? 'warm' : 'obsidian';
    localStorage.setItem('hb_theme', t);
    return t;
  } catch (e) {
    return 'obsidian';
  }
}
function themeOwn() {
  try {
    return localStorage.getItem('hb_theme') || themeDefault();
  } catch (e) {
    return 'obsidian';
  }
}
/* Schriftprofil, unabhängig von der Stimmung: «royal» (Cinzel-Titel, Inter für Bedienung und Zahlen, ruhige Flächen)
   oder «original» (Schrift und Verzierungen der jeweiligen Stimmung wie bis 1.9.71) */
const FONT_PROFILES = { royal: 'Royal', original: 'Original' };
function fpNow() {
  try {
    const v = localStorage.getItem('hb_fp');
    return FONT_PROFILES[v] ? v : 'royal';
  } catch (e) {
    return 'royal';
  }
}
function setFp(v) {
  try {
    localStorage.setItem('hb_fp', v);
  } catch (e) {}
  document.documentElement.setAttribute('data-fp', fpNow());
}
function themeFollow() {
  try {
    return localStorage.getItem('hb_theme_follow') !== '0';
  } catch (e) {
    return true;
  }
}
function themeNow() {
  const m = typeof S !== 'undefined' && S.camp && S.meta && S.meta.theme;
  if (m && THEMES[m] && themeFollow()) return m;
  const o = themeOwn();
  return THEMES[o] ? o : 'obsidian';
}
function ensureScene() {
  let el = document.getElementById('scene');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'scene';
  el.setAttribute('aria-hidden', 'true');
  const ref = document.getElementById('embers');
  if (ref && ref.parentNode) ref.parentNode.insertBefore(el, ref);
  else if (document.body) document.body.prepend(el);
  return el;
}
function applyTheme() {
  const t = themeNow();
  const html = document.documentElement;
  if (html.getAttribute('data-fp') !== fpNow()) html.setAttribute('data-fp', fpNow());
  sceneVars([t]);
  const scene = ensureScene();
  if (!scene.querySelector('.hb-ambient-light')) {
    const light = document.createElement('i');
    light.className = 'hb-ambient-light';
    light.setAttribute('aria-hidden', 'true');
    scene.appendChild(light);
  }
  const old = html.getAttribute('data-theme');
  if (old === t) return;
  if (typeof vfxThemeFade === 'function') vfxThemeFade(old, t);
  html.setAttribute('data-theme', t);
  if (typeof tonAmbSync === 'function') setTimeout(tonAmbSync, 0);
  const mc = document.querySelector('meta[name="theme-color"]');
  if (mc) mc.setAttribute('content', THEMES[t].c.bg);
  startFx();
}
function setTheme(k, fromDm) {
  try {
    localStorage.setItem('hb_theme', k);
    if (!fromDm && typeof S !== 'undefined' && S.camp && S.meta && S.meta.theme && S.meta.theme !== k)
      localStorage.setItem('hb_theme_follow', '0');
  } catch (e) {}
  applyTheme();
}

/* ---------- Hintergrund-Effekte ----------
   Leistung: Leuchtpunkte und Nebel kommen aus vorgezeichneten Bildchen (statt jedes Bild neue Verläufe zu bauen),
   Farben werden über die Deckkraft gesetzt (keine neuen Farbtexte je Teilchen), höchstens etwa 60 Bilder pro Sekunde
   (auch auf 90/120-Hz-Bildschirmen), Bewegung nach verstrichener Zeit – sieht also überall gleich aus.
   Weiche Effekte (Glut, Funken, Nebel) brauchen keine doppelte Pixeldichte: sie sind ohnehin unscharf, so muss pro Bild
   nur ein Viertel der Fläche gezeichnet werden. Der langsame Nebel kommt mit 30 Bildern pro Sekunde aus. */
let FX = null;
const FX_GLOW = {};
function fxGlow(c, s) {
  const k = c + '|' + s;
  let g = FX_GLOW[k];
  if (g) return g;
  g = document.createElement('canvas');
  g.width = g.height = s;
  const x = g.getContext('2d');
  const h = s / 2;
  const gr = x.createRadialGradient(h, h, 0, h, h, h);
  gr.addColorStop(0, 'rgba(' + c + ',1)');
  gr.addColorStop(1, 'rgba(' + c + ',0)');
  x.fillStyle = gr;
  x.fillRect(0, 0, s, s);
  return (FX_GLOW[k] = g);
}
function startFx() {
  const cv = document.getElementById('embers');
  if (!cv || !cv.getContext) return;
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {}
  const ctx = cv.getContext('2d');
  if (FX) {
    FX.stop = true;
    if (FX.raf != null) cancelAnimationFrame(FX.raf);
    FX = null;
  }
  ctx.clearRect(0, 0, cv.width, cv.height);
  if (reduce) return;
  const cfg = THEMES[themeNow()].fx;
  const run = { stop: false };
  FX = run;
  const lvl = typeof fxLevel === 'function' ? fxLevel() : 'stark';
  if (lvl === 'aus') {
    cv.width = cv.height = 0;
    run.size = () => {};
    return;
  }
  let W, H, dpr;
  const P = [];
  const soft = ['rise', 'spark', 'fog'].includes(cfg.mode);
  const mobile = matchMedia('(max-width: 820px)').matches;
  const minDt = typeof vfxBgDt === 'function' ? vfxBgDt(mobile) : mobile ? 48 : 31;
  const size = () => {
    const nextDpr = soft || mobile ? 1 : Math.min(1.5, window.devicePixelRatio || 1),
      w = cv.clientWidth,
      h = cv.clientHeight;
    if (W === w && H === h && dpr === nextDpr) return;
    dpr = nextDpr;
    W = w;
    H = h;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  if (!startFx.bound) {
    window.addEventListener('resize', () => {
      if (FX && FX.size) FX.size();
    });
    startFx.bound = true;
  }
  run.size = size;
  const strong = lvl === 'stark';
  const BIG = strong ? cfg.big || 1 : 1;
  const N = Math.round(Math.min(cfg.n, ((W * H) / 32000) * (cfg.n / 46)) * (strong ? 1 : 0.4));
  const extra = [];
  let wind = 0,
    windT = 0;
  const rgb = {};
  const solid = (c) => rgb[c] || (rgb[c] = 'rgb(' + c + ')');
  run.burst = (colors, n, shape) => {
    for (let i = 0; i < n; i++) {
      const a = vrand() * 6.283,
        sp = 2 + vrand() * 7;
      extra.push({
        x: W / 2 + (vrand() - 0.5) * 60,
        y: H * 0.45 + (vrand() - 0.5) * 40,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2,
        r: 2 + vrand() * 4,
        c: colors[Math.floor(vrand() * colors.length)],
        life: 1,
        shape,
        rot: vrand() * 6.28,
        vr: (vrand() - 0.5) * 0.3
      });
    }
  };
  const col = () => cfg.colors[Math.floor(vrand() * cfg.colors.length)];
  const spawn = (p, init) => {
    p.c = col();
    p.t = vrand() * 6.28;
    p.x = vrand() * W;
    const m = cfg.mode;
    if (m === 'rise' || m === 'spark') {
      p.y = init ? vrand() * H : H + 10;
      p.r = 0.6 + vrand() * (m === 'spark' ? 2.2 : 1.8);
      p.vy = (m === 'spark' ? 0.4 : 0.15) + vrand() * (m === 'spark' ? 0.9 : 0.45);
      p.vx = (vrand() - 0.5) * 0.25;
      p.a = 0.15 + vrand() * 0.55;
    } else if (m === 'snow') {
      p.y = init ? vrand() * H : -10;
      p.r = 0.8 + vrand() * 2.2;
      p.vy = 0.3 + vrand() * 0.8;
      p.vx = (vrand() - 0.5) * 0.3;
      p.a = 0.35 + vrand() * 0.5;
    } else if (m === 'petal') {
      p.y = init ? vrand() * H : -20;
      p.r = 4 + vrand() * 4;
      p.vy = 0.35 + vrand() * 0.6;
      p.vx = 0.2 + vrand() * 0.4;
      p.a = 0.22 + vrand() * 0.35;
      p.rot = vrand() * 6.28;
      p.vr = (vrand() - 0.5) * 0.04;
    } else if (m === 'confetti') {
      p.y = init ? vrand() * H : -20;
      p.r = 3 + vrand() * 4;
      p.vy = 0.6 + vrand() * 1.1;
      p.vx = (vrand() - 0.5) * 0.6;
      p.a = 0.2 + vrand() * 0.35;
      p.rot = vrand() * 6.28;
      p.vr = (vrand() - 0.5) * 0.15;
    } else if (m === 'fog') {
      p.y = H * (0.55 + vrand() * 0.45);
      p.x = init ? vrand() * W : -360;
      p.r = 150 + vrand() * 200;
      p.vx = 0.08 + vrand() * 0.25;
      p.vy = (vrand() - 0.5) * 0.05;
      p.a = (0.035 + vrand() * 0.05) * (BIG > 1 ? 1.9 : 1);
    } else if (m === 'stars') {
      p.y = vrand() * H;
      p.r = 0.5 + vrand() * 1.6;
      p.vx = (vrand() - 0.5) * 0.04;
      p.vy = (vrand() - 0.5) * 0.04;
      p.a = 0.2 + vrand() * 0.6;
      p.sp = 0.01 + vrand() * 0.04;
    } else if (m === 'sand') {
      p.y = vrand() * H;
      p.x = init ? vrand() * W : -10;
      p.r = 0.5 + vrand() * 1.2;
      p.vx = 0.7 + vrand() * 1.5;
      p.vy = 0.1 + vrand() * 0.25;
      p.a = 0.12 + vrand() * 0.3;
    }
    if (m !== 'fog') p.r *= BIG;
    p.heart = cfg.hearts && vrand() < cfg.hearts;
    p.rgb = solid(p.c);
    return p;
  };
  for (let i = 0; i < N; i++) P.push(spawn({}, true));
  const heart = (x, y, r) => {
    ctx.beginPath();
    ctx.moveTo(x, y + r * 0.35);
    ctx.bezierCurveTo(x - r * 1.2, y - r * 0.5, x - r * 0.4, y - r * 1.3, x, y - r * 0.45);
    ctx.bezierCurveTo(x + r * 0.4, y - r * 1.3, x + r * 1.2, y - r * 0.5, x, y + r * 0.35);
    ctx.fill();
  };
  /* gedreht zeichnen ohne save/restore: Matrix direkt setzen */
  const turn = (x, y, a, sy) => {
    const c = Math.cos(a) * dpr,
      s = Math.sin(a) * dpr;
    ctx.setTransform(c, s, -s * sy, c * sy, x * dpr, y * dpr);
  };
  let last = 0;
  const schedule = () => {
    if (!run.stop && !document.hidden && run.raf == null) run.raf = requestAnimationFrame(tick);
  };
  const tick = (now) => {
    run.raf = null;
    if (run.stop || document.hidden) {
      last = 0;
      return;
    }
    schedule();
    if (typeof VFX_RT !== 'undefined' && VFX_RT.busy && !extra.length) {
      last = 0;
      return;
    } /* Würfel im Vordergrund: Hintergrund wartet */
    const el = last ? now - last : 16.7;
    if (last && el < (extra.length ? 13 : minDt)) return;
    last = now;
    const k = Math.min(4, el / 16.7);
    const m = cfg.mode;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    if (cfg.gust && strong) {
      windT -= k;
      if (windT <= 0) {
        wind = vrand() < 0.3 ? 3 + vrand() * 4 : 0;
        windT = 200 + vrand() * 400;
      }
    }
    for (const p of P) {
      p.t += 0.02 * k;
      if (m === 'rise' || m === 'spark') {
        p.y -= p.vy * k;
        p.x += (p.vx + Math.sin(p.t) * 0.15) * k;
        if (p.y < -10) spawn(p);
        const R = p.r * 4;
        ctx.globalAlpha = p.a * (0.7 + 0.3 * Math.sin(p.t * 3));
        ctx.drawImage(fxGlow(p.c, 64), p.x - R, p.y - R, R * 2, R * 2);
      } else if (m === 'snow') {
        p.y += p.vy * k;
        p.x += (p.vx + Math.sin(p.t) * 0.3 + wind * (0.5 + p.r / 4)) * k;
        if (p.x > W + 20) p.x = -10;
        if (p.y > H + 10) spawn(p);
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.rgb;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
      } else if (m === 'petal' || m === 'confetti') {
        p.y += p.vy * k;
        p.x += (p.vx + Math.sin(p.t) * (m === 'petal' ? 0.6 : 0.3)) * k;
        p.rot += p.vr * k;
        if (p.y > H + 20 || p.x > W + 30) spawn(p);
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.rgb;
        if (m === 'petal') {
          turn(p.x, p.y, p.rot, 1);
          if (p.heart) heart(0, 0, p.r);
          else {
            ctx.beginPath();
            ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, 6.283);
            ctx.fill();
          }
        } else {
          turn(p.x, p.y, p.rot, Math.abs(Math.cos(p.t * 2)));
          ctx.fillRect(-p.r / 2, -p.r, p.r, p.r * 2);
        }
      } else if (m === 'fog') {
        p.x += p.vx * k;
        p.y += p.vy * k;
        if (p.x - p.r > W) spawn(p);
        ctx.globalAlpha = p.a;
        ctx.drawImage(fxGlow(p.c, 256), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (m === 'stars') {
        p.x += p.vx * k;
        p.y += p.vy * k;
        const a = p.a * (0.35 + 0.65 * Math.abs(Math.sin(p.t * p.sp * 50)));
        ctx.globalAlpha = a;
        ctx.fillStyle = p.rgb;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, 6.283);
        ctx.fill();
        if (p.r > 1.7 && a > 0.55) {
          ctx.globalAlpha = a * 0.6;
          ctx.strokeStyle = p.rgb;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x - 5, p.y);
          ctx.lineTo(p.x + 5, p.y);
          ctx.moveTo(p.x, p.y - 5);
          ctx.lineTo(p.x, p.y + 5);
          ctx.stroke();
        }
      } else if (m === 'sand') {
        p.x += p.vx * k;
        p.y += (p.vy + Math.sin(p.t) * 0.2) * k;
        if (p.x > W + 10 || p.y > H + 10) spawn(p);
        ctx.globalAlpha = p.a;
        ctx.fillStyle = p.rgb;
        ctx.fillRect(p.x, p.y, p.r * (2 + Math.min(2, p.vx)), p.r * 0.65);
      }
    }
    if (m === 'petal' || m === 'confetti') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = extra.length - 1; i >= 0; i--) {
      const q = extra[i];
      q.x += q.vx * k;
      q.y += q.vy * k;
      q.vy += (q.shape === 'snow' ? 0.02 : 0.18) * k;
      q.vx *= Math.pow(0.985, k);
      q.rot += q.vr * k;
      q.life -= 0.012 * k;
      if (q.life <= 0 || q.y > H + 20) {
        extra.splice(i, 1);
        continue;
      }
      if (q.shape !== 'confetti' && q.shape !== 'heart') {
        const R = q.r * 3;
        ctx.globalAlpha = Math.min(1, q.life);
        ctx.drawImage(fxGlow(q.c, 64), q.x - R, q.y - R, R * 2, R * 2);
        continue;
      }
      turn(q.x, q.y, q.rot, 1);
      ctx.globalAlpha = Math.min(1, q.life * 1.4);
      ctx.fillStyle = solid(q.c);
      if (q.shape === 'confetti') ctx.fillRect(-q.r / 2, -q.r, q.r, q.r * 2);
      else heart(0, 0, q.r * 1.6);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };
  run.visibility = () => {
    last = 0;
    if (document.hidden) {
      if (run.raf != null) cancelAnimationFrame(run.raf);
      run.raf = null;
    } else schedule();
  };
  if (!startFx.visibilityBound) {
    document.addEventListener('visibilitychange', () => {
      if (FX && FX.visibility) FX.visibility();
    });
    startFx.visibilityBound = true;
  }
  schedule();
}

/* ---------- Auswahl ---------- */
function themeSwatches() {
  const cur = themeNow();
  sceneVars(Object.keys(THEMES));
  return (
    '<div class="tswatch">' +
    Object.entries(THEMES)
      .map(([k, t]) => {
        return (
          '<button class="tsw' +
          (cur === k ? ' on' : '') +
          '" data-act="theme" data-arg="' +
          k +
          '" style="--sa:' +
          t.c.bg +
          ';--sb:' +
          t.c.raised +
          ';--sc:' +
          t.c.gold +
          ';--sd:' +
          t.c['gold-hi'] +
          ';--sf:' +
          t.font.replace(/"/g, "'") +
          '"><i></i><b>' +
          t.name +
          '</b><small>' +
          t.desc +
          '</small></button>'
        );
      })
      .join('') +
    '</div>'
  );
}
function themeBlock() {
  const dm = S.camp && S.meta && S.meta.theme && THEMES[S.meta.theme];
  return (
    '<section class="panel themep"><div class="tph"><h2>Stimmung</h2><span class="hint" style="margin:0">Ändert nur das Aussehen – alle Funktionen bleiben gleich.</span></div>' +
    themeSwatches() +
    '<div class="fpsel"><span>Schrift und Flächen</span><div class="seg" role="group" aria-label="Schriftprofil">' +
    Object.entries(FONT_PROFILES)
      .map(
        ([k, n]) =>
          '<button data-act="fontProf" data-arg="' +
          k +
          '" aria-pressed="' +
          (fpNow() === k) +
          '"' +
          (fpNow() === k ? ' class="on"' : '') +
          '>' +
          n +
          '</button>'
      )
      .join('') +
    '</div><small>' +
    (fpNow() === 'royal'
      ? 'Klare Titel, gut lesbare Zahlen, ruhige Flächen.'
      : 'Schrift und Verzierungen der jeweiligen Stimmung.') +
    '</small></div>' +
    (typeof vfxBlock === 'function' ? vfxBlock() : '') +
    (typeof isDM === 'function' && isDM()
      ? '<label class="chk tfollow"><input type="checkbox" id="themeAll"' +
        (S.dmThemeAll !== false ? ' checked' : '') +
        '> Für die ganze Runde (du leitest)</label>'
      : dm
        ? '<label class="chk tfollow"><input type="checkbox" id="themeFollow"' +
          (themeFollow() ? ' checked' : '') +
          '> Stimmung der Spielleitung folgen (' +
          THEMES[S.meta.theme].name +
          ')</label>'
        : '') +
    '</section>'
  );
}
function openThemeModal() {
  const m = $('#modal');
  S.modal = 'theme';
  m.innerHTML =
    '<div class="dlg themedlg" role="dialog" aria-modal="true" aria-label="Stimmung wählen">' +
    themeBlock() +
    '<div class="chips"><button class="btn" data-act="closeModal">Fertig</button></div></div>';
  m.hidden = false;
}
XA.theme = (t, a) => {
  if (typeof isDM === 'function' && isDM() && S.dmThemeAll !== false) {
    saveMeta({ theme: a });
    setTheme(a, true);
    try {
      localStorage.setItem('hb_theme_follow', '1');
    } catch (e) {}
    if (S.modal === 'theme') openThemeModal();
    else render();
    return;
  }
  setTheme(a);
  if (S.modal === 'theme') openThemeModal();
  else render();
};
XA.fontProf = (t, a) => {
  setFp(a);
  if (S.modal === 'theme') openThemeModal();
  else render();
};
XA.themeOpen = () => {
  S.more = false;
  navPaint($('#bnav'), bnavHtml());
  openThemeModal();
};
document.addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'themeAll') {
    S.dmThemeAll = ev.target.checked;
    return;
  }
  if (ev.target && ev.target.id === 'themeFollow') {
    try {
      localStorage.setItem('hb_theme_follow', ev.target.checked ? '1' : '0');
    } catch (e) {}
    applyTheme();
    if (S.modal === 'theme') openThemeModal();
    else render();
  }
});

document.documentElement.setAttribute('data-fp', fpNow());
ensureScene();
