import { vi } from "vitest";

export type TableDoc = Record<string, unknown> & {
  _id: string;
  _creationTime: number;
};

type IndexFilter = { field: string; value: unknown };

class MockQueryBuilder {
  private filters: IndexFilter[] = [];
  private sortOrder: "asc" | "desc" = "asc";

  constructor(
    private readonly db: MockDatabase,
    private readonly table: string
  ) {}

  withIndex(_indexName: string, builder?: (q: { eq: (field: string, value: unknown) => unknown }) => unknown) {
    if (builder) {
      const q = {
        eq: (field: string, value: unknown) => {
          this.filters.push({ field, value });
          return q;
        },
      };
      builder(q);
    }
    return this;
  }

  order(direction: "asc" | "desc") {
    this.sortOrder = direction;
    return this;
  }

  private getRows(): TableDoc[] {
    let rows = [...this.db.getTable(this.table)];
    for (const filter of this.filters) {
      rows = rows.filter((row) => row[filter.field] === filter.value);
    }
    if (this.sortOrder === "desc") {
      rows.reverse();
    }
    return rows;
  }

  async collect(): Promise<TableDoc[]> {
    return this.getRows();
  }

  async take(count: number): Promise<TableDoc[]> {
    return this.getRows().slice(0, count);
  }

  async unique(): Promise<TableDoc | null> {
    const rows = this.getRows();
    if (rows.length > 1) {
      throw new Error(`Expected unique row in ${this.table}, found ${rows.length}`);
    }
    return rows[0] ?? null;
  }
}

/** Minimal in-memory Convex DB mock supporting indexes, ordering, and CRUD. */
export class MockDatabase {
  private tables = new Map<string, Map<string, TableDoc>>();
  private counter = 1;

  getTable(table: string): TableDoc[] {
    const map = this.tables.get(table);
    return map ? Array.from(map.values()) : [];
  }

  private ensureTable(table: string): Map<string, TableDoc> {
    let map = this.tables.get(table);
    if (!map) {
      map = new Map();
      this.tables.set(table, map);
    }
    return map;
  }

  seed(table: string, doc: Record<string, unknown> & { _id?: string }): string {
    const map = this.ensureTable(table);
    const id = doc._id ?? `${table}_${this.counter++}`;
    map.set(id, {
      ...doc,
      _id: id,
      _creationTime: Date.now() + this.counter,
    });
    return id;
  }

  async get(id: string): Promise<TableDoc | null> {
    for (const map of this.tables.values()) {
      const doc = map.get(id);
      if (doc) return { ...doc };
    }
    return null;
  }

  async insert(table: string, doc: Record<string, unknown>): Promise<string> {
    const map = this.ensureTable(table);
    const id = `${table}_${this.counter++}`;
    map.set(id, {
      ...doc,
      _id: id,
      _creationTime: Date.now() + this.counter,
    });
    return id;
  }

  async patch(id: string, fields: Record<string, unknown>): Promise<void> {
    for (const map of this.tables.values()) {
      const existing = map.get(id);
      if (existing) {
        const next: TableDoc = { ...existing };
        for (const [k, v] of Object.entries(fields)) {
          if (v === undefined) {
            delete next[k];
          } else {
            next[k] = v;
          }
        }
        map.set(id, next);
        return;
      }
    }
    throw new Error(`Document not found for patch: ${id}`);
  }

  async delete(id: string): Promise<void> {
    for (const map of this.tables.values()) {
      if (map.delete(id)) return;
    }
  }

  query(table: string): MockQueryBuilder {
    return new MockQueryBuilder(this, table);
  }
}

export interface MockConvexContext {
  db: MockDatabase;
  scheduler: {
    runAfter: ReturnType<typeof vi.fn>;
  };
  runQuery: ReturnType<typeof vi.fn>;
  runMutation: ReturnType<typeof vi.fn>;
  runAction: ReturnType<typeof vi.fn>;
}

export function createMockCtx(db = new MockDatabase()): MockConvexContext {
  return {
    db,
    scheduler: {
      runAfter: vi.fn().mockResolvedValue(undefined),
    },
    runQuery: vi.fn(),
    runMutation: vi.fn(),
    runAction: vi.fn(),
  };
}

/** Extracts the raw handler function from a Convex registered query/mutation/action. */
export function getHandler<TArgs = Record<string, unknown>, TResult = unknown>(
  registered: unknown
): (ctx: MockConvexContext, args: TArgs) => Promise<TResult> {
  const fn = registered as { _handler?: (ctx: MockConvexContext, args: TArgs) => Promise<TResult> };
  if (typeof fn?._handler !== "function") {
    throw new Error("Could not find _handler on registered Convex function");
  }
  return fn._handler;
}
