export const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Grapevine - Personal Finance</title>
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <!-- Login View -->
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

  <!-- Main App View -->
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
      <!-- Overview Section -->
      <div id="overview-section">
        <h2>Welcome, <span id="user-username"></span></h2>
        
        <div style="margin-top: 1rem; display: flex; gap: 1rem;">
          <button class="btn-primary" style="width: auto; padding: 0.5rem 1rem;" id="add-account-btn">Add Account</button>
        </div>

        <div id="accounts-grid" class="overview-grid">
          <div class="loading">Loading accounts...</div>
        </div>

        <div class="transaction-list">
          <h2>Recent Transactions</h2>
          <div id="transactions-list">
            <div class="loading">Loading transactions...</div>
          </div>
        </div>
      </div>

      <!-- Add Account Section -->
      <div id="add-account-section" class="hidden">
        <div class="transaction-form">
          <h2>Add New Account</h2>
          <form id="account-form">
            <div class="form-group">
              <label for="account-name">Account Name</label>
              <input type="text" id="account-name" required>
            </div>
            <div class="form-group">
              <label for="account-type">Type</label>
              <select id="account-type" required>
                <option value="checking">Checking</option>
                <option value="savings">Savings</option>
                <option value="credit">Credit Card</option>
                <option value="cash">Cash</option>
              </select>
            </div>
            <div class="form-group">
              <label for="account-balance">Initial Balance</label>
              <input type="number" id="account-balance" step="0.01" value="0">
            </div>
            <div class="form-group">
              <label for="account-currency">Currency</label>
              <input type="text" id="account-currency" value="USD" required>
            </div>
            <button type="submit" class="btn-primary">Create Account</button>
            <button type="button" class="btn-secondary" id="cancel-account">Cancel</button>
            <div id="account-error" class="error-message"></div>
          </form>
        </div>
      </div>

      <!-- Transaction Form Section -->
      <div id="transaction-section" class="hidden">
        <div class="transaction-form">
          <h2 id="transaction-form-title">New Transaction</h2>
          <form id="transaction-form">
            <input type="hidden" id="transaction-id">
            <div class="form-group">
              <label for="transaction-account">Account</label>
              <select id="transaction-account" required></select>
            </div>
            <div class="form-group">
              <label for="transaction-amount">Amount</label>
              <input type="number" id="transaction-amount" step="0.01" required>
            </div>
            <div class="form-group">
              <label for="transaction-description">Description</label>
              <input type="text" id="transaction-description">
            </div>
            <div class="form-group">
              <label for="transaction-date">Date</label>
              <input type="date" id="transaction-date" required>
            </div>
            <div class="form-group">
              <label for="transaction-status">Status</label>
              <select id="transaction-status">
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <button type="submit" class="btn-primary" id="transaction-submit">Create Transaction</button>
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

