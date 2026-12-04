// Added by AI: Auth context managing JWT session state and /api/auth/* calls
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiGet, apiPost, tokenStorage } from '@/services/api';

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: string;
  verified: boolean;
}

interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, username: string, password: string) => Promise<{ message: string }>;
  verifyEmail: (email: string, otp: string) => Promise<{ message: string }>;
  resendOtp: (email: string) => Promise<{ message: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    apiGet<AuthUser>('/api/auth/me')
      .then(setUser)
      .catch(() => {
        tokenStorage.clear();
        setUser(null);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiPost<AuthTokenResponse>('/api/auth/login', { email, password });
    tokenStorage.setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
  }, []);

  const register = useCallback(async (email: string, username: string, password: string) => {
    return apiPost<{ message: string }>('/api/auth/register', { email, username, password });
  }, []);

  const verifyEmail = useCallback(async (email: string, otp: string) => {
    return apiPost<{ message: string }>('/api/auth/verify-email', { email, otp });
  }, []);

  const resendOtp = useCallback(async (email: string) => {
    return apiPost<{ message: string }>('/api/auth/resend-verification', { email });
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      if (refreshToken) {
        await apiPost('/api/auth/logout', { refreshToken });
      }
    } finally {
      tokenStorage.clear();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, verifyEmail, resendOtp, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
