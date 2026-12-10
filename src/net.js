// Peer-to-peer multiplayer. One player hosts (their room code), others join. No game server needed:
// PeerJS's free public broker only introduces the browsers to each other; game data then flows directly.
import { Peer } from 'peerjs';
import { uid } from './util.js';

const PREFIX = 'vael-lanterns-1-';
const USE_BC = new URLSearchParams(location.search).get('net') === 'bc'; // same-browser test transport

class BCConn { constructor(p, peer) { this.p = p; this.peer = peer; this.h = {}; this.open = true; } on(e, f) { this.h[e] = f; return this; } emit(e, a) { this.h[e] && this.h[e](a); } send(d) { this.p.ch.postMessage({ to: this.peer, from: this.p.id, k: 'data', d }); } close() { this.p.ch.postMessage({ to: this.peer, from: this.p.id, k: 'close' }); this.p.conns.delete(this.peer); this.emit('close'); } }
class BCPeer {
  constructor(id) {
    this.id = id || 'c' + uid(); this.h = {}; this.conns = new Map(); this.ch = new BroadcastChannel('vaelnet');
    this.ch.onmessage = ev => {
      const m = ev.data; if (m.to !== this.id) return;
      if (m.k === 'conn') { const c = new BCConn(this, m.from); this.conns.set(m.from, c); this.emit('connection', c); this.ch.postMessage({ to: m.from, from: this.id, k: 'ack' }); setTimeout(() => c.emit('open'), 0); }
      else if (m.k === 'ack') this.conns.get(m.from)?.emit('open');
      else if (m.k === 'data') this.conns.get(m.from)?.emit('data', m.d);
      else if (m.k === 'close') { const c = this.conns.get(m.from); this.conns.delete(m.from); c?.emit('close'); }
    };
    setTimeout(() => this.emit('open', this.id), 10);
  }
  on(e, f) { this.h[e] = f; return this; } emit(e, a) { this.h[e] && this.h[e](a); }
  connect(id) { const c = new BCConn(this, id); this.conns.set(id, c); this.ch.postMessage({ to: id, from: this.id, k: 'conn' }); setTimeout(() => { if (!c.acked) this.emit('error', { type: 'peer-unavailable' }); }, 1500); c.on('open', () => { c.acked = true; }); return c; }
  destroy() { for (const [id] of this.conns) this.ch.postMessage({ to: id, from: this.id, k: 'close' }); this.ch.close(); }
}
const mkPeer = id => USE_BC ? new BCPeer(id) : (id ? new Peer(id) : new Peer());

export const net = {
  isHost: true, online: false, code: null, peer: null, hostConn: null, conns: new Set(), on: {},
  count() { return this.isHost ? this.conns.size : 1; },
  // start (or restart) hosting our own world under a room code
  host(code) {
    this.leave(); this.isHost = true; this.code = code; let peer;
    try { peer = this.peer = mkPeer(PREFIX + code); } catch (e) { return; }
    peer.on('open', () => { if (this.peer !== peer) return; this.online = true; this.on.status && this.on.status(); this.on.hosted && this.on.hosted(); });
    peer.on('connection', conn => {
      conn.on('open', () => { this.conns.add(conn); });
      conn.on('data', m => this.on.msg && this.on.msg(m, conn));
      conn.on('close', () => { if (this.conns.delete(conn) && this.on.leave) this.on.leave(conn); });
      conn.on('error', () => { });
    });
    peer.on('error', e => { if (this.peer !== peer) return; if (e.type === 'unavailable-id') this.on.codeTaken && this.on.codeTaken(); else { this.online = false; this.on.status && this.on.status(); } });
    peer.on('disconnected', () => { if (this.peer !== peer) return; this.online = false; this.on.status && this.on.status(); try { peer.reconnect && peer.reconnect(); } catch (e) { } });
  },
  join(code, cb) {
    this.leave(); this.isHost = false; this.code = code; let done = false; const fail = why => { if (done) return; done = true; if (this.peer === peer) cb(false, why); }; // a newer join or host() replaces this.peer: an old attempt then stays silent
    let peer; try { peer = this.peer = mkPeer(); } catch (e) { setTimeout(() => cb(false, 'error'), 0); return; }
    peer.on('open', () => {
      if (this.peer !== peer) return;
      const conn = peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      conn.on('open', () => { if (done || this.peer !== peer) return; done = true; this.hostConn = conn; this.online = true; cb(true); });
      conn.on('data', m => this.on.msg && this.on.msg(m, conn));
      conn.on('close', () => { if (this.hostConn === conn) { this.hostConn = null; this.on.hostLost && this.on.hostLost(); } else fail('closed'); });
      conn.on('error', () => fail('error'));
    });
    peer.on('error', e => fail(e.type || 'error'));
    setTimeout(() => fail('timeout'), 30000); // slow devices are busy starting the game while they connect
  },
  leave() { try { this.peer && this.peer.destroy(); } catch (e) { } this.peer = null; this.hostConn = null; this.conns.clear(); this.online = false; },
  // host -> everyone (optionally except one); client -> host
  send(m, except) {
    if (this.isHost) { for (const c of this.conns) if (c !== except && c.open) try { c.send(m); } catch (e) { } }
    else if (this.hostConn && this.hostConn.open) try { this.hostConn.send(m); } catch (e) { }
  },
  sendTo(pid, m) { for (const c of this.conns) if (c.pid === pid && c.open) try { c.send(m); } catch (e) { } },
};
