/* ==== Heldenbuch als eigenständige App: Speicher auf dem Gerät + Online-Tisch über MQTT (WebSocket) ====
   Wird nur in der App-Version eingebunden (nicht im Claude-Artifact). Kein eigener Server nötig:
   Ein öffentlicher MQTT-Server verteilt die Daten eines Raums an alle Geräte mit demselben Raumcode. */
var APP_MODE = 'app';
const HB_BROKERS = {
  hivemq: ['HiveMQ (Standard)', 'wss://broker.hivemq.com:8884/mqtt'],
  emqx: ['EMQX (Ersatz)', 'wss://broker.emqx.io:8084/mqtt']
};
/* test.mosquitto.org wurde entfernt (laut mqtt.org nicht für den Betrieb gedacht; der Betreiber sperrt bei Last). Wer ihn gewählt hatte, landet auf HiveMQ. */
const HB_PREFIX = 'heldenbuch-v2/';
/* Ende-zu-Ende-Verschlüsselung: Der Raumcode bleibt auf den Geräten. Der Broker sieht nur einen Hash als Themenname
   und AES-GCM-verschlüsselte Daten (Schlüssel per PBKDF2 aus dem Raumcode). Unverschlüsselte Fremdnachrichten werden verworfen. */
const HB_ROOM = new Map();
var HB_NOCRYPTO = !(typeof crypto !== 'undefined' && crypto.subtle && crypto.getRandomValues);
/* Base64 ohne Spread-Argumente (GK-08): String.fromCharCode(...u) scheitert ab rund 100 KB am Argumentlimit.
   Bytes blockweise in Zeichen umwandeln, dann EINMAL kodieren – einzeln kodierte Blöcke ergäben falsches Padding. */
function hbB64(u) {
  let s = '';
  for (let i = 0; i < u.length; i += 0x4000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x4000));
  return btoa(s);
}
function hbUb64(s) {
  const b = atob(s);
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}
function hbRoomOf(path) {
  const m = /^(camp|transfer)\/([^/]+)(\/.*)?$/.exec(path);
  return m ? { kind: m[1], code: m[2], rest: m[3] || '' } : { kind: 'x', code: path, rest: '' };
}
function hbRoomKey(code) {
  if (HB_ROOM.has(code)) return HB_ROOM.get(code);
  const p = (async () => {
    const sub = typeof crypto !== 'undefined' && crypto.subtle;
    const enc = new TextEncoder();
    if (!sub) throw new Error('nocrypto'); /* nie unverschlüsselt senden */
    const h = await sub.digest('SHA-256', enc.encode('heldenbuch-raum:' + code));
    const tb = [...new Uint8Array(h)]
      .slice(0, 16)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const base = await sub.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
    const key = await sub.deriveKey(
      { name: 'PBKDF2', salt: enc.encode('heldenbuch-e2e-v2'), iterations: 120000, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    return { tb, key };
  })();
  HB_ROOM.set(code, p);
  return p;
}
async function hbTopic(path) {
  const r = hbRoomOf(path);
  const k = await hbRoomKey(r.code);
  return { topic: HB_PREFIX + r.kind + '/' + k.tb + r.rest, key: k.key };
}
async function hbSeal(key, obj, context = '') {
  const s = JSON.stringify(obj);
  if (!key) throw new Error('nocrypto');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, ...(context ? { additionalData: new TextEncoder().encode(context) } : {}) },
    key,
    new TextEncoder().encode(s)
  );
  const env = JSON.stringify({ e: context ? 2 : 1, iv: hbB64(iv), ct: hbB64(new Uint8Array(ct)) });
  /* Was die Empfänger ohnehin verwerfen (HB_MAX_MSG), gar nicht erst senden – nie unverschlüsselt ausweichen */
  if (env.length > HB_MAX_MSG) {
    if (typeof bannerToast === 'function' && Date.now() - (hbSeal.warned || 0) > 60000)
      (hbSeal.warned = Date.now()),
        bannerToast(
          'Nicht gesendet',
          'Die Daten sind zu gross für den Online-Tisch (höchstens ' +
            HB_MAX_MSG / 1e6 +
            ' MB verschlüsselt). Ein kleineres Porträt hilft.'
        );
    throw Object.assign(new Error('Nachricht zu gross'), { code: 'too_large' });
  }
  return env;
}
/* Obergrenzen für Empfangenes: ein Dokument (mit Porträt) bleibt weit darunter */
const HB_MAX_MSG = 3e6,
  HB_MAX_PKT = 4e6,
  HB_DOC_ID = /^[A-Za-z0-9_.:@-]{1,80}$/;
