// 커타 방 서버: 공간(창가·한옥·바다)마다 방을 나누고, 입장·채팅·음료·한 모금·커피 쏘기를 같은 방에 전한다.
// 메시지는 드물어서 전부 JSON. 돈(카페 머니)은 각자 화면에 있고 서버는 믿지 않는다 — 서버는 말과 상태만 옮긴다.
import { WebSocketServer } from 'ws';
import { cleanName, cleanChat } from './filter.js';

export const SPACES = ['rain', 'snow', 'sea'];
export const DRINKS = ['ame', 'latte', 'vanilla', 'choco'];
const ROOM_MAX = 30;
const PER_IP = 4;

export function attachHub(server, { path = '/ws' } = {}) {
  const wss = new WebSocketServer({ server, path, maxPayload: 2048 });
  const rooms = new Map();          // 'rain#1' → Set<client>
  const ips = new Map();
  let nextId = 1;

  const pub = c => ({ id: c.id, name: c.name, drink: c.drink, lvl: c.lvl });
  const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
  const cast = (room, m, except) => { const s = JSON.stringify(m); for (const c of rooms.get(room) || []) if (c !== except) send(c, s); };

  function counts() {
    const o = Object.fromEntries(SPACES.map(s => [s, 0]));
    for (const [k, set] of rooms) o[k.split('#')[0]] += set.size;
    return o;
  }

  function pickRoom(space) {
    for (let i = 1; ; i++) {
      const k = `${space}#${i}`, set = rooms.get(k);
      if (!set) { rooms.set(k, new Set()); return k; }
      if (set.size < ROOM_MAX) return k;
    }
  }

  function leave(c) {
    if (!c.room) return;
    const set = rooms.get(c.room);
    set?.delete(c);
    cast(c.room, { t: 'bye', id: c.id });
    if (set && !set.size && !c.room.endsWith('#1')) rooms.delete(c.room);
    c.room = null;
    soon();
  }

  // 들어오고 나갈 때 접속자 수를 1초 안에 한 번 묶어서 알린다
  let countT = null;
  function soon() { countT ||= setTimeout(() => { countT = null; castCounts(); }, 1000); }
  function castCounts() {
    const m = JSON.stringify({ t: 'counts', counts: counts() });
    for (const set of rooms.values()) for (const c of set) send(c, m);
  }

  function enter(c, space) {
    leave(c);
    c.room = pickRoom(space);
    const set = rooms.get(c.room);
    const peers = [...set].map(pub);
    set.add(c);
    send(c, { t: 'welcome', id: c.id, space, room: c.room, peers, counts: counts() });
    soon();
    cast(c.room, { t: 'hi', p: pub(c) }, c);
  }

  // 1초 토큰 통: 채팅 3개/5초, 그 밖 20개/초
  const allow = (c, kind) => {
    const now = Date.now();
    if (kind === 'chat') {
      c.chats = c.chats.filter(t => now - t < 5000);
      if (c.chats.length >= 3) return false;
      c.chats.push(now); return true;
    }
    if (now - c.win > 1000) { c.win = now; c.n = 0; }
    return ++c.n <= 20;
  };

  wss.on('connection', (ws, req) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',').pop().trim();
    if ((ips.get(ip) || 0) >= PER_IP) { ws.close(1008, 'too many'); return; }
    ips.set(ip, (ips.get(ip) || 0) + 1);
    const c = { ws, id: nextId++, name: '손님', drink: null, lvl: 0, room: null, chats: [], win: 0, n: 0, alive: true, joinAt: 0, giftAt: 0 };
    ws.c = c;
    ws.on('error', () => ws.terminate());   // 너무 큰 메시지 등: 이 연결만 끊고 서버는 산다
    ws.on('pong', () => { c.alive = true; });

    ws.on('message', raw => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m.t !== 'string') return;
      if (m.t === 'join') {
        if (Date.now() - c.joinAt < 2000) return;   // 입장은 2초에 한 번
        c.joinAt = Date.now();
        c.name = cleanName(m.name) || '손님';
        return enter(c, SPACES.includes(m.space) ? m.space : 'rain');
      }
      if (!c.room || !allow(c, m.t)) return;
      switch (m.t) {
        case 'space': if (SPACES.includes(m.space) && Date.now() - c.joinAt >= 2000) { c.joinAt = Date.now(); enter(c, m.space); } break;
        case 'chat': { const text = cleanChat(m.text); if (text) cast(c.room, { t: 'chat', id: c.id, text }); break; }
        case 'drink': {
          c.drink = DRINKS.includes(m.drink) ? m.drink : null;
          c.lvl = Math.max(0, Math.min(1, Math.round(Number(m.lvl) * 20) / 20 || 0));
          cast(c.room, { t: 'drink', id: c.id, drink: c.drink, lvl: c.lvl }, c); break;
        }
        case 'sip': cast(c.room, { t: 'sip', id: c.id }, c); break;
        case 'emote': if (['cheers', 'wave', 'sigh', 'laugh'].includes(m.e)) cast(c.room, { t: 'emote', id: c.id, e: m.e }, c); break;
        case 'gift': {
          if (!DRINKS.includes(m.drink) || Date.now() - c.giftAt < 5000) break;   // 쏘기는 5초에 한 번
          c.giftAt = Date.now();
          const to = [...rooms.get(c.room)].find(x => x.id === m.to && x !== c);
          if (to) cast(c.room, { t: 'gift', from: c.id, fromName: c.name, to: to.id, toName: to.name, drink: m.drink });
          break;
        }
      }
    });

    ws.on('close', () => {
      leave(c);
      const n = (ips.get(ip) || 1) - 1;
      n ? ips.set(ip, n) : ips.delete(ip);
    });
  });

  // 30초마다 끊긴 연결 정리, 접속자 수 알림
  const tick = setInterval(() => {
    for (const ws of wss.clients) {
      const c = ws.c;
      if (!c.alive) { ws.terminate(); continue; }
      c.alive = false;
      ws.ping();
    }
    castCounts();
  }, 30000);
  tick.unref();

  return { counts, close: () => { clearInterval(tick); clearTimeout(countT); wss.close(); } };
}
