-- Stock terrain destiné à l'application Flutter Semel. Lots, numéros de série
-- et emplacements restent facultatifs à chaque opération. Aucune quantité
-- existante n'est modifiée par cette migration.
CREATE TABLE "inventory_access" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "role" text DEFAULT 'operator' NOT NULL,
  "granted_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "inventory_access_user_uq" ON "inventory_access" ("user_id");
CREATE INDEX "inventory_access_role_idx" ON "inventory_access" ("role");

CREATE TABLE "inventory_settings" (
  "id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
  "lots_enabled" boolean DEFAULT true NOT NULL,
  "serials_enabled" boolean DEFAULT true NOT NULL,
  "locations_enabled" boolean DEFAULT true NOT NULL,
  "enabled_code_types" text[] DEFAULT ARRAY['qrCode']::text[] NOT NULL,
  "updated_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE "inventory_locations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "code" text NOT NULL,
  "name" text NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "inventory_locations_code_uq" ON "inventory_locations" ("code");
CREATE INDEX "inventory_locations_active_idx" ON "inventory_locations" ("active");

CREATE TABLE "inventory_balances" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "stock_key" text NOT NULL,
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
  "lot_code" text,
  "serial_code" text,
  "location_id" uuid REFERENCES "inventory_locations"("id") ON DELETE SET NULL,
  "quantity" integer NOT NULL CHECK ("quantity" > 0),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "inventory_balances_stock_key_uq" ON "inventory_balances" ("stock_key");
CREATE UNIQUE INDEX "inventory_balances_serial_uq" ON "inventory_balances" ("serial_code") WHERE "serial_code" IS NOT NULL;
CREATE INDEX "inventory_balances_product_idx" ON "inventory_balances" ("product_id");
CREATE INDEX "inventory_balances_location_idx" ON "inventory_balances" ("location_id");

CREATE TABLE "inventory_movements" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "client_operation_id" uuid NOT NULL,
  "product_id" uuid NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
  "action" text NOT NULL,
  "quantity" integer NOT NULL CHECK ("quantity" > 0),
  "lot_code" text,
  "lot_codes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
  "serial_codes" text[] DEFAULT ARRAY[]::text[] NOT NULL,
  "from_location_id" uuid REFERENCES "inventory_locations"("id") ON DELETE SET NULL,
  "to_location_id" uuid REFERENCES "inventory_locations"("id") ON DELETE SET NULL,
  "reference" text,
  "note" text,
  "actor_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX "inventory_movements_operation_uq" ON "inventory_movements" ("client_operation_id");
CREATE INDEX "inventory_movements_created_idx" ON "inventory_movements" ("created_at");
CREATE INDEX "inventory_movements_product_idx" ON "inventory_movements" ("product_id");

-- Une opération est appliquée et journalisée dans le même appel SQL : un scan
-- renvoyé par le téléphone après reconnexion ne peut donc pas doubler le stock.
CREATE OR REPLACE FUNCTION apply_inventory_operation(p_payload jsonb, p_actor_id uuid)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  v_operation_id uuid := (p_payload->>'operationId')::uuid;
  v_product_id uuid := (p_payload->>'productId')::uuid;
  v_action text := p_payload->>'action';
  v_quantity integer := (p_payload->>'quantity')::integer;
  v_lot text := NULLIF(btrim(p_payload->>'lotCode'), '');
  v_serials text[] := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_payload->'serialCodes', '[]'::jsonb)));
  v_from uuid := NULLIF(p_payload->>'fromLocationId', '')::uuid;
  v_to uuid := NULLIF(p_payload->>'toLocationId', '')::uuid;
  v_reference text := NULLIF(btrim(p_payload->>'reference'), '');
  v_note text := NULLIF(btrim(p_payload->>'note'), '');
  v_movement_id uuid;
  v_row record;
  v_remaining integer;
  v_take integer;
  v_rows integer;
  v_key text;
  v_serial text;
  v_lots text[] := ARRAY[]::text[];
