const { Client } = require("pg");

(async () => {
  const url = new URL(process.env.DATABASE_URL);
  url.hostname = "127.0.0.1";
  url.port = process.argv[2];

  const db = new Client({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: false }
  });

  try {
    await db.connect();

    const result = await db.query(`
      SELECT tablename
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY tablename
    `);

    console.log("PRODUCTION PUBLIC TABLES:");
    console.table(result.rows);
  } finally {
    await db.end();
  }
})().catch(error => {
  console.error("ERROR:", error.message);
  process.exitCode = 1;
});
