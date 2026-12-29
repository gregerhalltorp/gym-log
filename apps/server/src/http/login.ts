// Lets in only those who are logged in and invited. After it, c.get('user') is who's asking.

import { createMiddleware } from 'hono/factory';
import type { Setup, User } from '../setup';
import { stop } from './problem';

export interface LoggedIn {
  Variables: { user: User };
}

export const login = ({ auth, invited }: Setup) =>
  createMiddleware<LoggedIn>(async (c, next) => {
    const token = /^Bearer (.+)$/.exec(c.req.header('authorization') ?? '')?.[1];
    const user = token ? await auth(token) : null;
    if (!user) return stop('login');
    if (!invited.includes(user.email.toLowerCase())) return stop('not-invited');
    c.set('user', user);
    await next();
  });
