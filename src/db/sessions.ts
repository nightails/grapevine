import { D1Database } from '@cloudflare/workers-types';
import { Session } from './models';

export class SessionQueries {
  private db: D1Database;

  constructor(db: D1Database) {
    this.db = db;
  }

  async addSession(id: string, userId: string, createdAt: string, expiresAt: string): Promise<Session | null> {
    const result = await this.db.prepare(
      `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?) RETURNING *`
    ).bind(id, userId, createdAt, expiresAt).first<Session>();
    return result;
  }

  async getSessionById(id: string): Promise<Session | null> {
    const result = await this.db.prepare(
      `SELECT * FROM sessions WHERE id = ?`
    ).bind(id).first<Session>();
    return result;
  }

  async removeSessionById(id: string): Promise<void> {
    await this.db.prepare(
      `DELETE FROM sessions WHERE id = ?`
    ).bind(id).run();
  }

  async removeExpiredSessions(before: string): Promise<void> {
    await this.db.prepare(
      `DELETE FROM sessions WHERE expires_at < ?`
    ).bind(before).run();
  }
}
