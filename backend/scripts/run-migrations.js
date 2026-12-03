const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config();

// Read all SQL files from migrations directory in sorted order
const migrationsDir = path.resolve(__dirname, '../../migrations');
const files = fs.readdirSync(migrationsDir)
  .filter(f => f.endsWith('.sql'))
  .sort();

// Build list of individual statements
const statements = [];
for (const file of files) {
  const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  // Simple split on semicolons (good enough for these simple SQL files)
  const parts = content.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed) {
      statements.push(trimmed);
    }
  }
}

async function runMigrations() {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
  });

  let conn;
  try {
    conn = await pool.getConnection();
    console.log(`✅ Database connected (${process.env.DB_HOST}:${process.env.DB_USER})`);

    for (const stmt of statements) {
      try {
        await conn.execute(stmt);
        console.log(`✅ Executed: ${stmt.substring(0, 60)}`);
      } catch (err) {
        // Ignore errors (e.g., tables already exist) - idempotent
        console.warn(`⚠️  Skipped: ${stmt.substring(0, 60)} - ${err.message}`);
      }
    }
    console.log(`✅ Migrations completed (${statements.length} statements processed).`);
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
  } finally {
    if (conn) conn.release();
    await pool.end();
  }
}

runMigrations();
