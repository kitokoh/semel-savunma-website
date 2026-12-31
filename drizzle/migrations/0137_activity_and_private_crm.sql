-- Optional named storefront activity is separate from the security log.
CREATE TABLE public_activity_grants (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  grant_id uuid NOT NULL UNIQUE,
  saved_at timestamptz NOT NULL
);
--> statement-breakpoint
CREATE TABLE public_activity_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public_activity_grants(user_id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('product_view','search','request_open')),
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind = 'product_view' OR product_id IS NULL)
);
--> statement-breakpoint
CREATE INDEX public_activity_owner_idx ON public_activity_events(user_id,created_at DESC,id DESC);
--> statement-breakpoint
CREATE INDEX public_activity_recent_idx ON public_activity_events(created_at DESC,id DESC);
--> statement-breakpoint
-- The campaign rows and their consent/suppression state remain independent.
CREATE TABLE prospect_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_key text NOT NULL UNIQUE CHECK (email_key = lower(btrim(email_key)) AND email_key <> ''),
  owner_id uuid NOT NULL REFERENCES users(id),
  colleague_id uuid REFERENCES users(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new','reviewed','follow_up','closed')),
  revision integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (owner_id IS DISTINCT FROM colleague_id)
);
--> statement-breakpoint
CREATE INDEX prospect_cases_owner_idx ON prospect_cases(owner_id);
--> statement-breakpoint
CREATE INDEX prospect_cases_colleague_idx ON prospect_cases(colleague_id);
