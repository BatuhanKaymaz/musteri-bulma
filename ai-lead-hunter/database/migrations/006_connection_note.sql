-- Taslak artik kisa baglanti notu: gonderen adi gerekmez.
-- Kabul sonrasi gonderilecek sabit mesaj (FOLLOWUP_MESSAGE) panelde gosterilir.
CREATE OR REPLACE FUNCTION ctx_draft() RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_quota int := remaining_quota('draft');
    v_error text := ai_config_error();
    v_companies jsonb;
    v_empty jsonb := jsonb_build_object('companies', '[]'::jsonb);
BEGIN
    IF v_quota <= 0 THEN RETURN v_empty; END IF;
    IF v_error IS NULL AND btrim(setting('sender_intro')) = '' THEN
        v_error := 'SENDER_INTRO ayarlanmamis';
    END IF;
    IF v_error IS NOT NULL THEN
        PERFORM log_error('WF-07', 'ctx_draft', v_error);
        RETURN v_empty;
    END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) INTO v_companies FROM (
        SELECT c.id, c.company_name, c.city, c.sector, a.analysis_json AS analysis
        FROM companies c
        JOIN LATERAL (SELECT * FROM lead_analysis l WHERE l.company_id = c.id ORDER BY l.created_at DESC, l.id DESC LIMIT 1) a ON true
        WHERE c.excluded_at IS NULL AND a.lead_score >= setting_int('minimum_lead_score', 70) AND c.draft_failures < 2
          AND NOT EXISTS (SELECT 1 FROM outreach o WHERE o.company_id = c.id)
        ORDER BY a.lead_score DESC, c.id LIMIT least(v_quota, 5)) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config(),
        'sender', jsonb_build_object('intro', setting('sender_intro')));
END $$;

CREATE OR REPLACE FUNCTION panel_data() RETURNS jsonb LANGUAGE sql STABLE AS $$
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
        'config_warning', coalesce(ai_config_error(), CASE WHEN btrim(setting('sender_intro')) = '' THEN 'SENDER_INTRO ayarlanmamis' END),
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
        'followup', setting('followup_message'),
        'base_url', setting('public_url'))
$$;
