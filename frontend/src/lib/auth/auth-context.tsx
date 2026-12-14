"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { authApi, type AuthUser, type Credentials } from "@/lib/api/client";

type AuthStatus = "loading" | "anonymous" | "authenticated" | "error";

type AuthContextValue = {
  status: AuthStatus;
  user: AuthUser | null;
  error: string | null;
  signIn: (credentials: Credentials) => Promise<AuthUser>;
  verifyEmail: (email: string, code: string) => Promise<AuthUser>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const authVersion = useRef(0);

  useEffect(() => {
    const requestVersion = authVersion.current;
    authApi
      .getSession()
      .then((currentUser) => {
        if (authVersion.current !== requestVersion) return;
        setUser(currentUser);
        setStatus(currentUser ? "authenticated" : "anonymous");
      })
      .catch(() => {
        if (authVersion.current !== requestVersion) return;
        setError("Your session could not be checked. Please retry the page.");
        setStatus("error");
      });
  }, []);

  const signIn = useCallback(async (credentials: Credentials) => {
    const nextUser = await authApi.login(credentials);
    authVersion.current += 1;
    setUser(nextUser);
    setError(null);
    setStatus("authenticated");
    return nextUser;
  }, []);

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const nextUser = await authApi.verifyEmail(email, code);
    authVersion.current += 1;
    setUser(nextUser);
    setError(null);
    setStatus("authenticated");
    return nextUser;
  }, []);

  const signOut = useCallback(async () => {
    await authApi.logout();
    authVersion.current += 1;
    setUser(null);
    setError(null);
    setStatus("anonymous");
  }, []);

  const value = useMemo(
    () => ({ status, user, error, signIn, verifyEmail, signOut }),
    [error, signIn, signOut, status, user, verifyEmail],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider.");
  }
  return context;
}
