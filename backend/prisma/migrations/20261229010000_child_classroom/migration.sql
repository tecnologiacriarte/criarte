ALTER TABLE "Child"
  ADD COLUMN "age" INTEGER CHECK ("age" BETWEEN 0 AND 120),
  ADD COLUMN "shift" TEXT CHECK ("shift" IN ('Manhã', 'Tarde', 'Integral')),
  ADD COLUMN "classroomId" TEXT REFERENCES "Classroom"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "Child_birth_or_age" CHECK ("birthDate" IS NULL OR "age" IS NULL);
CREATE INDEX "Child_classroomId_idx" ON "Child"("classroomId");

-- Só vincular quando o texto identifica uma única turma.
WITH rooms AS (
  SELECT lower(trim(name)) AS label, min(id) AS id
  FROM "Classroom" GROUP BY lower(trim(name)) HAVING count(*) = 1
)
UPDATE "Child" c SET "classroomId" = r.id,
  "interest" = r.name, "shift" = r.shift
FROM rooms JOIN "Classroom" r ON r.id = rooms.id
WHERE lower(trim(c.interest)) = rooms.label;
