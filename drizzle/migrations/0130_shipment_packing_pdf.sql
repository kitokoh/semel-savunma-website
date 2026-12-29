-- Private, immutable parcel manifest. No change to existing orders or shipments.
CREATE TABLE "commercial_packing_lists" (
  "shipment_id" uuid PRIMARY KEY REFERENCES "commercial_shipments"("id") ON DELETE RESTRICT,
  "number" text NOT NULL UNIQUE,
  "recipient" text NOT NULL,
  "locale" text NOT NULL,
  "pdf_base64" text NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "commercial_offers" ADD COLUMN "request_customer_mark" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE "commercial_offers" ADD COLUMN "accepted_pdf_base64" text;
