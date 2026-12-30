import { test } from 'node:test';
import assert from 'node:assert/strict';
import { probeAudio } from './audio-availability.ts';

function responseStub(options: { ok: boolean }) {
  let cancelled = false;
  const response = {
    ok: options.ok,
    body: {
      cancel() {
        cancelled = true;
        return Promise.resolve();
      },
    },
  } as unknown as Response;
  return { response, wasCancelled: () => cancelled };
}

test('audio probe uses GET with a tiny range and cancels the body', async () => {
  const stub = responseStub({ ok: true });
  let receivedUrl = '';
  let receivedInit: RequestInit | undefined;

  const available = await probeAudio('/audio/17-3.mp3', (url, init) => {
    receivedUrl = url;
    receivedInit = init;
    return Promise.resolve(stub.response);
  });

  assert.equal(available, true);
  assert.equal(receivedUrl, '/audio/17-3.mp3');
  assert.equal(receivedInit?.method, 'GET');
  assert.notEqual(receivedInit?.method, 'HEAD');
  assert.deepEqual(receivedInit?.headers, { Range: 'bytes=0-0' });
  assert.equal(stub.wasCancelled(), true);
});

test('audio probe reports unavailable for a non-ok response', async () => {
  const stub = responseStub({ ok: false });

  const available = await probeAudio('/audio/missing.mp3', () =>
    Promise.resolve(stub.response),
  );

  assert.equal(available, false);
  assert.equal(stub.wasCancelled(), true);
});

test('audio probe reports unavailable when the request rejects', async () => {
  const available = await probeAudio('/audio/17-3.mp3', () =>
    Promise.reject(new TypeError('Failed to fetch')),
  );

  assert.equal(available, false);
});
