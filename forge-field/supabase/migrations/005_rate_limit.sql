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