/* R4-06: Lebenszeichen der Verbindung (Ping-Abstand, Funkstille bis zum Neuaufbau, Antwortfrist nach dem Aufwachen) */
const HB_PING_MS = 10000,
  HB_DEAD_MS = 22000,
  HB_PROBE_MS = 5000,
  HB_OPEN_MS = 12000;
async function hbOpen(key, msg, context = '') {
  if (!msg || typeof msg !== 'string' || msg.length > HB_MAX_MSG) return null;
  let o;
  try {
    o = JSON.parse(msg);
  } catch (e) {
    return null;
  }
  if (o && o.e === (context ? 2 : 1) && typeof o.iv === 'string' && typeof o.ct === 'string') {
    if (!key) return null;
    try {
      const pt = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: hbUb64(o.iv),
          ...(context ? { additionalData: new TextEncoder().encode(context) } : {})
        },
        key,
        hbUb64(o.ct)
      );
      const v = JSON.parse(new TextDecoder().decode(pt));
      return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
    } catch (e) {
      return null;
    }
  }
  return null; /* unverschlüsselte Nachrichten werden nie angenommen */
}
const hbLs = {
  get: (k, d) => {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : v;
    } catch (e) {
      return d;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  }
};
function hbUid() {
  let u = hbLs.get('hb_uid', '');
  if (!u) {
    u = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    hbLs.set('hb_uid', u);
  }
  return u;
}
(function () {
  const k = hbLs.get('hb_server', '');
  if (k && k !== 'custom' && !Object.prototype.hasOwnProperty.call(HB_BROKERS, k)) hbLs.set('hb_server', 'hivemq');
})();
function hbServer() {
  const k = hbLs.get('hb_server', 'hivemq');
  if (k === 'custom') return hbLs.get('hb_server_url', HB_BROKERS.hivemq[1]);
  return (Object.prototype.hasOwnProperty.call(HB_BROKERS, k) ? HB_BROKERS[k] : HB_BROKERS.hivemq)[1];
}

