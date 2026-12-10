import type { IsoDateTime } from './dto';
import type { AdminRole, KycStatus, UserRole } from './enums';

/** The signed-in app user, as returned by POST /v1/auth/otp/verify and GET /v1/me. */
export interface Me {
  id: string;
  role: UserRole;
  name: string | null;
  phone: string | null;
  email: string | null;
  phoneVerifiedAt: IsoDateTime | null;
  emailVerifiedAt: IsoDateTime | null;
  /** Mechanics only. */
  kycStatus?: KycStatus;
}

export interface AuthTokens {
  /** JWT, 15 minutes. */
  accessToken: string;
  accessExpiresAt: IsoDateTime;
  /** Opaque, 30 days, rotated on every refresh. */
  refreshToken: string;
  refreshExpiresAt: IsoDateTime;
}

export interface OtpSendResult {
  /** Seconds until the code expires. */
  expiresIn: number;
  /** Seconds before another code can be requested. */
  resendIn: number;
}

export interface OtpVerifyResult extends AuthTokens {
  user: Me;
  /** True when this verify created the account; the app shows profile setup. */
  isNewUser: boolean;
}

export interface AdminMe {
  id: string;
  email: string;
  name: string | null;
  role: AdminRole;
}

export interface AdminLoginResult extends AuthTokens {
  admin: AdminMe;
}

/** A presigned upload: PUT the file body to `url` with `headers` before `expiresAt`. */
export interface PresignedUpload {
  key: string;
  method: 'PUT';
  url: string;
  headers: Record<string, string>;
  expiresAt: IsoDateTime;
}
