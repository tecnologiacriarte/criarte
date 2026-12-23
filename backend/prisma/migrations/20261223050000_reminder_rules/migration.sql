ALTER TABLE "Reminder" ADD COLUMN "parentId" TEXT;
ALTER TABLE "Reminder" ADD CONSTRAINT "Reminder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Reminder"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "Reminder_parentId_idx" ON "Reminder"("parentId");
