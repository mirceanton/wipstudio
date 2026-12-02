import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required");
const pool = new Pool({ connectionString, max: 1 });
const client = await pool.connect();
try {
  await client.query("SELECT pg_advisory_lock($1)", [410021002]);
  try {
    await migrate(drizzle(client), { migrationsFolder: "drizzle" });
    console.log("Database migrations completed");
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [410021002]);
  }
} finally {
  client.release();
  await pool.end();
}
