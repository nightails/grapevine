import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth';
import { accountsRoutes } from './routes/accounts';
import { transactionsRoutes } from './routes/transactions';
import { sessionMiddleware } from './middleware/session';

// Inline frontend assets
const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Grapevine - Personal Finance</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <div id="login-view" class="hidden">
    <div class="form-container">
      <h2 id="auth-title">Login</h2>
      <form id="auth-form">
        <div class="form-group">
          <label for="username">Username</label>
          <input type="text" id="username" name="username" required autocomplete="username">
        </div>
        <div class="form-group">
          <label for="password">Password</label>
          <input type="password" id="password" name="password" required autocomplete="current-password">
        </div>
        <button type="submit" class="btn-primary" id="auth-submit">Login</button>
        <div id="auth-error" class="error-message"></div>
      </form>
      <button class="btn-secondary" id="toggle-auth">Create an account</button>
    </div>
  </div>
  <div id="app-view" class="hidden">
    <header class="header">
      <h1>Grapevine</h1>
      <nav>
        <a href="#overview">Overview</a>
        <a href="#transaction">New Transaction</a>
        <button class="btn-logout" id="logout-btn">Logout</button>
      </nav>
    </header>
    <div class="container">
      <div id="overview-section">
        <h2>Welcome, <span id="user-username"></span></h2>
        <div style="margin-top: 1rem;"><button class="btn-primary" style="width: auto; padding: 0.5rem 1rem;" id="add-account-btn">Add Account</button></div>
        <div id="accounts-grid" class="overview-grid"><div class="loading">Loading accounts...</div></div>
        <div class="transaction-list">
          <h2>Recent Transactions</h2>
          <div id="transactions-list"><div class="loading">Loading transactions...</div></div>
        </div>
      </div>
      <div id="add-account-section" class="hidden">
        <div class="transaction-form">
          <h2>Add New Account</h2>
          <form id="account-form">
            <div class="form-group"><label for="account-name">Account Name</label><input type="text" id="account-name" required></div>
            <div class="form-group"><label for="account-type">Type</label><select id="account-type" required><option value="checking">Checking</option><option value="savings">Savings</option><option value="credit">Credit Card</option><option value="cash">Cash</option></select></div>
            <div class="form-group"><label for="account-balance">Initial Balance</label><input type="number" id="account-balance" step="0.01" value="0"></div>
            <div class="form-group"><label for="account-currency">Currency</label><input type="text" id="account-currency" value="USD" required></div>
            <button type="submit" class="btn-primary">Create Account</button>
            <button type="button" class="btn-secondary" id="cancel-account">Cancel</button>
            <div id="account-error" class="error-message"></div>
          </form>
        </div>
      </div>
      <div id="transaction-section" class="hidden">
        <div class="transaction-form">
          <h2>New Transaction</h2>
          <form id="transaction-form">
            <div class="form-group"><label for="transaction-account">Account</label><select id="transaction-account" required></select></div>
            <div class="form-group"><label for="transaction-amount">Amount</label><input type="number" id="transaction-amount" step="0.01" required></div>
            <div class="form-group"><label for="transaction-description">Description</label><input type="text" id="transaction-description"></div>
            <div class="form-group"><label for="transaction-date">Date</label><input type="date" id="transaction-date" required></div>
            <div class="form-group"><label for="transaction-status">Status</label><select id="transaction-status"><option value="pending">Pending</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
            <button type="submit" class="btn-primary">Create Transaction</button>
            <button type="button" class="btn-secondary" id="cancel-transaction">Cancel</button>
            <div id="transaction-error" class="error-message"></div>
          </form>
        </div>
      </div>
    </div>
  </div>
  <script src="/app.js"></script>
</body>
</html>`;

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