export const stylesCss = `:root {
  --bg-primary: #1a1b26;
  --bg-secondary: #24283b;
  --bg-tertiary: #414868;
  --text-primary: #c0caf5;
  --text-secondary: #a9b1d6;
  --accent-blue: #7aa2f7;
  --accent-green: #9ece6a;
  --accent-red: #f7768e;
  --accent-yellow: #e0af68;
  --accent-purple: #bb9af7;
  --border-color: #414868;
  --font-mono: 'JetBrains Mono', 'Fira Code', monospace;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: var(--font-mono);
  background-color: var(--bg-primary);
  color: var(--text-primary);
  min-height: 100vh;
  line-height: 1.6;
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 2rem;
}

/* Header */
.header {
  background-color: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
  padding: 1rem 2rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header h1 {
  color: var(--accent-blue);
  font-size: 1.5rem;
}

.header nav {
  display: flex;
  gap: 1rem;
  align-items: center;
}

.header nav a {
  color: var(--text-secondary);
  text-decoration: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.header nav a:hover {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
}

.btn-logout {
  background-color: var(--accent-red);
  color: white;
  border: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-mono);
}

.btn-logout:hover {
  opacity: 0.8;
}

/* Forms */
.form-container {
  max-width: 400px;
  margin: 4rem auto;
  background-color: var(--bg-secondary);
  padding: 2rem;
  border-radius: 8px;
  border: 1px solid var(--border-color);
}

.form-container h2 {
  color: var(--accent-blue);
  margin-bottom: 1.5rem;
  text-align: center;
}

.form-group {
  margin-bottom: 1rem;
}

.form-group label {
  display: block;
  margin-bottom: 0.5rem;
  color: var(--text-secondary);
}

.form-group input,
.form-group select,
.form-group textarea {
  width: 100%;
  padding: 0.75rem;
  background-color: var(--bg-primary);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 1rem;
}

.form-group input:focus,
.form-group select:focus,
.form-group textarea:focus {
  outline: none;
  border-color: var(--accent-blue);
}

.btn-primary {
  width: 100%;
  padding: 0.75rem;
  background-color: var(--accent-blue);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 1rem;
  margin-top: 1rem;
}

.btn-primary:hover {
  opacity: 0.9;
}

.btn-secondary {
  width: 100%;
  padding: 0.75rem;
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-family: var(--font-mono);
  font-size: 1rem;
  margin-top: 0.5rem;
}

.btn-secondary:hover {
  opacity: 0.9;
}

.error-message {
  color: var(--accent-red);
  margin-top: 1rem;
  text-align: center;
}

.success-message {
  color: var(--accent-green);
  margin-top: 1rem;
  text-align: center;
}

/* Overview */
.overview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1.5rem;
  margin-top: 2rem;
}

.account-card {
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 1.5rem;
}

.account-card h3 {
  color: var(--accent-blue);
  margin-bottom: 0.5rem;
}

.account-balance {
  font-size: 2rem;
  color: var(--accent-green);
  margin: 0.5rem 0;
}

.account-type {
  color: var(--text-secondary);
  font-size: 0.9rem;
}

/* Transaction List */
.transaction-list {
  margin-top: 2rem;
}

.transaction-list h2 {
  color: var(--accent-blue);
  margin-bottom: 1rem;
}

.transaction-item {
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  padding: 1rem;
  margin-bottom: 0.5rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.transaction-amount {
  font-weight: bold;
}

.transaction-amount.positive {
  color: var(--accent-green);
}

.transaction-amount.negative {
  color: var(--accent-red);
}

.transaction-date {
  color: var(--text-secondary);
  font-size: 0.9rem;
}

.transaction-description {
  color: var(--text-secondary);
}

/* Transaction Form */
.transaction-form {
  max-width: 600px;
  margin: 2rem auto;
  background-color: var(--bg-secondary);
  padding: 2rem;
  border-radius: 8px;
  border: 1px solid var(--border-color);
}

.transaction-form h2 {
  color: var(--accent-blue);
  margin-bottom: 1.5rem;
}

/* Loading */
.loading {
  text-align: center;
  padding: 2rem;
  color: var(--text-secondary);
}

/* Responsive */
@media (max-width: 768px) {
  .container {
    padding: 1rem;
  }
  
  .header {
    flex-direction: column;
    gap: 1rem;
  }
  
  .overview-grid {
    grid-template-columns: 1fr;
  }
}

/* Hidden class for SPA routing */
.hidden {
  display: none !important;
}
`;

