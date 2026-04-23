import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage, Server } from 'http';
import { ReviewResult, WsMessage } from '../types/index';

export class ReviewWSServer {
  private wss: WebSocketServer;
  private clients = new Set<WebSocket>();
  private history: ReviewResult[] = [];

  constructor(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });
    this.wss.on('connection', (ws: WebSocket, _req: IncomingMessage) => {
      this.clients.add(ws);
      this.send(ws, { type: 'history', reviews: this.history });
      ws.on('close', () => this.clients.delete(ws));
    });
  }

  private send(ws: WebSocket, msg: WsMessage) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  broadcast(msg: WsMessage) {
    if (msg.type === 'review_complete') {
      this.history.unshift(msg.result);
      if (this.history.length > 50) this.history.pop();
    }
    this.clients.forEach(ws => this.send(ws, msg));
  }
}
