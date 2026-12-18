const http = require('http');
const { WebSocketServer } = require('ws');
const srv = http.createServer((q, r) => { r.writeHead(200); r.end('FIGHT CLUB server ok'); });
const wss = new WebSocketServer({ server: srv, maxPayload: 8192 });
const clean = s => String(s || '').replace(/[<>&"'`]/g, '').trim().slice(0, 20);
const rooms = new Map();
for (let i = 1; i <= 10; i++) rooms.set('s' + i, { id: 's' + i, name: 'Servidor ' + i, pw: '', players: new Set(), custom: false });
const send = (ws, o) => ws.readyState === 1 && ws.send(JSON.stringify(o));
const list = () => [...rooms.values()].map(r => ({ id: r.id, name: r.name, count: r.players.size, max: 5, priv: !!r.pw }));
const bcast = () => { const m = JSON.stringify({ t: 'list', rooms: list(), online: wss.clients.size }); wss.cli
