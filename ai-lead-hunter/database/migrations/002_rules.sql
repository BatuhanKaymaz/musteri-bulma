-- Is kurallari: mukerrer, dislama, tek temas, limit, panel islemleri, rapor.

CREATE FUNCTION setting(p_key text) RETURNS text LANGUAGE sql STABLE AS $$
    SELECT coalesce((SELECT value FROM app_settings WHERE key = p_key), '')
$$;

CREATE FUNCTION setting_int(p_key text, p_default int) RETURNS int LANGUAGE sql STABLE AS $$
    SELECT CASE WHEN setting(p_key) ~ '^\d{1,6}$' THEN setting(p_key)::int ELSE p_default END
$$;

-- Turkce harfleri ASCII'ye katlar; buyuk/kucuk harf farkini giderir.
CREATE FUNCTION fold_tr(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT lower(translate(coalesce(p, ''), 'İIıŞşĞğÜüÖöÇçÂâÎîÛû', 'iiissgguuooccaaiiuu'))
$$;

CREATE FUNCTION normalize_name(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
    SELECT btrim(regexp_replace(
             regexp_replace(
               ' ' || regexp_replace(regexp_replace(fold_tr(p), '\ma\.\s*s\.?', ' ', 'g'), '[^a-z0-9]+', ' ', 'g') || ' ',
               '\m(ltd|limited|sti|sirketi|anonim|as|san|sanayi|tic|ticaret|ve)\M', ' ', 'g'),
             '\s+', ' ', 'g'))
$$;

-- Alan adi. Sosyal ag / rehber adresleri firma kimligi sayilmaz (NULL).
CREATE FUNCTION normalize_domain(p text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE d text;
BEGIN
    d := lower(btrim(coalesce(p, '')));
    d := regexp_replace(d, '^[a-z]+://', '');
    d := regexp_replace(d, '[/?#].*$', '');
    d := regexp_replace(d, '^.*@', '');
    d := regexp_replace(d, ':\d+$', '');
    d := regexp_replace(d, '^www\d?\.', '');
    d := rtrim(d, '.');
    IF d = '' OR position('.' IN d) = 0 OR d ~ '\s' THEN RETURN NULL; END IF;
    IF d ~ '(^|\.)(facebook|instagram|linkedin|twitter|youtube|tiktok|wa|whatsapp|sahibinden|google|goo|blogspot|wordpress|wixsite|business\.site|linktr)\.' THEN RETURN NULL; END IF;
    IF d IN ('x.com', 'wa.me', 'business.site', 'linktr.ee') OR d LIKE '%.business.site' THEN RETURN NULL; END IF;
    RETURN d;
END $$;

CREATE FUNCTION companies_before_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.excluded_at IS NOT NULL AND NEW.excluded_at IS NULL THEN
        RAISE EXCEPTION 'Dislanan firma geri alinamaz';
    END IF;
    NEW.domain := normalize_domain(NEW.website);
    NEW.name_key := coalesce(nullif(normalize_name(NEW.company_name), ''), fold_tr(btrim(NEW.company_name)));
    NEW.city_key := fold_tr(btrim(coalesce(NEW.city, '')));
    NEW.updated_at := now();
    IF NEW.excluded_at IS NULL AND EXISTS (
        SELECT 1 FROM suppression_list s
        WHERE (s.domain IS NOT NULL AND s.domain = NEW.domain)
           OR (s.name_key = NEW.name_key AND s.city_key = NEW.city_key)
    ) THEN
        NEW.excluded_at := now();
        NEW.excluded_reason := 'suppression_list';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER companies_bw BEFORE INSERT OR UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION companies_before_write();

-- Tek giris noktasi: gecersiz, mukerrer veya dislanmis kayit eklenmez (false doner).
CREATE FUNCTION import_company(p jsonb) RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE
    v_name text := left(btrim(coalesce(p ->> 'company_name', '')), 200);
    v_site text := nullif(left(btrim(coalesce(p ->> 'website', '')), 500), '');
    v_city text := nullif(left(btrim(coalesce(p ->> 'city', '')), 100), '');
    v_name_key text;
    v_domain text;
    v_rows int;
BEGIN
    IF v_name = '' OR btrim(coalesce(p ->> 'source_url', '')) = '' OR btrim(coalesce(p ->> 'source_name', '')) = '' THEN
        RETURN false;
    END IF;
    v_name_key := coalesce(nullif(normalize_name(v_name), ''), fold_tr(v_name));
    v_domain := normalize_domain(v_site);
    IF EXISTS (SELECT 1 FROM suppression_list s
               WHERE (s.domain IS NOT NULL AND s.domain = v_domain)
                  OR (s.name_key = v_name_key AND s.city_key = fold_tr(coalesce(v_city, '')))) THEN
        RETURN false;
    END IF;
    -- Ayni ad ve sehir, biri sitesiz digeri siteli geldiyse de mukerrerdir.
    IF EXISTS (SELECT 1 FROM companies c
               WHERE c.name_key = v_name_key AND c.city_key = fold_tr(coalesce(v_city, ''))
                 AND (c.domain IS NULL OR v_domain IS NULL)) THEN
        RETURN false;
    END IF;
    INSERT INTO companies(company_name, website, name_key, city, sector, company_size, source_url, source_name, enrichment_status)
    VALUES (v_name, v_site, v_name_key, v_city,
            nullif(left(p ->> 'sector', 200), ''), nullif(left(p ->> 'company_size', 50), ''),
            left(p ->> 'source_url', 500), left(p ->> 'source_name', 100),
            CASE WHEN v_site IS NULL THEN 'no_website' ELSE 'pending' END)
    ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS v_rows = ROW_COUNT;
    RETURN v_rows = 1;
END $$;

CREATE FUNCTION outreach_before_write() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.status <> 'draft' THEN RAISE EXCEPTION 'Yeni temas kaydi taslak olmali'; END IF;
        IF EXISTS (SELECT 1 FROM companies WHERE id = NEW.company_id AND excluded_at IS NOT NULL) THEN
            RAISE EXCEPTION 'Dislanan firmaya temas acilamaz';
        END IF;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        IF NOT (
               (OLD.status = 'draft'      AND NEW.status IN ('sent', 'skipped', 'not_interested'))
            OR (OLD.status = 'sent'       AND NEW.status IN ('replied', 'interested', 'meeting', 'not_interested'))
            OR (OLD.status = 'replied'    AND NEW.status IN ('interested', 'meeting', 'not_interested'))
            OR (OLD.status = 'interested' AND NEW.status IN ('meeting', 'not_interested'))
            OR (OLD.status = 'meeting'    AND NEW.status IN ('not_interested'))
        ) THEN
            RAISE EXCEPTION 'Gecersiz durum degisikligi: % -> %', OLD.status, NEW.status;
        END IF;
        IF NEW.status = 'sent' THEN NEW.sent_at := now(); END IF;
    END IF;
    NEW.updated_at := now();
    RETURN NEW;
END $$;
CREATE TRIGGER outreach_bw BEFORE INSERT OR UPDATE ON outreach
    FOR EACH ROW EXECUTE FUNCTION outreach_before_write();

CREATE FUNCTION outreach_after_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;
    INSERT INTO outreach_events(outreach_id, status) VALUES (NEW.id, NEW.status);
    IF NEW.status = 'not_interested' THEN
        INSERT INTO suppression_list(name_key, city_key, domain, reason, source)
        SELECT name_key, city_key, domain, 'ilgilenmiyor', 'panel' FROM companies WHERE id = NEW.company_id;
        UPDATE companies SET excluded_at = now(), excluded_reason = 'ilgilenmiyor'
        WHERE id = NEW.company_id AND excluded_at IS NULL;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER outreach_aw AFTER INSERT OR UPDATE ON outreach
    FOR EACH ROW EXECUTE FUNCTION outreach_after_status();

-- Taslak ekler; firma uygun degilse veya temas zaten varsa NULL doner.
CREATE FUNCTION create_outreach(p_company bigint, p_text text, p_role text, p_reason text)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_id bigint;
BEGIN
    INSERT INTO outreach(company_id, draft_text, target_role, personalization_reason)
    SELECT c.id, p_text, p_role, p_reason FROM companies c
    WHERE c.id = p_company AND c.excluded_at IS NULL
    ON CONFLICT (company_id) DO NOTHING
    RETURNING id INTO v_id;
    RETURN v_id;
END $$;

-- Gunun (Istanbul) kalan hakki. Otomasyon durdurulduysa 0.
CREATE FUNCTION remaining_quota(p_kind text) RETURNS int LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_day_start timestamptz := date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul';
    v_limit int;
    v_used int;
BEGIN
    IF setting('automation_paused') <> 'false' THEN RETURN 0; END IF;
    IF p_kind = 'discovery' THEN
        v_limit := setting_int('discovery_daily_limit', 20);
        SELECT count(*) INTO v_used FROM companies WHERE created_at >= v_day_start AND source_name = 'openstreetmap';
    ELSIF p_kind = 'draft' THEN
        v_limit := setting_int('draft_daily_limit', 10);
        SELECT count(*) INTO v_used FROM outreach_events WHERE created_at >= v_day_start AND status = 'draft';
    ELSE
        RETURN 0;
    END IF;
    RETURN greatest(v_limit - v_used, 0);
END $$;

-- Paneldeki butun degisiklikler buradan gecer.
CREATE FUNCTION panel_action(p_token text, p_action text, p jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE v_rows int;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM panel_tokens WHERE token = p_token AND expires_at > now()) THEN
        RETURN 'GECERSIZ_OTURUM';
    END IF;
    BEGIN
        IF p_action = 'status' THEN
            UPDATE outreach SET status = p ->> 'status' WHERE id = (p ->> 'outreach_id')::bigint;
            GET DIAGNOSTICS v_rows = ROW_COUNT;
            IF v_rows = 0 THEN RETURN 'HATA: kayit bulunamadi'; END IF;
        ELSIF p_action = 'contact' THEN
            INSERT INTO contacts(company_id, full_name, job_title, linkedin_url, source_url)
            VALUES ((p ->> 'company_id')::bigint,
                    nullif(left(btrim(p ->> 'full_name'), 120), ''),
                    left(btrim(p ->> 'job_title'), 120),
                    CASE WHEN p ->> 'source_url' ~* '^https://([a-z]+\.)?linkedin\.com/' THEN left(p ->> 'source_url', 500) END,
                    left(btrim(p ->> 'source_url'), 500))
            ON CONFLICT (company_id, source_url) DO UPDATE
                SET full_name = EXCLUDED.full_name, job_title = EXCLUDED.job_title, updated_at = now();
            UPDATE outreach SET contact_id = (
                SELECT id FROM contacts WHERE company_id = outreach.company_id ORDER BY updated_at DESC, id DESC LIMIT 1)
            WHERE company_id = (p ->> 'company_id')::bigint;
        ELSIF p_action = 'delete_contact' THEN
            DELETE FROM contacts WHERE id = (p ->> 'contact_id')::bigint;
        ELSIF p_action IN ('pause', 'resume') THEN
            UPDATE app_settings SET value = CASE WHEN p_action = 'pause' THEN 'true' ELSE 'false' END, updated_at = now()
            WHERE key = 'automation_paused';
        ELSE
            RETURN 'BILINMEYEN_ISLEM';
        END IF;
    EXCEPTION WHEN OTHERS THEN
        RETURN 'HATA: ' || SQLERRM;
    END;
    RETURN 'TAMAM';
END $$;

-- Icinde bulunulan gun / hafta icin rapor uretir ve saklar (tekrar calisinca gunceller).
CREATE FUNCTION build_report(p_period text) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
    v_local timestamp := date_trunc(CASE WHEN p_period = 'weekly' THEN 'week' ELSE 'day' END, now() AT TIME ZONE 'Europe/Istanbul');
    v_from timestamptz := v_local AT TIME ZONE 'Europe/Istanbul';
    v_min int := setting_int('minimum_lead_score', 70);
    v jsonb;
BEGIN
    SELECT jsonb_build_object(
        'bulunan_firma',   (SELECT count(*) FROM companies WHERE created_at >= v_from),
        'incelenen_firma', (SELECT count(*) FROM companies WHERE enriched_at >= v_from AND enrichment_status = 'enriched'),
        'analiz_edilen',   (SELECT count(DISTINCT company_id) FROM lead_analysis WHERE created_at >= v_from),
        'esik_ustu',       (SELECT count(DISTINCT company_id) FROM lead_analysis WHERE created_at >= v_from AND lead_score >= v_min),
        'taslak',          (SELECT count(*) FROM outreach_events WHERE created_at >= v_from AND status = 'draft'),
        'gonderildi',      (SELECT count(*) FROM outreach_events WHERE created_at >= v_from AND status = 'sent'),
        'cevap',           (SELECT count(DISTINCT outreach_id) FROM outreach_events WHERE created_at >= v_from AND status IN ('replied', 'interested', 'meeting')),
        'ilgileniyor',     (SELECT count(*) FROM outreach_events WHERE created_at >= v_from AND status = 'interested'),
        'toplanti',        (SELECT count(*) FROM outreach_events WHERE created_at >= v_from AND status = 'meeting'),
        'ilgilenmiyor',    (SELECT count(*) FROM outreach_events WHERE created_at >= v_from AND status = 'not_interested'),
        'ai_cagrisi',      (SELECT count(*) FROM ai_usage WHERE created_at >= v_from),
        'ai_basarisiz',    (SELECT count(*) FROM ai_usage WHERE created_at >= v_from AND NOT success),
        'giris_token',     (SELECT coalesce(sum(input_tokens), 0) FROM ai_usage WHERE created_at >= v_from),
        'cikis_token',     (SELECT coalesce(sum(output_tokens), 0) FROM ai_usage WHERE created_at >= v_from),
        'hata',            (SELECT count(*) FROM workflow_errors WHERE created_at >= v_from)
    ) INTO v;
    INSERT INTO reports(period_type, period_start, content) VALUES (p_period, v_local::date, v)
    ON CONFLICT (period_type, period_start) DO UPDATE SET content = EXCLUDED.content, created_at = now();
    RETURN v;
END $$;

-- En az yetki: uygulama kullanicisi sema degistiremez, dislama kayitlarini silemez.
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON
    app_settings, companies, contacts, lead_analysis, outreach, outreach_events,
    ai_usage, workflow_errors, reports, panel_tokens TO app_user;
GRANT SELECT, INSERT ON suppression_list TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;
