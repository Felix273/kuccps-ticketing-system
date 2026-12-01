-- Email intake ignores mail that was already in the mailbox before the system started reading it.
ALTER TABLE "SystemSettings"
  ADD COLUMN IF NOT EXISTS "emailIntakeStartedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "emailIntakeMailbox" TEXT;
