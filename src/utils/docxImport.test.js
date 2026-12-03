// Tests for the checks that run BEFORE a .docx is converted (no browser needed).
// Run with:  npm run test:docximport
//
// The conversion itself (Mammoth, pictures, HTML clean-up) needs a browser, so it is
// checked by opening a real .docx in the app. See the Phase 1 handoff notes.

import test from 'node:test';
import assert from 'node:assert/strict';
import { convertDocx, DOCX_MAX_BYTES, DocxImportError } from './docxImport.js';

const zipBytes = () => new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4]);
const oleBytes = () => new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const fileOf = (bytes, name = 'a.docx') => new File([bytes], name);

async function rejects(promise, pattern) {
  await assert.rejects(promise, (err) => {
    assert.ok(err instanceof DocxImportError, 'should be a DocxImportError');
    assert.match(err.message, pattern);
    return true;
  });
}

test('an empty file is refused', async () => {
  await rejects(convertDocx(fileOf(new Uint8Array([]))), /empty/i);
});

test('a file over the size limit is refused before it is read', async () => {
  const big = { size: DOCX_MAX_BYTES + 1, arrayBuffer: async () => assert.fail('must not read') };
  await rejects(convertDocx(big), /larger than/i);
});

test('a file that is not a zip is refused', async () => {
  await rejects(convertDocx(fileOf(new TextEncoder().encode('just some text'))), /not a valid \.docx/i);
});

test('an old .doc / password-protected file gets a helpful message', async () => {
  await rejects(convertDocx(fileOf(oleBytes())), /old \.doc|password/i);
});

test('a missing Mammoth library gives a friendly message', async () => {
  // No `mammoth` option and the package is not installed in this test run
  // (or it is, but cannot load without a browser): either way the person sees our text.
  try {
    await convertDocx(fileOf(zipBytes()));
    assert.fail('should not succeed with fake zip bytes');
  } catch (err) {
    assert.ok(err instanceof DocxImportError, `unexpected error: ${err && err.message}`);
  }
});

test('a Mammoth failure is reported as a damaged document', async () => {
  const mammoth = {
    images: { imgElement: (fn) => fn },
    convertToHtml: async () => {
      throw new Error('boom');
    },
  };
  await rejects(convertDocx(fileOf(zipBytes()), { mammoth }), /damaged|could not read/i);
});

test('Mammoth is given the file bytes and our picture converter', async () => {
  let seen;
  const mammoth = {
    images: { imgElement: (fn) => fn },
    convertToHtml: async (input, opts) => {
      seen = { input, opts };
      throw new Error('stop here');
    },
  };
  await assert.rejects(convertDocx(fileOf(zipBytes()), { mammoth }));
  assert.ok(seen.input.arrayBuffer instanceof ArrayBuffer);
  assert.equal(typeof seen.opts.convertImage, 'function');
  assert.deepEqual(seen.opts.styleMap, ['u => u']);
});
