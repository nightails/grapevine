import { D1Database } from '@cloudflare/workers-types';
import { Transaction, TransactionType } from './models';

export class TransactionQueries {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async addTransaction(
    id: string, createdAt: string, updatedAt: string, userId: string,
    accountId: string, amount: number, type: TransactionType, currency: string,
    description: string, status: string, date: string
  ): Promise<Transaction | null> {
    const result = await this.db.prepare(
      `INSERT INTO transactions (id, created_at, updated_at, user_id, account_id, amount, type, currency, description, status, date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    ).bind(id, createdAt, updatedAt, userId, accountId, amount, type, currency, description, status, date).first<Transaction>();
    return result;
  }

  async getAllTransactions(): Promise<Transaction[]> {
    const result = await this.db.prepare(
      `SELECT * FROM transactions`
    ).all<Transaction>();
    return result?.results || [];
  }

  async getTransactionsByUserId(userId: string): Promise<Transaction[]> {
    const result = await this.db.prepare(
      `SELECT * FROM transactions WHERE user_id = ? ORDER BY date DESC`
    ).bind(userId).all<Transaction>();
    return result?.results || [];
  }

  async getTransactionById(id: string): Promise<Transaction | null> {
    const result = await this.db.prepare(
      `SELECT * FROM transactions WHERE id = ?`
    ).bind(id).first<Transaction>();
    return result;
  }

  async updateTransactionById(
    id: string, updatedAt: string, amount: number, type: TransactionType,
    description: string, status: string, date: string
  ): Promise<void> {
    await this.db.prepare(
      `UPDATE transactions SET updated_at = ?, amount = ?, type = ?, description = ?, status = ?, date = ? WHERE id = ?`
    ).bind(updatedAt, amount, type, description, status, date, id).run();
  }

  async removeTransactionById(id: string): Promise<void> {
    await this.db.prepare(
      `DELETE FROM transactions WHERE id = ?`
    ).bind(id).run();
  }

  async removeAllTransactions(): Promise<void> {
    await this.db.prepare(`DELETE FROM transactions`).run();
  }
}
