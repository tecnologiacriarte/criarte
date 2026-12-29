CREATE TABLE "ContactKindChange" (
  "id" TEXT PRIMARY KEY,
  "contactId" TEXT NOT NULL REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "fromKind" "ContactKind" NOT NULL,
  "toKind" "ContactKind" NOT NULL,
  "authorId" TEXT NOT NULL,
  "authorName" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("fromKind" <> "toKind")
);
CREATE INDEX "ContactKindChange_contactId_createdAt_idx"
  ON "ContactKindChange" ("contactId", "createdAt");
