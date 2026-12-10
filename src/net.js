// Peer-to-peer multiplayer. One player hosts (their room code), others join. No game server needed:
// PeerJS's free public broker only introduces the browsers to each other; game data then flows directly.
import { Peer } from 'peerjs';
import { uid } from './util.js';

const PREFIX = 'vael-lanterns-1-';
const MODE = new URLSearchParams(location.search).get('net'); // 'bc' = same-browser test transport, 'relay' = skip the direct connection (for testing the relay)
const USE_BC = MODE === 'bc';

// ---- Relay: when two devices cannot reach each other directly (mobile data, strict routers), messages travel through a
// public message broker instead. A tiny MQTT 3.1.1 client (QoS 0) over WebSocket is all that takes. ----
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'], TOPIC = 'vael1/p/';
const te = new TextEncoder(), td = new TextDecoder();
const cat = (...parts) => { let n = 0; for (const p of parts) n += p.length; const o = new Uint8Array(n); let i = 0; for (const p of parts) { o.set(p, i); i += p.length; } return o; };
const mstr = s => { const b = te.encode(s); return cat([b.length >> 8, b.length & 255], b); };
const mpkt = (type, body) => { const len = []; let n = body.length; do { let d = n % 128; n = Math.floor(n / 128); if (n) d |= 128; len.push(d); } while (n); return cat([type], len, body); };
class Mqtt {
  constructor(url, topic, onmsg, onopen, onclose) {
    this.ok = false; this.buf = new Uint8Array(0); let ws;
    try { ws = this.ws = new WebSocket(url, 'mqtt'); } catch (e) { setTimeout(() => onclose(false), 0); return; }
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => ws.send(mpkt(0x10, cat(mstr('MQTT'), [4, 2, 0, 120], mstr('v' + uid() + uid())))); // CONNECT: clean session, keep-alive 120 s
    ws.onmessage = ev => {
      this.buf = cat(this.buf, new Uint8Array(ev.data));
      for (;;) { // packets can arrive glued together or cut in two
        const B = this.buf; if (B.length < 2) break; let mul = 1, len = 0, i = 1, cut = false;
        for (;;) { if (i >= B.length) { cut = true; break; } const d = B[i++]; len += (d & 127) * mul; mul *= 128; if (!(d & 128)) break; }
        if (cut || B.length < i + len) break; const type = B[0] >> 4, body = B.subarray(i, i + len); this.buf = B.slice(i + len);
        if (type === 2) { if (body[1] === 0) ws.send(mpkt(0x82, cat([0, 1], mstr(topic), [0]))); else ws.close(); } // CONNACK -> SUBSCRIBE
        else if (type === 9) { this.ok = true; this.ping = setInterval(() => { try { ws.send(new Uint8Array([0xc0, 0])); } catch (e) { } }, 40000); onopen(); } // SUBACK
        else if (type === 3) { const tl = (body[0] << 8) | body[1]; let m = null; try { m = JSON.parse(td.decode(body.subarray(2 + tl))); } catch (e) { } if (m) onmsg(m); } // PUBLISH
      }
    };
    ws.onclose = ws.onerror = () => { clearInterval(this.ping); if (!this.dead) { this.dead = true; onclose(this.ok); } };
  }
  pub(topic, obj) { if (this.ok && this.ws.readyState === 1) try { this.ws.send(mpkt(0x30, cat(mstr(topic), te.encode(JSON.stringify(obj))))); } catch (e) { } }
  close() { this.dead = true; clearInterval(this.ping); try { this.ws.close(); } catch (e) { } }
}
// what carries a BusPeer's messages: a BroadcastChannel (tests) or one of the brokers
const bcBus = (id, onmsg, onopen) => { const ch = new BroadcastChannel('vaelnet'); ch.onmessage = ev => { if (ev.data.to === id) onmsg(ev.data); }; setTimeout(onopen, 10); return { post: m => ch.postMessage(m), close: () => ch.close() }; };
const mqBus = url => (id, onmsg, onopen, onclose) => { const mq = new Mqtt(url, TOPIC + id, onmsg, onopen, onclose); return { post: m => mq.pub(TOPIC + m.to, m), close: () => mq.close() }; };

