-- ============================================================
-- FORGE FIELD — Installation complète (migrations 001→005 + données de démonstration)
-- Fichier GÉNÉRÉ par `npm run build-sql` : ne pas modifier à la main.
-- À coller en une fois dans Supabase → SQL Editor → Run, sur une base NEUVE.
-- ============================================================

-- >>>>>>>>>> 001_core_schema.sql
-- ============================================================
-- FORGE FIELD — Core Schema v1
-- Migration: 001_core_schema.sql
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- fuzzy text search
-- CREATE EXTENSION IF NOT EXISTS "vector";  -- pgvector for embeddings (enable in Supabase dashboard)

-- ─── TENANTS (Multi-tenant isolation) ───────────────────────
CREATE TABLE tenants (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom                     VARCHAR(255) NOT NULL,
    siret                   VARCHAR(14),
    tva_intracommunautaire  VARCHAR(20),
    adresse                 TEXT,
    telephone               VARCHAR(20),
    email_contact           VARCHAR(255),
    logo_url                TEXT,
    taux_marge_defaut       DECIMAL(5,2) DEFAULT 20.00,
    plan                    VARCHAR(50) DEFAULT 'starter',  -- starter, pro, business
    created_at              TIMESTAMPTZ DEFAULT NOW()
);

-- ─── USERS ──────────────────────────────────────────────────
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id   UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    email       VARCHAR(255) UNIQUE NOT NULL,
    nom         VARCHAR(100),
    prenom      VARCHAR(100),
    role        VARCHAR(50) DEFAULT 'employe',
    -- employe | chef_chantier | comptable | admin
    avatar_url  TEXT,
    actif       BOOLEAN DEFAULT TRUE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CHANTIERS ──────────────────────────────────────────────
CREATE TABLE chantiers (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    nom                 VARCHAR(255) NOT NULL,
    status              VARCHAR(50) DEFAULT 'actif',
    -- actif | en_pause | cloture | archive
    client_nom          VARCHAR(255),
    client_email        VARCHAR(255),
    client_telephone    VARCHAR(20),
    localisation        VARCHAR(255),
    adresse_complete    TEXT,
    latitude            DECIMAL(10, 8),
    longitude           DECIMAL(11, 8),
    budget_previsionnel DECIMAL(12,2),
    date_debut          DATE,
    date_fin_prevue     DATE,
    date_cloture        DATE,
    description         TEXT,
    chef_chantier_id    UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ─── CATALOGUE MATÉRIAUX ─────────────────────────────────────
CREATE TABLE catalog (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code_interne     VARCHAR(100),
    code_fournisseur VARCHAR(100),
    nom              VARCHAR(255) NOT NULL,
    nom_aliases      TEXT[],  -- ["IPN", "profilé en I", "HEA"] for fuzzy match
    description      TEXT,
    unite            VARCHAR(20) DEFAULT 'pcs',
    -- pcs | m | m2 | m3 | kg | L | rouleau | barre | boite
    quantite_depot   INT DEFAULT 0,
    seuil_alerte     INT DEFAULT 5,
    prix_achat_ht    DECIMAL(10,2),
    prix_vente_ht    DECIMAL(10,2),
    famille          VARCHAR(100),
    -- tuyauterie | metallerie | fixation | electrique | soudure | peinture | epi | autre
    fournisseur_nom  VARCHAR(255),
    qr_code_value    VARCHAR(255),
    -- embedding     vector(1536),  -- Uncomment after enabling pgvector
    created_at       TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, code_interne)
);

CREATE INDEX idx_catalog_nom_trgm ON catalog USING gin (nom gin_trgm_ops);
CREATE INDEX idx_catalog_aliases ON catalog USING gin (nom_aliases);

