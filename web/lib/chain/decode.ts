// vm/qeval_json returns Gno values with positional struct fields and no field
// names. These schemas mirror the Go types in jury/ field for field, in order.
// A shape mismatch throws instead of guessing.

export type Schema<T> = (value: unknown) => T;
export type Infer<S> = S extends Schema<infer T> ? T : never;

type Typed = { V?: Record<string, unknown>; N?: string };

export class DecodeError extends Error {}

function typed(value: unknown): Typed {
  if (typeof value !== "object" || value === null) throw new DecodeError("not a typed value");
  return value as Typed;
}

// Primitives are 8 little-endian bytes in N, omitted when zero.
function bytes8(value: unknown): DataView {
  const n = typed(value).N;
  const out = new Uint8Array(8);
  if (n !== undefined) {
    const raw = atob(n);
    if (raw.length !== 8) throw new DecodeError("bad primitive");
    for (let i = 0; i < 8; i++) out[i] = raw.charCodeAt(i);
  }
  return new DataView(out.buffer);
}

export const bool: Schema<boolean> = (v) => bytes8(v).getUint8(0) !== 0;

// All integers on chain here stay far below 2^53.
export const int: Schema<number> = (v) => {
  const n = bytes8(v).getBigInt64(0, true);
  if (n > BigInt(Number.MAX_SAFE_INTEGER) || n < -BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new DecodeError("integer out of range");
  }
  return Number(n);
};

export const str: Schema<string> = (v) => {
  const inner = typed(v).V;
  if (inner === undefined) return "";
  if (typeof inner.value !== "string") throw new DecodeError("not a string");
  return inner.value;
};

export function list<T>(item: Schema<T>): Schema<T[]> {
  return (v) => {
    const slice = typed(v).V;
    if (slice === undefined) return [];
    const base = slice.Base as { List?: unknown[] | null } | undefined;
    if (!base) throw new DecodeError("not a slice");
    const offset = Number(slice.Offset ?? 0);
    const length = Number(slice.Length ?? 0);
    if (length === 0) return [];
    if (!base.List) throw new DecodeError("slice without a list");
    return base.List.slice(offset, offset + length).map(item);
  };
}

export function struct<F extends Record<string, Schema<unknown>>>(
  fields: F,
): Schema<{ [K in keyof F]: Infer<F[K]> }> {
  const names = Object.keys(fields);
  return (v) => {
    const values = typed(v).V?.Fields as unknown[] | undefined;
    if (!values || values.length !== names.length) {
      throw new DecodeError(`expected a struct with ${names.length} fields`);
    }
    return Object.fromEntries(names.map((name, i) => [name, fields[name](values[i])])) as {
      [K in keyof F]: Infer<F[K]>;
    };
  };
}

/**
 * Tries the newest shape first and falls back to older ones (a struct with fewer fields),
 * so one build reads both the current realm and an older copy.
 */
export function either<T>(...schemas: Schema<T>[]): Schema<T> {
  return (v) => {
    let last: unknown;
    for (const schema of schemas) {
      try {
        return schema(v);
      } catch (err) {
        if (!(err instanceof DecodeError)) throw err;
        last = err;
      }
    }
    throw last;
  };
}
