-- Yalnizca izole MCP test veritabani icin sahte veri (scripts/test-mcp.ps1).
INSERT INTO companies (company_name, website, city, sector, description, source_name, source_url, site_text, generic_email, enrichment_status) VALUES
  ('Yıldız Makina Ltd. Şti.', 'https://www.yildizmakina.test', 'Ankara', 'imalat', 'CNC isleme', 'openstreetmap', 'https://example.test/1', 'GIZLI-HAM-SITE-METNI', 'gizli@yildizmakina.test', 'enriched'),
  ('Ay Petshop', NULL, 'Ankara', 'perakende', NULL, 'openstreetmap', 'https://example.test/2', NULL, NULL, 'no_website'),
  ('Batman Lojistik', 'https://batmanlojistik.test', 'Batman', 'lojistik', NULL, 'openstreetmap', 'https://example.test/3', NULL, NULL, 'enriched'),
  ('Dışlanan Firma', 'https://dislanan.test', 'Ankara', NULL, NULL, 'openstreetmap', 'https://example.test/4', NULL, NULL, 'enriched');
UPDATE companies SET excluded_at = now(), excluded_reason = 'test' WHERE company_name = 'Dışlanan Firma';

INSERT INTO contacts (company_id, full_name, job_title, linkedin_url, business_email, source_url)
SELECT id, 'GIZLI Kisi Adi', 'Genel Mudur', 'https://linkedin.test/in/gizli', 'kisi@gizli.test', 'https://example.test/c' FROM companies WHERE company_name LIKE 'Yıldız%';

INSERT INTO lead_analysis (company_id, analysis_json, possible_needs, recommended_services, lead_score, confidence, analysis_model, input_hash)
SELECT id, '{"ozet":"eski"}', '[]', '["otomasyon"]', 40, 0.5, 'test-model', 'h0' FROM companies WHERE company_name LIKE 'Yıldız%';
INSERT INTO lead_analysis (company_id, analysis_json, possible_needs, recommended_services, lead_score, confidence, analysis_model, input_hash, created_at)
SELECT id, '{"ozet":"guncel"}', '["stok takibi"]', '["ozel yazilim"]', 85, 0.9, 'test-model', 'h1', now() + interval '1 minute' FROM companies WHERE company_name LIKE 'Yıldız%';
INSERT INTO lead_analysis (company_id, analysis_json, possible_needs, recommended_services, lead_score, confidence, analysis_model, input_hash)
SELECT id, '{}', '[]', '["web sitesi"]', 60, 0.7, 'test-model', 'h2' FROM companies WHERE company_name = 'Ay Petshop';
INSERT INTO lead_analysis (company_id, analysis_json, possible_needs, recommended_services, lead_score, confidence, analysis_model, input_hash)
SELECT id, '{}', '[]', '[]', 30, 0.6, 'test-model', 'h3' FROM companies WHERE company_name = 'Batman Lojistik';
INSERT INTO lead_analysis (company_id, analysis_json, possible_needs, recommended_services, lead_score, confidence, analysis_model, input_hash)
SELECT id, '{}', '[]', '[]', 99, 0.9, 'test-model', 'h4' FROM companies WHERE company_name = 'Dışlanan Firma';

INSERT INTO outreach (company_id, draft_text, target_role, personalization_reason)
SELECT id, 'Merhaba, stok takibi konusunda...', 'Isletme Muduru', 'sitede stok kaydi yok' FROM companies WHERE company_name LIKE 'Yıldız%';
-- Sistemin kurali: yeni temas kaydi taslak olarak baslar, sonra durum degisir.
INSERT INTO outreach (company_id, draft_text)
SELECT id, 'Gonderilmis taslak' FROM companies WHERE company_name = 'Ay Petshop';
UPDATE outreach SET status = 'sent' WHERE company_id = (SELECT id FROM companies WHERE company_name = 'Ay Petshop');

INSERT INTO ai_usage (workflow, model, input_tokens, output_tokens, success) VALUES
  ('analiz', 'test-model', 1000, 200, true),
  ('analiz', 'test-model', 500, 0, false),
  ('taslak', 'test-model', 300, 100, true);
INSERT INTO reports (period_type, period_start, content) VALUES
  ('weekly', current_date - 7, '{"yeni_firma": 3}'),
  ('weekly', current_date, '{"yeni_firma": 5}');
