-- MCP sunucusu icin salt okunur yetkiler.
-- Verilmeyenler: contacts (kisi adi, LinkedIn, e-posta), companies.site_text (ham site metni),
-- companies.generic_email, app_settings (ayarlar), panel_tokens (oturum anahtarlari), workflow_errors.
GRANT USAGE ON SCHEMA public TO mcp_reader;
GRANT SELECT (id, company_name, website, domain, sector, city, company_size, description,
              source_name, enrichment_status, excluded_at, excluded_reason, created_at)
    ON companies TO mcp_reader;
GRANT SELECT ON lead_analysis, outreach, outreach_events, ai_usage, reports TO mcp_reader;
GRANT EXECUTE ON FUNCTION fold_tr(text) TO mcp_reader;