BEGIN
  IF v_quantity IS NULL OR v_quantity < 1 THEN RETURN jsonb_build_object('error', 'QUANTITY_INVALID'); END IF;
  IF v_action NOT IN ('opening', 'receipt', 'production', 'transfer', 'issue', 'adjustment_add', 'adjustment_remove', 'return') THEN
    RETURN jsonb_build_object('error', 'ACTION_INVALID');
  END IF;
  IF cardinality(v_serials) > 0 AND cardinality(v_serials) <> v_quantity THEN
    RETURN jsonb_build_object('error', 'SERIAL_COUNT_MISMATCH');
  END IF;
  IF cardinality(v_serials) <> cardinality(ARRAY(SELECT DISTINCT x FROM unnest(v_serials) x)) THEN
    RETURN jsonb_build_object('error', 'SERIAL_DUPLICATE_IN_REQUEST');
  END IF;
  IF EXISTS (SELECT 1 FROM unnest(v_serials) s WHERE btrim(s) = '') THEN RETURN jsonb_build_object('error', 'SERIAL_EMPTY'); END IF;

  BEGIN
    INSERT INTO inventory_movements (
      client_operation_id, product_id, action, quantity, lot_code, lot_codes,
      serial_codes, from_location_id, to_location_id, reference, note, actor_id
    ) VALUES (
      v_operation_id, v_product_id, v_action, v_quantity, v_lot,
      CASE WHEN v_lot IS NULL THEN ARRAY[]::text[] ELSE ARRAY[v_lot] END,
      v_serials, v_from, v_to, v_reference, v_note, p_actor_id
    ) ON CONFLICT (client_operation_id) DO NOTHING
    RETURNING id INTO v_movement_id;

    IF v_movement_id IS NULL THEN
      SELECT id INTO v_movement_id FROM inventory_movements WHERE client_operation_id = v_operation_id;
      RETURN jsonb_build_object('movementId', v_movement_id, 'duplicate', true);
    END IF;

    IF v_action IN ('opening', 'receipt', 'production', 'adjustment_add', 'return') THEN
      IF cardinality(v_serials) > 0 THEN
        FOREACH v_serial IN ARRAY v_serials LOOP
          INSERT INTO inventory_balances (stock_key, product_id, lot_code, serial_code, location_id, quantity)
          VALUES (v_product_id::text || '|' || COALESCE(v_lot, '') || '|' || v_serial || '|' || COALESCE(v_to::text, ''),
                  v_product_id, v_lot, v_serial, v_to, 1);
        END LOOP;
      ELSE
        v_key := v_product_id::text || '|' || COALESCE(v_lot, '') || '||' || COALESCE(v_to::text, '');
        INSERT INTO inventory_balances (stock_key, product_id, lot_code, serial_code, location_id, quantity)
        VALUES (v_key, v_product_id, v_lot, NULL, v_to, v_quantity)
        ON CONFLICT (stock_key) DO UPDATE
          SET quantity = inventory_balances.quantity + EXCLUDED.quantity, updated_at = now();
      END IF;
      IF v_lot IS NOT NULL THEN v_lots := ARRAY[v_lot]; END IF;

    ELSIF v_action = 'transfer' AND cardinality(v_serials) > 0 THEN
      UPDATE inventory_balances b
         SET location_id = v_to,
             stock_key = b.product_id::text || '|' || COALESCE(b.lot_code, '') || '|' || b.serial_code || '|' || COALESCE(v_to::text, ''),
             updated_at = now()
       WHERE b.product_id = v_product_id AND b.serial_code = ANY(v_serials)
         AND (v_lot IS NULL OR b.lot_code = v_lot)
         AND (v_from IS NULL OR b.location_id = v_from);
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows <> cardinality(v_serials) THEN RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SERIAL_NOT_FOUND'; END IF;
      IF v_lot IS NOT NULL THEN v_lots := ARRAY[v_lot]; END IF;

    ELSIF v_action = 'transfer' THEN
      v_remaining := v_quantity;
      FOR v_row IN
        SELECT b.* FROM inventory_balances b
         WHERE b.product_id = v_product_id AND b.serial_code IS NULL AND b.quantity > 0
           AND (v_lot IS NULL OR b.lot_code = v_lot) AND (v_from IS NULL OR b.location_id = v_from)
         ORDER BY b.created_at, b.id FOR UPDATE
      LOOP
        EXIT WHEN v_remaining = 0;
        v_take := LEAST(v_remaining, v_row.quantity);
        IF v_take = v_row.quantity THEN DELETE FROM inventory_balances WHERE id = v_row.id;
        ELSE UPDATE inventory_balances SET quantity = quantity - v_take, updated_at = now() WHERE id = v_row.id; END IF;
        v_key := v_product_id::text || '|' || COALESCE(v_row.lot_code, '') || '||' || COALESCE(v_to::text, '');
        INSERT INTO inventory_balances (stock_key, product_id, lot_code, serial_code, location_id, quantity)
        VALUES (v_key, v_product_id, v_row.lot_code, NULL, v_to, v_take)
        ON CONFLICT (stock_key) DO UPDATE SET quantity = inventory_balances.quantity + EXCLUDED.quantity, updated_at = now();
        IF v_row.lot_code IS NOT NULL AND NOT (v_row.lot_code = ANY(v_lots)) THEN v_lots := array_append(v_lots, v_row.lot_code); END IF;
        v_remaining := v_remaining - v_take;
      END LOOP;
      IF v_remaining > 0 THEN RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'STOCK_INSUFFICIENT'; END IF;

    ELSIF v_action IN ('issue', 'adjustment_remove') AND cardinality(v_serials) > 0 THEN
      DELETE FROM inventory_balances b
       WHERE b.product_id = v_product_id AND b.serial_code = ANY(v_serials)
         AND (v_lot IS NULL OR b.lot_code = v_lot) AND (v_from IS NULL OR b.location_id = v_from);
      GET DIAGNOSTICS v_rows = ROW_COUNT;
      IF v_rows <> cardinality(v_serials) THEN RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'SERIAL_NOT_FOUND'; END IF;
      IF v_lot IS NOT NULL THEN v_lots := ARRAY[v_lot]; END IF;

    ELSE
      v_remaining := v_quantity;
      FOR v_row IN
        SELECT b.* FROM inventory_balances b
         WHERE b.product_id = v_product_id AND b.serial_code IS NULL AND b.quantity > 0
           AND (v_lot IS NULL OR b.lot_code = v_lot) AND (v_from IS NULL OR b.location_id = v_from)
         ORDER BY b.created_at, b.id FOR UPDATE
      LOOP
        EXIT WHEN v_remaining = 0;
        v_take := LEAST(v_remaining, v_row.quantity);
        IF v_take = v_row.quantity THEN DELETE FROM inventory_balances WHERE id = v_row.id;
        ELSE UPDATE inventory_balances SET quantity = quantity - v_take, updated_at = now() WHERE id = v_row.id; END IF;
        IF v_row.lot_code IS NOT NULL AND NOT (v_row.lot_code = ANY(v_lots)) THEN v_lots := array_append(v_lots, v_row.lot_code); END IF;
        v_remaining := v_remaining - v_take;
      END LOOP;
      IF v_remaining > 0 THEN RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'STOCK_INSUFFICIENT'; END IF;
    END IF;

    UPDATE inventory_movements SET lot_codes = v_lots WHERE id = v_movement_id;
    RETURN jsonb_build_object('movementId', v_movement_id, 'duplicate', false);
  EXCEPTION
    WHEN SQLSTATE 'P0001' THEN RETURN jsonb_build_object('error', SQLERRM);
    WHEN unique_violation THEN RETURN jsonb_build_object('error', 'SERIAL_ALREADY_EXISTS');
    WHEN foreign_key_violation THEN RETURN jsonb_build_object('error', 'REFERENCE_NOT_FOUND');
  END;
END;
$$;
