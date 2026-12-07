import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL } from '../lib/firebase';
import {
  checkAdminMembership,
  createUserProfile,
  fetchUserProfile,
  updateUserProfileFields,
} from '../services/firestoreService';
import type { SavedAddress, UserProfile } from '../types/commerce';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  toggleWishlistItem: (productId: string) => Promise<boolean>;
  saveAddresses: (addresses: SavedAddress[]) => Promise<void>;
  updateContactDetails: (displayName: string, phone: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadUserRecord = useCallback(async (firebaseUser: User) => {
    const emailMatchesBootstrap =
      Boolean(firebaseUser.emailVerified) &&
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

    const adminDocExists = await checkAdminMembership(firebaseUser.uid);
    setIsAdmin(emailMatchesBootstrap || adminDocExists);

    try {
      let existing = await fetchUserProfile(firebaseUser.uid);
      if (!existing && firebaseUser.emailVerified) {
        await createUserProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'NEXORA Member',
          phone: firebaseUser.phoneNumber || '',
          role: 'customer',
          addresses: [],
          wishlist: [],
        });
        existing = await fetchUserProfile(firebaseUser.uid);
      }
      setProfile(existing);
    } catch {
      // Unverified email/password accounts wait for verification before writing profile
      setProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        await loadUserRecord(nextUser);
      } else {
        setProfile(null);
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [loadUserRecord]);

  const signInWithGoogle = useCallback(async () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    await signInWithPopup(auth, provider);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signUpWithEmail = useCallback(async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (name.trim()) {
      await updateProfile(cred.user, { displayName: name.trim() });
    }
    try {
      await sendEmailVerification(cred.user);
    } catch {
      // Verification email dispatch is best-effort
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadUserRecord(user);
    }
  }, [user, loadUserRecord]);

  const toggleWishlistItem = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!user || !user.emailVerified) return false;
      const currentList = profile?.wishlist || [];
      const exists = currentList.includes(productId);
      const nextList = exists
        ? currentList.filter((id) => id !== productId)
        : [...currentList, productId].slice(0, 50);

      await updateUserProfileFields(user.uid, { wishlist: nextList });
      setProfile((prev) => (prev ? { ...prev, wishlist: nextList } : prev));
      return !exists;
    },
    [user, profile]
  );

  const saveAddresses = useCallback(
    async (addresses: SavedAddress[]) => {
      if (!user || !user.emailVerified) return;
      const bounded = addresses.slice(0, 5);
      await updateUserProfileFields(user.uid, { addresses: bounded });
      setProfile((prev) => (prev ? { ...prev, addresses: bounded } : prev));
    },
    [user]
  );

  const updateContactDetails = useCallback(
    async (displayName: string, phone: string) => {
      if (!user || !user.emailVerified) return;
      await updateUserProfileFields(user.uid, {
        displayName: displayName.trim().slice(0, 100),
        phone: phone.trim().slice(0, 30),
      });
      setProfile((prev) =>
        prev ? { ...prev, displayName: displayName.trim(), phone: phone.trim() } : prev
      );
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        isAdmin,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        resetPassword,
        logout,
        refreshProfile,
        toggleWishlistItem,
        saveAddresses,
        updateContactDetails,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
