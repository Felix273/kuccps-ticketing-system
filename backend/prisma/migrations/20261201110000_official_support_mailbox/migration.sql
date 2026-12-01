-- The official support mailbox is support@kuccps.ac.ke (replaces itsupport@kuccps.ac.ke).
ALTER TABLE "SystemSettings" ALTER COLUMN "supportEmail" SET DEFAULT 'support@kuccps.ac.ke';
UPDATE "SystemSettings" SET "supportEmail" = 'support@kuccps.ac.ke' WHERE lower("supportEmail") = 'itsupport@kuccps.ac.ke';
UPDATE "SystemSettings" SET "noreplyEmail" = 'support@kuccps.ac.ke' WHERE lower("noreplyEmail") = 'itsupport@kuccps.ac.ke';
UPDATE "SystemSettings" SET "smtpUser" = 'support@kuccps.ac.ke' WHERE lower("smtpUser") = 'itsupport@kuccps.ac.ke';
UPDATE "SystemSettings" SET "imapUser" = 'support@kuccps.ac.ke' WHERE lower("imapUser") = 'itsupport@kuccps.ac.ke';
