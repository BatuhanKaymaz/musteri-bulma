-- Her aramada butun iller taranir (gunde bir basarili tarama; hata veren il yeniden denenir).
-- Inceleme ve analiz sirasi illere dagitilir.
CREATE TABLE city_scans (
    city         text PRIMARY KEY,
    attempted_at timestamptz,
    succeeded_at timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON city_scans TO app_user;

CREATE OR REPLACE FUNCTION ctx_discovery() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_day_start timestamptz := date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul';
    v_cities text[];
    v_due jsonb := '[]'::jsonb;
BEGIN
    IF setting('automation_paused') <> 'false' THEN RETURN jsonb_build_object('cities', v_due); END IF;
    SELECT array_agg(btrim(u.c) ORDER BY u.n) INTO v_cities
    FROM unnest(string_to_array(setting('discovery_cities'), ',')) WITH ORDINALITY u(c, n) WHERE btrim(u.c) <> '';
    IF v_cities IS NULL THEN
        PERFORM log_error('WF-01', 'ctx_discovery', 'DISCOVERY_CITIES bos');
        RETURN jsonb_build_object('cities', v_due);
    END IF;
    -- Son 90 dakikada denenen il atlanir: suren (uzun) taramayla cakismasin.
    SELECT coalesce(jsonb_agg(u.c ORDER BY u.n), v_due) INTO v_due
    FROM unnest(v_cities) WITH ORDINALITY u(c, n)
    LEFT JOIN city_scans s ON s.city = u.c
    WHERE coalesce(s.succeeded_at < v_day_start, true)
      AND coalesce(s.attempted_at < now() - interval '90 minutes', true);
    INSERT INTO city_scans(city, attempted_at)
    SELECT DISTINCT value, now() FROM jsonb_array_elements_text(v_due)
    ON CONFLICT (city) DO UPDATE SET attempted_at = now();
    RETURN jsonb_build_object('cities', v_due, 'overpass_url', setting('overpass_url'));
END $$;

CREATE FUNCTION save_discovery(p jsonb) RETURNS int LANGUAGE plpgsql AS $$
DECLARE
    v_item jsonb;
    v_added int := 0;
    v_failed text[] := '{}';
    v_error text;
BEGIN
    FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p -> 'results', '[]'::jsonb)) LOOP
        IF coalesce(v_item ->> 'error', '') <> '' THEN
            v_failed := v_failed || (v_item ->> 'city');
            v_error := v_item ->> 'error';
        ELSE
            v_added := v_added + import_companies(v_item -> 'companies', setting_int('discovery_per_city_limit', 3));
            UPDATE city_scans SET succeeded_at = now() WHERE city = v_item ->> 'city';
        END IF;
    END LOOP;
    IF cardinality(v_failed) > 0 THEN
        PERFORM log_error('WF-01', 'Keşif', cardinality(v_failed) || ' il sorgulanamadi (sonra yeniden denenecek): '
            || left(array_to_string(v_failed, ', '), 400) || '. Son hata: ' || left(v_error, 200));
    END IF;
    RETURN v_added;
END $$;

-- Her ilden sirayla: o ilde islenmis firma sayisi + il icindeki sira.
CREATE OR REPLACE FUNCTION ctx_enrichment(p_batch int DEFAULT 10) RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object('companies', coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'website', x.website)), '[]'::jsonb))
    FROM (SELECT c.id, c.website FROM companies c
          WHERE c.enrichment_status = 'pending' AND c.excluded_at IS NULL AND setting('automation_paused') = 'false'
          ORDER BY (SELECT count(*) FROM companies d WHERE d.city_key = c.city_key AND d.enrichment_status <> 'pending')
                   + row_number() OVER (PARTITION BY c.city_key ORDER BY c.id), c.id
          LIMIT p_batch) x
$$;

CREATE OR REPLACE FUNCTION ctx_analysis(p_batch int DEFAULT 5) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_error text := ai_config_error();
    v_companies jsonb;
    v_left int;
BEGIN
    IF setting('automation_paused') <> 'false' THEN RETURN jsonb_build_object('companies', '[]'::jsonb); END IF;
    IF v_error IS NOT NULL THEN
        PERFORM log_error('WF-04', 'ctx_analysis', v_error);
        RETURN jsonb_build_object('companies', '[]'::jsonb);
    END IF;
    -- Basarisiz cagrilar da ucretlidir, onlar da sayilir.
    SELECT setting_int('analysis_daily_limit', 10) - count(*) INTO v_left FROM ai_usage
    WHERE workflow = 'WF-04'
      AND created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul';
    SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) INTO v_companies FROM (
        SELECT c.id, c.company_name, c.city, c.sector, c.website, c.site_text, c.evidence_urls
        FROM companies c
        WHERE c.enrichment_status = 'enriched' AND c.excluded_at IS NULL AND c.analysis_failures < 2
          AND NOT EXISTS (SELECT 1 FROM lead_analysis a WHERE a.company_id = c.id)
        ORDER BY (SELECT count(*) FROM companies d JOIN lead_analysis l ON l.company_id = d.id WHERE d.city_key = c.city_key)
                 + row_number() OVER (PARTITION BY c.city_key ORDER BY c.id), c.id
        LIMIT greatest(least(p_batch, v_left), 0)) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config());
END $$;
