ALTER TABLE "User"
  ADD COLUMN "invitationPending" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "invitationHash" TEXT,
  ADD COLUMN "invitationExpiresAt" TIMESTAMP(3),
  ADD COLUMN "invitationSentAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "User_invitationHash_key" ON "User"("invitationHash");

ALTER TABLE "Message"
  ADD COLUMN "authorId" TEXT,
  ADD COLUMN "authorName" TEXT,
  ADD CONSTRAINT "Message_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
