import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { UserQueries } from '../db';
import { hashPassword, verifyPassword, createSession, deleteSession } from '../services/auth.service';
import type { AppEnv } from '../types';

export const authRoutes = new Hono<AppEnv>();

const SESSION_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'Strict' as const,
  path: '/',
};

authRoutes.post('/register', async (c) => {
  try {
    const { username, password } = await c.req.json();
    
    if (!username || !password) {
      return c.json({ error: 'Username and password are required' }, 400);
    }
    
    if (username.length < 3 || username.length > 50) {
      return c.json({ error: 'Username must be between 3 and 50 characters' }, 400);
    }
    
    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters' }, 400);
    }
    
    const env = c.env;
    if (!env.PEPPER) {
      console.error('Registration error: PEPPER environment variable is not configured');
      return c.json({ error: 'Internal server error' }, 500);
    }

    const userQueries = new UserQueries(env.DB);
    
    // Check if username already exists
    const existingUser = await userQueries.getUserByUsername(username);
    if (existingUser) {
      return c.json({ error: 'Username already exists' }, 409);
    }
    
    // Hash password and create user
    const hashedPassword = await hashPassword(password, env.PEPPER);
    const now = new Date().toISOString();
    const userId = crypto.randomUUID();
    
    const user = await userQueries.addUser(userId, now, now, username, hashedPassword);
    if (!user) {
      return c.json({ error: 'Failed to create user' }, 500);
    }
    
    // Create session
    const sessionId = await createSession(env.DB, userId);
    
    setCookie(c, 'session_id', sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: 604800,
    });
    return c.json({ message: 'User created successfully', user: { id: user.id, username: user.username } }, 201);
  } catch (error) {
    console.error('Registration error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

authRoutes.post('/login', async (c) => {
  try {
    const { username, password } = await c.req.json();
    
    if (!username || !password) {
      return c.json({ error: 'Username and password are required' }, 400);
    }
    
    const env = c.env;
    if (!env.PEPPER) {
      console.error('Login error: PEPPER environment variable is not configured');
      return c.json({ error: 'Internal server error' }, 500);
    }

    const userQueries = new UserQueries(env.DB);
    
    // Find user by username
    const user = await userQueries.getUserByUsername(username);
    if (!user) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }
    
    // Verify password
    const isValid = await verifyPassword(password, user.password, env.PEPPER);
    if (!isValid) {
      return c.json({ error: 'Invalid credentials' }, 401);
    }
    
    // Create session
    const sessionId = await createSession(env.DB, user.id);
    
    setCookie(c, 'session_id', sessionId, {
      ...SESSION_COOKIE_OPTIONS,
      maxAge: 604800,
    });
    return c.json({ message: 'Login successful', user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error('Login error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

authRoutes.post('/logout', async (c) => {
  try {
    const sessionId = getCookie(c, 'session_id');
    if (sessionId) {
      await deleteSession(c.env.DB, sessionId);
    }
    
    deleteCookie(c, 'session_id', SESSION_COOKIE_OPTIONS);
    return c.json({ message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

authRoutes.get('/me', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const userQueries = new UserQueries(c.env.DB);
    const user = await userQueries.getUserById(userId);
    
    if (!user) {
      return c.json({ error: 'User not found' }, 404);
    }
    
    return c.json({ user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error('Get user error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
