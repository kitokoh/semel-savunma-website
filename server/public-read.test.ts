import { expect, test, vi } from "vitest";
import { publicCopyCache, retryPublicRead } from "./public-read";

test("one read across simultaneous requests, including cache lifetime", async () => {
  const read = vi.fn(async () => 23);
  const cache = publicCopyCache(read);
  expect(await Promise.all([cache.get(), cache.get()])).toEqual([23, 23]);
  expect(await cache.get()).toBe(23);
  expect(read).toHaveBeenCalledTimes(1);
  cache.invalidate();
  await cache.get();
  expect(read).toHaveBeenCalledTimes(2);
});

test("late response from before a CMS edit cannot repopulate the cache", async () => {
  let finish!: (data: string) => void;
  const slow = new Promise<string>(r => { finish = r; });
  const load = vi.fn(async () => "new").mockReturnValueOnce(slow);
  const cache = publicCopyCache(load);
  const request = cache.get();
  cache.invalidate();
  expect(await cache.get()).toBe("new");
  finish("old");
  expect(await request).toBe("old");
  expect(await cache.get()).toBe("new");
});

test("an expired entry cannot hide a failure or block the next read", async () => {
  const read = vi.fn(async () => "ok").mockResolvedValueOnce("expired").mockRejectedValueOnce(new Error("syntax"));
  const cache = publicCopyCache(read, 0);
  expect(await cache.get()).toBe("expired");
  await expect(cache.get()).rejects.toThrow("syntax");
  expect(read).toHaveBeenCalledTimes(2);
  expect(await cache.get()).toBe("ok");
});

test.each(["Query read timeout","Connection terminated due to connection timeout","timeout exceeded when trying to connect"])("retry exactly once on %s", async message => {
  const timeout = new Error("DrizzleQueryError", { cause: new Error(message) });
  const read = vi.fn(async () => "ok").mockRejectedValueOnce(timeout);
  expect(await retryPublicRead(read)).toBe("ok");
  read.mockRejectedValue(timeout);
  await expect(retryPublicRead(read)).rejects.toBe(timeout);
  expect(read).toHaveBeenCalledTimes(4);
});
