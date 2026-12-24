/* Crokinole outside Claude: the live connection between two phones, without accounts.

   Both phones talk to public relay servers ("MQTT brokers") over a secure WebSocket. A relay only passes messages on:
   whoever sends to a topic reaches everyone listening on it. The topic contains the room code from the link, so only
   the two phones that have the link meet there. Nothing personal is sent: only a random name for the phone, where the
   disc sits, the shots, and the state of the match.

   - Several relays are used at once and each message goes through all of them; the first copy to arrive counts. If one
     relay is down or slow, the game does not notice.
   - Every phone repeats its whole state every few seconds and at once when it changes or when someone new appears.
     So a phone that joins late, reloads or comes back from sleep is up to date within moments, and a phone that falls
     silent is taken off the list.

   join() returns an object with the same few calls the game uses for the room inside Claude (presence, onPeers,
   connected, onConnection), so the game itself does not care which of the two carries its messages. */
(function () {
  'use strict';
  /* The first two answer on the ordinary web port (443), which every network lets through; the others use ports of
     their own, which some company and hotel networks block. */
  var RELAYS = window.__CROK_BROKERS || ['wss://mqtt.eclipseprojects.io/mqtt', 'wss://public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  var LOGIN = { 'public.cloud.shiftr.io': ['public', 'public'] };      // that relay's open guest login, as its documentation gives it
  function options(url, o) { var h = url.replace(/^wss?:\/\//, '').replace(/[:/].*$/, ''); if (LOGIN[h]) { o.username = LOGIN[h][0]; o.password = LOGIN[h][1]; } return o; }
  var BEAT = 2500, SILENT = 9000, GAP = 90, GRACE = 3500;      // ms: repeat state; drop a silent phone; shortest pause between two sends; time a goodbye may be contradicted
  function join(code, cid) {
    var topic = 'crokinole-zz/v1/' + code + '/', mine = {}, n = 0, peers = {}, onPeers = [], onConn = [], clients = [], lastSend = 0, timer = null, wasUp = false;
    function list() {
      var out = [];
      for (var k in peers) out.push({ peer: k, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: true, presence: peers[k].p, updatedAt: peers[k].seen });
      return out;
    }
    function fire() { var ps = list(); onPeers.forEach(function (h) { h({ peers: ps, joined: [], left: [], updated: [] }); }); }
    function up() { return clients.some(function (c) { return c.connected; }); }
    function connChanged() { var u = up(); if (u === wasUp) return; wasUp = u; onConn.forEach(function (h) { h(u); }); }
    function send() {
      timer = null;
      n = Math.max(n + 1, Date.now());          // always rising, also after this page was reloaded
      var msg = JSON.stringify({ c: cid, n: n, p: mine });
      clients.forEach(function (c) { if (c.connected) c.publish(topic + cid, msg, { qos: 0 }); });
      lastSend = Date.now();
    }
    function soon() { if (timer === null) timer = setTimeout(send, Math.max(0, GAP - (Date.now() - lastSend))); }
    function heard(text) {
      var m;
      try { m = JSON.parse(text); } catch (e) { return; }
      if (!m || typeof m.c !== 'string' || m.c === cid || m.c.length > 24) return;
      var p = peers[m.c];
      /* A goodbye comes from the page itself when it closes, but also from a relay that has lost its line to a phone
         which is still there through another relay. So a goodbye only shortens the patience: if the phone is heard
         again within a few seconds it stays, otherwise it goes at the next check. */
      if (m.bye) { if (p) p.seen = Math.min(p.seen, Date.now() - SILENT + GRACE); return; }
      if (typeof m.n !== 'number' || !m.p || typeof m.p !== 'object') return;
      if (p && m.n <= p.n) { if (m.n === p.n) p.seen = Date.now(); return; }        // an older copy, or the same one by another relay
      var raw = JSON.stringify(m.p), changed = !p || p.raw !== raw;
      peers[m.c] = { n: m.n, p: m.p, raw: raw, seen: Date.now() };
      if (!p) soon();                            // someone new: tell them at once where things stand
      if (changed) fire();
    }
    RELAYS.forEach(function (url, i) {
      var c;
      try {
        c = window.mqtt.connect(url, options(url, { clientId: 'crok_' + cid + '_' + i + '_' + Math.random().toString(36).slice(2, 8), clean: true, keepalive: 20, reconnectPeriod: 2500, connectTimeout: 9000,
          will: { topic: topic + cid, payload: JSON.stringify({ c: cid, bye: 1 }), qos: 0, retain: false } }));
      } catch (e) { return; }
      c.on('connect', function () { c.subscribe(topic + '+', { qos: 0 }); connChanged(); soon(); });
      c.on('close', connChanged); c.on('offline', connChanged); c.on('error', function () {});
      c.on('message', function (t, buf) { heard(buf.toString()); });
      clients.push(c);
    });
    var beat = setInterval(function () {
      send();
      var now = Date.now(), lost = false;
      for (var k in peers) if (now - peers[k].seen > SILENT) { delete peers[k]; lost = true; }
      if (lost) fire();
      connChanged();
    }, BEAT);
    function bye() { var msg = JSON.stringify({ c: cid, bye: 1 }); clients.forEach(function (c) { if (c.connected) c.publish(topic + cid, msg, { qos: 0 }); }); }
    window.addEventListener('pagehide', bye);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(); });
    return {
      presence: function (patch) { for (var k in patch) { if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; } soon(); return Promise.resolve(); },
      onPeers: function (h) { onPeers.push(h); Promise.resolve().then(fire); return function () {}; },
      peers: list, connected: up,
      onConnection: function (h) { onConn.push(h); Promise.resolve().then(function () { h(up()); }); return function () {}; },
      relays: function () { return clients.map(function (c) { return c.connected; }); },
      leave: function () { clearInterval(beat); bye(); clients.forEach(function (c) { c.end(true); }); }
    };
  }
  window.CrokLink = { join: join, relays: RELAYS, options: options };
})();
