import { Logger } from "@nestjs/common";
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";

@WebSocketGateway({
  cors: { origin: true, credentials: true },
  path: "/realtime",
  namespace: "/ops",
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer() server!: Server;
  private readonly log = new Logger(RealtimeGateway.name);

  handleConnection(client: Socket) {
    this.log.debug(`socket connect ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.log.debug(`socket disconnect ${client.id}`);
  }

  @SubscribeMessage("conversation:join")
  joinConversation(@ConnectedSocket() client: Socket, @MessageBody() conversationId: string) {
    client.join(`conv:${conversationId}`);
  }

  @SubscribeMessage("conversation:leave")
  leaveConversation(@ConnectedSocket() client: Socket, @MessageBody() conversationId: string) {
    client.leave(`conv:${conversationId}`);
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
}