/* ---------- Kleiner MQTT-3.1.1-Client (QoS 0, retained) ---------- */
class HbMqtt {
  constructor() {
    this.subs = new Map();
    this.unsubT = new Map();
    this.queue = new Map();
    this.unack = new Map(); /* gesendet, aber vom Server noch nicht zurückgemeldet */
    this.state = 'offline';
    this.listeners = new Set();
    this.buf = new Uint8Array(0);
    this.pid = 1;
    this.retry = 0;
    this.want = false;
  }
  onState(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  setState(s) {
    if (this.state === s) return;
    this.state = s;
    if (s !== 'verbinde') clearTimeout(this.openT);
    this.listeners.forEach((f) => {
      try {
        f(s);
      } catch (e) {}
    });
  }
  start() {
    this.want = true;
    if (this.ws && (this.state === 'online' || this.state === 'verbinde')) return;
    this.open();
  }
  stop() {
    this.want = false;
    clearTimeout(this.rt);
    clearTimeout(this.flushTimer);
    clearInterval(this.ping);
    try {
      this.ws && this.ws.close();
    } catch (e) {}
    this.ws = null;
    this.setState('offline');
  }
  open() {
    clearTimeout(this.rt);
    this.setState('verbinde');
    let ws;
    try {
      ws = new WebSocket(hbServer(), 'mqtt');
    } catch (e) {
      return this.later();
    }
    ws.binaryType = 'arraybuffer';
    this.ws = ws;
    this.buf = new Uint8Array(0);
    /* NT-94 (Nutzertest 25.12.): Antwortet der Server nicht, blieb es minutenlang bei «Verbinde …» – nach 12 s neu versuchen */
    this.openAt = Date.now();
    clearTimeout(this.openT);
    this.openT = setTimeout(() => {
      if (this.ws === ws && this.state === 'verbinde') this.drop();
    }, HB_OPEN_MS);
    ws.onopen = () => {
      const id = 'hb-' + hbUid().slice(-10) + '-' + Math.random().toString(36).slice(2, 6);
      this.send(this.pkt(0x10, [this.str('MQTT'), [4, 0x02, 0, 60]], [this.str(id)]));
    };
    ws.onmessage = (ev) => {
      this.seen =
        Date.now(); /* R4-06: jedes Paket vom Server (auch die Ping-Antwort) zeigt, dass die Verbindung lebt */
      const d = new Uint8Array(ev.data);
      const b = new Uint8Array(this.buf.length + d.length);
      b.set(this.buf);
      b.set(d, this.buf.length);
      this.buf = b;
      this.drain();
    };
    ws.onclose = () => {
      clearInterval(this.ping);
      if (this.ws === ws) {
        this.ws = null;
        this.requeue();
        this.setState('offline');
        if (this.want) this.later();
      }
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch (e) {}
    };
  }
  later() {
    this.setState('offline');
    const t = Math.min(30000, 1000 * Math.pow(2, this.retry++));
    clearTimeout(this.rt);
    this.rt = setTimeout(() => this.want && this.open(), t);
  }
  str(s) {
    const u = new TextEncoder().encode(s);
    return [u.length >> 8, u.length & 255, ...u];
  }
  len(n) {
    const o = [];
    do {
      let b = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) b |= 128;
      o.push(b);
    } while (n > 0);
    return o;
  }
  pkt(type, varParts, payloadParts) {
    const body = [].concat(...varParts, ...(payloadParts || []));
    return new Uint8Array([type, ...this.len(body.length), ...body]);
  }
  send(u8) {
    try {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(u8);
        return true;
      }
    } catch (e) {}
    return false;
  }
  drain() {
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      let mult = 1,
        val = 0,
        i = 1,
        byte;
      do {
        if (i > 4) {
          this.buf = new Uint8Array(0);
          try {
            this.ws.close();
          } catch (e) {}
          return;
        }
        /* MQTT: Längenfeld höchstens 4 Byte */ if (i >= b.length) {
          if (b.length > HB_MAX_PKT + 8) {
            this.buf = new Uint8Array(0);
            try {
              this.ws.close();
            } catch (e) {}
          }
          return;
        }
        byte = b[i++];
        val += (byte & 127) * mult;
        mult *= 128;
      } while (byte & 128);
      if (val > HB_MAX_PKT) {
        this.buf = new Uint8Array(0);
        try {
          this.ws.close();
        } catch (e) {}
        return;
      }
      if (b.length < i + val) return;
      const type = b[0],
        body = b.slice(i, i + val);
      this.buf = b.slice(i + val);
      this.handle(type, body);
    }
  }
  handle(type, body) {
    const t = type >> 4;
    if (t === 2) {
      if (body[1] === 0) {
        this.retry = 0;
        this.setState('online');
        clearInterval(this.ping);
        this.seen = Date.now();
        /* R4-06 (Grossrunde 7.12.): halboffene Verbindung erkennen. Ping alle 10 s; kommt 22 s lang nichts zurück,
           wird die Verbindung geschlossen und neu aufgebaut (sonst bliebe «online» stehen, obwohl nichts ankommt). */
        this.ping = setInterval(() => {
          if (Date.now() - (this.seen || 0) > HB_DEAD_MS) return this.drop();
          this.send(new Uint8Array([0xc0, 0]));
        }, HB_PING_MS);
        for (const topic of this.subs.keys()) this.sub(topic);
        this.flushQueue();
      } else {
        this.setState('fehler');
        try {
          this.ws.close();
        } catch (e) {}
      }
    } else if (t === 3) {
      const qos = (type >> 1) & 3;
      const tl = (body[0] << 8) | body[1];
      const topic = new TextDecoder().decode(body.slice(2, 2 + tl));
      let p = 2 + tl;
      if (qos > 0) {
        const id = [body[p], body[p + 1]];
        p += 2;
        if (qos === 1) this.send(new Uint8Array([0x40, 2, id[0], id[1]]));
      }
      const msg = new TextDecoder().decode(body.slice(p));
      if (this.unack.get(topic)?.[0] === msg) this.unack.delete(topic); /* Echo: der Server hat es */
      this.dispatch(topic, msg);
    }
  }
  match(filter, topic) {
    const f = filter.split('/'),
      t = topic.split('/');
    for (let i = 0; i < f.length; i++) {
      if (f[i] === '#') return true;
      if (f[i] !== '+' && f[i] !== t[i]) return false;
    }
    return f.length === t.length;
  }
  dispatch(topic, msg) {
    for (const [f, fns] of this.subs)
      if (this.match(f, topic))
        fns.forEach((fn) => {
          try {
            fn(topic, msg);
          } catch (e) {}
        });
  }
  sub(topic) {
    const id = this.pid++ & 0xffff || 1;
    this.send(this.pkt(0x82, [[id >> 8, id & 255]], [this.str(topic), [0]]));
  }
  subscribe(topic, fn) {
    let s = this.subs.get(topic);
    if (!s) {
      s = new Set();
      this.subs.set(topic, s);
      const u = this.unsubT.get(topic);
      if (u) {
        clearTimeout(u);
        this.unsubT.delete(topic);
      }
      if (this.state === 'online') this.sub(topic);
    }
    s.add(fn);
    this.start();
    /* Abmelden verzögert senden: Wer denselben Raum sofort neu betritt, abonniert erneut, bevor das Abmelden beim Server ist.
       Sonst kann der Server Abmelden und Anmelden in falscher Reihenfolge verarbeiten, und das Gerät bekäme nichts mehr (im Test mit aedes belegt). */
    return () => {
      const set = this.subs.get(topic);
      if (!set) return;
      set.delete(fn);
      if (!set.size) {
        this.subs.delete(topic);
        clearTimeout(this.unsubT.get(topic));
        this.unsubT.set(
          topic,
          setTimeout(() => {
            this.unsubT.delete(topic);
            if (this.subs.has(topic)) return;
            const id = this.pid++ & 0xffff || 1;
            this.send(this.pkt(0xa2, [[id >> 8, id & 255]], [this.str(topic)]));
          }, 1500)
        );
      }
    };
  }
  pub(topic, payload, retain) {
    const u = new TextEncoder().encode(payload);
    return this.send(this.pkt(0x30 | (retain ? 1 : 0), [this.str(topic)], [Array.from(u)]));
  }
  flushQueue() {
    clearTimeout(this.flushTimer);
    this.flushTimer = null;
    if (this.state !== 'online') return;
    for (const [topic, entry] of this.queue) {
      if (this.pub(topic, entry[0], entry[1]) && this.queue.get(topic) === entry) {
        this.queue.delete(topic);
        if (entry[2]) this.unack.set(topic, entry);
      }
    }
    if (this.queue.size) this.flushTimer = setTimeout(() => this.flushQueue(), 1000);
  }
  /* NT-28 (Nutzertest 24.12.): Auf einer tauben Leitung («Online», aber nichts kommt durch) gingen Zugwechsel und Wirkungen
     verloren. Was der Server nicht zurückgemeldet hat, wird nach dem Abriss wie ohne Netz Geschriebenes erneut gesendet. */
  requeue() {
    for (const [topic, entry] of this.unack)
      if (!this.queue.has(topic) && this.subs.has(topic)) this.queue.set(topic, entry);
    this.unack.clear();
  }
  publish(topic, payload, retain, keep) {
    // Keep the latest retained write per topic, even if a previous attempt failed.
    // A successful WebSocket send is NOT a broker delivery acknowledgement (QoS 0).
    const entry = [payload, retain, !!keep];
    this.queue.set(topic, entry);
    this.start();
    if (this.state === 'online') this.flushQueue();
  }
}
const HBNET = new HbMqtt();
/* R4-05 (Grossrunde 7.12.): Nach einem WLAN-Ausfall nicht bis zu 30 s auf den nächsten Versuch warten. Kommt das Netz zurück
   oder wird die App wieder sichtbar, sofort neu verbinden. Solange ein Tisch offen und die Verbindung weg ist: Anzeige «offline». */
