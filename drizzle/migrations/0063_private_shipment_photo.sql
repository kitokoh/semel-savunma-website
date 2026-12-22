-- Existing documents continue to use their original storage key.
ALTER TABLE order_documents ADD COLUMN private_jpeg bytea
  CHECK (private_jpeg IS NULL OR (
    storage_key IS NULL AND content_type = 'image/jpeg'
    AND octet_length(private_jpeg) BETWEEN 1 AND 8388608
  ));
