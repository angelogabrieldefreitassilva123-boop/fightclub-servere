const http = require('http');
const { WebSocketServer } = require('ws');
const srv = http.createServer((q, r) => { r.writeHead(200); r.end('FIGHT CLUB server ok'); });
const wss = new WebSocketServer({ server: srv, maxPayload: 8192 });
const clean = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 20);
const rooms = new Map();
for (let i = 1; i <= 10; i++) rooms.set('s' + i, { id: 's' + i, name: 'Servidor ' + i, pw: '', players: new Set(), custom: false });
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
const list = () => [...rooms.values()].map(r => ({ id: r.id, name: r.name, count: r.players.size, max: 5, priv: !!r.pw }));
const bcast = () => { const m = JSON.stringify({ t: 'list', rooms: list(), online: wss.clients.size }); wss.clients.forEach(c => c.readyState === 1 && c.send(m)); };
const roomInfo = r => ({ t: 'room', id: r.id, name: r.name, players: [...r.players].map(p => ({ name: p.name, pic: p.pic })) });
function leave(ws) {
  const r = ws.room; if (!r) return;
  r.players.delete(ws); ws.room = null;
  if (r.custom && !r.players.size) rooms.delete(r.id);
  else r.players.forEach(p => send(p, roomInfo(r)));
}
function join(ws, id, pw) {
  const r = rooms.get(id);
  if (!r) return send(ws, { t: 'err', msg: 'Servidor não existe' });
  if (r.players.size >= 5) return send(ws, { t: 'err', msg: 'Servidor cheio' });
  if (r.pw && r.pw !== String(pw || '')) return send(ws, { t: 'err', msg: 'Senha incorreta' });
  leave(ws); ws.room = r; r.players.add(ws);
  r.players.forEach(p => send(p, roomInfo(r)));
  bcast();
}
wss.on('connection', ws => {
  ws.name = 'Jogador'; ws.pic = ''; ws.room = null; ws.last = 0;
  ws.on('message', d => {
    let m; try { m = JSON.parse(d); } catch { return; }
    const n = Date.now(); if (n - ws.last < 80) return; ws.last = n;
    if (m.t === 'hello') {
      ws.name = clean(m.name) || 'Jogador';
      ws.pic = typeof m.pic === 'string' && m.pic.length < 6000 ? m.pic : '';
      send(ws, { t: 'ok' }); bcast();
    } else if (m.t === 'list') {
      send(ws, { t: 'list', rooms: list(), online: wss.clients.size });
    } else if (m.t === 'create') {
      const name = clean(m.name);
      if (name.length < 2) return send(ws, { t: 'err', msg: 'Nome inválido' });
      if (m.priv && !m.pw) return send(ws, { t: 'err', msg: 'Servidor privado precisa de senha' });
      if (rooms.size > 60) return send(ws, { t: 'err', msg: 'Limite de servidores atingido' });
      const id = 'c' + Math.random().toString(36).slice(2, 8);
      rooms.set(id, { id, name, pw: m.priv ? String(m.pw).slice(0, 20) : '', players: new Set(), custom: true });
      join(ws, id, m.pw);
    } else if (m.t === 'join') {
      join(ws, m.id, m.pw);
    } else if (m.t === 'leave') {
      leave(ws); bcast();
    } else if (m.t === 'chat' && ws.room) {
      const text = clean(m.text).slice(0, 120);
      if (text) ws.room.players.forEach(p => send(p, { t: 'chat', from: ws.name, text }));
    }
  });
  ws.on('close', () => { leave(ws); bcast(); });
});
srv.listen(process.env.PORT || 3000, () => console.log('FIGHT CLUB server rodando'));
