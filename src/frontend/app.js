// API Client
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
    return this.request(`/api/accounts/${id}`, { method: 'DELETE' });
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
    return this.request(`/api/transactions/${id}`, {
      method: 'PUT',
      body: data,
    });
  },
  
  async deleteTransaction(id) {
    return this.request(`/api/transactions/${id}`, { method: 'DELETE' });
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
  
  accountsGrid.innerHTML = accounts.map(account => `
    <div class="account-card">
      <h3>${escapeHtml(account.name)}</h3>
      <div class="account-balance">${formatCurrency(account.balance, account.currency)}</div>
      <div class="account-type">${escapeHtml(account.type)}</div>
    </div>
  `).join('');
}

function renderTransactions() {
  if (transactions.length === 0) {
    transactionsList.innerHTML = '<div class="loading">No transactions yet.</div>';
    return;
  }
  
  transactionsList.innerHTML = transactions.map(txn => {
    const amountClass = txn.amount >= 0 ? 'positive' : 'negative';
    const amountStr = txn.amount >= 0 
      ? `+${formatCurrency(txn.amount, txn.currency)}`
      : formatCurrency(txn.amount, txn.currency);
    
    return `
      <div class="transaction-item">
        <div>
          <div class="transaction-description">${escapeHtml(txn.description || 'No description')}</div>
          <div class="transaction-date">${txn.date}</div>
        </div>
        <div class="transaction-amount ${amountClass}">${amountStr}</div>
      </div>
    `;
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
    `<option value="${account.id}">${escapeHtml(account.name)}</option>`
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
  return `${currency} ${dollars.toFixed(2)}`;
}

// Start the app
init();
