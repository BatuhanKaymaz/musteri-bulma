-- Veritabani kurallari testi. Her sey tek transaction'da yapilir ve geri alinir.
-- Calistirma: scripts/test.ps1  (testler app_user yetkisiyle kosar)
\set ON_ERROR_STOP on
BEGIN;
-- Testler app_user yetkileriyle calisir (gecici yetki ROLLBACK ile geri alinir).
GRANT TEMPORARY ON DATABASE leadhunter TO app_user;
SET LOCAL ROLE app_user;

CREATE OR REPLACE FUNCTION pg_temp.assert(ok boolean, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF ok IS NOT TRUE THEN RAISE EXCEPTION 'BASARISIZ: %', label; END IF;
  RAISE NOTICE 'gecti: %', label;
END $$;

CREATE OR REPLACE FUNCTION pg_temp.fails(stmt text, label text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE stmt;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'gecti: %', label; RETURN;
  END;
  RAISE EXCEPTION 'BASARISIZ (hata bekleniyordu): %', label;
END $$;

-- normalizasyon
SELECT pg_temp.assert(normalize_domain('HTTPS://WWW.Ornek-Test.test/tr/iletisim?x=1') = 'ornek-test.test', 'domain: sema, www, yol');
SELECT pg_temp.assert(normalize_domain('ornek.test:8080/') = 'ornek.test', 'domain: port');
SELECT pg_temp.assert(normalize_domain('https://facebook.com/birfirma') IS NULL, 'domain: ortak platform sayilmaz');
SELECT pg_temp.assert(normalize_domain('https://tr.linkedin.com/company/x') IS NULL, 'domain: alt alan adli ortak platform');
SELECT pg_temp.assert(normalize_domain('') IS NULL, 'domain: bos');
SELECT pg_temp.assert(normalize_name('ÖRNEK İNŞAAT Ltd. Şti.') = normalize_name('örnek inşaat'), 'ad: Turkce harf ve sirket eki');
SELECT pg_temp.assert(normalize_name('IŞIK MAKİNA A.Ş.') = normalize_name('ışık makina'), 'ad: I/ı');

-- mukerrer firma
SELECT pg_temp.assert(import_company('{"company_name":"Test Makine","website":"https://www.testmakine.test","city":"Bursa","source_name":"test","source_url":"https://example.com/1"}'), 'ilk kayit eklenir');
SELECT pg_temp.assert(NOT import_company('{"company_name":"Baska Ad","website":"http://testmakine.test/hakkimizda","city":"Konya","source_name":"test","source_url":"https://example.com/2"}'), 'ayni domain eklenmez');
SELECT pg_temp.assert(import_company('{"company_name":"ÇINAR İNŞAAT","city":"BURSA","source_name":"test","source_url":"https://example.com/3"}'), 'sitesiz kayit eklenir');
SELECT pg_temp.assert(NOT import_company('{"company_name":"Çınar İnşaat Ltd","city":"bursa","source_name":"test","source_url":"https://example.com/4"}'), 'ayni ad+sehir eklenmez');
SELECT pg_temp.assert(import_company('{"company_name":"Face A","website":"https://facebook.com/a","city":"Bursa","source_name":"test","source_url":"https://example.com/5"}')
   AND import_company('{"company_name":"Face B","website":"https://facebook.com/b","city":"Bursa","source_name":"test","source_url":"https://example.com/6"}'), 'ortak platform iki firmayi birlestirmez');
SELECT pg_temp.assert(NOT import_company('{"company_name":"  ","source_name":"test","source_url":"https://example.com/7"}'), 'adsiz kayit eklenmez');
SELECT pg_temp.assert(NOT import_company('{"company_name":"Kaynaksiz"}'), 'kaynaksiz kayit eklenmez');

CREATE TEMP TABLE t ON COMMIT DROP AS SELECT id FROM companies WHERE domain = 'testmakine.test';

-- puan araligi
SELECT pg_temp.fails($$INSERT INTO lead_analysis(company_id, analysis_json, lead_score, confidence, analysis_model, input_hash)
  SELECT id, '{}', 101, 0.5, 'm', 'h0' FROM t$$, 'puan 100 ustu reddedilir');

-- tek temas kurali
SELECT pg_temp.assert(create_outreach((SELECT id FROM t), 'Merhaba', 'Genel Müdür', 'gerekce') IS NOT NULL, 'ilk taslak');
SELECT pg_temp.assert(create_outreach((SELECT id FROM t), 'Merhaba 2', 'CEO', 'gerekce') IS NULL, 'ikinci taslak acilmaz');
SELECT pg_temp.fails($$INSERT INTO outreach(company_id, draft_text) SELECT id, 'x' FROM t$$, 'ikinci temas veritabaninda engellenir');

-- durum gecisleri
SELECT pg_temp.fails($$UPDATE outreach SET status='interested' WHERE company_id=(SELECT id FROM t)$$, 'gonderilmeden ilgileniyor olmaz');
UPDATE outreach SET status = 'sent' WHERE company_id = (SELECT id FROM t);
SELECT pg_temp.assert((SELECT sent_at IS NOT NULL FROM outreach WHERE company_id = (SELECT id FROM t)), 'sent_at yazilir');
SELECT pg_temp.fails($$UPDATE outreach SET status='draft' WHERE company_id=(SELECT id FROM t)$$, 'taslaga donulemez');

-- dislama kalicidir
UPDATE outreach SET status = 'not_interested' WHERE company_id = (SELECT id FROM t);
SELECT pg_temp.assert((SELECT excluded_at IS NOT NULL FROM companies WHERE id = (SELECT id FROM t)), 'firma dislanir');
SELECT pg_temp.assert(EXISTS (SELECT 1 FROM suppression_list WHERE domain = 'testmakine.test'), 'suppression kaydi');
SELECT pg_temp.fails($$UPDATE outreach SET status='sent' WHERE company_id=(SELECT id FROM t)$$, 'ilgilenmiyor geri alinamaz');
SELECT pg_temp.fails($$UPDATE companies SET excluded_at = NULL WHERE id=(SELECT id FROM t)$$, 'dislama kaldirilamaz');
DELETE FROM companies WHERE id = (SELECT id FROM t);
SELECT pg_temp.assert(import_company('{"company_name":"Yeni Ad","website":"testmakine.test","city":"Bursa","source_name":"test","source_url":"https://example.com/8"}') IS FALSE, 'silinen dislanmis firma geri eklenmez');
INSERT INTO companies(company_name, website, source_name, source_url) VALUES ('X', 'https://testmakine.test', 't', 'https://example.com');
SELECT pg_temp.assert((SELECT excluded_at IS NOT NULL FROM companies WHERE domain = 'testmakine.test'), 'dogrudan eklense de dislanmis isaretlenir');
SELECT pg_temp.assert(create_outreach((SELECT id FROM companies WHERE domain = 'testmakine.test'), 'x', 'x', 'x') IS NULL, 'dislanan firmaya taslak yok');
SELECT pg_temp.fails($$DELETE FROM suppression_list$$, 'uygulama kullanicisi suppression silemez');

-- en az yetki
SELECT pg_temp.fails($$CREATE TABLE hack(x int)$$, 'uygulama kullanicisi tablo olusturamaz');
SELECT pg_temp.fails($$DROP TABLE companies$$, 'uygulama kullanicisi tablo silemez');

-- limit
UPDATE app_settings SET value = '1' WHERE key = 'draft_daily_limit';
SELECT pg_temp.assert(remaining_quota('draft') = 0, 'gunluk taslak limiti');
SELECT pg_temp.assert(remaining_quota('discovery') >= 0, 'kesif limiti negatif olmaz');
UPDATE app_settings SET value = 'true' WHERE key = 'automation_paused';
SELECT pg_temp.assert(remaining_quota('discovery') = 0 AND remaining_quota('draft') = 0, 'durdurma limitleri sifirlar');

-- panel token
SELECT pg_temp.assert(panel_action('yanlis-token', 'pause', '{}') = 'GECERSIZ_OTURUM', 'gecersiz token reddi');
INSERT INTO panel_tokens(token, expires_at) VALUES ('eski', now() - interval '1 minute'), ('yeni', now() + interval '1 hour');
SELECT pg_temp.assert(panel_action('eski', 'resume', '{}') = 'GECERSIZ_OTURUM', 'suresi gecmis token reddi');
SELECT pg_temp.assert(panel_action('yeni', 'resume', '{}') = 'TAMAM', 'devam ettir: islem');
-- ayri ifade: STABLE fonksiyon ayni ifadedeki degisikligi gormez
SELECT pg_temp.assert(setting('automation_paused') = 'false', 'devam ettir: ayar');
SELECT pg_temp.assert(panel_action('yeni', 'pause', '{}') = 'TAMAM', 'durdur: islem');
-- ayri ifade: STABLE fonksiyon ayni ifadedeki degisikligi gormez
SELECT pg_temp.assert(setting('automation_paused') = 'true', 'durdur: ayar');
SELECT pg_temp.assert(panel_action('yeni', 'drop_everything', '{}') = 'BILINMEYEN_ISLEM', 'bilinmeyen islem');
SELECT pg_temp.assert(panel_action('yeni', 'status', '{"outreach_id":"abc","status":"sent"}') LIKE 'HATA%', 'bozuk girdi hata dondurur');

-- elle karar verici girisi
SELECT pg_temp.assert(panel_action('yeni', 'contact', jsonb_build_object('company_id', (SELECT id::text FROM companies WHERE company_name='Face A'),
  'job_title', 'Genel Müdür', 'full_name', 'Deneme Kişi', 'source_url', 'https://www.linkedin.com/in/ornek')) = 'TAMAM', 'karar verici eklenir');
SELECT pg_temp.assert(panel_action('yeni', 'contact', jsonb_build_object('company_id', (SELECT id::text FROM companies WHERE company_name='Face A'),
  'job_title', 'CEO')) LIKE 'HATA%', 'kaynaksiz karar verici reddedilir');

-- rapor
SELECT pg_temp.assert((build_report('daily') ->> 'bulunan_firma')::int >= 3, 'gunluk rapor');
SELECT build_report('daily');
SELECT pg_temp.assert((SELECT count(*) FROM reports WHERE period_type = 'daily') = 1, 'rapor tekrar calisinca cogalmaz');
SELECT pg_temp.assert(build_report('weekly') ? 'toplanti', 'haftalik rapor');

-- workflow fonksiyonlari
UPDATE app_settings SET value = 'false' WHERE key = 'automation_paused';
INSERT INTO app_settings(key, value) VALUES ('ai_provider', ''), ('ai_model', ''), ('ai_key_set', 'false'), ('discovery_cities', 'Bursa,Konya'), ('sender_name', ''), ('sender_intro', '')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
SELECT pg_temp.assert(jsonb_array_length(ctx_analysis() -> 'companies') = 0, 'AI ayarsizken analiz yapilmaz');
SELECT pg_temp.assert(jsonb_array_length(ctx_draft() -> 'companies') = 0, 'AI ayarsizken taslak yapilmaz');
SELECT pg_temp.assert((SELECT count(*) FROM workflow_errors WHERE workflow_name = 'WF-04') = 1, 'eksik ayar loglanir');
SELECT ctx_analysis();
SELECT pg_temp.assert((SELECT count(*) FROM workflow_errors WHERE workflow_name = 'WF-04') = 1, 'ayni hata tekrar yazilmaz');
SELECT pg_temp.assert(import_companies('[{"company_name":"Toplu 1","source_name":"t","source_url":"u"},{"company_name":"Toplu 2","source_name":"t","source_url":"u"},{"company_name":"Toplu 3","source_name":"t","source_url":"u"}]', 2) = 2, 'toplu ekleme limiti');
SELECT pg_temp.assert(clamp_score('{"a":99}', 'a', 25) = 25 AND clamp_score('{"a":-3}', 'a', 25) = 0 AND clamp_score('{"a":"x"}', 'a', 25) = 0, 'alt puan siniri');
SELECT save_enrichment(jsonb_build_object('id', id, 'site_text', 'deneme metni')) FROM companies WHERE company_name = 'Toplu 1';
SELECT save_analysis(jsonb_build_object('company_id', id, 'model', 'm', 'analysis', '{"sector":"Üretim","confidence":0.8,"possible_needs":[],"recommended_services":[],"scores":{"automation":25,"ai_chatbot":20,"software_integration":15,"sme_fit":10,"reliability":10}}'::jsonb)) FROM companies WHERE company_name = 'Toplu 1';
SELECT pg_temp.assert(score_leads() = 1, 'puanlanacak kayit');
SELECT pg_temp.assert((SELECT lead_score FROM lead_analysis a JOIN companies c ON c.id = a.company_id WHERE c.company_name = 'Toplu 1') = 80, 'puan toplami');
SELECT save_analysis(jsonb_build_object('company_id', id, 'model', 'm', 'error', 'gecersiz JSON')) FROM companies WHERE company_name = 'Toplu 2';
SELECT pg_temp.assert((SELECT analysis_failures = 1 AND NOT EXISTS (SELECT 1 FROM lead_analysis a WHERE a.company_id = c.id) FROM companies c WHERE company_name = 'Toplu 2'), 'basarisiz analiz kismi kayit birakmaz');
SELECT pg_temp.assert((panel_post('{"token":"yanlis","action":"pause"}') -> 'data') = 'null'::jsonb, 'gecersiz oturuma veri donmez');
SELECT pg_temp.assert(length(panel_open() ->> 'token') = 64, 'oturum anahtari');

-- gunluk analiz limiti
UPDATE app_settings SET value = 'openai_compatible' WHERE key = 'ai_provider';
UPDATE app_settings SET value = 'm' WHERE key = 'ai_model';
UPDATE app_settings SET value = 'true' WHERE key = 'ai_key_set';
INSERT INTO app_settings(key, value) VALUES ('ai_base_url', 'http://x'), ('analysis_daily_limit', '50') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
SELECT save_enrichment(jsonb_build_object('id', id, 'site_text', 'limit metni')) FROM companies WHERE company_name = 'Face B';
SELECT pg_temp.assert(jsonb_array_length(ctx_analysis() -> 'companies') >= 1, 'limit altinda analiz verilir');
UPDATE app_settings SET value = '2' WHERE key = 'analysis_daily_limit';
SELECT pg_temp.assert(jsonb_array_length(ctx_analysis() -> 'companies') = 0, 'gunluk analiz limiti dolunca durur');

-- reddedilen taslak en fazla iki kez denenir
UPDATE app_settings SET value = 'false' WHERE key = 'automation_paused';
UPDATE app_settings SET value = '50' WHERE key = 'draft_daily_limit';
INSERT INTO app_settings(key, value) VALUES ('minimum_lead_score', '50') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
UPDATE app_settings SET value = '' WHERE key = 'sender_name';
UPDATE app_settings SET value = 'Deneme tanitimi' WHERE key = 'sender_intro';
INSERT INTO app_settings(key, value) VALUES ('followup_message', E'bir\niki') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
SELECT pg_temp.assert(panel_data() ->> 'followup' = E'bir\niki', 'panel takip mesajini verir');
SELECT pg_temp.assert(panel_data() ->> 'config_warning' IS NULL, 'gonderen adi zorunlu degil');
SELECT pg_temp.assert(ctx_draft() -> 'companies' @> jsonb_build_array(jsonb_build_object('company_name', 'Toplu 1')), 'uygun firma taslak sirasinda');
SELECT save_draft(jsonb_build_object('company_id', id, 'model', 'm', 'error', 'x')) FROM companies, generate_series(1, 2) WHERE company_name = 'Toplu 1';
SELECT pg_temp.assert(NOT (ctx_draft() -> 'companies' @> jsonb_build_array(jsonb_build_object('company_name', 'Toplu 1'))), 'iki hatadan sonra tekrar denenmez');

-- kesif: butun iller tek seferde, il basina limit, basarisiz il yeniden denenir
UPDATE app_settings SET value = 'Aydın,Batman' WHERE key = 'discovery_cities';
INSERT INTO app_settings(key, value) VALUES ('discovery_per_city_limit', '2') ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
DELETE FROM city_scans;
SELECT pg_temp.assert(ctx_discovery() -> 'cities' = '["Aydın","Batman"]'::jsonb, 'butun iller birlikte verilir');
SELECT pg_temp.assert(jsonb_array_length(ctx_discovery() -> 'cities') = 0, 'suren tarama tekrar baslatilmaz');
UPDATE companies SET enrichment_status = 'failed' WHERE enrichment_status = 'pending';
SELECT save_discovery(jsonb_build_object('results', jsonb_build_array(
  jsonb_build_object('city', 'Aydın', 'error', '', 'companies', (SELECT jsonb_agg(jsonb_build_object('company_name', 'Ay ' || g, 'city', 'Aydın', 'source_url', 'x', 'source_name', 'openstreetmap')) FROM generate_series(1, 4) g)),
  jsonb_build_object('city', 'Batman', 'error', 'zaman asimi', 'companies', '[]'::jsonb))));
SELECT pg_temp.assert((SELECT count(*) FROM companies WHERE city = 'Aydın' AND company_name LIKE 'Ay %') = 2, 'il basina limit');
SELECT pg_temp.assert(finish_discovery() = 1, 'tarama ozeti basarisiz ili sayar');
UPDATE city_scans SET attempted_at = now() - interval '80 minutes';
SELECT save_discovery('{"results":[]}');
SELECT pg_temp.assert((SELECT attempted_at > now() - interval '1 minute' FROM city_scans WHERE city = 'Batman'), 'suren taramanin kilidi tazelenir');
SELECT pg_temp.assert(EXISTS (SELECT 1 FROM workflow_errors WHERE workflow_name = 'WF-01' AND message LIKE '%Batman%'), 'basarisiz il loglanir');
UPDATE city_scans SET attempted_at = now() - interval '2 hours';
SELECT pg_temp.assert(ctx_discovery() -> 'cities' = '["Batman"]'::jsonb, 'yalnizca basarisiz il yeniden denenir');
UPDATE app_settings SET value = 'true' WHERE key = 'automation_paused';
UPDATE city_scans SET attempted_at = now() - interval '2 hours';
SELECT pg_temp.assert(jsonb_array_length(ctx_discovery() -> 'cities') = 0, 'durdurulunca kesif yok');
UPDATE app_settings SET value = 'false' WHERE key = 'automation_paused';

-- inceleme sirasi illere dagitilir
SELECT import_company(jsonb_build_object('company_name', n, 'city', il, 'website', w, 'source_url', 'x', 'source_name', 'openstreetmap'))
FROM (VALUES ('Ay 8', 'Aydın', 'http://ay8.test'), ('Ay 9', 'Aydın', 'http://ay9.test'), ('Bat 1', 'Batman', 'http://bat1.test')) v(n, il, w);
SELECT pg_temp.assert((SELECT count(DISTINCT c.city) FROM jsonb_array_elements(ctx_enrichment(2) -> 'companies') e JOIN companies c ON c.id = (e ->> 'id')::bigint) = 2, 'inceleme iki ilden alir');

-- MCP salt okunur rolu: yalnizca izin verilen tablo ve sutunlari okur, hicbir sey yazamaz
RESET ROLE;
SET LOCAL ROLE mcp_reader;
SELECT pg_temp.assert((SELECT count(*) FROM companies) > 0, 'mcp_reader: firmalari okur');
SELECT pg_temp.assert((SELECT count(*) >= 0 FROM outreach), 'mcp_reader: temas kayitlarini okur');
SELECT pg_temp.assert(fold_tr('İŞÇİ') = 'isci', 'mcp_reader: fold_tr calistirir');
SELECT pg_temp.fails('SELECT site_text FROM companies', 'mcp_reader: ham site metnini okuyamaz');
SELECT pg_temp.fails('SELECT generic_email FROM companies', 'mcp_reader: genel e-postayi okuyamaz');
SELECT pg_temp.fails('SELECT * FROM companies', 'mcp_reader: SELECT * ile yasak sutuna ulasamaz');
SELECT pg_temp.fails('SELECT * FROM contacts', 'mcp_reader: kisi verisini okuyamaz');
SELECT pg_temp.fails('SELECT * FROM app_settings', 'mcp_reader: ayarlari okuyamaz');
SELECT pg_temp.fails('SELECT * FROM panel_tokens', 'mcp_reader: panel anahtarlarini okuyamaz');
SELECT pg_temp.fails('SELECT * FROM suppression_list', 'mcp_reader: dislama listesini okuyamaz');
SELECT pg_temp.fails('UPDATE companies SET city = ''x''', 'mcp_reader: firma guncelleyemez');
SELECT pg_temp.fails('UPDATE outreach SET status = ''sent''', 'mcp_reader: durum degistiremez');
SELECT pg_temp.fails('INSERT INTO outreach_events(status) VALUES (''x'')', 'mcp_reader: kayit ekleyemez');
SELECT pg_temp.fails('DELETE FROM reports', 'mcp_reader: silemez');
SELECT pg_temp.fails('SELECT import_company(''{"company_name":"Sizinti","website":"https://sizinti.test","city":"Bursa","source_name":"test","source_url":"https://example.com/mcp"}'')', 'mcp_reader: yazan fonksiyonlari (import_company) calistiramaz');
RESET ROLE;

ROLLBACK;
\echo 'TUM VERITABANI TESTLERI GECTI'
