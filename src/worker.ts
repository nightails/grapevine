import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth';
import { accountsRoutes } from './routes/accounts';
import { transactionsRoutes } from './routes/transactions';
import { sessionMiddleware } from './middleware/session';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

app.use('*', cors());

// Static pages are built by Astro into ./dist and served by the assets binding.
// There is no Astro index page yet, so send the root to the login page.
app.get('/', (c) => c.redirect('/login'));

// Apply session middleware to protected routes
app.use('/api/auth/me', sessionMiddleware);
app.use('/api/accounts/*', sessionMiddleware);
app.use('/api/transactions/*', sessionMiddleware);

// Auth routes (login, register, and logout are public; /me is protected above)
app.route('/api/auth', authRoutes);

// Protected API routes
app.route('/api/accounts', accountsRoutes);
app.route('/api/transactions', transactionsRoutes);

export default app;
