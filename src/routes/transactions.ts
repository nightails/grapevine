import { Hono } from 'hono';
import { TransactionQueries } from '../db';

export interface Env {
  DB: D1Database;
}

export const transactionsRoutes = new Hono();

transactionsRoutes.get('/', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const env = c.env as Env;
    const transactionQueries = new TransactionQueries(env.DB);
    
    // Optional filtering by account_id
    const accountId = c.req.query('account_id');
    let transactions;
    if (accountId) {
      const all = await transactionQueries.getTransactionsByUserId(userId);
      transactions = all.filter(t => t.account_id === accountId);
    } else {
      transactions = await transactionQueries.getTransactionsByUserId(userId);
    }
    
    return c.json({ transactions });
  } catch (error) {
    console.error('List transactions error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

transactionsRoutes.post('/', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const { account_id, amount, currency, description, status, date } = await c.req.json();
    
    if (!account_id || amount === undefined) {
      return c.json({ error: 'Account ID and amount are required' }, 400);
    }
    
    const env = c.env as Env;
    const transactionQueries = new TransactionQueries(env.DB);
    
    const now = new Date().toISOString();
    const transactionId = crypto.randomUUID();
    const transactionCurrency = currency || 'USD';
    const transactionDescription = description || '';
    const transactionStatus = status || 'pending';
    const transactionDate = date || new Date().toISOString().split('T')[0];
    
    const transaction = await transactionQueries.addTransaction(
      transactionId, now, now, userId, account_id, amount,
      transactionCurrency, transactionDescription, transactionStatus, transactionDate
    );
    
    if (!transaction) {
      return c.json({ error: 'Failed to create transaction' }, 500);
    }
    
    return c.json({ transaction }, 201);
  } catch (error) {
    console.error('Create transaction error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

transactionsRoutes.get('/:id', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const transactionId = c.req.param('id');
    const env = c.env as Env;
    const transactionQueries = new TransactionQueries(env.DB);
    
    const transaction = await transactionQueries.getTransactionById(transactionId);
    if (!transaction) {
      return c.json({ error: 'Transaction not found' }, 404);
    }
    
    // Verify ownership
    if (transaction.user_id !== userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }
    
    return c.json({ transaction });
  } catch (error) {
    console.error('Get transaction error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

transactionsRoutes.put('/:id', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const transactionId = c.req.param('id');
    const { amount, description, status, date } = await c.req.json();
    
    const env = c.env as Env;
    const transactionQueries = new TransactionQueries(env.DB);
    
    // Verify ownership
    const transaction = await transactionQueries.getTransactionById(transactionId);
    if (!transaction) {
      return c.json({ error: 'Transaction not found' }, 404);
    }
    
    if (transaction.user_id !== userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }
    
    const now = new Date().toISOString();
    const updatedAmount = amount !== undefined ? amount : transaction.amount;
    const updatedDescription = description !== undefined ? description : transaction.description;
    const updatedStatus = status !== undefined ? status : transaction.status;
    const updatedDate = date !== undefined ? date : transaction.date;
    
    await transactionQueries.updateTransactionById(
      transactionId, now, updatedAmount, updatedDescription, updatedStatus, updatedDate
    );
    
    return c.json({ message: 'Transaction updated successfully' });
  } catch (error) {
    console.error('Update transaction error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});

transactionsRoutes.delete('/:id', async (c) => {
  try {
    const userId = c.get('userId');
    if (!userId) {
      return c.json({ error: 'Unauthorized' }, 401);
    }
    
    const transactionId = c.req.param('id');
    const env = c.env as Env;
    const transactionQueries = new TransactionQueries(env.DB);
    
    // Verify ownership
    const transaction = await transactionQueries.getTransactionById(transactionId);
    if (!transaction) {
      return c.json({ error: 'Transaction not found' }, 404);
    }
    
    if (transaction.user_id !== userId) {
      return c.json({ error: 'Forbidden' }, 403);
    }
    
    await transactionQueries.removeTransactionById(transactionId);
    return c.json({ message: 'Transaction deleted successfully' });
  } catch (error) {
    console.error('Delete transaction error:', error);
    return c.json({ error: 'Internal server error' }, 500);
  }
});