-- ─── MOUVEMENTS DE STOCK ─────────────────────────────────────
CREATE TABLE stock_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    catalog_id      UUID NOT NULL REFERENCES catalog(id),
    chantier_id     UUID REFERENCES chantiers(id),
    user_id         UUID REFERENCES users(id),
    action          VARCHAR(10) NOT NULL CHECK (action IN ('IN', 'OUT')),
    quantite        INT NOT NULL CHECK (quantite > 0),
    quantite_avant  INT,
    quantite_apres  INT,
    notes           TEXT,
    source          VARCHAR(50) DEFAULT 'manual',
    -- manual | voice | ocr | auto | correction
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stock_movements_chantier ON stock_movements(chantier_id);
CREATE INDEX idx_stock_movements_catalog ON stock_movements(catalog_id);
CREATE INDEX idx_stock_movements_tenant_date ON stock_movements(tenant_id, created_at DESC);

-- ─── DÉPENSES / TICKETS ──────────────────────────────────────
CREATE TABLE expenses (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    chantier_id     UUID REFERENCES chantiers(id),
    user_id         UUID REFERENCES users(id),
    montant_ttc     DECIMAL(10,2) NOT NULL,
    montant_ht      DECIMAL(10,2),
    taux_tva        DECIMAL(5,2) DEFAULT 20.00,
    category        VARCHAR(50) NOT NULL
        CHECK (category IN ('carburant','materiau','repas','peage','autre')),
    fournisseur     VARCHAR(255) NOT NULL,
    date_depense    DATE DEFAULT CURRENT_DATE,
    statut          VARCHAR(50) DEFAULT 'en_attente'
        CHECK (statut IN ('en_attente','valide','refuse','paye')),
    ticket_image_url TEXT,
    notes           TEXT,
    source          VARCHAR(50) DEFAULT 'manual',
    validated_by    UUID REFERENCES users(id),
    validated_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_expenses_chantier ON expenses(chantier_id);
CREATE INDEX idx_expenses_user ON expenses(user_id);
CREATE INDEX idx_expenses_tenant_date ON expenses(tenant_id, date_depense DESC);
CREATE INDEX idx_expenses_statut ON expenses(tenant_id, statut);

-- ─── DEVIS ──────────────────────────────────────────────────
CREATE TABLE quotes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    chantier_id         UUID REFERENCES chantiers(id),
    numero_devis        VARCHAR(50),
    client_nom          VARCHAR(255),
    client_email        VARCHAR(255),
    client_telephone    VARCHAR(20),
    statut              VARCHAR(50) DEFAULT 'brouillon'
        CHECK (statut IN ('brouillon','envoye','accepte','refuse','commande','archive')),
    total_ht            DECIMAL(12,2),
    total_tva           DECIMAL(12,2),
    total_ttc           DECIMAL(12,2),
    taux_marge          DECIMAL(5,2) DEFAULT 20.00,
    html_content        TEXT,
    raw_transcription   TEXT,
    pdf_url             TEXT,
    date_emission       DATE DEFAULT CURRENT_DATE,
    date_validite       DATE DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
    notes               TEXT,
    source              VARCHAR(50) DEFAULT 'manual',
    -- manual | voice | ai
    created_by          UUID REFERENCES users(id),
    created_at          TIMESTAMPTZ DEFAULT NOW(),
    updated_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_quotes_chantier ON quotes(chantier_id);
CREATE INDEX idx_quotes_tenant_statut ON quotes(tenant_id, statut);

-- ─── LIGNES DE DEVIS ─────────────────────────────────────────
CREATE TABLE quote_lines (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id         UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    catalog_id       UUID REFERENCES catalog(id),
    designation      VARCHAR(255) NOT NULL,
    description      TEXT,
    quantite         DECIMAL(10,2) NOT NULL,
    unite            VARCHAR(20) DEFAULT 'pcs',
    prix_unitaire_ht DECIMAL(10,2) NOT NULL,
    taux_tva         DECIMAL(5,2) DEFAULT 20.00,
    remise           DECIMAL(5,2) DEFAULT 0,
    total_ht         DECIMAL(12,2) GENERATED ALWAYS AS
                     (ROUND(quantite * prix_unitaire_ht * (1 - remise/100), 2)) STORED,
    ordre            INT DEFAULT 0
);

-- ─── POSTS SEO ───────────────────────────────────────────────
CREATE TABLE seo_posts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    chantier_id      UUID REFERENCES chantiers(id),
    titre            VARCHAR(255),
    markdown_content TEXT,
    html_content     TEXT,
    statut           VARCHAR(50) DEFAULT 'brouillon'
        CHECK (statut IN ('brouillon','publie','archive')),
    mots_cles        TEXT[],
    published_at     TIMESTAMPTZ,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- ─── SESSIONS AGENT (mémoire contexte court-terme) ───────────
CREATE TABLE agent_sessions (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id          UUID REFERENCES users(id),
    session_key      VARCHAR(255) UNIQUE NOT NULL,
    last_chantier_id UUID REFERENCES chantiers(id),
    context          JSONB DEFAULT '{}',
    -- { pendingDisambiguation?: {...}, recentEntities?: {...} }
    updated_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_agent_sessions_key ON agent_sessions(session_key);

-- ─── JOURNAL DES ACTIONS AGENT ───────────────────────────────
CREATE TABLE agent_actions_log (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        UUID REFERENCES tenants(id),
    user_id          UUID REFERENCES users(id),
    session_key      VARCHAR(255),
    user_message     TEXT,
    ai_response      TEXT,
    tools_called     JSONB DEFAULT '[]',
    actions_executed JSONB DEFAULT '[]',
    model_used       VARCHAR(100),
    duration_ms      INT,
    created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_agent_log_tenant ON agent_actions_log(tenant_id, created_at DESC);
CREATE INDEX idx_agent_log_session ON agent_actions_log(session_key);

-- ─── TRIGGERS updated_at ─────────────────────────────────────
CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

CREATE TRIGGER trg_chantiers_ua    BEFORE UPDATE ON chantiers       FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_quotes_ua       BEFORE UPDATE ON quotes          FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();
CREATE TRIGGER trg_sessions_ua     BEFORE UPDATE ON agent_sessions  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- >>>>>>>>>> 002_rls_policies.sql
-- ============================================================
-- FORGE FIELD — Row Level Security Policies
-- Migration: 002_rls_policies.sql
-- ============================================================
-- All tables are isolated by tenant_id.
-- The service role key bypasses RLS (used by the API server-side).
-- The anon/user key enforces RLS (used from the browser/mobile).

ALTER TABLE tenants           ENABLE ROW LEVEL SECURITY;
ALTER TABLE users             ENABLE ROW LEVEL SECURITY;
ALTER TABLE chantiers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE catalog           ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_movements   ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses          ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_lines       ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_posts         ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_sessions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_actions_log ENABLE ROW LEVEL SECURITY;

-- Helper: current user's tenant_id from JWT custom claim
CREATE OR REPLACE FUNCTION auth_tenant_id() RETURNS UUID
LANGUAGE sql STABLE AS $$
  SELECT (auth.jwt() -> 'app_metadata' ->> 'tenant_id')::UUID;
$$;

-- Chantiers: tenant isolation
CREATE POLICY tenant_isolation ON chantiers
  USING (tenant_id = auth_tenant_id());

-- Catalog: tenant isolation
CREATE POLICY tenant_isolation ON catalog
  USING (tenant_id = auth_tenant_id());

-- Stock movements: tenant isolation
CREATE POLICY tenant_isolation ON stock_movements
  USING (tenant_id = auth_tenant_id());

-- Expenses: employes see own, chefs see team, comptable sees all
CREATE POLICY expenses_employe ON expenses
  FOR SELECT USING (
    tenant_id = auth_tenant_id()
    AND (
      user_id = auth.uid()
      OR EXISTS (
        SELECT 1 FROM users u
        WHERE u.id = auth.uid()
          AND u.tenant_id = auth_tenant_id()
          AND u.role IN ('chef_chantier','comptable','admin')
      )
    )
  );

CREATE POLICY expenses_insert ON expenses
  FOR INSERT WITH CHECK (
    tenant_id = auth_tenant_id()
    AND user_id = auth.uid()
  );

-- Quotes: tenant isolation
CREATE POLICY tenant_isolation ON quotes
  USING (tenant_id = auth_tenant_id());

-- SEO posts: tenant isolation
CREATE POLICY tenant_isolation ON seo_posts
  USING (tenant_id = auth_tenant_id());

-- Agent sessions: user-scoped
CREATE POLICY user_sessions ON agent_sessions
  USING (
    tenant_id = auth_tenant_id()
    AND user_id = auth.uid()
  );

-- Agent log: tenant isolation
CREATE POLICY tenant_isolation ON agent_actions_log
  USING (tenant_id = auth_tenant_id());

-- >>>>>>>>>> 003_atomic_stock.sql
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

-- >>>>>>>>>> 004_users_search_rates.sql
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

-- >>>>>>>>>> 005_rate_limit.sql
-- ============================================================
-- FORGE FIELD — Limitation de débit
-- Migration: 005_rate_limit.sql
-- ============================================================
-- Compteurs à fenêtre fixe, stockés en base : fonctionne en serverless (instances multiples,
-- redémarrages) sans Redis. Le compteur est incrémenté atomiquement (INSERT … ON CONFLICT).
-- Les tentatives refusées sont comptées aussi (un client qui insiste ne gagne rien).

CREATE TABLE IF NOT EXISTS rate_limits (
    key          TEXT        NOT NULL,
    window_start TIMESTAMPTZ NOT NULL,
    count        INT         NOT NULL DEFAULT 0,
    PRIMARY KEY (key, window_start)
);

-- RLS activé SANS policy : aucun accès depuis le navigateur, seul le service_role (qui contourne le RLS).
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION purge_rate_limits() RETURNS INT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INT;
BEGIN
    DELETE FROM rate_limits WHERE window_start < now() - INTERVAL '2 days';
    GET DIAGNOSTICS n = ROW_COUNT;
    RETURN n;
END;
$$;

CREATE OR REPLACE FUNCTION check_rate_limit(p_key TEXT, p_limit INT, p_window_seconds INT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
    v_start TIMESTAMPTZ;
    v_reset TIMESTAMPTZ;
    v_count INT;
BEGIN
    IF p_key IS NULL OR length(p_key) = 0 OR length(p_key) > 200
       OR p_limit < 1 OR p_window_seconds < 1 THEN
        RAISE EXCEPTION 'INVALID_RATE_LIMIT';
    END IF;

    v_start := to_timestamp(floor(extract(epoch FROM clock_timestamp()) / p_window_seconds) * p_window_seconds);
    v_reset := v_start + make_interval(secs => p_window_seconds);

    INSERT INTO rate_limits AS r (key, window_start, count)
    VALUES (p_key, v_start, 1)
    ON CONFLICT (key, window_start) DO UPDATE SET count = r.count + 1
    RETURNING r.count INTO v_count;

    -- Ménage opportuniste (~1 appel sur 100) : pas besoin de cron.
    IF random() < 0.01 THEN
        PERFORM purge_rate_limits();
    END IF;

    RETURN jsonb_build_object(
        'allowed',     v_count <= p_limit,
        'remaining',   GREATEST(p_limit - v_count, 0),
        'retry_after', GREATEST(CEIL(EXTRACT(EPOCH FROM (v_reset - clock_timestamp())))::INT, 1)
    );
END;
$$;

REVOKE ALL ON FUNCTION check_rate_limit(TEXT, INT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION purge_rate_limits() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION check_rate_limit(TEXT, INT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION purge_rate_limits() TO service_role;

-- >>>>>>>>>> seed.sql
-- ============================================================
-- FORGE FIELD — Données de démonstration
-- À exécuter après les migrations (supabase db reset les applique automatiquement).
-- Données fictives : société, chantiers et catalogue métallerie / tuyauterie / BTP.
-- ============================================================

INSERT INTO tenants (id, nom, taux_marge_defaut, taux_horaire_defaut, plan)
VALUES ('00000000-0000-4000-8000-000000000001', 'Atelier Démo Métallerie', 20.00, 45.00, 'pro')
ON CONFLICT (id) DO NOTHING;

INSERT INTO chantiers (id, tenant_id, nom, status, client_nom, localisation, description, date_debut)
VALUES
 ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000001',
  'Martin — Garde-corps', 'actif', 'M. Martin', 'Lyon (69)',
  'Fabrication et pose de garde-corps acier laqué sur terrasse.', CURRENT_DATE - 14),
 ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000001',
  'Legrand — Tuyauterie inox', 'actif', 'Société Legrand', 'Villeurbanne (69)',
  'Réseau de tuyauterie inox 316L DN50 pour local technique.', CURRENT_DATE - 5)
ON CONFLICT (id) DO NOTHING;

INSERT INTO catalog
  (id, tenant_id, code_interne, nom, nom_aliases, unite, quantite_depot, seuil_alerte, prix_achat_ht, famille, fournisseur_nom)
VALUES
 ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001', 'PRO-IPN120',
  'Profilé IPN 120 (barre 6 m)', ARRAY['ipn','ipn 120','profilé en i','profile en i','poutrelle'],
  'barre', 12, 3, 78.50, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000001', 'PRO-HEA120',
  'Profilé HEA 120 (barre 6 m)', ARRAY['hea','hea 120','profilé en h','profile en h'],
  'barre', 8, 2, 112.00, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000001', 'TUB-ACI-50',
  'Tube acier rond Ø50 mm (barre 6 m)', ARRAY['tube de 50','tube 50','tube rond 50'],
  'barre', 20, 5, 41.30, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-000000000001', 'TUB-INX-DN50',
  'Tube inox 316L DN50', ARRAY['tube inox','tube inox 50','inox dn50'],
  'm', 60, 12, 38.90, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-000000000001', 'COU-INX-DN50',
  'Coude inox 316L DN50 à souder', ARRAY['coude inox','coude dn50','coude 50'],
  'pcs', 25, 6, 14.20, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-000000000001', 'VAN-DN50',
  'Vanne à boisseau sphérique DN50', ARRAY['vanne','vanne dn50','vanne 50','robinet'],
  'pcs', 7, 3, 64.00, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-000000000001', 'BOU-M12-60',
  'Boulon M12 x 60 classe 8.8 (boîte de 50)', ARRAY['boulon de 12','boulon 12','boulon m12'],
  'boite', 10, 3, 21.50, 'fixation', 'Quincaillerie Pro'),
 ('00000000-0000-4000-8000-0000000000a8', '00000000-0000-4000-8000-000000000001', 'BOU-M16-120',
  'Boulon M16 x 120 classe 8.8 (boîte de 25)', ARRAY['boulon de 16','boulon 16','boulon m16'],
  'boite', 6, 2, 29.90, 'fixation', 'Quincaillerie Pro'),
 ('00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-000000000001', 'PLA-200-10',
  'Platine acier 200 x 200 x 10 mm', ARRAY['platine','platine 200'],
  'pcs', 30, 8, 9.80, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000001', 'SOU-RUT-25',
  'Électrodes rutile Ø2,5 mm (boîte)', ARRAY['baguettes','electrodes','baguettes de soudure'],
  'boite', 14, 4, 12.60, 'soudure', 'Soudage Services'),
 ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000001', 'DIS-TRO-125',
  'Disque à tronçonner Ø125 mm inox/acier', ARRAY['disque','disque a tronconner','disque 125'],
  'pcs', 40, 10, 1.45, 'consommable', 'Soudage Services'),
 ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-000000000001', 'PEI-ANT-5L',
  'Peinture antirouille 5 L', ARRAY['antirouille','peinture antirouille','minium'],
  'pcs', 9, 3, 47.00, 'peinture', 'Peintures Pro'),
 ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-000000000001', 'CAB-3G25',
  'Câble U1000 R2V 3G2,5 (rouleau 100 m)', ARRAY['cable','cable 3g2,5','rouleau de cable'],
  'rouleau', 5, 2, 96.00, 'electrique', 'Elec Distribution')
ON CONFLICT (id) DO NOTHING;
