import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {
  contactInput,
  createRecentDuplicateFilter,
  createSubmissionFingerprint,
  escapeHtml,
  isResendDeliverySuccessful,
} from '../server.js';

test('contact input normalizes valid submissions', () => {
  const parsed = contactInput.parse({
    name: '  Kinshuk Saxena  ',
    email: 'KINSHUK@EXAMPLE.COM',
    subject: '  New project  ',
    message: '  I would like to discuss a portfolio project.  ',
  });

  assert.equal(parsed.name, 'Kinshuk Saxena');
  assert.equal(parsed.email, 'kinshuk@example.com');
  assert.equal(parsed.subject, 'New project');
});

test('contact input rejects short and unexpected content', () => {
  const parsed = contactInput.safeParse({
    name: 'K',
    email: 'not-an-email',
    message: 'short',
    admin: true,
  });

  assert.equal(parsed.success, false);
});

test('email template values are escaped', () => {
  assert.equal(
    escapeHtml('<script>alert("x")</script>'),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
  );
});

test('submission fingerprints are stable and content-sensitive', () => {
  const base = { email: 'person@example.com', subject: 'Hello', message: 'A sufficiently long message.' };
  assert.equal(createSubmissionFingerprint(base), createSubmissionFingerprint({ ...base }));
  assert.notEqual(createSubmissionFingerprint(base), createSubmissionFingerprint({ ...base, message: `${base.message}!` }));
});

test('duplicate date operator remains trusted when filters are sanitized', () => {
  const duplicateSince = new Date('2026-11-29T09:24:50.500Z');
  const filter = createRecentDuplicateFilter({
    email: 'person@example.com',
    subject: 'Infrastructure review',
    message: 'A sufficiently long message.',
  }, duplicateSince);

  mongoose.sanitizeFilter(filter);

  assert.equal(filter.createdAt.$gte, duplicateSince);
  assert.equal('$eq' in filter.createdAt, false);
});

test('Resend delivery requires a returned message id and no error', () => {
  assert.equal(isResendDeliverySuccessful({ data: { id: 'email-id' }, error: null }), true);
  assert.equal(isResendDeliverySuccessful({ data: null, error: { message: 'denied' } }), false);
  assert.equal(isResendDeliverySuccessful(undefined), false);
});
