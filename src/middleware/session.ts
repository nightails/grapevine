import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { validateSession } from '../services/auth.service';
import type { AppEnv } from '../types';

export function createSessionMiddleware(env: AppEnv['Bindings']): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const sessionId = getCookie(c, 'session_id');
    
    if (!sessionId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const userId = await validateSession(env.DB, sessionId);
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    // Attach user ID to context for route handlers
    c.set('userId', userId);
    
    await next();
  };
}

// Simple version for direct use
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const sessionId = getCookie(c, 'session_id');
  
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  
  // Access DB from environment
  const userId = await validateSession(c.env.DB, sessionId);
  if (!userId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  
  c.set('userId', userId);
  
  await next();
};
