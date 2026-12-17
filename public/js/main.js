import { SPACES, SPACE_IDS, MENU, PRICE, WELCOME, menuOf, won, API } from './data.js';
import { createScene } from './scene.js';
import { createCafe } from './cafe.js';
import { connect } from './net.js';
import { sfx } from './audio.js';
import { createTv } from './tv.js';
import { $, toast, log, sheet, hint, coin, bump, randomName } from './ui.js';
import { initOrder } from './order.js';

// ── 저장(이 기기 안): 카페 머니·닉네임·마신 잔 수
const KEY = 'keota.v1';
const save = Object.assign({ money: 0, name: '', cups: 0, welcomed: false, space: 'rain' }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const persist = () => localStorage.setItem(KEY, JSON.stringify(save));
export function addMoney(n, at) {
  save.money = Math.max(0, save.money + n); persist(); showMoney();
  if (n > 0) { bump($('#wallet')); const r = $('#wallet').getBoundingClientRect(); coin('+' + won(n), r.left + 8, r.bottom + 4); }
}
const showMoney = () => { $('#money').textContent = won(save.money); };
showMoney();

const scene = createScene($('#bg'));
const st = { space: save.space in SPACES ? save.space : 'rain', id: 0, online: {}, entered: false, peers: new Map() };
const isPortrait = () => innerHeight > innerWidth * 1.05;
const viewOf = s => (isPortrait() ? SPACES[s].P : SPACES[s].L) || SPACES[s].L || SPACES[s].P;

const cafe = createCafe({
  scene, world: $('#world'), steam: $('#steam'),
  onSip(drink, lvl) { sfx.play(menuOf(drink).hot ? 'sip_hot' : 'sip_ice', 0.8, 0.95 + Math.random() * 0.1); net.send({ t: 'sip' }); sendDrink(); },
  onEmpty(drink) { save.cups++; persist(); net.send({ t: 'drink', drink: null, lvl: 0 }); order.finished(drink, save.cups); },
  onPagerTap: buzzing => order.pagerTap(buzzing),
  onPeerTap: id => order.giftTo(id),
});
let lastSend = 0;
function sendDrink() { const now = performance.now(); if (now - lastSend > 600) { lastSend = now; net.send({ t: 'drink', drink: cafe.me.drink, lvl: cafe.me.lvl }); } }

// ── 공간 고르기 타일
function spaceTiles(box, onPick) {
  box.innerHTML = '';
  for (const id of SPACE_IDS) {
    const s = SPACES[id], ready = !!(s.L || s.P), b = document.createElement('button');
    b.className = 'space' + (id === st.space ? ' on' : '') + (ready ? '' : ' soon');
    if (ready) b.style.backgroundImage = `url(${(s.L || s.P).img})`;
    b.innerHTML = `<span><b>${s.name}</b><small>${ready ? s.sub : '곧 열려요'}</small></span>${ready ? `<i>${st.online[id] || 0}명</i>` : ''}`;
    b.onclick = () => onPick(id);
    box.appendChild(b);
  }
}
async function stats() { try { st.online = await (await fetch(API + '/stats')).json(); } catch {} }

// ── 연결
const net = connect(m => {
  switch (m.t) {
    case 'welcome':
      st.id = m.id; st.online = m.counts; cafe.clearPeers(); st.peers.clear();
      for (const p of m.peers) { st.peers.set(p.id, p); cafe.addPeer(p); }
      showOnline(); if (cafe.me.drink) sendDrink();
      break;
    case 'hi': st.peers.set(m.p.id, m.p); cafe.addPeer(m.p); log('', `${m.p.name}님이 들어왔어요`, true); sfx.play('chime', 0.35); break;
    case 'bye': { const p = st.peers.get(m.id); if (p) log('', `${p.name}님이 나갔어요`, true); st.peers.delete(m.id); cafe.removePeer(m.id); break; }
    case 'drink': { const p = st.peers.get(m.id); if (p) Object.assign(p, m); cafe.updatePeer(m); break; }
    case 'sip': cafe.peerSip(m.id); break;
    case 'chat': {
      const p = m.id === st.id ? { name: save.name } : st.peers.get(m.id);
      if (!p) break; log(p.name, m.text); if (m.id !== st.id) cafe.say(m.id, m.text); break;
    }
    case 'emote': { const p = st.peers.get(m.id); if (p) { cafe.say(m.id, EMOTE[m.e]); log('', `${p.name}: ${EMOTE[m.e]}`, true); } break; }
    case 'gift': order.gotGift(m, st.id); break;
    case 'counts': st.online = m.counts; showOnline(); break;
  }
}, s => {
  st.wsOpen = s === 'open';
  if (s === 'closed' && st.entered) hint('다른 손님 자리 여는 중… (처음엔 30초쯤 걸려요)', 0);
  if (s === 'open') hint('');
});
const showOnline = () => { $('#online').textContent = (st.online[st.space] || 0) + '명'; };

const TONE = { rain: 'brightness(.82) sepia(.16)', snow: 'brightness(.86) sepia(.2)', sea: 'brightness(1.02) sepia(.1) saturate(1.06)' };
const EMOTE = { cheers: '건배~', wave: '안녕하세요', sigh: '하아…', laugh: 'ㅋㅋㅋㅋ' };

const order = initOrder({ cafe, net, sfx, save, addMoney, st, openTv });

// ── 입장
$('#nick').value = save.name || '';
$('#nick').placeholder = randomName();
function pickTiles() { spaceTiles($('#space-pick'), id => { st.space = id; pickTiles(); }); }
pickTiles();
stats().then(pickTiles);

async function setSpace(id) {
  st.space = id; save.space = id; persist();
  const s = SPACES[id];
  $('#where-name').textContent = s.name;
  $('#world').style.setProperty('--tone', TONE[id]);
  await scene.setView(viewOf(id), s.fx);
  cafe.setView(viewOf(id));
  sfx.space(s.sound);
  showOnline();
}

$('#go').onclick = async () => {
  sfx.unlock();
  save.name = $('#nick').value.trim().slice(0, 10) || $('#nick').placeholder; persist();
  try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch {}
  sheet('#s-enter', false); st.entered = true;
  setTimeout(() => { if (!st.wsOpen) hint('다른 손님 자리 여는 중… (처음엔 30초쯤 걸려요)', 0); }, 2500);
  sfx.preload(['sip_hot', 'sip_ice', 'pay', 'pager', 'grind', 'steam', 'ice', 'set', 'chime', 'coin']);
  net.send({ t: 'join', name: save.name, space: st.space });
  await setSpace(st.space);
  if (!save.welcomed) { save.welcomed = true; persist(); setTimeout(() => { addMoney(WELCOME); toast('첫 방문 선물 5,000원! 한 잔 시켜 보세요'); }, 900); }
  order.idle();
};
sheet('#s-enter');
setSpace(st.space);

// ── 자리 옮기기
$('#where').onclick = async () => { await stats(); spaceTiles($('#space-list'), id => { sheet('#s-space', false); if (id !== st.space) { net.send({ t: 'space', space: id }); setSpace(id); } }); sheet('#s-space'); };

// ── 소리
const muteBtn = $('#mute'); muteBtn.classList.toggle('off', sfx.muted);
muteBtn.onclick = () => muteBtn.classList.toggle('off', sfx.toggle());

// ── 채팅·표정
const sent = [];
$('#chat').onsubmit = e => {
  e.preventDefault(); const v = $('#chat-in').value.trim(); if (!v) return;
  const now = Date.now(); while (sent.length && now - sent[0] > 5000) sent.shift();
  if (sent.length >= 3) return hint('조금 천천히 보내 주세요', 2000);   // 서버도 5초에 3개까지만 받는다
  sent.push(now); net.send({ t: 'chat', text: v }); $('#chat-in').value = '';
};
$('#b-emote').onclick = () => { $('#emotes').hidden = !$('#emotes').hidden; };
$('#emotes').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; net.send({ t: 'emote', e: b.dataset.e }); log('', `나: ${EMOTE[b.dataset.e]}`, true); $('#emotes').hidden = true; };

