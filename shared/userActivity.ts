export const USER_ACTIVITY_RETENTION_DAYS = 90;

export const USER_ACTIVITY_EVENTS = [
  "login",
  "loginFailed",
  "logout",
  "passwordChanged",
  "passwordReset",
  "roleChanged",
] as const;

export type UserActivityEvent = (typeof USER_ACTIVITY_EVENTS)[number];

export const USER_ACTIVITY_METHODS = ["password", "oauth", "session_cookie", "password_reset_token"] as const;
export type UserActivityMethod = (typeof USER_ACTIVITY_METHODS)[number];

export const USER_ACTIVITY_ACTION_PREFIX = "auth.";

/** A bounded, single-line browser hint; never stores cookies or request paths. */
export function normalizeActivityUserAgent(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const value = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 256).trim();
  return value || null;
}

export function userActivityEventFromAction(action: string): UserActivityEvent | null {
  if (!action.startsWith(USER_ACTIVITY_ACTION_PREFIX)) return null;
  const event = action.slice(USER_ACTIVITY_ACTION_PREFIX.length);
  return USER_ACTIVITY_EVENTS.includes(event as UserActivityEvent) ? (event as UserActivityEvent) : null;
}

/** Keeps only a syntactically valid IPv4/IPv6 literal from a trusted proxy header. */
export function normalizeActivityIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let value = raw.split(",")[0].trim();
  if (!value) return null;
  if (value.startsWith("[")) {
    const end = value.indexOf("]");
    if (end < 0) return null;
    value = value.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(value)) {
    value = value.slice(0, value.lastIndexOf(":"));
  }
  value = value.replace(/^::ffff:(?=\d{1,3}(?:\.\d{1,3}){3}$)/i, "");
  if (value.length > 45 || !/^[0-9a-fA-F:.]+$/.test(value)) return null;
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) {
    return value.split(".").some((part) => Number(part) > 255) ? null : value;
  }
  if (value.includes(".") || !value.includes(":")) return null;
  return isIpv6Literal(value) ? value : null;
}

/** IPv6 littéral : 8 groupes de 1 à 4 chiffres hexadécimaux, ou une seule compression `::`. */
function isIpv6Literal(value: string): boolean {
  const parts = value.split("::");
  if (parts.length > 2) return false;
  const groups = [...(parts[0] ? parts[0].split(":") : []), ...(parts[1] ? parts[1].split(":") : [])];
  if (groups.some((group) => !/^[0-9a-fA-F]{1,4}$/.test(group))) return false;
  return parts.length === 2 ? groups.length < 8 : groups.length === 8;
}
