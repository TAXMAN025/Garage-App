import { type KycStatus, type OtpChannel, type UserRole } from '@garage/shared-types';
import { create } from 'zustand';

export type Session =
  | { userId: string; name: string; role: typeof UserRole.Customer }
  | { userId: string; name: string; role: typeof UserRole.Mechanic; kycStatus: KycStatus };

interface AuthState {
  session: Session | null;
  /** Role chosen on the role picker during signup, before the account exists. */
  pendingRole: UserRole | null;
  /** Phone or email the user verified with OTP, before signup completes. */
  pendingIdentity: { channel: OtpChannel; value: string } | null;
  setPendingRole: (role: UserRole) => void;
  setPendingIdentity: (identity: { channel: OtpChannel; value: string }) => void;
  signIn: (session: Session) => void;
  signOut: () => void;
}

/**
 * Auth session store. P0.2 keeps it in memory with mock accounts; P0.5 swaps in
 * real OTP login with tokens in Keychain.
 */
export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  pendingRole: null,
  pendingIdentity: null,
  setPendingRole: (role) => set({ pendingRole: role }),
  setPendingIdentity: (identity) => set({ pendingIdentity: identity }),
  signIn: (session) => set({ session, pendingRole: null, pendingIdentity: null }),
  signOut: () => set({ session: null, pendingRole: null, pendingIdentity: null }),
}));
