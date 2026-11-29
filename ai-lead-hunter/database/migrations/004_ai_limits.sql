-- AI harcamasini sinirlar: gunluk analiz limiti (taslaklarin limiti zaten vardi).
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
        ORDER BY c.enriched_at, c.id LIMIT greatest(least(p_batch, v_left), 0)) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config());
END $$;
