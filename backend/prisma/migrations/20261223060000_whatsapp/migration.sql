CREATE TABLE "WhatsAppConnection" ("id" TEXT PRIMARY KEY DEFAULT 'default', "phone" TEXT NOT NULL);
ALTER TABLE "Contact" ADD COLUMN "whatsappLid" TEXT;
CREATE UNIQUE INDEX "Contact_whatsappLid_key" ON "Contact"("whatsappLid");