// A connection and a peer that look like PeerJS's, but send their messages over a bus
class BusConn { constructor(p, peer) { this.p = p; this.peer = peer; this.h = {}; this.open = true; this.seen = Date.now(); } on(e, f) { (this.h[e] || (this.h[e] = [])).push(f); return this; } emit(e, a) { for (const f of this.h[e] || []) f(a); } send(d) { this.p.bus.post({ to: this.peer, from: this.p.id, k: 'data', d }); }
  close() { if (!this.open) return; this.open = false; this.p.bus.post({ to: this.peer, from: this.p.id, k: 'close' }); this.p.conns.delete(this.peer); this.emit('close'); } }
class BusPeer {
  constructor(id, mkBus) {
    this.id = id || 'c' + uid() + uid(); this.h = {}; this.conns = new Map();
    this.bus = mkBus(this.id, m => {
      const c = this.conns.get(m.from); if (c) c.seen = Date.now();
      if (m.k === 'conn') { const n = new BusConn(this, m.from); this.conns.set(m.from, n); this.emit('connection', n); this.bus.post({ to: m.from, from: this.id, k: 'ack' }); setTimeout(() => n.emit('open'), 0); }
      else if (m.k === 'ack') { if (c && !c.acked) { c.acked = true; c.emit('open'); } }
      else if (m.k === 'data') c && c.emit('data', m.d);
      else if (m.k === 'close') { if (c) { c.open = false; this.conns.delete(m.from); c.emit('close'); } }
    }, () => this.emit('open', this.id), wasOpen => { if (this.dead) return; this.emit('error', { type: wasOpen ? 'network' : 'server-error' }); for (const c of [...this.conns.values()]) { c.open = false; c.emit('close'); } this.conns.clear(); });
    // a heartbeat keeps quiet connections alive, and a peer that fell silent (closed tab, lost signal) is let go
    this.hb = setInterval(() => { const now = Date.now(); for (const [pid, c] of [...this.conns]) { if (now - c.seen > 90000) { c.open = false; this.conns.delete(pid); c.emit('close'); } else this.bus.post({ to: pid, from: this.id, k: 'hb' }); } }, 5000);
  }
  on(e, f) { this.h[e] = f; return this; } emit(e, a) { this.h[e] && this.h[e](a); }
  connect(id) { const c = new BusConn(this, id); this.conns.set(id, c); this.bus.post({ to: id, from: this.id, k: 'conn' }); setTimeout(() => { if (!c.acked && !this.dead) this.emit('error', { type: 'peer-unavailable' }); }, 8000); return c; }
  destroy() { this.dead = true; clearInterval(this.hb); for (const [id] of this.conns) this.bus.post({ to: id, from: this.id, k: 'close' }); const b = this.bus; setTimeout(() => b.close(), 300); }
}
const mkPeer = id => USE_BC ? new BusPeer(id, bcBus) : (id ? new Peer(id) : new Peer());

