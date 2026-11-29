-- Workflow'larin cagirdigi fonksiyonlar. Workflow'lar ince kalsin diye kurallar buradadir.

-- Ayni hata 24 saat icinde bir kez yazilir.
CREATE FUNCTION log_error(p_workflow text, p_node text, p_message text, p_execution text DEFAULT NULL)
RETURNS void LANGUAGE sql AS $$
    INSERT INTO workflow_errors(workflow_name, node_name, message, execution_id)
    SELECT p_workflow, p_node, left(p_message, 1000), p_execution
    WHERE NOT EXISTS (
        SELECT 1 FROM workflow_errors
        WHERE workflow_name = p_workflow AND message = left(p_message, 1000) AND created_at > now() - interval '24 hours')
$$;

CREATE FUNCTION ai_config_error() RETURNS text LANGUAGE sql STABLE AS $$
    SELECT CASE
        WHEN setting('ai_provider') NOT IN ('anthropic', 'openai_compatible') THEN 'AI_PROVIDER ayarlanmamis (anthropic veya openai_compatible)'
        WHEN setting('ai_model') IN ('', 'CHANGE_ME') THEN 'AI_MODEL ayarlanmamis'
        WHEN setting('ai_key_set') <> 'true' THEN 'AI_API_KEY ayarlanmamis'
        WHEN setting('ai_provider') = 'openai_compatible' AND setting('ai_base_url') = '' THEN 'AI_BASE_URL ayarlanmamis'
    END
$$;

CREATE FUNCTION ai_config() RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object('provider', setting('ai_provider'), 'model', setting('ai_model'), 'base_url', setting('ai_base_url'))
$$;

-- WF-01: sirada hangi il taranacak.
CREATE FUNCTION ctx_discovery() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_quota int := remaining_quota('discovery');
    v_cities text[];
    v_index int := setting_int('discovery_city_index', 0);
BEGIN
    SELECT array_agg(btrim(c)) INTO v_cities FROM unnest(string_to_array(setting('discovery_cities'), ',')) c WHERE btrim(c) <> '';
    IF v_quota <= 0 THEN RETURN jsonb_build_object('quota', 0); END IF;
    IF v_cities IS NULL THEN
        PERFORM log_error('WF-01', 'ctx_discovery', 'DISCOVERY_CITIES bos');
        RETURN jsonb_build_object('quota', 0);
    END IF;
    UPDATE app_settings SET value = ((v_index + 1) % 100000)::text WHERE key = 'discovery_city_index';
    RETURN jsonb_build_object('quota', v_quota, 'city', v_cities[1 + v_index % array_length(v_cities, 1)], 'overpass_url', setting('overpass_url'));
END $$;

-- WF-01 / WF-01b: en fazla p_limit yeni firma ekler, eklenen sayiyi dondurur.
CREATE FUNCTION import_companies(p jsonb, p_limit int) RETURNS int LANGUAGE plpgsql AS $$
DECLARE
    v_item jsonb;
    v_added int := 0;
BEGIN
    FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p, '[]'::jsonb)) LOOP
        EXIT WHEN v_added >= p_limit;
        BEGIN
            IF import_company(v_item) THEN v_added := v_added + 1; END IF;
        EXCEPTION WHEN OTHERS THEN
            PERFORM log_error('import', 'import_companies', SQLERRM);
        END;
    END LOOP;
    RETURN v_added;
END $$;

-- WF-02
CREATE FUNCTION ctx_enrichment(p_batch int DEFAULT 10) RETURNS jsonb LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object('companies', coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb))
    FROM (SELECT id, website FROM companies
          WHERE enrichment_status = 'pending' AND excluded_at IS NULL AND setting('automation_paused') = 'false'
          ORDER BY created_at, id LIMIT p_batch) x
$$;

CREATE FUNCTION save_enrichment(p jsonb) RETURNS void LANGUAGE sql AS $$
    UPDATE companies SET
        enrichment_status = CASE WHEN coalesce(p ->> 'site_text', '') <> '' THEN 'enriched' ELSE 'failed' END,
        site_text = nullif(left(p ->> 'site_text', 20000), ''),
        evidence_urls = coalesce(p -> 'evidence_urls', '[]'::jsonb),
        generic_email = nullif(left(p ->> 'generic_email', 200), ''),
        description = nullif(left(p ->> 'description', 500), ''),
        enriched_at = now()
    WHERE id = (p ->> 'id')::bigint
$$;

