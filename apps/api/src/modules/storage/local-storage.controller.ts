import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Inject,
  NotFoundException,
  PayloadTooLargeException,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Public } from '../auth/decorators.js';
import {
  LocalStorageService,
  MAX_UPLOAD_BYTES,
  STORAGE,
  type StorageService,
} from './storage.service.js';

const readBody = (req: Request): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (c: Buffer) => {
      total += c.length;
      if (total > MAX_UPLOAD_BYTES) {
        reject(
          new PayloadTooLargeException(`Files can be up to ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`),
        );
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });

/**
 * Serves LocalStorageService's signed URLs (development only; S3 serves them in production). The
 * signature is the authorisation, so the route is public. Only registered when STORAGE_DRIVER=local.
 */
@Public()
@Controller('storage/local')
export class LocalStorageController {
  constructor(@Inject(STORAGE) private readonly storage: StorageService) {}

  private local(): LocalStorageService {
    if (!(this.storage instanceof LocalStorageService)) throw new NotFoundException();
    return this.storage;
  }

  @Put()
  @HttpCode(200)
  async put(
    @Query('key') key: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Query('ct') ct: string,
    @Headers('content-type') contentType: string | undefined,
    @Req() req: Request,
  ): Promise<{ ok: true }> {
    const local = this.local();
    if (!key || !sig || !local.verify('PUT', key, Number(exp), sig, ct))
      throw new ForbiddenException('Invalid or expired upload link');
    if ((contentType ?? '').split(';')[0] !== ct)
      throw new BadRequestException('Content-Type does not match the upload link');
    const data = await readBody(req);
    if (data.length === 0) throw new BadRequestException('Empty file');
    await local.write(key, data, ct);
    return { ok: true };
  }

  @Get()
  async get(
    @Query('key') key: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ): Promise<void> {
    const local = this.local();
    if (!key || !sig || !local.verify('GET', key, Number(exp), sig))
      throw new ForbiddenException('Invalid or expired link');
    const file = await local.read(key);
    if (!file) throw new NotFoundException();
    res.setHeader('Content-Type', file.contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(file.data);
  }
}
