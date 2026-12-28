import { Hono } from 'hono';
import { UserQueries } from '../db';
import type { AppEnv } from '../types';

export const authRoutes = new Hono<AppEnv>();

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

authRoutes.get('/logout', (c) => {
  const teamDomain = c.env.ACCESS_TEAM_DOMAIN.replace(/\/$/, '');
  return c.redirect(`${teamDomain}/cdn-cgi/access/logout`);
});
