import type {
  MpClientMessage,
  MpHitKind,
  MpMode,
  MpServerMessage,
} from './protocol';

export type MpConnectionStatus = 'disconnected' | 'connecting' | 'connected';

type MessageListener = (msg: MpServerMessage) => void;
type StatusListener = (status: MpConnectionStatus) => void;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private status: MpConnectionStatus = 'disconnected';
  private playerId: string | null = null;
  private pingMs: number | null = null;
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private shouldStayConnected = false;
  private messageListeners = new Set<MessageListener>();
  private statusListeners = new Set<StatusListener>();

  public getConnectionStatus(): MpConnectionStatus {
    return this.status;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public getPingMs(): number | null {
    return this.pingMs;
  }

  public onMessage(listener: MessageListener): () => void {
    this.messageListeners.add(listener);
    return () => {
      this.messageListeners.delete(listener);
    };
  }

  public onStatus(listener: StatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.status);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(next: MpConnectionStatus) {
    if (this.status === next) return;
    this.status = next;
    for (const listener of this.statusListeners) {
      listener(next);
    }
  }

  public connect() {
    this.shouldStayConnected = true;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.setStatus('connecting');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws/multiplayer`;

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.setStatus('connected');
      this.startPing();
    };

    ws.onmessage = (event) => {
      if (this.ws !== ws) return;
      let msg: MpServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as MpServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'welcome') {
        this.playerId = msg.playerId;
      } else if (msg.type === 'pong') {
        const rtt = Math.max(1, Math.round(performance.now() - msg.t));
        this.pingMs = rtt;
      }
      for (const listener of this.messageListeners) {
        listener(msg);
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.stopPing();
      this.ws = null;
      this.setStatus('disconnected');
      if (this.shouldStayConnected) {
        this.reconnectTimer = setTimeout(() => {
          if (this.shouldStayConnected) this.connect();
        }, 2000);
      }
    };

    ws.onerror = () => {
      // onclose handles retry
    };
  }

  public disconnect() {
    this.shouldStayConnected = false;
    this.stopPing();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.playerId = null;
    this.pingMs = null;
    this.setStatus('disconnected');
  }

  private startPing() {
    this.stopPing();
    this.pingInterval = setInterval(() => {
      this.send({ type: 'player:ping', t: performance.now() });
    }, 5000);
  }

  private stopPing() {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  public send(msg: MpClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  public listRooms() {
    return this.send({ type: 'room:list' });
  }

  public createRoom(params: {
    name: string;
    mode: MpMode;
    isPublic: boolean;
    playerName: string;
    characterId: string;
    maxHp: number;
    hasNormalChampion: boolean;
  }) {
    return this.send({ type: 'room:create', ...params });
  }

  public joinRoom(params: {
    code: string;
    playerName: string;
    characterId: string;
    maxHp: number;
  }) {
    return this.send({ type: 'room:join', ...params });
  }

  public quickJoin(params: { playerName: string; characterId: string; maxHp: number }) {
    return this.send({ type: 'room:quick_join', ...params });
  }

  public leaveRoom() {
    return this.send({ type: 'room:leave' });
  }

  public updateProfile(params: { playerName: string; characterId: string; maxHp: number }) {
    return this.send({ type: 'room:update_profile', ...params });
  }

  public startMatch() {
    return this.send({ type: 'room:start' });
  }

  public restartMatch() {
    return this.send({ type: 'room:restart' });
  }

  public returnToLobby() {
    return this.send({ type: 'room:return_lobby' });
  }

  public skipCountdown() {
    return this.send({ type: 'room:skip_countdown' });
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    z: number;
    yaw: number;
    sprinting: boolean;
    flying: boolean;
    coreActive: boolean;
    swingSeq: number;
    blasterSeq: number;
  }) {
    return this.send({ type: 'player:state', ...state });
  }

  public sendHit(hit: {
    zombieId: number;
    damage: number;
    knockback: number;
    isCrit: boolean;
    ignite: boolean;
    hitKind?: MpHitKind;
  }) {
    return this.send({ type: 'player:hit', ...hit });
  }
}

export const mpClient = new MultiplayerClient();
