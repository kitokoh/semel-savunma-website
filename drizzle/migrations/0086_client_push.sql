CREATE TABLE "push_subscriptions" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE CASCADE,
  "enabled" boolean NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "push_dispatches" (
  "id" uuid PRIMARY KEY,
  "author" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "recipient" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "status" text NOT NULL DEFAULT 'pending',
  "accepted" integer NOT NULL DEFAULT 0,
  "failed" integer NOT NULL DEFAULT 0,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "push_dispatches_created_idx" ON "push_dispatches" ("created_at");
