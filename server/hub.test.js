// 방 서버 시험: 두 손님이 같은 방에 들어와 채팅·음료·커피 쏘기·나가기가 전해지는지
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import WebSocket from 'ws';
import { attachHub } from './hub.js';

function client(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), box = [];
  const next = t => new Promise((ok, no) => {
    const i = box.findIndex(m => m.t === t); if (i >= 0) return ok(box.splice(i, 1)[0]);
    const h = raw => { const m = JSON.parse(raw); if (m.t === t) { ws.off('message', h); ok(m); } else box.push(m); };
    ws.on('message', h); setTimeout(() => no(new Error('시간 초과: ' + t)), 2000);
  });
  return { ws, next, open: new Promise(ok => ws.on('open', ok)), send: m => ws.send(JSON.stringify(m)) };
}

test('입장·채팅·음료·쏘기·나가기', async () => {
  const server = http.createServer(); const hub = attachHub(server);
  await new Promise(ok => server.listen(0, ok)); const port = server.address().port;
  const a = client(port), b = client(port); await Promise.all([a.open, b.open]);
  a.send({ t: 'join', name: '가나다', space: 'snow' }); const wa = await a.next('welcome');
  b.send({ t: 'join', name: '시발 라마', space: 'snow' }); const wb = await b.next('welcome');
  assert.equal(wb.peers[0].name, '가나다');
  const hi = await a.next('hi'); assert.equal(hi.p.name, '** 라마');           // 욕설 가림
  b.send({ t: 'chat', text: '안녕하세요' }); assert.equal((await a.next('chat')).text, '안녕하세요');
  b.send({ t: 'drink', drink: 'latte', lvl: 0.73 }); const d = await a.next('drink'); assert.equal(d.lvl, 0.75);
  a.send({ t: 'gift', to: wb.id, drink: 'ame' }); const g = await b.next('gift'); assert.equal(g.fromName, '가나다');
  assert.deepEqual(hub.counts(), { rain: 0, snow: 2, sea: 0 }); assert.equal(wb.counts.snow, 2);
  b.ws.close(); assert.equal((await a.next('bye')).id, wb.id);
  a.ws.close(); hub.close(); server.close();
});

test('큰 메시지·입장 폭탄·쏘기 폭탄에 버틴다', async () => {
  const server = http.createServer(); const hub = attachHub(server);
  await new Promise(ok => server.listen(0, ok)); const port = server.address().port;
  const bad = client(port), a = client(port), b = client(port); await Promise.all([bad.open, a.open, b.open]);
  bad.send({ t: 'chat', text: 'x'.repeat(5000) });                       // 2KB 넘는 메시지
  await new Promise(ok => bad.ws.on('close', ok));
  a.send({ t: 'join', name: '가', space: 'sea' }); await a.next('welcome');
  b.send({ t: 'join', name: '나', space: 'sea' }); const wb = await b.next('welcome');
  await a.next('hi');
  for (let i = 0; i < 50; i++) b.send({ t: 'join', name: '나', space: 'sea' });   // 입장 폭탄
  for (let i = 0; i < 10; i++) b.send({ t: 'gift', to: wb.peers[0].id, drink: 'ame' }); // 쏘기 폭탄
  await new Promise(ok => setTimeout(ok, 400));
  const got = []; a.ws.on('message', r => got.push(JSON.parse(r).t));
  await new Promise(ok => setTimeout(ok, 300));
  b.send({ t: 'chat', text: '살아 있음' }); assert.equal((await a.next('chat')).text, '살아 있음');   // 서버 살아 있음
  assert.equal(hub.counts().sea, 2);
  a.ws.close(); b.ws.close(); hub.close(); server.close();
});
