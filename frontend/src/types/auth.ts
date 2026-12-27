export interface UserProfile {
  headline?: string;
  university?: string;
  degree?: string;
  graduationYear?: number;
  profilePicture?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  profile: UserProfile;
  isEmailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponseData {
  user: AuthUser;
  accessToken: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface UpdateProfilePayload {
  name?: string;
  headline?: string;
  university?: string;
  degree?: string;
  graduationYear?: number | null;
}

export interface ApiErrorBody {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
