import { API } from './data.js';

// 방 연결: 끊기면 1·2·4…초 뒤 다시 붙고, 붙으면 마지막 입장 정보를 다시 보낸다
export function connect(onMsg, onState) {
  let ws = null, wait = 1000, joinMsg = null, closed = false;
  const url = API ? API.replace('https', 'wss') + '/ws' : (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';

  function open() {
    onState?.('connecting');
    ws = new WebSocket(url);
    ws.onopen = () => { wait = 1000; onState?.('open'); if (joinMsg) ws.send(JSON.stringify(joinMsg)); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } onMsg(m); };
    ws.onclose = () => { onState?.('closed'); if (!closed) setTimeout(open, wait); wait = Math.min(wait * 2, 15000); };
  }
  open();

  return {
    send(m) {
      if (m.t === 'join') joinMsg = m;
      if (m.t === 'space' && joinMsg) joinMsg = { ...joinMsg, space: m.space };
      if (ws?.readyState === 1) ws.send(JSON.stringify(m));
    },
    close() { closed = true; ws?.close(); },
  };
}
