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

CREATE UNIQUE INDEX "Contact_normalized_phone_key" ON "Contact" (contact_phone_key(phone));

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