HbMqtt.prototype.kick = function () {
  if (this.want && this.state === 'online') return this.probe();
  if (!this.want || this.state === 'online') return;
  if (this.ws && this.state === 'verbinde') {
    if (Date.now() - (this.openAt || 0) < 4000) return; /* NT-94: Antippen bricht einen hängenden Versuch ab */
    this.drop();
  }
  this.retry = 0;
  clearTimeout(this.rt);
  this.open();
};
/* R4-06: Verbindung schliessen und neu aufbauen. Grosstest 8.12. (R3-01): Ohne Netz kommt «close» oft minutenlang nicht
   (Socket bleibt «CLOSING») – darum sofort als getrennt behandeln: «offline» melden und den nächsten Versuch planen. */
HbMqtt.prototype.drop = function () {
  const ws = this.ws;
  if (!ws) return;
  try {
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    ws.close();
  } catch (e) {}
  clearInterval(this.ping);
  clearTimeout(this.probeT);
  this.ws = null;
  this.requeue();
  this.setState('offline');
  if (this.want) this.later();
};
/* R4-06: Nach dem Aufwachen (App wieder sichtbar, Netz zurück) gilt «online» erst, wenn der Server auf einen Ping antwortet */
HbMqtt.prototype.probe = function () {
  const ws = this.ws,
    t0 = Date.now();
  if (!ws || !this.send(new Uint8Array([0xc0, 0]))) return;
  clearTimeout(this.probeT);
  this.probeT = setTimeout(() => {
    if (this.ws === ws && (this.seen || 0) < t0) {
      this.retry = 0;
      this.drop();
    }
  }, HB_PROBE_MS);
};
/* Ohne echten Browser (Node-Tests mit nachgebautem window) gibt es keine Ereignisse und keine Anzeige */
const NET_DOM =
  typeof window !== 'undefined' &&
  typeof window.addEventListener === 'function' &&
  typeof document !== 'undefined' &&
  typeof document.addEventListener === 'function' &&
  typeof document.getElementById === 'function';