-- WF-04
CREATE FUNCTION ctx_analysis(p_batch int DEFAULT 5) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_error text := ai_config_error(); v_companies jsonb;
BEGIN
    IF setting('automation_paused') <> 'false' THEN RETURN jsonb_build_object('companies', '[]'::jsonb); END IF;
    IF v_error IS NOT NULL THEN
        PERFORM log_error('WF-04', 'ctx_analysis', v_error);
        RETURN jsonb_build_object('companies', '[]'::jsonb);
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) INTO v_companies FROM (
        SELECT c.id, c.company_name, c.city, c.sector, c.website, c.site_text, c.evidence_urls
        FROM companies c
        WHERE c.enrichment_status = 'enriched' AND c.excluded_at IS NULL AND c.analysis_failures < 2
          AND NOT EXISTS (SELECT 1 FROM lead_analysis a WHERE a.company_id = c.id)
        ORDER BY c.enriched_at, c.id LIMIT p_batch) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config());
END $$;

CREATE FUNCTION save_ai_usage(p_workflow text, p jsonb) RETURNS void LANGUAGE sql AS $$
    INSERT INTO ai_usage(workflow, model, input_tokens, output_tokens, success)
    VALUES (p_workflow, coalesce(p ->> 'model', '?'), coalesce((p ->> 'input_tokens')::int, 0),
            coalesce((p ->> 'output_tokens')::int, 0), p ->> 'error' IS NULL)
$$;

CREATE FUNCTION save_analysis(p jsonb) RETURNS void LANGUAGE plpgsql AS $$
DECLARE v_id bigint := (p ->> 'company_id')::bigint; v_a jsonb := p -> 'analysis';
BEGIN
    PERFORM save_ai_usage('WF-04', p);
    IF p ->> 'error' IS NOT NULL THEN
        UPDATE companies SET analysis_failures = analysis_failures + 1 WHERE id = v_id;
        PERFORM log_error('WF-04', 'save_analysis', 'Firma ' || v_id || ': ' || (p ->> 'error'));
        RETURN;
    END IF;
    INSERT INTO lead_analysis(company_id, analysis_json, possible_needs, recommended_services, confidence, analysis_model, input_hash)
    SELECT c.id, v_a, v_a -> 'possible_needs', v_a -> 'recommended_services', (v_a ->> 'confidence')::numeric, p ->> 'model', md5(c.site_text)
    FROM companies c WHERE c.id = v_id
    ON CONFLICT (company_id, input_hash) DO NOTHING;
    UPDATE companies SET sector = coalesce(nullif(v_a ->> 'sector', ''), sector) WHERE id = v_id;
END $$;

-- WF-05: puani AI'nin alt puanlarindan, sinirlara kirparak hesaplar.
CREATE FUNCTION clamp_score(p jsonb, p_key text, p_max int) RETURNS int LANGUAGE sql IMMUTABLE AS $$
    SELECT least(greatest(CASE WHEN p ->> p_key ~ '^-?\d{1,4}(\.\d+)?$' THEN round((p ->> p_key)::numeric)::int ELSE 0 END, 0), p_max)
$$;

CREATE FUNCTION score_leads() RETURNS int LANGUAGE plpgsql AS $$
DECLARE v_rows int;
BEGIN
    IF setting('automation_paused') <> 'false' THEN RETURN 0; END IF;
    UPDATE lead_analysis SET lead_score =
          clamp_score(analysis_json -> 'scores', 'automation', 25)
        + clamp_score(analysis_json -> 'scores', 'ai_chatbot', 25)
        + clamp_score(analysis_json -> 'scores', 'software_integration', 20)
        + clamp_score(analysis_json -> 'scores', 'sme_fit', 15)
        + clamp_score(analysis_json -> 'scores', 'reliability', 15)
    WHERE lead_score IS NULL;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows;
END $$;

-- WF-07
CREATE FUNCTION ctx_draft() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_quota int := remaining_quota('draft');
    v_error text := ai_config_error();
    v_companies jsonb;
    v_empty jsonb := jsonb_build_object('companies', '[]'::jsonb);
BEGIN
    IF v_quota <= 0 THEN RETURN v_empty; END IF;
    IF v_error IS NULL AND (btrim(setting('sender_name')) = '' OR btrim(setting('sender_intro')) = '') THEN
        v_error := 'SENDER_NAME ve SENDER_INTRO ayarlanmamis';
    END IF;
    IF v_error IS NOT NULL THEN
        PERFORM log_error('WF-07', 'ctx_draft', v_error);
        RETURN v_empty;
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) INTO v_companies FROM (
        SELECT c.id, c.company_name, c.city, c.sector, a.analysis_json AS analysis
        FROM companies c
        JOIN LATERAL (SELECT * FROM lead_analysis l WHERE l.company_id = c.id ORDER BY l.created_at DESC, l.id DESC LIMIT 1) a ON true
        WHERE c.excluded_at IS NULL AND a.lead_score >= setting_int('minimum_lead_score', 70)
          AND NOT EXISTS (SELECT 1 FROM outreach o WHERE o.company_id = c.id)
        ORDER BY a.lead_score DESC, c.id LIMIT least(v_quota, 5)) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config(),
        'sender', jsonb_build_object('name', setting('sender_name'), 'intro', setting('sender_intro')));
