import { DurableObject } from "cloudflare:workers";

export class ChatRoom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
  }

  
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("OpenCP chat room. Connect with a WebSocket.");
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    this.ctx.acceptWebSocket(server);
    server.send(JSON.stringify({ type: "ready" }));

    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(sender, message) {
    if (typeof message !== "string" || message.length > 1200) return;

    let data;
    try {
      data = JSON.parse(message);
    } catch {
      return;
    }

    if (data.type !== "message") return;

    const nick = String(data.nick || "Guest").trim().slice(0, 20);
    const text = String(data.text || "").trim().slice(0, 300);
    if (!text) return;

    const packet = JSON.stringify({
      type: "message",
      nick: nick || "Guest",
      text,
      timestamp: Date.now()
    });

    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send(packet);
      } catch {}
    }
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/") {
      return new Response("OpenCP Chat Server - Online");
    }

    const match = url.pathname.match(/^\/channel\/([a-zA-Z0-9_-]{1,32})$/);
    if (!match) {
      return new Response("Unknown route. Try /channel/Ch1", { status: 404 });
    }

    const room = env.CHATROOM.getByName(match[1]);
    return room.fetch(request);
  }
};
