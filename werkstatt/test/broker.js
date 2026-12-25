// A local message relay for tests (same protocol as the public ones), reachable over WebSocket.
const { Aedes } = (() => { const m = require('../vendor/node_modules/aedes'); return { Aedes: m.Aedes || m.default || m }; })();
const http = require('http'), { WebSocketServer, createWebSocketStream } = require('../vendor/node_modules/ws');
const port = +process.argv[2] || 1886;
const aedes = typeof Aedes === 'function' && Aedes.prototype && Aedes.prototype.handle ? new Aedes() : Aedes();
const srv = http.createServer(), wss = new WebSocketServer({ server: srv });
wss.on('connection', (ws) => aedes.handle(createWebSocketStream(ws)));
let n = 0; aedes.on('publish', (p, c) => { if (c) n++; });
const DROP = +process.env.DROP || 0;      // share of deliveries that get lost on purpose, to see whether the game copes
if (DROP) aedes.authorizeForward = (client, packet) => (Math.random() < DROP ? null : packet);
srv.listen(port, () => console.log('relay on', port));
process.on('SIGUSR2', () => console.log('messages relayed', n));
