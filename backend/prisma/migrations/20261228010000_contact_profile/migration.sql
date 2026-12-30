BEGIN;
ALTER TABLE "Contact" ADD COLUMN email TEXT, ADD COLUMN notes TEXT;

-- Preserve a grafia exibida e compare o número com DDI, sem máscara.
-- O WhatsApp também usa identificadores anteriores ao nono dígito no Brasil.
CREATE FUNCTION contact_phone_key(raw_phone text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  WITH digits AS (
    SELECT regexp_replace(raw_phone, '[^0-9]', '', 'g') AS n
  ), international AS (
    SELECT CASE
      WHEN trim(raw_phone) NOT LIKE '+%' AND length(n) IN (10, 11)
        THEN '55' || n
      ELSE n
    END AS n FROM digits
  )
  SELECT CASE WHEN n ~ '^55[0-9]{2}[6-9][0-9]{7}$'
    THEN left(n, 4) || '9' || substr(n, 5)
    ELSE nullif(n, '')
  END FROM international
$$;

-- Preserve os vínculos dos cadastros anteriores que compartilham uma chave.
ALTER TABLE "Contact" ADD COLUMN "legacyPhoneConflict" boolean NOT NULL DEFAULT false;
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY contact_phone_key(phone) ORDER BY id) AS position
  FROM "Contact" WHERE contact_phone_key(phone) IS NOT NULL
)
UPDATE "Contact" SET "legacyPhoneConflict" = true
FROM ranked WHERE "Contact".id = ranked.id AND ranked.position > 1;
CREATE UNIQUE INDEX "Contact_normalized_phone_key" ON "Contact" (contact_phone_key(phone))
  WHERE NOT "legacyPhoneConflict";
CREATE INDEX "Contact_legacy_phone_key" ON "Contact" (contact_phone_key(phone))
  WHERE "legacyPhoneConflict";

-- Mesmo se o primeiro cadastro sair, o segundo ainda reserva o telefone.
CREATE FUNCTION guard_contact_phone() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND contact_phone_key(OLD.phone) IS NOT DISTINCT FROM contact_phone_key(NEW.phone) THEN
    NEW."legacyPhoneConflict" := OLD."legacyPhoneConflict";
    RETURN NEW;
  END IF;
  NEW."legacyPhoneConflict" := false;
  IF EXISTS (SELECT 1 FROM "Contact" WHERE "legacyPhoneConflict"
    AND contact_phone_key(phone) = contact_phone_key(NEW.phone)) THEN
    RAISE unique_violation USING MESSAGE = 'Telefone já cadastrado', CONSTRAINT = 'Contact_normalized_phone_key';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER guard_contact_phone BEFORE INSERT OR UPDATE OF phone, "legacyPhoneConflict" ON "Contact"
FOR EACH ROW EXECUTE FUNCTION guard_contact_phone();

-- Um número substituído não deve continuar enviando ao identificador anterior.
CREATE FUNCTION clear_changed_contact_lid() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.phone IS NOT NULL AND contact_phone_key(OLD.phone) IS DISTINCT FROM contact_phone_key(NEW.phone) THEN
    NEW."whatsappLid" := NULL;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER contact_phone_changed BEFORE UPDATE OF phone ON "Contact"
FOR EACH ROW EXECUTE FUNCTION clear_changed_contact_lid();
COMMIT;
