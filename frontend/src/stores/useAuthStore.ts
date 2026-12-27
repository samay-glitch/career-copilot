import { create } from 'zustand';
import { registerAuthBridge } from '@/services/apiClient';
import {
  fetchCurrentUserApi,
  loginUserApi,
  logoutAllDevicesApi,
  logoutUserApi,
  refreshSessionApi,
  registerUserApi,
  updateCurrentUserProfileApi,
} from '@/services/authService';
import type {
  AuthResponseData,
  AuthUser,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '@/types/auth';

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  initializeAuth: () => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  login: (payload: LoginPayload) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  fetchCurrentUser: () => Promise<AuthUser>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<AuthUser>;
  setSession: (data: AuthResponseData) => void;
  clearAuth: (broadcast?: boolean) => void;
}

const AUTH_CHANNEL_NAME = 'career-copilot-auth';
let authChannel: BroadcastChannel | null = null;
let initPromise: Promise<void> | null = null;

function getAuthChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }
  if (!authChannel) {
    authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  }
  return authChannel;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isInitializing: true,
  isLoading: false,

  setSession: (data: AuthResponseData) => {
    set({
      user: data.user,
      accessToken: data.accessToken,
      isAuthenticated: true,
    });
  },

  clearAuth: (broadcast = false) => {
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
    });
    if (broadcast) {
      getAuthChannel()?.postMessage({ type: 'LOGOUT' });
    }
  },

  initializeAuth: async () => {
    if (initPromise) {
      return initPromise;
    }

    initPromise = (async () => {
      set({ isInitializing: true });
      try {
        const data = await refreshSessionApi();
        set({
          user: data.user,
          accessToken: data.accessToken,
          isAuthenticated: true,
        });
      } catch {
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
        });
      } finally {
        set({ isInitializing: false });
      }
    })();

    return initPromise;
  },

  register: async (payload: RegisterPayload) => {
    set({ isLoading: true });
    try {
      const data = await registerUserApi(payload);
      get().setSession(data);
    } finally {
      set({ isLoading: false });
    }
  },

  login: async (payload: LoginPayload) => {
    set({ isLoading: true });
    try {
      const data = await loginUserApi(payload);
      get().setSession(data);
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await logoutUserApi();
    } catch {
      // Clear local session even if server session was already invalid
    } finally {
      get().clearAuth(true);
      set({ isLoading: false });
    }
  },

  logoutAll: async () => {
    set({ isLoading: true });
    try {
      await logoutAllDevicesApi();
    } finally {
      get().clearAuth(true);
      set({ isLoading: false });
    }
  },

  fetchCurrentUser: async () => {
    const user = await fetchCurrentUserApi();
    set({ user, isAuthenticated: true });
    return user;
  },

  updateProfile: async (payload: UpdateProfilePayload) => {
    set({ isLoading: true });
    try {
      const user = await updateCurrentUserProfileApi(payload);
      set({ user });
      return user;
    } finally {
      set({ isLoading: false });
    }
  },
}));

registerAuthBridge({
  getAccessToken: () => useAuthStore.getState().accessToken,
  onSessionRefreshed: (data) => useAuthStore.getState().setSession(data),
  onSessionExpired: () => useAuthStore.getState().clearAuth(false),
});

const channel = getAuthChannel();
if (channel) {
  channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
    if (event.data?.type === 'LOGOUT') {
      useAuthStore.getState().clearAuth(false);
    }
  };
}
