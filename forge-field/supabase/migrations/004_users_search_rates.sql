-- ============================================================
-- FORGE FIELD — Lacunes comblées
-- Migration: 004_users_search_rates.sql
-- ============================================================
-- 1. users ↔ auth.users (users.id == auth.users.id, requis par les policies RLS)
-- 2. Création automatique de la ligne users à l'inscription (tenant_id fixé côté admin, pas par l'utilisateur)
-- 3. catalog.search_text : recherche tolérante au jargon (nom + codes + famille + alias, sans accents)
-- 4. tenants.taux_horaire_defaut : base de chiffrage de la main d'œuvre dans les devis
-- 5. Policies RLS manquantes (users, quote_lines)

CREATE EXTENSION IF NOT EXISTS "unaccent";

-- ─── 1 + 2. Lien avec l'authentification ─────────────────────
ALTER TABLE users
    ADD CONSTRAINT users_id_auth_fk FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE users
    ADD CONSTRAINT users_role_chk CHECK (role IN ('employe','chef_chantier','comptable','admin'));

-- À la création d'un compte via l'API admin avec app_metadata = {"tenant_id": "...", "role": "..."},
-- la ligne métier est créée. app_metadata n'est modifiable que côté serveur : un utilisateur ne peut
-- ni choisir son tenant ni s'attribuer un rôle. Sans tenant_id valide, aucune ligne n'est créée
-- (et authenticate() refusera le JWT).
CREATE OR REPLACE FUNCTION handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_tenant UUID;
    v_role   TEXT;
BEGIN
    BEGIN
        v_tenant := NULLIF(NEW.raw_app_meta_data ->> 'tenant_id', '')::UUID;
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN NEW;
    END;

    IF v_tenant IS NULL OR NOT EXISTS (SELECT 1 FROM tenants WHERE id = v_tenant) THEN
        RETURN NEW;
    END IF;

    v_role := CASE
        WHEN NEW.raw_app_meta_data ->> 'role' IN ('employe','chef_chantier','comptable','admin')
            THEN NEW.raw_app_meta_data ->> 'role'
        ELSE 'employe'
    END;

    INSERT INTO users (id, tenant_id, email, role)
    VALUES (NEW.id, v_tenant, NEW.email, v_role)
    ON CONFLICT (id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION handle_new_auth_user();

-- ─── 3. Recherche catalogue ──────────────────────────────────
ALTER TABLE catalog ADD COLUMN IF NOT EXISTS search_text TEXT;

CREATE OR REPLACE FUNCTION fn_catalog_search_text()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    NEW.search_text := lower(unaccent(concat_ws(' ',
        NEW.nom, NEW.code_interne, NEW.code_fournisseur, NEW.famille,
        array_to_string(NEW.nom_aliases, ' '))));
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_catalog_search_text ON catalog;
CREATE TRIGGER trg_catalog_search_text
    BEFORE INSERT OR UPDATE OF nom, code_interne, code_fournisseur, famille, nom_aliases ON catalog
    FOR EACH ROW EXECUTE FUNCTION fn_catalog_search_text();

-- Rattrapage des lignes existantes (déclenche le trigger)
UPDATE catalog SET nom = nom;

CREATE INDEX IF NOT EXISTS idx_catalog_search_trgm ON catalog USING gin (search_text gin_trgm_ops);

-- ─── 4. Taux horaire ─────────────────────────────────────────
-- Coût horaire de base ; la marge du devis s'applique ensuite comme sur les matériaux.
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS taux_horaire_defaut DECIMAL(8,2) DEFAULT 45.00;

-- ─── 5. Policies RLS manquantes ──────────────────────────────
CREATE POLICY tenant_read_users ON users
    FOR SELECT USING (tenant_id = auth_tenant_id());

CREATE POLICY tenant_read_own ON tenants
    FOR SELECT USING (id = auth_tenant_id());

CREATE POLICY tenant_isolation ON quote_lines
    USING (EXISTS (
        SELECT 1 FROM quotes q
        WHERE q.id = quote_lines.quote_id AND q.tenant_id = auth_tenant_id()
    ));
