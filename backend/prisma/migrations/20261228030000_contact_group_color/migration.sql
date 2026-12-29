ALTER TABLE "ContactGroup"
  ADD COLUMN "color" TEXT NOT NULL DEFAULT '#2563eb',
  ADD CONSTRAINT "ContactGroup_color_hex" CHECK ("color" ~ '^#[0-9a-fA-F]{6}$');
