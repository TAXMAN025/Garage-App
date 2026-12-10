import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';

type Tx = Prisma.TransactionClient;

/** JSON-safe copy for the audit log (BigInt → number, Date → ISO, Decimal → number). */
const plain = (v: unknown): Prisma.InputJsonValue | undefined => {
  if (v === undefined || v === null) return undefined;
  return JSON.parse(
    JSON.stringify(v, (_k, x: unknown) =>
      typeof x === 'bigint'
        ? Number(x)
        : x && typeof x === 'object' && 'toNumber' in x
          ? Number(x as never)
          : x,
    ),
  ) as Prisma.InputJsonValue;
};

/**
 * Every admin write is recorded in admin_audit_log, in the same transaction as the change, with
 * before/after snapshots.
 */
@Injectable()
export class AuditService {
  async record(
    tx: Tx,
    entry: {
      adminId: string;
      action: string;
      entity: string;
      entityId?: string | null;
      before?: unknown;
      after?: unknown;
    },
  ): Promise<void> {
    await tx.adminAuditLog.create({
      data: {
        adminId: entry.adminId,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        before: plain(entry.before),
        after: plain(entry.after),
      },
    });
  }
}
