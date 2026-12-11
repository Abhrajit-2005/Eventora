export const createEventsTableSql = `
  CREATE TABLE events (
    id INTEGER PRIMARY KEY,

    event_code TEXT NOT NULL UNIQUE,

    name TEXT NOT NULL,

    venue TEXT NOT NULL,

    category TEXT NOT NULL,

    event_date_time TEXT NOT NULL,

    ticket_price_paise INTEGER NOT NULL CHECK (
      ticket_price_paise >= 0
    ),

    seats_available INTEGER NOT NULL CHECK (
      seats_available >= 0
    ),

    created_at TEXT NOT NULL,

    deleted_at TEXT DEFAULT NULL
  ) STRICT;
`;