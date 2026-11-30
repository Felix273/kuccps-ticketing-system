-- Officer feedback on suggested solutions
CREATE TABLE "TicketSuggestionFeedback" (
    "id" TEXT NOT NULL,
    "ticketId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "helpful" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TicketSuggestionFeedback_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TicketSuggestionFeedback_ticketId_userId_sourceType_sourceI_key" ON "TicketSuggestionFeedback"("ticketId", "userId", "sourceType", "sourceId");
CREATE INDEX "TicketSuggestionFeedback_sourceType_sourceId_idx" ON "TicketSuggestionFeedback"("sourceType", "sourceId");

ALTER TABLE "TicketSuggestionFeedback" ADD CONSTRAINT "TicketSuggestionFeedback_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES "Ticket"("id") ON DELETE CASCADE ON UPDATE CASCADE;