// ── TV 보고 적립
const tv = createTv({ host: $('#tv-host'), list: $('#tv-list'),
  onEarn: n => { addMoney(n); sfx.play('coin', 0.5); $('#tv-total').textContent = `내 카페 머니 ${won(save.money)}`; },
  onTick: (playing, pending) => { $('#tv-earn').textContent = playing ? `적립 중 +${won(pending)}` : '재생하면 적립돼요'; $('#tv-earn').classList.toggle('live', playing); },
});
export function openTv() { sheet('#s-tv'); sfx.duck(true); tv.open(); $('#tv-total').textContent = `내 카페 머니 ${won(save.money)}`; }
$('#b-tv').onclick = openTv;
$('#s-tv').addEventListener('closed', () => { tv.close(); sfx.duck(false); });

// ── 시차: 마우스·폰 기울기
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') scene?.pointer((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); });
let base = null;
addEventListener('deviceorientation', e => {
  if (e.beta == null) return; base ??= { b: e.beta, g: e.gamma };
  const nx = Math.max(-1, Math.min(1, (e.gamma - base.g) / 20)), ny = Math.max(-1, Math.min(1, (e.beta - base.b) / 20));
  scene?.pointer(nx, ny); base.b += (e.beta - base.b) * 0.002; base.g += (e.gamma - base.g) * 0.002;
});
let wasP = isPortrait();
addEventListener('resize', () => { if (isPortrait() !== wasP) { wasP = isPortrait(); setSpace(st.space); } });

// ── 그리기
let last = performance.now();
function loop(t) { const dt = Math.min(0.05, (t - last) / 1000); last = t; scene?.frame(t); cafe.frame(dt); requestAnimationFrame(loop); }
requestAnimationFrame(loop);

// 시험용(?dev): 화면 확인 때만 쓴다
if (location.search.includes('dev')) window.dev = { cafe, order, st, scene, setSpace };
