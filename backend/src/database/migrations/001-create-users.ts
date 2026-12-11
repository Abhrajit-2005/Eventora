export const createUsersTableSql = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (
      role IN ('customer', 'admin')
    ),
    created_at TEXT NOT NULL
  ) STRICT;
`;