if (NET_DOM) {
  window.addEventListener('online', () => HBNET.kick());
  window.addEventListener('offline', () => HBNET.drop()); /* Grosstest 8.12.: Netz weg → sofort «offline» */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') HBNET.kick();
  });
}
function netPill(state) {
  if (!NET_DOM) return;
  let el = document.getElementById('netPill');
  const show = state !== 'online' && typeof S !== 'undefined' && S && S.camp && HBNET.want;
  if (!show) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('button');
    el.id = 'netPill';
    el.type = 'button';
    el.title = 'Keine Verbindung zum Tisch. Antippen: sofort neu verbinden.';
    el.addEventListener('click', () => HBNET.kick());
    document.body.appendChild(el);
  }
  el.textContent = state === 'verbinde' ? '⟳ verbinde …' : '⚠ offline – antippen';
}
/* Erst nach 2 s ohne Verbindung zeigen, damit das normale Verbinden nicht aufblitzt */
let netPillT = 0;
HBNET.onState((s) => {
  if (!NET_DOM) return;
  clearTimeout(netPillT);
  if (s === 'online') return netPill(s);
  if (document.getElementById('netPill')) return netPill(s);
  netPillT = setTimeout(() => netPill(HBNET.state), 2000);
});

/* ---------- Datenschicht mit derselben Form wie die Claude-Datenbank ---------- */
const HB_CACHE = new Map();
// Verschlüsselung kann asynchron in anderer Reihenfolge fertig werden. Retained
// Schreibvorgänge desselben Dokuments müssen in Aufrufreihenfolge publiziert werden.
const HB_RETAINED_WRITES = new Map();
function hbRetainedWrite(path, fn) {
  const prev = HB_RETAINED_WRITES.get(path) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  HB_RETAINED_WRITES.set(path, next);
  const cleanup = () => {
    if (HB_RETAINED_WRITES.get(path) === next) HB_RETAINED_WRITES.delete(path);
  };
  next.then(cleanup, cleanup);
  return next;
}
function hbLocalKeys(prefix) {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('hbdb:' + prefix + '/') && k.slice(('hbdb:' + prefix + '/').length).indexOf('/') < 0)
        out.push(k.slice(5));
    }
  } catch (e) {}
  return out;
}
function hbSnapDoc(path, val) {
  return {
    id: path.split('/').pop(),
    exists: val !== undefined && val !== null,
    data: () => (val == null ? undefined : JSON.parse(JSON.stringify(val)))
  };
}
const hbHpContext = (path, topic) =>
  /^camp\/[^/]+\/hp\/[^/]+\/ops\/[^/]+$/.test(path) ? 'fablecrown-hp-v2:' + topic : '';
