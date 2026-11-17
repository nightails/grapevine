import { D1Database } from '@cloudflare/workers-types';

export interface DbService {
  db: D1Database;
}

export function createDbService(db: D1Database): DbService {
  return { db };
}

// Helper to execute queries with proper error handling
export async function query<T>(db: D1Database, sql: string, params?: any[]): Promise<T> {
  try {
    const result = params 
      ? await db.prepare(sql).bind(...params).all()
      : await db.prepare(sql).all();
    return result as any;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

// Helper to execute a single row query
export async function queryOne<T>(db: D1Database, sql: string, params?: any[]): Promise<T | null> {
  try {
    const result = params
      ? await db.prepare(sql).bind(...params).first()
      : await db.prepare(sql).first();
    return result as any;
  } catch (error) {
    console.error('Database query error:', error);
    throw error;
  }
}

// Helper to execute statements without results
export async function execute(db: D1Database, sql: string, params?: any[]): Promise<void> {
  try {
    if (params) {
      await db.prepare(sql).bind(...params).run();
    } else {
      await db.prepare(sql).run();
    }
  } catch (error) {
    console.error('Database execute error:', error);
    throw error;
  }
}