export const appJs = `// API Client
const API = {
  async request(endpoint, options = {}) {
    const config = {
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      ...options,
    };
    
    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body);
    }
    
    const response = await fetch(endpoint, config);
    
    if (response.status === 401) {
      showLogin();
      return null;
    }
    
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }
    
    return data;
  },
  
  async login(username, password) {
    return this.request('/api/auth/login', {
      method: 'POST',
      body: { username, password },
    });
  },
  
  async register(username, password) {
    return this.request('/api/auth/register', {
      method: 'POST',
      body: { username, password },
    });
  },
  
  async logout() {
    return this.request('/api/auth/logout', { method: 'POST' });
  },
  
  async getCurrentUser() {
    return this.request('/api/auth/me');
  },
  
  async getAccounts() {
    return this.request('/api/accounts');
  },
  
  async createAccount(name, type, balance, currency) {
    return this.request('/api/accounts', {
      method: 'POST',
      body: { name, type, balance, currency },
    });
  },
  
  async deleteAccount(id) {
    return this.request(\`/api/accounts/\${id}\`, { method: 'DELETE' });
  },
  
  async getTransactions() {
    return this.request('/api/transactions');
  },
  
  async createTransaction(accountId, amount, description, date, status) {
    return this.request('/api/transactions', {
      method: 'POST',
      body: { account_id: accountId, amount, description, date, status },
    });
  },
  
  async updateTransaction(id, data) {
    return this.request(\`/api/transactions/\${id}\`, {
      method: 'PUT',
      body: data,
    });
  },
  
  async deleteTransaction(id) {
    return this.request(\`/api/transactions/\${id}\`, { method: 'DELETE' });
  },
};

// State
let currentUser = null;
let accounts = [];
let transactions = [];
let isRegisterMode = false;

// DOM Elements
const loginView = document.getElementById('login-view');
const appView = document.getElementById('app-view');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubmit = document.getElementById('auth-submit');
const toggleAuth = document.getElementById('toggle-auth');
const authError = document.getElementById('auth-error');
const logoutBtn = document.getElementById('logout-btn');
const userUsername = document.getElementById('user-username');
const accountsGrid = document.getElementById('accounts-grid');
const transactionsList = document.getElementById('transactions-list');
const addAccountBtn = document.getElementById('add-account-btn');
const overviewSection = document.getElementById('overview-section');
const addAccountSection = document.getElementById('add-account-section');
const transactionSection = document.getElementById('transaction-section');
const accountForm = document.getElementById('account-form');
const cancelAccount = document.getElementById('cancel-account');
const accountError = document.getElementById('account-error');
const transactionForm = document.getElementById('transaction-form');
const cancelTransaction = document.getElementById('cancel-transaction');
const transactionError = document.getElementById('transaction-error');
const transactionAccount = document.getElementById('transaction-account');

// Initialize
async function init() {
  try {
    const user = await API.getCurrentUser();
    if (user) {
      currentUser = user.user;
      showApp();
    } else {
      showLogin();
    }
  } catch {
    showLogin();
  }
}

// View Management
function showLogin() {
  loginView.classList.remove('hidden');
  appView.classList.add('hidden');
  currentUser = null;
}

function showApp() {
  loginView.classList.add('hidden');
  appView.classList.remove('hidden');
  userUsername.textContent = currentUser?.username || 'User';
  loadDashboard();
}

// Auth Handlers
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';
  
  const username = document.getElementById('username').value;
  const password = document.getElementById('password').value;
  
  try {
    if (isRegisterMode) {
      await API.register(username, password);
    } else {
      await API.login(username, password);
    }
    const user = await API.getCurrentUser();
    currentUser = user.user;
    showApp();
  } catch (error) {
    authError.textContent = error.message;
  }
});

toggleAuth.addEventListener('click', () => {
  isRegisterMode = !isRegisterMode;
  authTitle.textContent = isRegisterMode ? 'Register' : 'Login';
  authSubmit.textContent = isRegisterMode ? 'Register' : 'Login';
  toggleAuth.textContent = isRegisterMode ? 'Already have an account? Login' : 'Create an account';
  authError.textContent = '';
});

logoutBtn.addEventListener('click', async () => {
  await API.logout();
  showLogin();
});

// Dashboard
async function loadDashboard() {
  try {
    const [accountsData, transactionsData] = await Promise.all([
      API.getAccounts(),
      API.getTransactions(),
    ]);
    
    accounts = accountsData.accounts || [];
    transactions = transactionsData.transactions || [];
    
    renderAccounts();
    renderTransactions();
  } catch (error) {
    console.error('Failed to load dashboard:', error);
  }
}

function renderAccounts() {
  if (accounts.length === 0) {
    accountsGrid.innerHTML = '<div class="loading">No accounts yet. Add one to get started!</div>';
    return;
  }
  
  accountsGrid.innerHTML = accounts.map(account => \`
    <div class="account-card">
      <h3>\${escapeHtml(account.name)}</h3>
      <div class="account-balance">\${formatCurrency(account.balance, account.currency)}</div>
      <div class="account-type">\${escapeHtml(account.type)}</div>
    </div>
  \`).join('');
}

function renderTransactions() {
  if (transactions.length === 0) {
    transactionsList.innerHTML = '<div class="loading">No transactions yet.</div>';
    return;
  }
  
  transactionsList.innerHTML = transactions.map(txn => {
    const amountClass = txn.amount >= 0 ? 'positive' : 'negative';
    const amountStr = txn.amount >= 0 
      ? \`+\${formatCurrency(txn.amount, txn.currency)}\`
      : formatCurrency(txn.amount, txn.currency);
    
    return \`
      <div class="transaction-item">
        <div>
          <div class="transaction-description">\${escapeHtml(txn.description || 'No description')}</div>
          <div class="transaction-date">\${txn.date}</div>
        </div>
        <div class="transaction-amount \${amountClass}">\${amountStr}</div>
      </div>
    \`;
  }).join('');
}

// Account Management
addAccountBtn.addEventListener('click', () => {
  overviewSection.classList.add('hidden');
  addAccountSection.classList.remove('hidden');
});

cancelAccount.addEventListener('click', () => {
  addAccountSection.classList.add('hidden');
  overviewSection.classList.remove('hidden');
  accountForm.reset();
  accountError.textContent = '';
});

accountForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  accountError.textContent = '';
  
  const name = document.getElementById('account-name').value;
  const type = document.getElementById('account-type').value;
  const balance = parseFloat(document.getElementById('account-balance').value) || 0;
  const currency = document.getElementById('account-currency').value;
  
  try {
    await API.createAccount(name, type, balance, currency);
    addAccountSection.classList.add('hidden');
    overviewSection.classList.remove('hidden');
    accountForm.reset();
    await loadDashboard();
  } catch (error) {
    accountError.textContent = error.message;
  }
});

// Transaction Management
document.querySelector('a[href="#transaction"]').addEventListener('click', (e) => {
  e.preventDefault();
  showTransactionForm();
});

document.querySelector('a[href="#overview"]').addEventListener('click', (e) => {
  e.preventDefault();
  showOverview();
});

function showTransactionForm() {
  overviewSection.classList.add('hidden');
  transactionSection.classList.remove('hidden');
  
  // Populate account dropdown
  transactionAccount.innerHTML = accounts.map(account => 
    \`<option value="\${account.id}">\${escapeHtml(account.name)}</option>\`
  ).join('');
  
  // Set default date
  document.getElementById('transaction-date').value = new Date().toISOString().split('T')[0];
}

function showOverview() {
  transactionSection.classList.add('hidden');
  addAccountSection.classList.add('hidden');
  overviewSection.classList.remove('hidden');
}

cancelTransaction.addEventListener('click', () => {
  showOverview();
  transactionForm.reset();
  transactionError.textContent = '';
});

transactionForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  transactionError.textContent = '';
  
  const accountId = transactionAccount.value;
  const amount = parseFloat(document.getElementById('transaction-amount').value);
  const description = document.getElementById('transaction-description').value;
  const date = document.getElementById('transaction-date').value;
  const status = document.getElementById('transaction-status').value;
  
  try {
    await API.createTransaction(accountId, amount, description, date, status);
    showOverview();
    transactionForm.reset();
    await loadDashboard();
  } catch (error) {
    transactionError.textContent = error.message;
  }
});

// Utility Functions
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function formatCurrency(amount, currency = 'USD') {
  // Amount is stored in cents, convert to dollars
  const dollars = amount / 100;
  return \`\${currency} \${dollars.toFixed(2)}\`;
}

// Start the app
init();
`;
