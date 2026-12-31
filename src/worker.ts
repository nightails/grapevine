import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth';
import { accountsRoutes } from './routes/accounts';
import { transactionsRoutes } from './routes/transactions';
import { accessMiddleware } from './middleware/access';
import type { AppEnv } from './types';

const app = new Hono<AppEnv>();

app.use('*', cors());

// Static pages are built by Astro into ./dist and served by the assets binding.
// The main dashboard is dist/index.html. The old /login route now redirects to it.
app.get('/login', (c) => c.redirect('/'));

// Cloudflare Access authenticates the request and provides the owner identity.
app.use('/api/*', accessMiddleware);

app.route('/api/auth', authRoutes);
app.route('/api/accounts', accountsRoutes);
app.route('/api/transactions', transactionsRoutes);

export default app;
