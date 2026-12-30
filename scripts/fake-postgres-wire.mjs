// Minimal PostgreSQL v3 wire-protocol server for disposable, in-memory tests.
//
// A test that wants to exercise the real drizzle/pg SQL path needs something to
// talk to even when no PostgreSQL server is available (this repository's CI and
// some developer machines have none). This server is NOT a database — it never
// touches a disk, never opens a network port (it listens on a Windows named
// pipe or a local file socket), and answers only the statement shapes the
// caller registers.
//
// Any statement it does not recognise is refused with an ErrorResponse, so a
// query that drifts from the registered shape fails loudly instead of silently
// returning an empty result.
//
// Protocol reference: https://www.postgresql.org/docs/current/protocol-message-formats.html

import net from "node:net";
import { randomBytes } from "node:crypto";

const PROTOCOL_3_0 = 196608;

// ---------------------------------------------------------------- encoding

function int32(n) {
  const b = Buffer.alloc(4);
  b.writeInt32BE(n, 0);
  return b;
}
function int16(n) {
  const b = Buffer.alloc(2);
  b.writeInt16BE(n, 0);
  return b;
}
function cstring(s) {
  return Buffer.concat([Buffer.from(String(s), "utf8"), Buffer.from([0])]);
}
function message(type, payload) {
  return Buffer.concat([Buffer.from(type, "ascii"), int32(payload.length + 4), payload]);
}

const msg = {
  authOk: () => message("R", int32(0)),
  parameterStatus: (name, value) => message("S", Buffer.concat([cstring(name), cstring(value)])),
  backendKey: () => message("K", Buffer.concat([int32(1), int32(1)])),
  readyForQuery: (status = "I") => message("Z", Buffer.from(status, "ascii")),
  rowDescription: (fields) =>
    message(
      "T",
      Buffer.concat([
        int16(fields.length),
        ...fields.map((f) =>
          Buffer.concat([
            cstring(f.name),
            int32(f.tableId ?? 0),
            int16(f.columnId ?? 0),
            int32(f.typeOid ?? 25), // 25 = text
            int16(f.typeSize ?? -1),
            int32(f.typeModifier ?? -1),
            int16(f.format ?? 0), // 0 = text
          ]),
        ),
      ]),
    ),
  dataRow: (values) =>
    message(
      "D",
      Buffer.concat([
        int16(values.length),
        ...values.map((v) => (v === null || v === undefined ? int32(-1) : Buffer.concat([int32(Buffer.byteLength(String(v))), Buffer.from(String(v), "utf8")]))),
      ]),
    ),
  commandComplete: (tag) => message("C", cstring(tag)),
  emptyQuery: () => message("I", Buffer.alloc(0)),
  errorResponse: (code, text) =>
    message("E", Buffer.concat([Buffer.from("S"), cstring("ERROR"), Buffer.from("V"), cstring("ERROR"), Buffer.from("C"), cstring(code), Buffer.from("M"), cstring(text), Buffer.from([0])])),
  parseComplete: () => message("1", Buffer.alloc(0)),
  bindComplete: () => message("2", Buffer.alloc(0)),
  closeComplete: () => message("3", Buffer.alloc(0)),
  noData: () => message("n", Buffer.alloc(0)),
  paramDescription: (oids) => message("t", Buffer.concat([int16(oids.length), ...oids.map((o) => int32(o))])),
};

// ---------------------------------------------------------------- reading

function readCString(buf, offset) {
  const end = buf.indexOf(0, offset);
  if (end === -1) throw new Error("unterminated cstring");
  return { value: buf.subarray(offset, end).toString("utf8"), next: end + 1 };
}

// ---------------------------------------------------------------- server

/**
 * Start a disposable protocol server.
 *
 * @param {object} options
 * @param {string} options.path  Named pipe (`\\.\pipe\name`) or unix socket path.
 * @param {(sql: string, params: unknown[]) => ({rows?: object[], tag?: string} | {error: {code: string, message: string}})[]} options.handle
 *        Receives one SQL statement with its bound parameters and returns one
 *        result per statement (drizzle/pg may send several separated by `;`).
 * @returns {Promise<{close: () => Promise<void>, statements: string[]}>}
 */
