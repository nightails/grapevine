import { MiddlewareHandler } from 'hono';
import { validateSession } from '../services/auth.service';

// Environment interface for D1 binding
export interface Env {
  DB: D1Database;
}

export function createSessionMiddleware(env: Env): MiddlewareHandler {
  return async (c, next) => {
    const sessionId = c.getCookie('session_id');
    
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
export const sessionMiddleware: MiddlewareHandler = async (c, next) => {
  const sessionId = c.getCookie('session_id');
  
  if (!sessionId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  
  // Access DB from environment
  const env = c.env as Env;
  const userId = await validateSession(env.DB, sessionId);
  if (!userId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }
  
  c.set('userId', userId);
  
  await next();
};
