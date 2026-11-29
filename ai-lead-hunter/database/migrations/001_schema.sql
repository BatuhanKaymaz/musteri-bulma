-- Tablolar. Tum zamanlar timestamptz (UTC saklanir).
CREATE TABLE app_settings (
    key        text PRIMARY KEY,
    value      text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app_settings(key, value) VALUES
    ('automation_paused', 'false'),
    ('discovery_city_index', '0');

CREATE TABLE companies (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_name       text NOT NULL CHECK (btrim(company_name) <> ''),
    website            text,
    domain             text,
    name_key           text NOT NULL,
    city_key           text NOT NULL DEFAULT '',
    sector             text,
    city               text,
    company_size       text,
    description        text,
    generic_email      text,
    source_url         text NOT NULL CHECK (btrim(source_url) <> ''),
    source_name        text NOT NULL CHECK (btrim(source_name) <> ''),
    collected_at       timestamptz NOT NULL DEFAULT now(),
    enrichment_status  text NOT NULL DEFAULT 'pending'
                       CHECK (enrichment_status IN ('pending', 'enriched', 'failed', 'no_website')),
    site_text          text,
    evidence_urls      jsonb NOT NULL DEFAULT '[]',
    enriched_at        timestamptz,
    analysis_failures  int NOT NULL DEFAULT 0,
    excluded_at        timestamptz,
    excluded_reason    text,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);
-- Mukerrer firma: once alan adi, alan adi yoksa ad + sehir.
CREATE UNIQUE INDEX companies_domain_uq ON companies (domain) WHERE domain IS NOT NULL;
CREATE UNIQUE INDEX companies_name_city_uq ON companies (name_key, city_key) WHERE domain IS NULL;
CREATE INDEX companies_enrichment_idx ON companies (enrichment_status, created_at);
CREATE INDEX companies_created_idx ON companies (created_at);

CREATE TABLE contacts (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id          bigint NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    full_name           text,
    job_title           text NOT NULL CHECK (btrim(job_title) <> ''),
    linkedin_url        text,
    business_email      text,
    source_url          text NOT NULL CHECK (source_url ~* '^https?://'),
    verification_status text NOT NULL DEFAULT 'unverified'
                        CHECK (verification_status IN ('unverified', 'verified', 'outdated')),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX contacts_company_source_uq ON contacts (company_id, source_url);

CREATE TABLE lead_analysis (
    id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id           bigint NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    analysis_json        jsonb NOT NULL,
    possible_needs       jsonb NOT NULL DEFAULT '[]',
    recommended_services jsonb NOT NULL DEFAULT '[]',
    lead_score           int CHECK (lead_score BETWEEN 0 AND 100),
    confidence           numeric(4,3) NOT NULL CHECK (confidence BETWEEN 0 AND 1),
    analysis_model       text NOT NULL,
    input_hash           text NOT NULL,
    created_at           timestamptz NOT NULL DEFAULT now(),
    UNIQUE (company_id, input_hash)
);
CREATE INDEX lead_analysis_score_idx ON lead_analysis (lead_score);

CREATE TABLE outreach (
    id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id             bigint NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    contact_id             bigint REFERENCES contacts(id) ON DELETE SET NULL,
    channel                text NOT NULL DEFAULT 'linkedin_manual' CHECK (channel = 'linkedin_manual'),
    draft_text             text NOT NULL,
    target_role            text,
    personalization_reason text,
    status                 text NOT NULL DEFAULT 'draft'
                           CHECK (status IN ('draft', 'sent', 'replied', 'interested', 'meeting', 'not_interested', 'skipped')),
    sent_at                timestamptz,
    created_at             timestamptz NOT NULL DEFAULT now(),
    updated_at             timestamptz NOT NULL DEFAULT now(),
    -- Bir firma icin tek temas kaydi.
    UNIQUE (company_id)
);
CREATE INDEX outreach_status_idx ON outreach (status, created_at);

-- Durum degisikligi gecmisi (raporlar bunu sayar).
CREATE TABLE outreach_events (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    outreach_id bigint REFERENCES outreach(id) ON DELETE SET NULL,
    status      text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- Dislanan firmalar. Firma silinse bile burada kalir.
CREATE TABLE suppression_list (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name_key   text,
    city_key   text,
    domain     text,
    reason     text NOT NULL,
    source     text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (domain IS NOT NULL OR name_key IS NOT NULL)
);
CREATE INDEX suppression_domain_idx ON suppression_list (domain);
CREATE INDEX suppression_name_idx ON suppression_list (name_key, city_key);

CREATE TABLE ai_usage (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow      text NOT NULL,
    model         text NOT NULL,
    input_tokens  int NOT NULL DEFAULT 0,
    output_tokens int NOT NULL DEFAULT 0,
    success       boolean NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE workflow_errors (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    workflow_name text NOT NULL,
    node_name     text,
    message       text NOT NULL,
    execution_id  text,
    created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workflow_errors_created_idx ON workflow_errors (created_at);

CREATE TABLE reports (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    period_type  text NOT NULL CHECK (period_type IN ('daily', 'weekly')),
    period_start date NOT NULL,
    content      jsonb NOT NULL,
    created_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (period_type, period_start)
);

CREATE TABLE panel_tokens (
    token      text PRIMARY KEY,
    expires_at timestamptz NOT NULL
);
