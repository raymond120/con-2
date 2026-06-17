import { Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import { PrismaService } from "../prisma/prisma.service";
import { ACCESS_COOKIE } from "../auth/cookie.helpers";
import { CUSTOMER_ACCESS_COOKIE } from "../customer-auth/cookie.helpers";
import { assertSafeProductionOrigins, isOriginAllowed, parseAllowedOrigins } from "../config/origins";

type RealtimeUser =
  | { kind: "operator"; userId: string; tenantId: string; role: string }
  | { kind: "customer"; userId: string; tenantId: string; customerId: string; role: "CUSTOMER" };

function realtimeAllowedOrigins() {
  const allowed = parseAllowedOrigins(
    process.env.REALTIME_ALLOWED_ORIGINS,
    [process.env.PUBLIC_WEB_ORIGIN ?? process.env.PUBLIC_WEB_URL ?? "http://localhost:3001"],
  );
  assertSafeProductionOrigins("REALTIME_ALLOWED_ORIGINS", allowed);
  return allowed;
}

function parseCookie(header: string | undefined, key: string): string | null {
  if (!header) return null;
  const match = header
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${key}=`));
  return match ? decodeURIComponent(match.slice(key.length + 1)) : null;
}

@WebSocketGateway({
  cors: {
    origin: (origin, callback) => {
      const allowed = realtimeAllowedOrigins();
      callback(null, isOriginAllowed(origin, allowed));
    },
    credentials: true,
  },
  path: "/realtime",
  namespace: "/ops",
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly log = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    server.use(async (socket, next) => {
      try {
        const user = await this.authenticate(socket);
        socket.data.user = user;
        next();
      } catch {
        this.log.warn("Rejected unauthenticated realtime socket");
        next(new Error("unauthorized"));
      }
    });
  }

  handleConnection(client: Socket) {
    const user = client.data.user as RealtimeUser | undefined;
    this.log.debug(`socket connect ${client.id} tenant=${user?.tenantId ?? "unknown"}`);
  }

  handleDisconnect(client: Socket) {
    this.log.debug(`socket disconnect ${client.id}`);
  }

  @SubscribeMessage("conversation:join")
  async joinConversation(@ConnectedSocket() client: Socket, @MessageBody() conversationId: string) {
    const user = client.data.user as RealtimeUser | undefined;
    if (!user || typeof conversationId !== "string") {
      this.log.warn("Denied realtime conversation join: unauthenticated or invalid payload");
      return { ok: false };
    }
    const conversation = await this.prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: user.tenantId },
      select: { id: true, customerId: true },
    });
    if (!conversation) {
      this.log.warn(`Denied realtime conversation join: tenant mismatch user=${user.userId}`);
      return { ok: false };
    }
    if (user.kind === "customer" && conversation.customerId !== user.customerId) {
      this.log.warn(`Denied realtime conversation join: customer mismatch user=${user.userId}`);
      return { ok: false };
    }
    client.join(`conv:${conversationId}`);
    return { ok: true };
  }

  @SubscribeMessage("conversation:leave")
  leaveConversation(@ConnectedSocket() client: Socket, @MessageBody() conversationId: string) {
    client.leave(`conv:${conversationId}`);
  }

  @SubscribeMessage("room:join")
  denyRawRoomJoin(@ConnectedSocket() client: Socket) {
    const user = client.data.user as RealtimeUser | undefined;
    this.log.warn(`Denied raw realtime room join user=${user?.userId ?? "unknown"}`);
    return { ok: false };
  }

  emitMessageCreated(conversationId: string, message: unknown) {
    this.server.to(`conv:${conversationId}`).emit("message.created", message);
    this.server.to("ops").emit("conversation.updated", { conversationId });
  }

  emitHumanRequired(conversationId: string) {
    this.server.to("ops").emit("human.required", { conversationId });
  }

  emitTicketUpdated(ticketId: string, payload: unknown) {
    this.server.to("ops").emit("ticket.updated", { ticketId, payload });
  }

  emitConversationTakenover(conversationId: string, operatorId: string) {
    this.server
      .to(`conv:${conversationId}`)
      .emit("conversation.takenover", { conversationId, operatorId });
    this.server.to("ops").emit("conversation.takenover", { conversationId, operatorId });
  }

  private async authenticate(socket: Socket): Promise<RealtimeUser> {
    const token = this.extractToken(socket);
    if (!token) throw new Error("missing token");
    const payload = await this.jwt.verifyAsync<any>(token);
    if (payload.kind === "refresh") throw new Error("refresh tokens cannot use realtime");
    if (payload.kind === "customer") {
      if (!payload.sub || !payload.tenantId || !payload.customerId) throw new Error("invalid customer token");
      return {
        kind: "customer",
        userId: payload.sub,
        tenantId: payload.tenantId,
        customerId: payload.customerId,
        role: "CUSTOMER",
      };
    }
    if (payload.kind === "supplier") throw new Error("supplier realtime is not enabled");
    if (!payload.sub || !payload.tenantId || !payload.role) throw new Error("invalid operator token");
    return {
      kind: "operator",
      userId: payload.sub,
      tenantId: payload.tenantId,
      role: payload.role,
    };
  }

  private extractToken(socket: Socket): string | null {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === "string" && authToken.trim()) return authToken.trim();

    const authorization = socket.handshake.headers.authorization;
    if (typeof authorization === "string" && authorization.startsWith("Bearer ")) {
      return authorization.slice(7).trim();
    }

    const cookie = socket.handshake.headers.cookie;
    return parseCookie(cookie, ACCESS_COOKIE) ?? parseCookie(cookie, CUSTOMER_ACCESS_COOKIE);
  }
}
