import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import { runInNewContext } from 'node:vm';

const workflow = readFileSync(new URL('../.github/workflows/mailbox-vds-diagnostic.yml', import.meta.url), 'utf8');
const source = workflow.match(/function notices\(\) \{[\s\S]*?(?=function relay\()/)[0];
const empty = '{"generation":1,"info":0,"contact":0}';
for (const [label, body, status, expected] of [
  ['empty inbox', empty, 200, 'ok'],
  ['unread', '{"generation":2,"contact":1,"info":3}', 200, 'ok'],
  ['missing field', '{"info":0,"contact":0}', 200, 'invalid_counters'],
  ['negative', empty.replace('"info":0','"info":-1'), 200, 'invalid_counters'],
  ['wrong type', empty.replace('"info":0','"info":"0"'), 200, 'invalid_counters'],
  ['bad json', 'private fixture', 200, 'invalid_json'],
  ['oversize', 'x'.repeat(4097), 200, 'oversize'],
  ['unsupported', '', 404, 'not_found'],
  ['internal error', '', 500, 'http_error'],
  ['bridge exception', '', 502, 'bridge_error_502'],
  ['no response', null, 0, 'timeout']
]) {
  test('mailbox diagnostic / ' + label, async () => {
    let destroyed = false;
    const http = { request(options, callback) {
      assert.equal(options.socketPath, '/bridge/mail.sock');
      assert.equal(options.method, 'POST');
      return Object.assign(new EventEmitter(), {
        destroy() { destroyed = true; },
        end(payload) {
          assert.deepEqual(JSON.parse(payload), { action: 'inboxNotices' });
          assert.equal(options.headers['Content-Length'], Buffer.byteLength(payload));
          if (body !== null) callback(Object.assign(Readable.from([body]), {statusCode:status}));
        }
      });
    }};
    const result = await runInNewContext(source + '\nnotices()', {
      Buffer, http, setTimeout: fn => setTimeout(fn, 100), clearTimeout
    });
    assert.equal(result, expected);
    assert.ok(destroyed);
  });
}

const health = workflow.match(/function bridge\(\) \{[\s\S]*?(?=function notices\()/)[0];
for (const [statusCode, expected] of [[204,'ok'], [501,'head_unsupported'], [503,'not_ready'], [404,'unexpected_http_404']]) {
  test('private health endpoint / ' + statusCode, async () => {
    const http = { request(options, respond) {
      assert.equal(options.method, 'HEAD');
      assert.equal(options.path, '/health');
      assert.equal(options.socketPath, '/bridge/mail.sock');
      return Object.assign(new EventEmitter(), {
        setTimeout() {},
        end() { respond({statusCode, resume() {}}); }
      });
    }};
    assert.equal(await runInNewContext(health + '\nbridge()', {http}), expected);
  });
}