export const net = {
  // a short diary of what the connection did, shown in the party panel so that problems can be read off the screen
  diary: [], note(s) { const d = new Date(); this.diary.push(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0') + ' ' + s); if (this.diary.length > 14) this.diary.shift(); },
  isHost: true, online: false, direct: false, via: null, code: null, peer: null, relays: [], token: null, hostConn: null, conns: new Set(), on: {},
  count() { return this.isHost ? this.conns.size : 1; },
  // start (or restart) hosting our own world under a room code: reachable directly (PeerJS) and through the relay brokers
  host(code) {
    this.leave(); this.isHost = true; this.code = code; this.via = null; let peer; const token = this.token = {};
    const accept = conn => {
      this.note('someone is connecting (' + (conn.p ? 'relay' : 'direct') + ')');
      conn.on('open', () => { this.conns.add(conn); this.note('connected: a friend joined (' + (conn.p ? 'relay' : 'direct') + ')'); });
      conn.on('data', m => this.on.msg && this.on.msg(m, conn));
      conn.on('close', () => { if (this.conns.delete(conn)) { this.note('a friend left'); this.on.leave && this.on.leave(conn); } });
      conn.on('error', () => { });
    };
    const status = () => { this.online = !!(this.direct || this.relays.some(r => r.up)); this.on.status && this.on.status(); };
    try { peer = this.peer = mkPeer(PREFIX + code); } catch (e) { peer = null; }
    if (peer) {
      peer.on('open', () => { if (this.peer !== peer) return; this.direct = true; this.note('hosting ' + code + ': direct line open'); status(); this.on.hosted && this.on.hosted(); });
      peer.on('connection', accept);
      peer.on('error', e => { if (this.peer !== peer) return; this.note('hosting ' + code + ': direct line error: ' + e.type); if (e.type === 'unavailable-id') this.on.codeTaken && this.on.codeTaken(); else if (e.type !== 'peer-unavailable') { this.direct = false; status(); } });
      peer.on('disconnected', () => { if (this.peer !== peer) return; this.direct = false; status(); try { peer.reconnect && peer.reconnect(); } catch (e) { } });
    }
    if (!USE_BC) for (const url of BROKERS) { // also listen on every relay broker, and come back if a broker drops us
      const up = () => { if (this.token !== token) return; const r = new BusPeer(PREFIX + code, mqBus(url)); r.url = url; this.relays.push(r); r.on('open', () => { r.up = true; this.note('hosting ' + code + ': relay ready (' + url.split('/')[2].split(':')[0] + ')'); status(); }); r.on('connection', accept);
        r.on('error', e => { if (this.token !== token) return; this.note('relay lost (' + url.split('/')[2].split(':')[0] + '): ' + (e && e.type)); r.up = false; r.destroy(); this.relays = this.relays.filter(x => x !== r); status(); setTimeout(up, 8000); }); };
      up();
    }
  },
  // join a friend's world: first directly; if the two devices cannot reach each other, through a relay broker
  join(code, cb) {
    this.leave(); this.isHost = false; this.code = code; this.via = null; const token = this.token = {}; let stage = 0;
    const live = () => this.token === token, ok = (conn, via) => { this.hostConn = conn; this.online = true; this.via = via; this.note('joined ' + code + ' (' + via + ')'); cb(true); };
    this.note('joining ' + code + ': trying a direct line');
    const wire = (conn, via, next) => {
      let opened = false;
      conn.on('open', () => { if (!live() || opened || stage < 0) return; opened = true; stage = -1; ok(conn, via); });
      conn.on('data', m => live() && this.on.msg && this.on.msg(m, conn));
      conn.on('close', () => { if (!live()) return; if (this.hostConn === conn) { this.hostConn = null; this.on.hostLost && this.on.hostLost(); } else if (!opened) next('closed'); });
      conn.on('error', () => { if (live() && !opened) next('error'); });
    };
    // 2: the relay brokers, one after the other
    const relay = (i, why) => {
      if (!live() || stage < 0) return; if (USE_BC || i >= BROKERS.length) { stage = -1; this.note('joining ' + code + ' failed: ' + why); cb(false, why); return; }
      this.note('joining ' + code + ': direct line failed (' + why + '), trying relay ' + (i + 1));
      stage = 2 + i; const my = stage, r = new BusPeer(null, mqBus(BROKERS[i])); this.relays.push(r); let moved = false;
      const next = w => { if (moved || !live() || stage !== my) return; moved = true; r.destroy(); relay(i + 1, w === 'peer-unavailable' || why === 'peer-unavailable' ? 'peer-unavailable' : w); };
      r.on('open', () => { if (live() && stage === my) wire(r.connect(PREFIX + code), 'relay', next); });
      r.on('error', e => next(e.type || 'error')); setTimeout(() => next('timeout'), 12000);
    };
    // 1: a direct connection
    if (MODE === 'relay') { relay(0, 'error'); return; }
    let peer, moved = false; const toRelay = why => { if (moved || !live() || stage < 0) return; moved = true; try { peer && peer.destroy(); } catch (e) { } if (this.peer === peer) this.peer = null; relay(0, why); };
    try { peer = this.peer = mkPeer(); } catch (e) { toRelay('error'); return; }
    stage = 1;
    peer.on('open', () => { if (!live() || moved) return; wire(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }), 'direct', toRelay); });
    peer.on('error', e => toRelay(e.type || 'error'));
    setTimeout(() => toRelay('timeout'), USE_BC ? 20000 : 10000);
  },
  leave() { this.token = null; try { this.peer && this.peer.destroy(); } catch (e) { } for (const r of this.relays) try { r.destroy(); } catch (e) { } this.relays = []; this.peer = null; this.hostConn = null; this.conns.clear(); this.online = false; this.direct = false; },
  // host -> everyone (optionally except one); client -> host
  send(m, except) {
    if (this.isHost) { for (const c of this.conns) if (c !== except && c.open) try { c.send(m); } catch (e) { } }
    else if (this.hostConn && this.hostConn.open) try { this.hostConn.send(m); } catch (e) { }
  },
  sendTo(pid, m) { for (const c of this.conns) if (c.pid === pid && c.open) try { c.send(m); } catch (e) { } },
};
