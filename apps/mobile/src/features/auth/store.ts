import { type KycStatus, type Me, type OtpChannel, type UserRole } from '@garage/shared-types';
import { create } from 'zustand';

export type Session =
  | { userId: string; name: string; role: typeof UserRole.Customer }
  | { userId: string; name: string; role: typeof UserRole.Mechanic; kycStatus: KycStatus };

interface AuthState {
  session: Session | null;
  /** Role chosen on the role picker, before login (the API needs it to send the OTP). */
  pendingRole: UserRole | null;
  /** Phone or email being verified. */
  pendingIdentity: { channel: OtpChannel; value: string } | null;
  /** Verified new account waiting for profile setup (tokens are already stored). */
  pendingUser: Me | null;
  setPendingRole: (role: UserRole) => void;
  setPendingIdentity: (identity: { channel: OtpChannel; value: string }) => void;
  setPendingUser: (user: Me) => void;
  signIn: (session: Session) => void;
  /** Ends the session; features/auth/session.ts also clears tokens and revokes them on the API. */
  signOut: () => void;
}

const cleared = { pendingRole: null, pendingIdentity: null, pendingUser: null };

/** Auth session store. Tokens live in features/auth/session.ts (memory + Keychain), not here. */
export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  ...cleared,
  setPendingRole: (role) => set({ pendingRole: role }),
  setPendingIdentity: (identity) => set({ pendingIdentity: identity }),
  setPendingUser: (user) => set({ pendingUser: user }),
  signIn: (session) => set({ session, ...cleared }),
  signOut: () => set({ session: null, ...cleared }),
}));