export async function startFakePostgres({ path, handle }) {
  const statements = [];
  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    let started = false;
    let statementsInFlight = [];
    const portals = new Map();

    const send = (buf) => {
      if (!socket.destroyed) socket.write(buf);
    };

    // Column names a statement would return, without recording it as executed.
    // The driver describes a statement before binding its parameters, so the
    // handler is probed with nulls; a handler that needs real values answers
    // with a `columns` list instead, which is honoured here.
    const fieldsFor = (sql, params) => {
      if (!sql) return [];
      try {
        const probe = handle(sql, params ?? []);
        const first = (probe ?? [])[0];
        if (first?.columns?.length) return first.columns;
        const row = (probe ?? []).map((r) => r?.rows?.[0]).find(Boolean);
        return row ? Object.keys(row) : [];
      } catch {
        return [];
      }
    };

    const onStartup = (body) => {
      const code = body.readInt32BE(0);
      if (code === 80877103) {
        // SSLRequest: this server never negotiates TLS.
        send(Buffer.from("N", "ascii"));
        return false;
      }
      if (code !== PROTOCOL_3_0) {
        send(msg.errorResponse("08P01", `unsupported protocol ${code}`));
        socket.end();
        return true;
      }
      send(msg.authOk());
      send(msg.parameterStatus("server_version", "17.0"));
      send(msg.parameterStatus("server_encoding", "UTF8"));
      send(msg.parameterStatus("client_encoding", "UTF8"));
      send(msg.parameterStatus("DateStyle", "ISO, MDY"));
      send(msg.parameterStatus("TimeZone", "UTC"));
      send(msg.parameterStatus("integer_datetimes", "on"));
      send(msg.backendKey());
      send(msg.readyForQuery("I"));
      started = true;
      return true;
    };

    const run = (sql, params) => {
      statements.push(sql);
      let results;
      try {
        results = handle(sql, params);
      } catch (error) {
        send(msg.errorResponse("XX000", `handler threw: ${error.message}`));
        send(msg.readyForQuery("I"));
        return;
      }
      for (const result of results ?? []) {
        if (result.error) {
          send(msg.errorResponse(result.error.code, result.error.message));
          continue;
        }
        const rows = result.rows ?? [];
        if (rows.length) {
          const columns = Object.keys(rows[0]);
          send(msg.rowDescription(columns.map((name) => ({ name }))));
          for (const row of rows) send(msg.dataRow(columns.map((c) => row[c])));
        } else if (result.columns?.length) {
          send(msg.rowDescription(result.columns.map((name) => ({ name }))));
        }
        send(msg.commandComplete(result.tag ?? "SELECT 0"));
      }
      send(msg.readyForQuery("I"));
    };

    const onMessage = (type, body) => {
      switch (type) {
        case "Q": {
          const { value } = readCString(body, 0);
          const parts = value.split(";").map((s) => s.trim()).filter(Boolean);
          if (!parts.length) {
            send(msg.emptyQuery());
            send(msg.readyForQuery("I"));
            return;
          }
          run(value, []);
          return;
        }
        case "P": {
          const name = readCString(body, 0);
          const query = readCString(body, name.next);
          statementsInFlight.push({ name: name.value, sql: query.value, params: [] });
          send(msg.parseComplete());
          return;
        }
        case "B-": return;
        case "B": {
          // Bind: portal, statement, format codes, params, result formats.
          let off = 0;
          const portal = readCString(body, off);
          off = portal.next;
          const statement = readCString(body, off);
          off = statement.next;
          const formatCount = body.readInt16BE(off);
          off += 2 + formatCount * 2;
          const paramCount = body.readInt16BE(off);
          off += 2;
          const params = [];
          for (let i = 0; i < paramCount; i++) {
            const len = body.readInt32BE(off);
            off += 4;
            if (len === -1) {
              params.push(null);
              continue;
            }
            params.push(body.subarray(off, off + len).toString("utf8"));
            off += len;
          }
          const pending = statementsInFlight.find((s) => s.name === statement.value) ?? statementsInFlight.at(-1);
          if (pending) pending.params = params;
          if (pending) portals.set(portal.value, pending);
          send(msg.bindComplete());
          return;
        }
        case "D": {
          // Describe: 'S' statement or 'P' portal. The statement is described
          // BEFORE its parameters are bound (the driver sends Describe(S) with
          // Parse, then Bind, then Execute), so the columns are obtained by
          // probing the handler with null parameters. A probe that returns
          // rows tells us the column names the driver must be told about.
          const kind = String.fromCharCode(body[0]);
          const name = readCString(body, 1);
          const pending = kind === "P"
            ? (portals.get(name.value) ?? statementsInFlight.at(-1))
            : statementsInFlight.find((s) => s.name === name.value);
          const fields = pending ? fieldsFor(pending.sql, pending.params) : [];
          if (fields.length) send(msg.rowDescription(fields.map((f) => ({ name: f }))));
          else if (kind === "S") send(msg.paramDescription([]));
          send(msg.noData());
          return;
        }
        case "E": {
          // Execute: run the bound statement with its parameters.
          const portal = readCString(body, 0);
          const pending = portals.get(portal.value) ?? statementsInFlight.at(-1);
          const sql = pending?.sql ?? "";
          const params = pending?.params ?? [];
          if (!sql) {
            send(msg.emptyQuery());
            return;
          }
          const results = (() => {
            try {
              return handle(sql, params);
            } catch (error) {
              return [{ error: { code: "XX000", message: `handler threw: ${error.message}` } }];
            }
          })();
          statements.push(sql);
          for (const result of results ?? []) {
            if (result.error) {
              send(msg.errorResponse(result.error.code, result.error.message));
              continue;
            }
            const rows = result.rows ?? [];
            if (rows.length) {
              const columns = Object.keys(rows[0]);
              for (const row of rows) send(msg.dataRow(columns.map((c) => row[c])));
            }
            send(msg.commandComplete(result.tag ?? "SELECT 0"));
          }
          return;
        }
        case "S": {
          send(msg.readyForQuery("I"));
          return;
        }
        case "C": {
          const kind = String.fromCharCode(body[0]);
          const name = readCString(body, 1);
          if (kind === "S") statementsInFlight = statementsInFlight.filter((s) => s.name !== name.value);
          send(msg.closeComplete());
          return;
        }
        case "H": {
          send(msg.readyForQuery("I"));
          return;
        }
        case "X": {
          socket.end();
          return;
        }
        default:
          send(msg.errorResponse("08P01", `unsupported message ${type}`));
      }
    };

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        if (!started) {
          if (buffer.length < 4) return;
          const length = buffer.readInt32BE(0);
          if (buffer.length < length) return;
          const body = buffer.subarray(4, length);
          buffer = buffer.subarray(length);
          if (onStartup(body)) continue;
          if (socket.destroyed) return;
          continue;
        }
        if (buffer.length < 5) return;
        const type = String.fromCharCode(buffer[0]);
        const length = buffer.readInt32BE(1);
        if (buffer.length < 1 + length) return;
        const body = buffer.subarray(5, 1 + length);
        buffer = buffer.subarray(1 + length);
        onMessage(type, body);
      }
    });
    socket.on("error", () => socket.destroy());
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(path, () => resolve());
  });

  return {
    statements,
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        // Named pipes keep the handle until every client disconnects.
        setImmediate(() => resolve());
      }),
  };
}

/** A random, unique named pipe path (Windows) or socket path (POSIX). */
export function fakePostgresPath() {
  const name = "semel-fake-pg-" + randomBytes(8).toString("hex");
  return process.platform === "win32" ? `\\\\.\\pipe\\${name}` : `/tmp/${name}.sock`;
}

/**
 * Build a `postgres://` connection string that points at a named pipe / socket.
 * `pg` reads `host` from the query string, so the URI keeps the usual shape
 * while the real endpoint is the local pipe the test just created.
 */
export function fakePostgresUrl(path, database = "semel_docs_test") {
  return `postgres://postgres@localhost:5432/${database}?host=${encodeURIComponent(path)}`;
}
