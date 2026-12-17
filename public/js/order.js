// 주문 흐름: 메뉴 → 결제(5,000원) → 진동벨 → 만드는 소리 → 벨 울림 → 받아 오기 → 마시기. 커피 쏘기도 여기서
import { MENU, PRICE, menuOf, won } from './data.js';
import { $, toast, log, sheet, hint } from './ui.js';

export function initOrder({ cafe, net, sfx, save, addMoney, st, openTv }) {
  let phase = 'idle', pending = null, timers = [], buzzT = 0;
  const btn = $('#b-order'), label = btn.querySelector('span');
  const setBtn = (text, pulse = false) => { label.textContent = text; btn.classList.toggle('pulse', pulse); };
  const later = (ms, f) => timers.push(setTimeout(f, ms));

  function cards(box, onPick) {
    box.innerHTML = '';
    for (const m of MENU) {
      const b = document.createElement('button'); b.className = 'item';
      b.innerHTML = `<img alt="" src="art/d/${m.id}_full.webp"><b>${m.name}</b><small>${m.desc}</small><em>${won(PRICE)}</em>`;
      if (onPick === buy && save.money < PRICE) b.classList.add('dim');
      b.onclick = () => onPick(m.id); box.appendChild(b);
    }
  }
  function openMenu() {
    $('#menu-money').textContent = won(save.money);
    $('#menu-poor').hidden = save.money >= PRICE;
    cards($('#menu-list'), buy); sheet('#s-menu');
  }
  $('#menu-tv').onclick = () => { sheet('#s-menu', false); openTv(); };

  btn.onclick = () => {
    if (phase === 'waiting') return hint('지금 만드는 중이에요. 진동벨이 울리면 눌러 주세요');
    if (phase === 'ready') return pagerTap(true);
    openMenu();
  };

  let sureAt = 0;
  function buy(id) {
    // 잔이 남아 있으면 한 번 더 눌러야 새로 시킨다(남은 잔은 치워짐)
    if (cafe.me.drink && cafe.me.lvl > 0.05 && Date.now() - sureAt > 4000) { sureAt = Date.now(); return toast('아직 잔이 남았어요 · 한 번 더 누르면 새 잔으로 바꿔요', 3500); }
    if (save.money < PRICE) { $('#menu-poor').hidden = false; return toast('카페 머니가 모자라요 · TV 보고 적립해요'); }
    addMoney(-PRICE); sfx.play('pay', 0.7);
    sheet('#s-menu', false);
    toast(`${menuOf(id).name} 주문했어요 · 진동벨 드릴게요`);
    brew(id);
  }

  function brew(id) {
    timers.forEach(clearTimeout); timers = [];
    phase = 'waiting'; pending = id;
    cafe.clearCup(); net.send({ t: 'drink', drink: null, lvl: 0 });
    later(500, () => { cafe.startPager(); sfx.play('set', 0.5, 1.3); });
    setBtn('만드는 중…');
    hint('바리스타가 만드는 중이에요', 3500);
    later(2600, () => sfx.play('grind', 0.32));
    later(9500, () => sfx.play(menuOf(id).hot ? 'steam' : 'ice', 0.32));
    later(15500 + Math.random() * 3500, ready);
  }

  function ready() {
    phase = 'ready'; cafe.buzz(true);
    const ring = () => { sfx.play('pager', 0.75); navigator.vibrate?.([220, 90, 220]); };
    ring(); clearInterval(buzzT); buzzT = setInterval(ring, 1800);
    setBtn('음료 받기', true);
    hint('진동벨이 울려요! 벨을 눌러 받아 오세요', 0);
  }

  function pagerTap() {
    if (phase !== 'ready') return hint('아직 만드는 중이에요');
    clearInterval(buzzT); navigator.vibrate?.(0);
    phase = 'drinking';
    const m = menuOf(pending);
    cafe.serve(pending); sfx.play('set', 0.8);
    later(350, () => sfx.play(`v_${pending}`, 0.9));
    net.send({ t: 'drink', drink: pending, lvl: 1 });
    setBtn('한 잔 더');
    hint('잔을 톡 — 한 모금 · 꾹 누르면 쭉 들이키기', 6000);
    toast(`${m.name} 나왔어요`);
  }

  function finished(drink, cups) {
    phase = 'idle';
    setBtn('한 잔 더', true);
    toast(`${cups}번째 잔 끝! 한 잔 더 할까요?`, 3500);
  }

  function idle() {
    if (phase !== 'idle' || cafe.me.drink) return;
    setBtn('주문하기', true);
    hint('주문하기를 눌러 커피 한 잔 시켜 보세요', 6000);
  }

  // ── 커피 쏘기: 손님 이름표를 누르면
  let giftAt = 0;
  function giftTo(id) {
    const p = st.peers.get(id); if (!p) return;
    $('#gift-title').textContent = `${p.name}님에게 커피 쏘기`;
    $('#gift-money').textContent = won(save.money);
    cards($('#gift-list'), drink => {
      if (save.money < PRICE) { sheet('#s-gift', false); toast('카페 머니가 모자라요 · TV 보고 적립해요'); return openTv(); }
      if (!st.peers.has(id)) { sheet('#s-gift', false); return toast('그 손님은 방금 나갔어요'); }
      if (Date.now() - giftAt < 5000) return toast('5초 뒤에 다시 쏠 수 있어요');   // 서버와 같은 간격
      giftAt = Date.now();
      addMoney(-PRICE); sfx.play('pay', 0.7);
      net.send({ t: 'gift', to: id, drink });
      sheet('#s-gift', false);
    });
    sheet('#s-gift');
  }

  function gotGift(m, myId) {
    const name = menuOf(m.drink).name;
    log('', `${m.fromName}님이 ${m.toName}님에게 ${name} 한 잔 쐈어요`, true);
    if (m.from === myId) toast(`${m.toName}님에게 ${name} 쐈어요`);
    if (m.to !== myId) return;
    sfx.play('coin', 0.6);
    if (phase === 'idle' && (!cafe.me.drink || cafe.me.lvl <= 0)) { toast(`${m.fromName}님이 ${name}를 사 줬어요!`, 3500); brew(m.drink); }
    else { addMoney(PRICE); toast(`${m.fromName}님이 한 잔 쐈어요 · 5,000원 적립`, 3500); }
  }

  return { finished, pagerTap, giftTo, gotGift, idle };
}
