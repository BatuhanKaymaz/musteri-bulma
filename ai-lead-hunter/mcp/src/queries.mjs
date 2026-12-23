// Sabit, parametreli, yalnizca SELECT sorgulari. Serbest SQL calistiran arac yoktur.
// `db`: { query(sql, params) -> satir dizisi }

const LATEST_ANALYSIS = `
  LEFT JOIN LATERAL (
    SELECT lead_score, confidence, possible_needs, recommended_services, created_at
    FROM lead_analysis WHERE company_id = c.id
    ORDER BY created_at DESC, id DESC LIMIT 1
  ) la ON true`;

export async function enIyiFirmalar(db, { limit, minPuan, sehir }) {
  return db.query(
    `SELECT c.id, c.company_name AS firma, c.city AS sehir, c.sector AS sektor, c.website,
            la.lead_score AS puan, la.recommended_services AS onerilen_hizmetler,
            o.status AS temas_durumu
       FROM companies c
       ${LATEST_ANALYSIS}
       LEFT JOIN outreach o ON o.company_id = c.id
      WHERE c.excluded_at IS NULL
        AND la.lead_score IS NOT NULL AND la.lead_score >= $1
        AND ($2::text IS NULL OR fold_tr(c.city) = fold_tr($2))
      ORDER BY la.lead_score DESC, c.id
      LIMIT $3`,
    [minPuan, sehir ?? null, limit],
  );
}

export async function firmaAra(db, { sorgu, limit }) {
  const kacis = sorgu.replace(/[\\%_]/g, (m) => `\\${m}`);
  return db.query(
    `SELECT c.id, c.company_name AS firma, c.city AS sehir, c.sector AS sektor,
            la.lead_score AS puan, o.status AS temas_durumu,
            (c.excluded_at IS NOT NULL) AS dislandi
       FROM companies c
       ${LATEST_ANALYSIS}
       LEFT JOIN outreach o ON o.company_id = c.id
      WHERE fold_tr(c.company_name) LIKE '%' || fold_tr($1) || '%'
      ORDER BY c.company_name
      LIMIT $2`,
    [kacis, limit],
  );
}

export async function firmaDetay(db, { id }) {
  const [firma] = await db.query(
    `SELECT id, company_name AS firma, website, domain, sector AS sektor, city AS sehir,
            company_size AS buyukluk, description AS aciklama, source_name AS kaynak,
            enrichment_status AS inceleme_durumu, excluded_at AS dislanma_zamani,
            excluded_reason AS dislanma_nedeni, created_at AS eklenme
       FROM companies WHERE id = $1`,
    [id],
  );
  if (!firma) return null;
  const [analiz] = await db.query(
    `SELECT lead_score AS puan, confidence AS guven, possible_needs AS olasi_ihtiyaclar,
            recommended_services AS onerilen_hizmetler, analysis_model AS model,
            analysis_json, created_at AS analiz_zamani
       FROM lead_analysis WHERE company_id = $1
      ORDER BY created_at DESC, id DESC LIMIT 1`,
    [id],
  );
  const [temas] = await db.query(
    `SELECT id, status AS durum, target_role AS hedef_pozisyon, draft_text AS taslak,
            personalization_reason AS kisisellestirme_nedeni, sent_at AS gonderim_zamani,
            created_at AS olusturma
       FROM outreach WHERE company_id = $1`,
    [id],
  );
  const olaylar = temas
    ? await db.query(
        `SELECT status AS durum, created_at AS zaman FROM outreach_events
          WHERE outreach_id = $1 ORDER BY created_at, id`,
        [temas.id],
      )
    : [];
  return { firma, analiz: analiz ?? null, temas: temas ?? null, durum_gecmisi: olaylar };
}

export async function bekleyenTaslaklar(db, { limit }) {
  return db.query(
    `SELECT c.id AS firma_id, c.company_name AS firma, c.city AS sehir,
            la.lead_score AS puan, o.target_role AS hedef_pozisyon,
            o.draft_text AS taslak, o.personalization_reason AS kisisellestirme_nedeni,
            o.created_at AS olusturma
       FROM outreach o
       JOIN companies c ON c.id = o.company_id
       ${LATEST_ANALYSIS}
      WHERE o.status = 'draft' AND c.excluded_at IS NULL
      ORDER BY la.lead_score DESC NULLS LAST, o.created_at
      LIMIT $1`,
    [limit],
  );
}

export async function durumOzeti(db) {
  const [firmalar] = await db.query(
    `SELECT count(*)::int AS toplam,
            count(*) FILTER (WHERE excluded_at IS NOT NULL)::int AS dislanan,
            count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS son_7_gun_eklenen
       FROM companies`,
  );
  const inceleme = await db.query(
    `SELECT enrichment_status AS durum, count(*)::int AS adet
       FROM companies GROUP BY 1 ORDER BY 1`,
  );
  const temas = await db.query(
    `SELECT status AS durum, count(*)::int AS adet FROM outreach GROUP BY 1 ORDER BY 1`,
  );
  const [analiz] = await db.query(
    `SELECT count(DISTINCT company_id)::int AS analiz_edilen_firma,
            round(avg(lead_score))::int AS ortalama_puan
       FROM lead_analysis`,
  );
  return { firmalar, inceleme_durumlari: inceleme, temas_durumlari: temas, analiz };
}

export async function sonRapor(db, { tur }) {
  const [r] = await db.query(
    `SELECT period_type AS tur, period_start AS donem_baslangici, content AS icerik,
            created_at AS olusturma
       FROM reports WHERE period_type = $1
      ORDER BY period_start DESC LIMIT 1`,
    [tur],
  );
  return r ?? null;
}

export async function yapayZekaKullanimi(db, { gun }) {
  return db.query(
    `SELECT (created_at AT TIME ZONE 'UTC')::date AS gun, model,
            count(*)::int AS cagri,
            count(*) FILTER (WHERE NOT success)::int AS basarisiz,
            coalesce(sum(input_tokens), 0)::int AS girdi_token,
            coalesce(sum(output_tokens), 0)::int AS cikti_token
       FROM ai_usage
      WHERE created_at >= now() - make_interval(days => $1)
      GROUP BY 1, 2 ORDER BY 1 DESC, 2`,
    [gun],
  );
}
