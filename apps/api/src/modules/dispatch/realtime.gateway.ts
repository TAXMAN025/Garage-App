import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { type JobOfferClosedPayload, SocketEvents } from '@garage/api-client';
import type { LocationAck } from '@garage/shared-types';
import { locationFixSchema } from '@garage/validation';
import type { Server, Socket } from 'socket.io';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthPrincipal } from '../auth/auth.types.js';
import { Public } from '../auth/decorators.js';
import { TokensService } from '../auth/tokens.service.js';
import { JobEventsService } from '../jobs/job-events.service.js';
import { OfferEventsService } from '../matching/offer-events.service.js';
import { AvailabilityService } from './availability.service.js';

export const userRoom = (userId: string) => `user:${userId}`;

interface SocketData {
  principal?: AuthPrincipal;
}

/**
 * Socket.io for the apps (path /socket.io). Clients authenticate with their access token in
 * handshake.auth.token and join a private room per user. Mechanics stream mechanic:location;
 * the server pushes job:offer, job:offer_closed and job:status.
 *
 * @Public: the global HTTP AuthGuard reads a Bearer header that socket messages don't have.
 * Every socket is authenticated in handleConnection instead, and handlers check the role.
 */
@Public()
@WebSocketGateway({ cors: { origin: true }, transports: ['websocket'] })
export class RealtimeGateway implements OnGatewayConnection, OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger('Realtime');
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly tokens: TokensService,
    private readonly prisma: PrismaService,
    private readonly availability: AvailabilityService,
    private readonly offers: OfferEventsService,
    private readonly jobEvents: JobEventsService,
  ) {}

  onModuleInit(): void {
    this.unsubscribe.push(
      this.offers.subscribe((e) => {
        if (e.type === 'offer') {
          this.server?.to(userRoom(e.mechanicId)).emit(SocketEvents.JobOffer, e.offer);
        } else {
          const payload: JobOfferClosedPayload = {
            offerId: e.offerId,
            jobId: e.jobId,
            reason: e.reason,
          };
          this.server?.to(userRoom(e.mechanicId)).emit(SocketEvents.JobOfferClosed, payload);
        }
      }),
      this.jobEvents.subscribe((e) => {
        const rooms = [userRoom(e.customerId)];
        if (e.mechanicId) rooms.push(userRoom(e.mechanicId));
        this.server?.to(rooms).emit(SocketEvents.JobStatusChanged, {
          jobId: e.jobId,
          from: e.from,
          to: e.to,
          at: e.at,
        });
      }),
    );
  }

  onModuleDestroy(): void {
    for (const u of this.unsubscribe) u();
  }

  async handleConnection(client: Socket): Promise<void> {
    const auth = client.handshake.auth as { token?: unknown } | undefined;
    const token = typeof auth?.token === 'string' ? auth.token : '';
    try {
      const principal = await this.tokens.verifyAccess(token);
      if (principal.typ !== 'user') throw new Error('not an app user');
      const user = await this.prisma.user.findUnique({
        where: { id: principal.sub },
        select: { status: true },
      });
      if (user?.status !== 'active') throw new Error('inactive');
      (client.data as SocketData).principal = principal;
      await client.join(userRoom(principal.sub));
    } catch {
      client.emit('auth_error', { message: 'Sign in again' });
      client.disconnect(true);
    }
  }

  /** One position fix while online; acked so the app can fall back to HTTP or stop streaming. */
  @SubscribeMessage(SocketEvents.MechanicLocation)
  async location(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: unknown,
  ): Promise<LocationAck> {
    const principal = (client.data as SocketData).principal;
    if (principal?.typ !== 'user' || principal.role !== 'mechanic')
      return { ok: false, error: 'forbidden' };
    const fix = locationFixSchema.safeParse(body);
    if (!fix.success) return { ok: false, error: 'invalid' };
    try {
      const r = await this.availability.updateLocation(principal.sub, fix.data);
      return r === 'stored' ? { ok: true } : { ok: false, error: 'not_online' };
    } catch (err) {
      this.logger.warn(`location update failed: ${String(err)}`);
      return { ok: false, error: 'invalid' };
    }
  }
}