function hbDoc(path) {
  const remote = path.startsWith('camp/') || path.startsWith('transfer/');
  if (!remote)
    return {
      id: path.split('/').pop(),
      path,
      set: async (d) => {
        const v = JSON.stringify(d);
        localStorage.setItem('hbdb:' + path, v);
        if (localStorage.getItem('hbdb:' + path) !== v) throw new Error('verify');
      },
      delete: async () => {
        localStorage.removeItem('hbdb:' + path);
      },
      get: async () => {
        const v = hbLs.get('hbdb:' + path, null);
        return hbSnapDoc(path, v ? JSON.parse(v) : null);
      },
      onSnapshot: (fn) => {
        const v = hbLs.get('hbdb:' + path, null);
        setTimeout(() => fn(hbSnapDoc(path, v ? JSON.parse(v) : null)), 0);
        return () => {};
      }
    };
  return {
    id: path.split('/').pop(),
    path,
    set: async (d, opts) => {
      HBNET.sent = (HBNET.sent || 0) + 1; /* synchron gezählt: Ja/Nein-Rückfragen erkennen, dass schon gesendet wurde */
      const value = JSON.parse(JSON.stringify(d));
      if (opts?.cache !== false) HB_CACHE.set(path, value);
      return hbRetainedWrite(path, async () => {
        const t = await hbTopic(path);
        /* nur der Kampfstand: Rundenstand (N-06), TP-Buchungen und Spielerdokument haben eigene Wege */
        HBNET.publish(
          t.topic,
          await hbSeal(t.key, value, hbHpContext(path, t.topic)),
          true,
          /\/state\/combat$/.test(path)
        );
      });
    },
    /* Flüchtige Nachricht (nicht gespeichert): für den Abgleich beim Beitreten */
    ping: async (d) => {
      HBNET.sent = (HBNET.sent || 0) + 1;
      const t = await hbTopic(path);
      HBNET.publish(t.topic, await hbSeal(t.key, d, hbHpContext(path, t.topic)), false);
    },
    delete: async () => {
      HBNET.sent = (HBNET.sent || 0) + 1;
      HB_CACHE.delete(path);
      return hbRetainedWrite(path, async () => {
        const t = await hbTopic(path);
        HBNET.publish(t.topic, '', true);
      });
    },
    get: async () => hbSnapDoc(path, HB_CACHE.get(path)),
    onSnapshot: (fn) => {
      let first = true,
        off = null,
        dead = false,
        q = Promise.resolve();
      const t0 = setTimeout(() => {
        if (first) {
          first = false;
          fn(hbSnapDoc(path, HB_CACHE.get(path)));
        }
      }, 1500);
      hbTopic(path).then((t) => {
        if (dead) return;
        off = HBNET.subscribe(t.topic, (tp, msg) => {
          q = q
            .then(async () => {
              const v = await hbOpen(t.key, msg, hbHpContext(path, tp));
              if (dead) return; /* FC-020: nach dem Abmelden keine verspätete Meldung */
              if (msg && v == null) return;
              if (v == null) HB_CACHE.delete(path);
              else HB_CACHE.set(path, v);
              first = false;
              clearTimeout(t0);
              fn(hbSnapDoc(path, v));
            })
            .catch(() => {});
        });
      });
      return () => {
        dead = true;
        clearTimeout(t0);
        if (off) off();
      };
    }
  };
}
function hbCollection(path, maxDocs = 64, onOverflow = null, validateEntry = null, incremental = false) {
  const remote = path.startsWith('camp/');
  return {
    path,
    doc: (id) => hbDoc(path + '/' + (id || Math.random().toString(36).slice(2))),
    get: async () => {
      const keys = remote
        ? [...HB_CACHE.keys()].filter((k) => k.startsWith(path + '/') && k.slice(path.length + 1).indexOf('/') < 0)
        : hbLocalKeys(path);
      const docs = keys
        .map((k) => hbSnapDoc(k, remote ? HB_CACHE.get(k) : JSON.parse(hbLs.get('hbdb:' + k, 'null'))))
        .filter((d) => d.exists);
      return { docs, empty: !docs.length };
    },
    onSnapshot: (fn) => {
      if (!remote) {
        setTimeout(async () => fn(await hbCollection(path).get()), 0);
        return () => {};
      }
      const map = new Map(),
        batch = new Map();
      let tm = null;
      const emitNow = () => {
        clearTimeout(tm);
        tm = null;
        const entries = incremental ? [...batch.entries()] : [...map.entries()];
        batch.clear();
        if (!dead) fn({ docs: entries.map(([k, v]) => hbSnapDoc(k, v)), empty: !map.size });
      };
      const emit = () => {
        if (incremental && batch.size >= 256) {
          emitNow();
          return;
        }
        clearTimeout(tm);
        tm = setTimeout(emitNow, 60);
      };
      const t0 = setTimeout(emit, 1200);
      let off = null,
        dead = false,
        q = Promise.resolve();
      hbTopic(path).then((t) => {
        if (dead) return;
        off = HBNET.subscribe(t.topic + '/+', (tp, msg) => {
          q = q
            .then(async () => {
              if (dead) return;
              const id = tp.split('/').pop();
              if (!HB_DOC_ID.test(id)) return;
              const k = path + '/' + id;
              let v = await hbOpen(t.key, msg, hbHpContext(k, tp));
              if (dead) return;
              if (msg && v == null) {
                if (validateEntry && typeof nvWarn === 'function')
                  nvWarn('TP-Journal: alte oder nicht authentifizierte Nachricht');
                return;
              }
              if (v == null) {
                if (incremental) return;
                map.delete(k);
                HB_CACHE.delete(k);
              } else {
                if (validateEntry) {
                  try {
                    v = validateEntry(id, v);
                  } catch (e) {
                    if (typeof nvWarn === 'function') nvWarn('TP-Journal');
                    return;
                  }
                }
                if (validateEntry && map.has(k) && JSON.stringify(map.get(k)) !== JSON.stringify(v)) {
                  if (typeof nvWarn === 'function') nvWarn('Widersprüchliche TP-Transaktions-ID');
                  return;
                }
                if (incremental && map.has(k)) return;
                if (!map.has(k) && map.size >= maxDocs) {
                  if (onOverflow) onOverflow();
                  return;
                }
                map.set(k, v);
                if (incremental) batch.set(k, v);
                HB_CACHE.set(k, v);
              }
              emit();
            })
            .catch(() => {});
        });
      });
      return () => {
        dead = true;
        clearTimeout(t0);
        clearTimeout(tm);
        if (off) off();
      };
    }
  };
}
const HBDB = {
  doc: hbDoc,
  collection: hbCollection,
  forgetHp: (path) => {
    for (const k of HB_CACHE.keys()) if (k.startsWith(path + '/')) HB_CACHE.delete(k);
  },
  hpTransactions: (path) =>
    hbCollection(
      path,
      Infinity,
      () => {
        if (typeof hpWarn === 'function') hpWarn();
      },
      (id, v) => {
        const op = hpTxValidate(v);
        if (op.id !== id) throw new NvErr('TP-Journal-ID');
        return op;
      },
      true
    )
};
async function hbSaveFile({ filename, data }) {
  const blob = new Blob([data], { type: 'application/json' });
  try {
    const file = new File([blob], filename, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: filename });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') {
      const er = new Error('declined');
      er.code = 'declined';
      throw er;
    }
  }
  if (window.Capacitor) throw new Error('nodownload');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}
if (!window.claude || !window.claude.use)
  window.claude = {
    use: async (n) =>
      n === 'db' ? HBDB : n === 'user' ? { id: async () => hbUid() } : n === 'downloads' ? { save: hbSaveFile } : null
  };
HBNET.onState(() => {
  try {
    if (typeof paintCamp === 'function') paintCamp();
    const el = document.getElementById('netDot');
    if (el) el.className = 'netdot ' + HBNET.state;
  } catch (e) {}
});

/* Service Worker für die Offline-Nutzung (nur wenn über http(s) geladen) */
if ('serviceWorker' in navigator && /^https?:/.test(location.protocol) && !window.Capacitor) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
