import { createHmac, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Clock } from '../../common/clock.js';
import type { Env } from '../../config/env.js';
import { requestOrigin } from './request-origin.js';

export const UPLOAD_TTL_S = 10 * 60;
export const DOWNLOAD_TTL_S = 5 * 60;
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const ALLOWED_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/mp4',
  'audio/aac',
  'audio/mpeg',
] as const;
export type UploadContentType = (typeof ALLOWED_CONTENT_TYPES)[number];

export interface PresignedUpload {
  key: string;
  method: 'PUT';
  url: string;
  headers: Record<string, string>;
  expiresAt: string;
}

/**
 * Private object storage. Nothing is ever public: clients upload with a short-lived presigned PUT and
 * read with a short-lived presigned GET. Keys (not URLs) are what the database stores.
 */
export interface StorageService {
  presignUpload(key: string, contentType: UploadContentType): Promise<PresignedUpload>;
  presignDownload(key: string): Promise<string>;
  /** Size in bytes if the object exists, else null. */
  size(key: string): Promise<number | null>;
}

export const STORAGE = Symbol('STORAGE');

/** S3-compatible bucket (AWS S3, MinIO, R2). The bucket must block public access. */
export class S3StorageService implements StorageService {
  private readonly s3: S3Client;

  constructor(private readonly env: Env) {
    this.s3 = new S3Client({
      region: env.S3_REGION,
      ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    });
  }

  async presignUpload(key: string, contentType: UploadContentType): Promise<PresignedUpload> {
    const url = await getSignedUrl(
      this.s3,
      new PutObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key, ContentType: contentType }),
      { expiresIn: UPLOAD_TTL_S },
    );
    return {
      key,
      method: 'PUT',
      url,
      headers: { 'Content-Type': contentType },
      expiresAt: new Date(Date.now() + UPLOAD_TTL_S * 1000).toISOString(),
    };
  }

  presignDownload(key: string): Promise<string> {
    return getSignedUrl(this.s3, new GetObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }), {
      expiresIn: DOWNLOAD_TTL_S,
    });
  }

  async size(key: string): Promise<number | null> {
    try {
      const head = await this.s3.send(
        new HeadObjectCommand({ Bucket: this.env.S3_BUCKET, Key: key }),
      );
      return head.ContentLength ?? 0;
    } catch {
      return null;
    }
  }
}

/**
 * Development stand-in for S3 with the same contract: files in STORAGE_LOCAL_DIR, served by
 * LocalStorageController only through HMAC-signed, expiring URLs. Refused in production (env.ts).
 */
export class LocalStorageService implements StorageService {
  private readonly root: string;

  constructor(
    private readonly env: Env,
    private readonly clock: Clock,
  ) {
    this.root = resolve(env.STORAGE_LOCAL_DIR);
  }

  sign(method: 'PUT' | 'GET', key: string, exp: number, contentType = ''): string {
    return createHmac('sha256', this.env.STORAGE_SIGNING_SECRET)
      .update(`${method}\n${key}\n${exp}\n${contentType}`)
      .digest('hex');
  }

  /** Checks a signed request; returns false for a bad signature or an expired link. */
  verify(method: 'PUT' | 'GET', key: string, exp: number, sig: string, contentType = ''): boolean {
    if (!Number.isFinite(exp) || exp * 1000 < this.clock.now()) return false;
    const expected = Buffer.from(this.sign(method, key, exp, contentType), 'hex');
    const given = Buffer.from(sig, 'hex');
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  private url(key: string, exp: number, sig: string, contentType?: string): string {
    const q = new URLSearchParams({
      key,
      exp: String(exp),
      sig,
      ...(contentType ? { ct: contentType } : {}),
    });
    const base = this.env.PUBLIC_API_URL || requestOrigin() || `http://localhost:${this.env.PORT}`;
    return `${base}/v1/storage/local?${q.toString()}`;
  }

  /** Absolute path for a key, refusing anything that escapes the storage root. */
  pathFor(key: string): string {
    const p = resolve(this.root, key);
    if (!p.startsWith(this.root + sep)) throw new Error('Invalid storage key');
    return p;
  }

  async presignUpload(key: string, contentType: UploadContentType): Promise<PresignedUpload> {
    const exp = Math.floor(this.clock.now() / 1000) + UPLOAD_TTL_S;
    return {
      key,
      method: 'PUT',
      url: this.url(key, exp, this.sign('PUT', key, exp, contentType), contentType),
      headers: { 'Content-Type': contentType },
      expiresAt: new Date(exp * 1000).toISOString(),
    };
  }

  async presignDownload(key: string): Promise<string> {
    const exp = Math.floor(this.clock.now() / 1000) + DOWNLOAD_TTL_S;
    return this.url(key, exp, this.sign('GET', key, exp));
  }

  async size(key: string): Promise<number | null> {
    try {
      return (await stat(this.pathFor(key))).size;
    } catch {
      return null;
    }
  }

  async write(key: string, data: Buffer, contentType: string): Promise<void> {
    const p = this.pathFor(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, data);
    await writeFile(`${p}.meta.json`, JSON.stringify({ contentType }));
  }

  async read(key: string): Promise<{ data: Buffer; contentType: string } | null> {
    try {
      const p = this.pathFor(key);
      const meta = JSON.parse(await readFile(`${p}.meta.json`, 'utf8')) as { contentType?: string };
      return {
        data: await readFile(p),
        contentType: meta.contentType ?? 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }
}
