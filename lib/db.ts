import { Pool, PoolClient } from "pg"

// Determine whether to enable SSL for Postgres connections.
// Priority (first match): DATABASE_SSL env var, PGSSLMODE env var, connection string contains sslmode or ssl=true, otherwise undefined.
function getSslConfig() {
  const envSsl = process.env.DATABASE_SSL?.toLowerCase()
  if (envSsl === "true") return { rejectUnauthorized: false }
  if (envSsl === "false") return undefined

  if (process.env.PGSSLMODE === "require") return { rejectUnauthorized: false }

  const url = process.env.DATABASE_URL || ""
  if (url.includes("sslmode=require") || url.includes("ssl=true")) {
    return { rejectUnauthorized: false }
  }

  // Fallback: do not force SSL in development; only enable in production if explicitly requested
  if (process.env.NODE_ENV === "production") {
    // If in production and nothing explicit set, enable SSL but allow self-signed certs
    return { rejectUnauthorized: false }
  }

  return undefined
}

// Create a connection pool - reused across requests
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: getSslConfig(),
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
})

// Helper to get a client from the pool
export async function getClient(): Promise<PoolClient> {
  return pool.connect()
}

// Helper for single queries
export async function query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(text, params)
  return result.rows as T[]
}

// Helper for single row queries
export async function queryOne<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T | null> {
  const rows = await query<T>(text, params)
  return rows[0] || null
}

// Transaction helper
export async function withTransaction<T>(
  callback: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    const result = await callback(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally {
    client.release()
  }
}

export default pool
