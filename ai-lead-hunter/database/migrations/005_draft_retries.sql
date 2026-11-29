-- Reddedilen taslak sonsuza kadar yeniden denenmesin (her deneme ucretlidir).
ALTER TABLE companies ADD COLUMN draft_failures int NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION save_draft(p jsonb) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    PERFORM save_ai_usage('WF-07', p);
    IF p ->> 'error' IS NOT NULL THEN
        UPDATE companies SET draft_failures = draft_failures + 1 WHERE id = (p ->> 'company_id')::bigint;
        PERFORM log_error('WF-07', 'save_draft', 'Firma ' || (p ->> 'company_id') || ': ' || (p ->> 'error'));
        RETURN;
    END IF;
    IF remaining_quota('draft') > 0 THEN
        PERFORM create_outreach((p ->> 'company_id')::bigint, p ->> 'draft_text', p ->> 'target_role', p ->> 'personalization_reason');
    END IF;
END $$;

CREATE OR REPLACE FUNCTION ctx_draft() RETURNS jsonb LANGUAGE plpgsql AS $$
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
        WHERE c.excluded_at IS NULL AND a.lead_score >= setting_int('minimum_lead_score', 70) AND c.draft_failures < 2
          AND NOT EXISTS (SELECT 1 FROM outreach o WHERE o.company_id = c.id)
        ORDER BY a.lead_score DESC, c.id LIMIT least(v_quota, 5)) x;
    RETURN jsonb_build_object('companies', v_companies, 'ai', ai_config(),
        'sender', jsonb_build_object('name', setting('sender_name'), 'intro', setting('sender_intro')));
END $$;
