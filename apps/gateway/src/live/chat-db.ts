import Database from "better-sqlite3";

const APPLE_EPOCH_MS = Date.UTC(2001, 0, 1);
const NANOSECOND_THRESHOLD = 1e12;

export interface OutgoingRow {
  isSent: boolean;
  sentAt: Date | null;
  deliveredAt: Date | null;
  readAt: Date | null;
  errorCode: number;
}

function appleTimeToDate(value: number | null): Date | null {
  if (!value || value <= 0) return null;
  const seconds = value > NANOSECOND_THRESHOLD ? value / 1e9 : value;
  return new Date(Math.round(seconds * 1000) + APPLE_EPOCH_MS);
}

interface RawRow {
  is_sent: number;
  date: number | null;
  date_delivered: number | null;
  date_read: number | null;
  error: number | null;
}

export class ChatDb {
  private db: Database.Database | null = null;
  private availability: boolean | null = null;

  constructor(private readonly path: string) {}

  available(): boolean {
    if (this.availability !== null) return this.availability;
    try {
      this.connection().prepare("SELECT 1 FROM message LIMIT 1").get();
      this.availability = true;
    } catch {
      this.availability = false;
    }
    return this.availability;
  }

  private connection(): Database.Database {
    if (!this.db) {
      this.db = new Database(this.path, { readonly: true, fileMustExist: true });
    }
    return this.db;
  }

  maxRowId(): number {
    const row = this.connection().prepare("SELECT MAX(ROWID) AS max FROM message").get() as {
      max: number | null;
    };
    return row.max ?? 0;
  }

  findOutgoing(recipient: string, baselineRowId: number): OutgoingRow | null {
    const row = this.connection()
      .prepare(
        `SELECT m.is_sent, m.date, m.date_delivered, m.date_read, m.error
         FROM message m
         JOIN handle h ON h.ROWID = m.handle_id
         WHERE m.is_from_me = 1
           AND m.ROWID > ?
           AND h.id = ?
         ORDER BY m.ROWID ASC
         LIMIT 1`,
      )
      .get(baselineRowId, recipient) as RawRow | undefined;

    if (!row) return null;
    return {
      isSent: row.is_sent === 1,
      sentAt: appleTimeToDate(row.date),
      deliveredAt: appleTimeToDate(row.date_delivered),
      readAt: appleTimeToDate(row.date_read),
      errorCode: row.error ?? 0,
    };
  }

  close(): void {
    this.db?.close();
    this.db = null;
  }
}
