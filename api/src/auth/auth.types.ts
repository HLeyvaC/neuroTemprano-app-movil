export const AUTH_ROLES = ['admin', 'doctor'] as const;
export type AuthRole = (typeof AUTH_ROLES)[number];

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  role: AuthRole;
}

export interface AuthContext {
  user: AuthUser;
  sessionId: string;
  csrfHash: string;
}
