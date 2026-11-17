import { D1Database } from '@cloudflare/workers-types';
import { User } from './models';

export class UserQueries {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async addUser(id: string, createdAt: string, updatedAt: string, username: string, password: string): Promise<User | null> {
    const result = await this.db.prepare(
      `INSERT INTO users (id, created_at, updated_at, username, password) VALUES (?, ?, ?, ?, ?) RETURNING *`
    ).bind(id, createdAt, updatedAt, username, password).first<User>();
    return result;
  }

  async getUserById(id: string): Promise<User | null> {
    const result = await this.db.prepare(
      `SELECT * FROM users WHERE id = ?`
    ).bind(id).first<User>();
    return result;
  }

  async getUserByUsername(username: string): Promise<User | null> {
    const result = await this.db.prepare(
      `SELECT * FROM users WHERE username = ?`
    ).bind(username).first<User>();
    return result;
  }

  async updateUserById(id: string, updatedAt: string, password: string): Promise<void> {
    await this.db.prepare(
      `UPDATE users SET updated_at = ?, password = ? WHERE id = ?`
    ).bind(updatedAt, password, id).run();
  }

  async removeUserById(id: string): Promise<void> {
    await this.db.prepare(
      `DELETE FROM users WHERE id = ?`
    ).bind(id).run();
  }

  async removeAllUsers(): Promise<void> {
    await this.db.prepare(`DELETE FROM users`).run();
  }
}
