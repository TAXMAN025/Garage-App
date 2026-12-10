import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Response } from 'express';
import { Prisma } from '../generated/prisma/client.js';

/** Prisma codes meaning the database could not be reached (not a bug in the request). */
const UNREACHABLE = new Set(['P1001', 'P1002', 'P1017', 'P2024']);

const isUnreachable = (e: unknown): boolean =>
  (e instanceof Prisma.PrismaClientKnownRequestError && UNREACHABLE.has(e.code)) ||
  e instanceof Prisma.PrismaClientInitializationError ||
  (e instanceof Error && /DatabaseNotReachable|Can't reach database server/.test(e.message));

/**
 * A database outage answers 503 with a plain message instead of a generic 500, so apps can show
 * "try again" and monitoring can tell outages from bugs. Everything else goes to Nest's default.
 */
@Catch()
export class DatabaseUnavailableFilter extends BaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger('Database');

  override catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() === 'http' && isUnreachable(exception)) {
      this.logger.error(
        `Database unreachable: ${(exception as Error).message.split('\n').filter(Boolean).pop() ?? ''}`,
      );
      host.switchToHttp().getResponse<Response>().status(HttpStatus.SERVICE_UNAVAILABLE).json({
        statusCode: 503,
        message: 'Garage is temporarily unavailable. Please try again in a moment.',
      });
      return;
    }
    super.catch(exception, host);
  }
}
