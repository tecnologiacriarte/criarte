ALTER TABLE "Child" ADD COLUMN "ageUnit" TEXT NOT NULL DEFAULT 'anos'
  CHECK ("ageUnit" IN ('anos', 'meses'));
