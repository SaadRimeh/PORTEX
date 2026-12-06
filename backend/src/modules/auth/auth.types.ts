export interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  roles: string[];
  permissions: string[];
  organizationIds: string[];
  sessionVersion: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: Omit<AuthenticatedUser, 'sessionVersion'>;
}
