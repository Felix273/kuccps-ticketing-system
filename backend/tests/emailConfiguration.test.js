const test = require('node:test');
const assert = require('node:assert/strict');
const { getSmtpConfiguration } = require('../src/services/emailService');

test('environment SMTP settings are used when database SMTP credentials are empty', () => {
  const smtp = getSmtpConfiguration(
    { smtpHost: 'smtp.gmail.com', smtpPort: 587, smtpSecure: false },
    {
      SMTP_HOST: 'mail.example.org',
      SMTP_PORT: '465',
      SMTP_USER: 'support@example.org',
      SMTP_PASSWORD: 'secret',
      SMTP_SECURE: 'true'
    }
  );

  assert.deepEqual(smtp, {
    host: 'mail.example.org',
    port: 465,
    secure: true,
    user: 'support@example.org',
    password: 'secret',
    credentialsSource: 'environment'
  });
});

test('complete environment credentials take precedence over saved database credentials', () => {
  const smtp = getSmtpConfiguration(
    {
      smtpHost: 'smtp.database.example.org',
      smtpPort: 2525,
      smtpSecure: true,
      smtpUser: 'database@example.org',
      smtpPassword: 'database-secret'
    },
    {
      SMTP_HOST: 'smtp.environment.example.org',
      SMTP_USER: 'environment@example.org',
      SMTP_PASSWORD: 'environment-secret'
    }
  );

  assert.deepEqual(smtp, {
    host: 'smtp.environment.example.org',
    port: 2525,
    secure: true,
    user: 'environment@example.org',
    password: 'environment-secret',
    credentialsSource: 'environment'
  });
});

test('legacy EMAIL_USER and EMAIL_PASSWORD remain supported', () => {
  const smtp = getSmtpConfiguration(
    { smtpHost: 'smtp.gmail.com', smtpPort: 587 },
    { EMAIL_USER: 'legacy@example.org', EMAIL_PASSWORD: 'legacy-secret' }
  );

  assert.equal(smtp.host, 'smtp.gmail.com');
  assert.equal(smtp.user, 'legacy@example.org');
  assert.equal(smtp.password, 'legacy-secret');
  assert.equal(smtp.credentialsSource, 'environment');
});

test('database credentials are used when no complete environment pair is configured', () => {
  const smtp = getSmtpConfiguration(
    {
      smtpHost: 'smtp.database.example.org',
      smtpPort: 2525,
      smtpSecure: true,
      smtpUser: 'database@example.org',
      smtpPassword: 'database-secret'
    },
    { EMAIL_USER: 'partial-environment@example.org' }
  );

  assert.equal(smtp.user, 'database@example.org');
  assert.equal(smtp.password, 'database-secret');
  assert.equal(smtp.credentialsSource, 'database');
});
