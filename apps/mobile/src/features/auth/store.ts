import { type KycStatus, type UserRole } from '@garage/shared-types';
import { create } from 'zustand';

export type Session =
  | { userId: string; name: string; role: typeof UserRole.Customer }
  | { userId: string; name: string; role: typeof UserRole.Mechanic; kycStatus: KycStatus };

interface AuthState {
  session: Session | null;
  /** Role chosen on the role picker during signup, before the account exists. */
  pendingRole: UserRole | null;
  setPendingRole: (role: UserRole) => void;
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
  setPendingRole: (role) => set({ pendingRole: role }),
  signIn: (session) => set({ session, pendingRole: null }),
  signOut: () => set({ session: null, pendingRole: null }),
}));
