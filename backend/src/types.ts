import type { Env } from './env';

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  role: 'customer' | 'admin';
};

export type Variables = {
  user: AuthUser;
};

export type AppEnv = {
  Bindings: Env;
  Variables: Variables;
};
