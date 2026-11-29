-- Her il dongu icinde hemen kaydedilir; hatalar tarama sonunda tek satirda loglanir.
ALTER TABLE city_scans ADD COLUMN last_error text;

CREATE OR REPLACE FUNCTION save_discovery(p jsonb) RETURNS int LANGUAGE plpgsql AS $$
DECLARE
    v_item jsonb;
    v_added int := 0;
BEGIN
    FOR v_item IN SELECT * FROM jsonb_array_elements(coalesce(p -> 'results', '[]'::jsonb)) LOOP
        IF coalesce(v_item ->> 'error', '') <> '' THEN
            UPDATE city_scans SET last_error = left(v_item ->> 'error', 200) WHERE city = v_item ->> 'city';
        ELSE
            v_added := v_added + import_companies(v_item -> 'companies', setting_int('discovery_per_city_limit', 3));
            UPDATE city_scans SET succeeded_at = now(), last_error = NULL WHERE city = v_item ->> 'city';
        END IF;
    END LOOP;
    -- Tarama suruyor: sirada bekleyen illerin kilidi tazelenir, ikinci bir tarama ust uste baslamaz.
    UPDATE city_scans SET attempted_at = now()
    WHERE attempted_at > now() - interval '90 minutes'
      AND coalesce(succeeded_at < date_trunc('day', now() AT TIME ZONE 'Europe/Istanbul') AT TIME ZONE 'Europe/Istanbul', true);
    RETURN v_added;
END $$;

CREATE FUNCTION finish_discovery() RETURNS int LANGUAGE plpgsql AS $$
DECLARE
    v_count int;
    v_names text;
    v_error text;
BEGIN
    SELECT count(*), string_agg(city, ', ' ORDER BY city), max(last_error) INTO v_count, v_names, v_error
    FROM city_scans WHERE last_error IS NOT NULL AND attempted_at > now() - interval '90 minutes';
    IF v_count > 0 THEN
        PERFORM log_error('WF-01', 'Keşif', v_count || ' il sorgulanamadi (sonra yeniden denenecek): '
            || left(v_names, 400) || '. Ornek hata: ' || v_error);
    END IF;
    RETURN v_count;
END $$;
