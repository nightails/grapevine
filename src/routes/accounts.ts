import { Hono } from 'hono';
import { AccountQueries } from '../db';

export interface Env {
  DB: D1Database;
}

export const accountsRoutes = new Hono();

accountsRoutes.get('/', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const env = c.env as Env;
    const accountQueries = new AccountQueries(env.DB);
    const accounts = await accountQueries.getAccountsByUserId(userId);
    
    return c.json({ accounts });
  } catch (error) {
    console.error('List accounts error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

accountsRoutes.post('/', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { name, type, balance, currency } = await c.req.json();
    
    if (!name || !type || !currency) {
      return c.json({ error: 'Name, type, and currency are required' }, 400);
    }
    
    const env = c.env as Env;
    const accountQueries = new AccountQueries(env.DB);
    
    const now = new Date().toISOString();
    const accountId = crypto.randomUUID();
    const accountBalance = balance || 0;
    
    const account = await accountQueries.addAccount(
      accountId, now, now, name, type, accountBalance, currency, userId
    );
    
    if (!account) {
      return c.json({ error: 'Failed to create account' }, 500);
    }
    
    return c.json({ account }, 201);
  } catch (error) {
    console.error('Create account error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

accountsRoutes.delete('/:id', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const accountId = c.req.param('id');
    const env = c.env as Env;
    const accountQueries = new AccountQueries(env.DB);
    
    // Verify ownership
    const account = await accountQueries.getAccountById(accountId);
    if (!account) {
      return c.json({ error: 'Account not found' }, 404);
    }
    
    if (account.user_id !== userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }
    
    await accountQueries.removeAccountById(accountId);
    return c.json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
