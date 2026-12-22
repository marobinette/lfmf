import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from './firebase';

type AuthState = {
  /** undefined while Firebase is still restoring the session */
  user: User | null | undefined;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const value: AuthState = {
    user,
    signIn: async () => {
      try {
        await signInWithPopup(auth, googleProvider);
      } catch (err: unknown) {
        const code = (err as { code?: string }).code;
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
        console.error(err);
        const reasons: Record<string, string> = {
          'auth/unauthorized-domain': `Sign-in isn't enabled for ${window.location.hostname} yet.`,
          'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups for this site and try again.',
          'auth/network-request-failed': 'Network problem. Check your connection and try again.',
        };
        alert(reasons[code ?? ''] ?? `Sign-in failed (${code ?? 'unknown error'}). Please try again.`);
      }
    },
    signOut: () => signOut(auth),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
