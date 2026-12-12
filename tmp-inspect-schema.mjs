import "dotenv/config";
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const tables = await client.query(
  `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1`,
);
console.log("TABLES");
console.log(tables.rows.map((row) => row.table_name).join("\n"));

const constraints = await client.query(`
  SELECT cl.relname AS table_name, con.conname, con.contype, pg_get_constraintdef(con.oid) AS def
  FROM pg_constraint con
  JOIN pg_class cl ON cl.oid = con.conrelid
  JOIN pg_namespace n ON n.oid = cl.relnamespace
  WHERE n.nspname = 'public'
    AND (
      cl.relname IN ('project', 'worked-hours', 'project_assignments', 'user', 'work-space')
      OR pg_get_constraintdef(con.oid) ILIKE '%project%'
      OR pg_get_constraintdef(con.oid) ILIKE '%worked%'
    )
  ORDER BY 1, 2
`);
console.log("CONSTRAINTS");
console.log(JSON.stringify(constraints.rows, null, 2));

const columns = await client.query(`
  SELECT table_name, column_name, data_type, udt_name
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('project', 'worked-hours', 'project_assignments', 'user', 'work-space')
  ORDER BY table_name, ordinal_position
`);
console.log("COLUMNS");
console.log(JSON.stringify(columns.rows, null, 2));

const enums = await client.query(`
  SELECT t.typname
  FROM pg_type t
  JOIN pg_namespace n ON n.oid = t.typnamespace
  WHERE n.nspname = 'public' AND t.typtype = 'e'
  ORDER BY 1
`);
console.log("ENUMS");
console.log(enums.rows.map((row) => row.typname).join("\n"));

const migrationsTable = await client.query(`
  SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public' AND table_name = 'migrations'
`);
if (migrationsTable.rowCount) {
  const rows = await client.query(`SELECT id, timestamp, name FROM migrations ORDER BY id`);
  console.log("MIGRATIONS");
  console.log(JSON.stringify(rows.rows, null, 2));
} else {
  console.log("NO migrations table");
}

const extras = await client.query(`
  SELECT e.enumlabel
  FROM pg_enum e
  JOIN pg_type t ON t.oid = e.enumtypid
  WHERE t.typname = 'project_status_enum'
  ORDER BY e.enumsortorder
`);
console.log("PROJECT_STATUS");
console.log(extras.rows.map((row) => row.enumlabel).join(", "));

const parent = await client.query(`
  SELECT column_name FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'message' AND column_name = 'parentMessageId'
`);
console.log("PARENT_MESSAGE_COLUMN", parent.rowCount);

const roleEnum = await client.query(`
  SELECT e.enumlabel
  FROM pg_enum e
  JOIN pg_type t ON t.oid = e.enumtypid
  WHERE t.typname = 'workspace-members_role_enum'
  ORDER BY e.enumsortorder
`);
console.log("WORKSPACE_ROLES", roleEnum.rows.map((row) => row.enumlabel).join(", "));

const defaults = await client.query(`
  SELECT table_name, column_name, column_default, is_nullable, numeric_precision, numeric_scale
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name IN ('project', 'worked-hours', 'project_assignments')
  ORDER BY table_name, ordinal_position
`);
console.log("DEFAULTS");
console.log(JSON.stringify(defaults.rows, null, 2));

const indexes = await client.query(`
  SELECT tablename, indexname, indexdef
  FROM pg_indexes
  WHERE schemaname = 'public'
    AND tablename IN ('project', 'worked-hours', 'project_assignments')
  ORDER BY tablename, indexname
`);
console.log("INDEXES");
console.log(JSON.stringify(indexes.rows, null, 2));

const messageFk = await client.query(`
  SELECT con.conname, pg_get_constraintdef(con.oid) AS def
  FROM pg_constraint con
  JOIN pg_class cl ON cl.oid = con.conrelid
  WHERE cl.relname = 'message' AND con.contype = 'f'
`);
console.log("MESSAGE_FKS");
console.log(JSON.stringify(messageFk.rows, null, 2));

await client.end();
