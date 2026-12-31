import { ArenaWorldState } from './engine';
import { PlayerInputState } from './types';

export type P2PConnectionStatus =
  | 'idle'
  | 'hosting_waiting'
  | 'guest_offer_parsed'
  | 'connected'
  | 'error';

export type P2PMessage =
  | { type: 'lobby_sync'; heroId: string; arenaId: string; playerName: string; ready: boolean }
  | { type: 'start_match'; hostHeroId: string; guestHeroId: string; arenaId: string }
  | { type: 'guest_input'; input: PlayerInputState }
  | {
      type: 'world_snapshot';
      teamAKills: number;
      teamBKills: number;
      timeRemaining: number;
      elapsed: number;
      finished: boolean;
      winnerTeam: 'A' | 'B' | 'DRAW' | null;
      fighters: ArenaWorldState['fighters'];
      projectiles: ArenaWorldState['projectiles'];
      hazards: ArenaWorldState['hazards'];
      pickups: ArenaWorldState['pickups'];
      killFeed: ArenaWorldState['killFeed'];
    }
  | { type: 'ping'; ts: number }
  | { type: 'pong'; ts: number };

function encodeToken(prefix: string, obj: unknown): string {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `${prefix}:${btoa(bin)}`;
}

function decodeToken<T>(token: string, expectedPrefix: string): T {
  const trimmed = token.trim();
  if (!trimmed.startsWith(`${expectedPrefix}:`)) {
    throw new Error('Format kode undangan tidak valid');
  }
  const b64 = trimmed.slice(expectedPrefix.length + 1);
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json) as T;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export class P2PSession {
  public status: P2PConnectionStatus = 'idle';
  public transport: 'none' | 'broadcast' | 'webrtc' = 'none';
  public roomCode = '';
  public offerToken = '';
  public answerToken = '';
  public latencyMs = 0;
  public isHost = false;

  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private bc: BroadcastChannel | null = null;
  private onMessageCb: ((msg: P2PMessage) => void) | null = null;
  private onStatusCb: ((status: P2PConnectionStatus) => void) | null = null;
  private pingTimer: number | null = null;

  public onMessage(cb: (msg: P2PMessage) => void) {
    this.onMessageCb = cb;
  }

  public onStatusChange(cb: (status: P2PConnectionStatus) => void) {
    this.onStatusCb = cb;
  }

  private setStatus(s: P2PConnectionStatus) {
    this.status = s;
    this.onStatusCb?.(s);
  }

  public async hostRoom(roomCode: string, meta: { heroId: string; arenaId: string; playerName: string }): Promise<string> {
    this.close();
    this.isHost = true;
    this.roomCode = roomCode.toUpperCase();
    this.setStatus('hosting_waiting');

    // 1. Open BroadcastChannel for instant same-browser tab discovery
    if (typeof BroadcastChannel !== 'undefined') {
      this.bc = new BroadcastChannel(`vanguard_room_${this.roomCode}`);
      this.bc.onmessage = (ev) => {
        const data = ev.data as { kind: string; payload?: P2PMessage };
        if (data.kind === 'bc_join') {
          this.transport = 'broadcast';
          this.setStatus('connected');
          this.bc?.postMessage({ kind: 'bc_ack' });
          this.startPingLoop();
        } else if (data.kind === 'msg' && data.payload) {
          this.handleIncoming(data.payload);
        }
      };
    }

    // 2. Also create WebRTC Offer for cross-device peer-to-peer
    try {
      const iceServers = navigator.onLine
        ? [{ urls: 'stun:stun.l.google.com:19302' }]
        : [];
      this.pc = new RTCPeerConnection({ iceServers });
      this.dc = this.pc.createDataChannel('vanguard-data', { ordered: false, maxRetransmits: 0 });
      this.wireDataChannel(this.dc);

      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);
      await this.waitForIceGathering(this.pc, 1800);

      this.offerToken = encodeToken('VG1', {
        roomCode: this.roomCode,
        sdp: this.pc.localDescription,
        meta,
      });
      return this.offerToken;
    } catch {
      return '';
    }
  }

  public async acceptAnswerToken(answerToken: string): Promise<void> {
    if (!this.pc) throw new Error('Room belum dibuat');
    const parsed = decodeToken<{ sdp: RTCSessionDescriptionInit }>(answerToken, 'VG2');
    await this.pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
  }

  public joinByRoomCodeLocal(roomCode: string): boolean {
    this.close();
    this.isHost = false;
    this.roomCode = roomCode.trim().toUpperCase();
    if (typeof BroadcastChannel === 'undefined') return false;

    this.bc = new BroadcastChannel(`vanguard_room_${this.roomCode}`);
    this.bc.onmessage = (ev) => {
      const data = ev.data as { kind: string; payload?: P2PMessage };
      if (data.kind === 'bc_ack') {
        this.transport = 'broadcast';
        this.setStatus('connected');
        this.startPingLoop();
      } else if (data.kind === 'msg' && data.payload) {
        this.handleIncoming(data.payload);
      }
    };
    this.bc.postMessage({ kind: 'bc_join' });
    return true;
  }

  public async joinByInviteToken(offerToken: string): Promise<{ answerToken: string; roomCode: string; hostMeta: { heroId: string; arenaId: string; playerName: string } }> {
    this.close();
    this.isHost = false;
    const parsed = decodeToken<{
      roomCode: string;
      sdp: RTCSessionDescriptionInit;
      meta: { heroId: string; arenaId: string; playerName: string };
    }>(offerToken, 'VG1');

    this.roomCode = parsed.roomCode;
    const iceServers = navigator.onLine ? [{ urls: 'stun:stun.l.google.com:19302' }] : [];
    this.pc = new RTCPeerConnection({ iceServers });
    this.pc.ondatachannel = (ev) => {
      this.dc = ev.channel;
      this.wireDataChannel(this.dc);
    };

    await this.pc.setRemoteDescription(new RTCSessionDescription(parsed.sdp));
    const answer = await this.pc.createAnswer();
    await this.pc.setLocalDescription(answer);
    await this.waitForIceGathering(this.pc, 1800);

    this.answerToken = encodeToken('VG2', {
      roomCode: this.roomCode,
      sdp: this.pc.localDescription,
    });
    this.setStatus('guest_offer_parsed');
    return { answerToken: this.answerToken, roomCode: this.roomCode, hostMeta: parsed.meta };
  }

  private wireDataChannel(dc: RTCDataChannel) {
    dc.onopen = () => {
      this.transport = 'webrtc';
      this.setStatus('connected');
      this.startPingLoop();
    };
    dc.onclose = () => {
      if (this.transport === 'webrtc') {
        this.setStatus('idle');
      }
    };
    dc.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data as string) as P2PMessage;
        this.handleIncoming(msg);
      } catch {
        // Ignore malformed packets
      }
    };
  }

  private handleIncoming(msg: P2PMessage) {
    if (msg.type === 'ping') {
      this.send({ type: 'pong', ts: msg.ts });
      return;
    }
    if (msg.type === 'pong') {
      this.latencyMs = Math.max(1, Math.round(performance.now() - msg.ts));
      return;
    }
    this.onMessageCb?.(msg);
  }

  public send(msg: P2PMessage) {
    if (this.transport === 'webrtc' && this.dc && this.dc.readyState === 'open') {
      try {
        this.dc.send(JSON.stringify(msg));
      } catch {
        // Ignore transient send errors
      }
    } else if (this.transport === 'broadcast' && this.bc) {
      this.bc.postMessage({ kind: 'msg', payload: msg });
    }
  }

  private startPingLoop() {
    if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
    this.pingTimer = window.setInterval(() => {
      if (this.status === 'connected') {
        this.send({ type: 'ping', ts: performance.now() });
      }
    }, 2000);
  }

  private waitForIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const timer = window.setTimeout(() => resolve(), timeoutMs);
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') {
          window.clearTimeout(timer);
          pc.removeEventListener('icegatheringstatechange', onChange);
          resolve();
        }
      };
      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  public close() {
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    try {
      this.dc?.close();
      this.pc?.close();
      this.bc?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.dc = null;
    this.pc = null;
    this.bc = null;
    this.transport = 'none';
    this.setStatus('idle');
  }
}
