-- ============================================================
-- FORGE FIELD — Mouvement de stock atomique
-- Migration: 003_atomic_stock.sql
-- ============================================================
-- Tout le lot (N matériaux) est appliqué dans UNE transaction, avec verrou de ligne.
-- Plus de lecture-puis-écriture côté Node : pas de perte de mise à jour en concurrence.

CREATE OR REPLACE FUNCTION apply_stock_movement(
    p_tenant   UUID,
    p_chantier UUID,
    p_user     UUID,
    p_action   TEXT,
    p_items    JSONB,          -- [{"material_id": "...", "qty": 3}, ...]
    p_notes    TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    it       JSONB;
    v_id     UUID;
    v_qty    INT;
    v_nom    TEXT;
    v_before INT;
    v_after  INT;
    v_seuil  INT;
    v_out    JSONB := '[]'::JSONB;
BEGIN
    IF p_action NOT IN ('IN', 'OUT') THEN
        RAISE EXCEPTION 'INVALID_ACTION';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM chantiers WHERE id = p_chantier AND tenant_id = p_tenant) THEN
        RAISE EXCEPTION 'CHANTIER_NOT_FOUND';
    END IF;

    FOR it IN SELECT * FROM jsonb_array_elements(p_items) LOOP
        v_id  := (it ->> 'material_id')::UUID;
        v_qty := (it ->> 'qty')::INT;

        SELECT nom, quantite_depot, seuil_alerte
          INTO v_nom, v_before, v_seuil
          FROM catalog
         WHERE id = v_id AND tenant_id = p_tenant
           FOR UPDATE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'MATERIAL_NOT_FOUND:%', v_id;
        END IF;

        IF p_action = 'OUT' THEN
            IF v_before < v_qty THEN
                RAISE EXCEPTION 'INSUFFICIENT_STOCK:%:%:%', v_nom, v_before, v_qty;
            END IF;
            v_after := v_before - v_qty;
        ELSE
            v_after := v_before + v_qty;
        END IF;

        UPDATE catalog SET quantite_depot = v_after WHERE id = v_id;

        INSERT INTO stock_movements
            (tenant_id, catalog_id, chantier_id, user_id, action,
             quantite, quantite_avant, quantite_apres, notes, source)
        VALUES
            (p_tenant, v_id, p_chantier, p_user, p_action,
             v_qty, v_before, v_after, p_notes, 'voice');

        v_out := v_out || jsonb_build_object(
            'material_id', v_id,
            'nom', v_nom,
            'qty', v_qty,
            'stock_apres', v_after,
            'alerte_stock', v_after <= v_seuil
        );
    END LOOP;

    RETURN v_out;
END;
$$;

-- Appelable uniquement par le service role (API serveur), jamais depuis le navigateur.
REVOKE ALL ON FUNCTION apply_stock_movement(UUID, UUID, UUID, TEXT, JSONB, TEXT)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION apply_stock_movement(UUID, UUID, UUID, TEXT, JSONB, TEXT)
    TO service_role;
