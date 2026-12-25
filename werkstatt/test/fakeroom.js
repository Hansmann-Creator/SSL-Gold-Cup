// Stands in for the platform's live room in tests: presence travels between pages of one browser over a BroadcastChannel.
module.exports = () => {
  const me = Math.random().toString(36).slice(2, 10), bc = new BroadcastChannel('crok-room');
  let mine = {}, handlers = [], max = 0;
  const peers = new Map();
  const snapshot = () => [{ peer: me, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: mine, updatedAt: Date.now() }, ...peers.values()];
  const fire = () => { const ps = snapshot(); for (const h of handlers) h({ peers: ps, joined: [], left: [], updated: [] }); };
  const send = () => { if (!window.__netDown) bc.postMessage({ t: 'p', peer: me, presence: mine }); };
  bc.onmessage = (e) => {
    const m = e.data;
    if (window.__netDown) return;
    if (m.t === 'p') { peers.set(m.peer, { peer: m.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: true, presence: m.presence, updatedAt: Date.now() }); fire(); }
    else if (m.t === 'hello') send();
    else if (m.t === 'bye') { peers.delete(m.peer); fire(); }
  };
  const room = {
    presence: async (patch) => {
      const n = Object.assign({}, mine);
      for (const k in patch) { if (patch[k] === null) delete n[k]; else n[k] = JSON.parse(JSON.stringify(patch[k])); }
      const size = new TextEncoder().encode(JSON.stringify(n)).length;
      max = Math.max(max, size);
      if (size > 4096) throw new Error('presence over 4 KiB');
      mine = n; send(); fire();
    },
    onPeers: (h) => { handlers.push(h); Promise.resolve().then(fire); return () => {}; },
    peers: snapshot, connected: () => true,
    onConnection: (h) => { Promise.resolve().then(() => h(true)); return () => {}; },
    emit: async () => {}, on: () => () => {}
  };
  window.addEventListener('pagehide', () => bc.postMessage({ t: 'bye', peer: me }));
  bc.postMessage({ t: 'hello', peer: me });
  window.claude = { use: async (n) => (n === 'room' ? room : null) };
  window.__fake = { max: () => max, mine: () => mine, drop: () => { bc.postMessage({ t: 'bye', peer: me }); } };
};
