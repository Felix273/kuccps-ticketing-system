-- Shared mailbox(es) that receive every new-ticket alert
ALTER TABLE "SystemSettings" ADD COLUMN IF NOT EXISTS "newTicketAlertEmails" TEXT;
