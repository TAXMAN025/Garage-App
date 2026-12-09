import { Body, Controller, Headers, HttpCode, Inject, Post, Req } from '@nestjs/common';
import type {
  AdminLoginResult,
  AuthTokens,
  OtpSendResult,
  OtpVerifyResult,
} from '@garage/shared-types';
import {
  type AdminLoginInput,
  adminLoginSchema,
  type OtpSendInput,
  otpSendSchema,
  type OtpVerifyInput,
  otpVerifySchema,
  type RefreshTokenInput,
  refreshTokenSchema,
} from '@garage/validation';
import type { Request } from 'express';
import { clientIp } from '../../common/request.js';
import { ZodPipe } from '../../common/zod.pipe.js';
import { AuthService } from './auth.service.js';
import { Public } from './decorators.js';
import { OtpService, TooManyRequestsException } from './otp.service.js';
import { OTP_STORE, type OtpStore } from './otp.store.js';
import { TokensService } from './tokens.service.js';

const ADMIN_LOGINS_PER_WINDOW = 10;
const ADMIN_LOGIN_WINDOW_MS = 15 * 60_000;

@Public()
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly otp: OtpService,
    private readonly tokens: TokensService,
  ) {}

  @Post('otp/send')
  @HttpCode(200)
  async send(
    @Body(new ZodPipe(otpSendSchema)) body: OtpSendInput,
    @Req() req: Request,
  ): Promise<OtpSendResult> {
    await this.auth.assertCanSend(body.channel, body.value, body.role);
    return this.otp.send(body.channel, body.value, body.role, clientIp(req));
  }

  @Post('otp/verify')
  @HttpCode(200)
  verify(
    @Body(new ZodPipe(otpVerifySchema)) body: OtpVerifyInput,
    @Headers('user-agent') userAgent?: string,
  ): Promise<OtpVerifyResult> {
    return this.auth.verifyOtp(body, userAgent);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Body(new ZodPipe(refreshTokenSchema)) body: RefreshTokenInput,
    @Headers('user-agent') userAgent?: string,
  ): Promise<AuthTokens> {
    return (await this.tokens.rotate(body.refreshToken, this.auth.resolvePrincipal, userAgent))
      .tokens;
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Body(new ZodPipe(refreshTokenSchema)) body: RefreshTokenInput): Promise<void> {
    await this.tokens.revoke(body.refreshToken);
  }
}

/** Staff login for the admin panel: email + password (argon2id). Refresh and logout share /v1/auth. */
@Public()
@Controller('admin/auth')
export class AdminAuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(OTP_STORE) private readonly store: OtpStore,
  ) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body(new ZodPipe(adminLoginSchema)) body: AdminLoginInput,
    @Req() req: Request,
    @Headers('user-agent') userAgent?: string,
  ): Promise<AdminLoginResult> {
    const hits = await this.store.hit(
      `admin-login:${body.email.toLowerCase()}:${clientIp(req)}`,
      ADMIN_LOGIN_WINDOW_MS,
    );
    if (hits > ADMIN_LOGINS_PER_WINDOW)
      throw new TooManyRequestsException('Too many login attempts. Try again later.');
    return this.auth.adminLogin(body.email, body.password, userAgent);
  }
}