END $$;

CREATE FUNCTION save_draft(p jsonb) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM save_ai_usage('WF-07', p);
    IF p ->> 'error' IS NOT NULL THEN
        PERFORM log_error('WF-07', 'save_draft', 'Firma ' || (p ->> 'company_id') || ': ' || (p ->> 'error'));
        RETURN;
    END IF;
    IF remaining_quota('draft') > 0 THEN
        PERFORM create_outreach((p ->> 'company_id')::bigint, p ->> 'draft_text', p ->> 'target_role', p ->> 'personalization_reason');
    END IF;
END $$;

-- WF-11: oturum anahtari uretir ve panel verisini dondurur.
CREATE FUNCTION panel_data() RETURNS jsonb LANGUAGE sql STABLE AS $$
    WITH latest AS (
        SELECT DISTINCT ON (company_id) company_id, lead_score, analysis_json
        FROM lead_analysis ORDER BY company_id, created_at DESC, id DESC
    ), rows AS (
        SELECT o.id AS outreach_id, o.status, o.draft_text, o.target_role, o.personalization_reason, o.sent_at,
               c.id AS company_id, c.company_name, c.city, c.website, c.generic_email, c.source_url,
               l.lead_score, l.analysis_json ->> 'company_summary' AS summary, l.analysis_json -> 'evidence' AS evidence,
               (SELECT jsonb_build_object('id', k.id, 'full_name', k.full_name, 'job_title', k.job_title, 'source_url', k.source_url)
                  FROM contacts k WHERE k.id = o.contact_id) AS contact
        FROM outreach o JOIN companies c ON c.id = o.company_id LEFT JOIN latest l ON l.company_id = c.id
        WHERE o.status IN ('draft', 'sent', 'replied', 'interested', 'meeting')
    )
    SELECT jsonb_build_object(
        'paused', setting('automation_paused') <> 'false',
        'config_warning', coalesce(ai_config_error(), CASE WHEN btrim(setting('sender_name')) = '' OR btrim(setting('sender_intro')) = '' THEN 'SENDER_NAME ve SENDER_INTRO ayarlanmamis' END),
        'drafts', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.lead_score DESC NULLS LAST, r.outreach_id) FROM rows r WHERE r.status = 'draft'), '[]'::jsonb),
        'active', coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY r.sent_at DESC NULLS LAST) FROM rows r WHERE r.status <> 'draft'), '[]'::jsonb),
        'counts', jsonb_build_object(
            'firma', (SELECT count(*) FROM companies WHERE excluded_at IS NULL),
            'bekleyen_inceleme', (SELECT count(*) FROM companies WHERE enrichment_status = 'pending' AND excluded_at IS NULL),
            'analiz', (SELECT count(*) FROM latest),
            'okunamayan', (SELECT count(*) FROM companies WHERE enrichment_status = 'failed' AND excluded_at IS NULL),
            'dislanan', (SELECT count(*) FROM companies WHERE excluded_at IS NOT NULL)),
        'reports', coalesce((SELECT jsonb_agg(jsonb_build_object('type', period_type, 'start', period_start, 'content', content))
                    FROM (SELECT DISTINCT ON (period_type) * FROM reports ORDER BY period_type, period_start DESC) q), '[]'::jsonb),
        'errors', coalesce((SELECT jsonb_agg(jsonb_build_object('workflow', workflow_name, 'message', message,
                    'at', to_char(created_at AT TIME ZONE 'Europe/Istanbul', 'DD.MM HH24:MI')))
                    FROM (SELECT * FROM workflow_errors ORDER BY created_at DESC, id DESC LIMIT 8) e), '[]'::jsonb),
        'base_url', setting('public_url'))
$$;

CREATE FUNCTION panel_open() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
BEGIN
    DELETE FROM panel_tokens WHERE expires_at < now();
    INSERT INTO panel_tokens(token, expires_at) VALUES (v_token, now() + interval '8 hours');
    RETURN jsonb_build_object('token', v_token, 'data', panel_data(), 'message', '');
END $$;

-- Parolasiz POST adresi: gecerli oturum anahtari yoksa hicbir veri donmez.
CREATE FUNCTION panel_post(p jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_token text := coalesce(p ->> 'token', '');
    v_result text;
BEGIN
    v_result := panel_action(v_token, coalesce(p ->> 'action', ''), p);
    IF v_result = 'GECERSIZ_OTURUM' THEN
        RETURN jsonb_build_object('token', '', 'data', NULL, 'message', 'Oturum gecersiz veya suresi dolmus. Paneli yeniden acin.');
    END IF;
    RETURN jsonb_build_object('token', v_token, 'data', panel_data(), 'message', v_result);
END $$;
