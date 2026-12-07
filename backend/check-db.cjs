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

    let r = await db.query(
      "SELECT to_regclass('public.categories') AS result"
    );
    console.log("CATEGORIES TABLE:", r.rows);

    r = await db.query(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = 'public'
      AND table_name = 'categories'
      ORDER BY column_name
    `);
    console.log("COLUMNS:", r.rows);

    r = await db.query(
      "SELECT to_regclass('public.schema_migrations') AS result"
    );
    console.log("MIGRATION LEDGER:", r.rows);

    if (r.rows[0].result) {
      r = await db.query(
        "SELECT name, applied_at FROM public.schema_migrations WHERE name = '001_initial'"
      );
      console.log("MIGRATION STATUS:", r.rows);
    }

    r = await db.query(
      "SELECT count(*) AS category_count FROM public.categories"
    ).catch(e => ({ rows: [{ error: e.message }] }));

    console.log("CATEGORY COUNT:", r.rows);
  } finally {
    await db.end();
  }
})().catch(e => {
  console.error("ERROR:", e.message);
  process.exitCode = 1;
});
