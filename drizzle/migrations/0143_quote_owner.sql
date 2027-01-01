-- Do not infer ownership from an address supplied by a visitor.
ALTER TABLE "quote_requests" ADD COLUMN "owner_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;
