import { D1Database } from '@cloudflare/workers-types';
import { Account } from './models';

export class AccountQueries {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async addAccount(
    id: string, createdAt: string, updatedAt: string, name: string,
    type: string, balance: number, currency: string, userId: string
  ): Promise<Account | null> {
    const result = await this.db.prepare(
      `INSERT INTO accounts (id, created_at, updated_at, name, type, balance, currency, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`
    ).bind(id, createdAt, updatedAt, name, type, balance, currency, userId).first<Account>();
    return result;
  }

  async getAccountById(id: string): Promise<Account | null> {
    const result = await this.db.prepare(
      `SELECT * FROM accounts WHERE id = ?`
    ).bind(id).first<Account>();
    return result;
  }

  async getAccountsByUserId(userId: string): Promise<Account[]> {
    const result = await this.db.prepare(
      `SELECT * FROM accounts WHERE user_id = ?`
    ).bind(userId).all<Account>();
    return result?.results || [];
  }

  async removeAccountById(id: string): Promise<void> {
    await this.db.prepare(
      `DELETE FROM accounts WHERE id = ?`
    ).bind(id).run();
  }

  async removeAllAccounts(): Promise<void> {
    await this.db.prepare(`DELETE FROM accounts`).run();
  }
}
