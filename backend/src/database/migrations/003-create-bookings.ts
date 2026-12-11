export const createBookingsTableSql = `
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY,

    user_id INTEGER NOT NULL,

    event_id INTEGER NOT NULL,

    tickets INTEGER NOT NULL CHECK (
      tickets >= 1
    ),

    total_price_paise INTEGER NOT NULL CHECK (
      total_price_paise >= 0
    ),

    booked_at TEXT NOT NULL,

    status TEXT NOT NULL CHECK (
      status IN ('confirmed', 'cancelled')
    ),

    FOREIGN KEY (user_id)
      REFERENCES users(id)
      ON DELETE RESTRICT,

    FOREIGN KEY (event_id)
      REFERENCES events(id)
      ON DELETE RESTRICT
  ) STRICT;
`;