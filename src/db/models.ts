// Database models matching the D1 schema

export interface User {
  id: string;
  created_at: string;
  updated_at: string;
  username: string;
  password: string;
}

export interface Account {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  type: string;
  balance: number;
  currency: string;
  user_id: string;
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  created_at: string;
  updated_at: string;
  user_id: string;
  account_id: string;
  merchant: string | null;
  amount: number;
  type: TransactionType;
  currency: string;
  description: string;
  status: string;
  date: string;
}

export interface Merchant {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
}

export interface Session {
  id: string;
  user_id: string;
  created_at: string;
  expires_at: string;
}
