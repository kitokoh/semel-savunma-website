export type Availability =
  | { state: "checking" | "missing" | "error" | "login" | "denied" }
  | { state: "ready"; size: number };

export function apkStatus(response: Pick<Response, "status" | "headers">): Availability {
  if (response.status === 401) return { state: "login" };
  if (response.status === 403) return { state: "denied" };
  if (response.status === 404) return { state: "missing" };
  const type = response.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  const length = response.headers.get("Content-Length") ?? "";
  const size = Number(length);
  if (response.status !== 200 || type !== "application/vnd.android.package-archive" ||
      !/^\d+$/.test(length) || !Number.isSafeInteger(size) || size <= 0) return { state: "error" };
  return { state: "ready", size };
}
