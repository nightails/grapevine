import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth';
import { accountsRoutes } from './routes/accounts';
import { transactionsRoutes } from './routes/transactions';
import { sessionMiddleware } from './middleware/session';
import { indexHtml, stylesCss, appJs } from './frontend/assets';

const app = new Hono();

app.use('*', cors());

// Serve frontend static files
app.get('/', (c) => c.html(indexHtml));
app.get('/styles.css', (c) => {
  c.header('Content-Type', 'text/css');
  return c.text(stylesCss);
});
app.get('/app.js', (c) => {
  c.header('Content-Type', 'application/javascript');
  return c.text(appJs);
});

// Public auth routes (no session required)
app.route('/api/auth', authRoutes);

// Apply session middleware to protected routes
app.use('/api/accounts/*', sessionMiddleware);
app.use('/api/transactions/*', sessionMiddleware);

// Protected API routes
app.route('/api/accounts', accountsRoutes);
app.route('/api/transactions', transactionsRoutes);

export default app;
