function deepFind(
  value: unknown,
  keys: string[],
  depth = 0,
  seen = new WeakSet<object>(),
): unknown {
  if (depth > 6 || !value || typeof value !== "object") {
    return undefined;
  }

  if (seen.has(value)) {
    return undefined;
  }
  seen.add(value);

  const record = value as Record<string, unknown>;
  for (const key of keys) {
    if (key in record && record[key] !== undefined && record[key] !== null) {
      return record[key];
    }
  }

  for (const nested of Object.values(record)) {
    const found = deepFind(nested, keys, depth + 1, seen);
    if (found !== undefined) {
      return found;
    }
  }

  return undefined;
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

export function extractAuthBundle(payload: unknown) {
  const accessToken = asString(
    deepFind(payload, ["access_token", "accessToken", "token", "jwt"]),
  );

  const refreshToken = asString(
    deepFind(payload, ["refresh_token", "refreshToken"]),
  );

  const user =
    asRecord(deepFind(payload, ["user", "account", "profile"])) ??
    asRecord(payload);

  return {
    accessToken,
    refreshToken,
    user,
  };
}
