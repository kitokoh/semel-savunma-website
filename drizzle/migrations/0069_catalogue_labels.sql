-- Immutable layout snapshots. The source product can change independently.
CREATE TABLE catalogue_labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES products(id) ON DELETE SET NULL,
  code text NOT NULL,
  nsn text NOT NULL,
  title text NOT NULL,
  template text NOT NULL CHECK (template IN ('semel','compact','technical')),
  created_by uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX catalogue_labels_by_product ON catalogue_labels(product_id,created_at DESC);
