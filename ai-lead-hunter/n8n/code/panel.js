// Takip panelinin HTML'i. JavaScript kullanilmaz: n8n yaniti korumali cercevede gosterir.

function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function link(url, label) {
  return /^https?:\/\//i.test(String(url || ''))
    ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`
    : esc(label);
}

function renderPanel(payload) {
  const style = 'body{font:15px/1.5 system-ui,sans-serif;margin:24px auto;max-width:860px;padding:0 12px;color:#1b1f24}'
    + '.card{border:1px solid #d0d7de;border-radius:8px;padding:14px;margin:12px 0}textarea{width:100%;box-sizing:border-box}'
    + 'button{padding:6px 12px;margin:4px 4px 0 0;cursor:pointer}form{display:inline}.warn{background:#fff4ce;padding:10px;border-radius:6px}'
    + '.muted{color:#59636e;font-size:13px}input{padding:5px;margin:4px 4px 0 0}table{border-collapse:collapse}td{border:1px solid #d0d7de;padding:3px 8px}';
  const page = (body) => `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lead Hunter</title><style>${style}</style></head><body>${body}</body></html>`;
  const data = payload.data;
  const message = payload.message ? `<p class="warn">${esc(payload.message)}</p>` : '';
  if (!data) return page(`<h1>Lead Hunter</h1>${message}`);

  const action = `${String(data.base_url || '').replace(/\/+$/, '')}/webhook/panel-action`;
  const form = (name, fields, inner) => `<form method="post" action="${esc(action)}"><input type="hidden" name="token" value="${esc(payload.token)}"><input type="hidden" name="action" value="${esc(name)}">`
    + Object.entries(fields).map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`).join('') + `${inner}</form>`;
  const statusButton = (row, status, label) => form('status', { outreach_id: row.outreach_id, status }, `<button>${esc(label)}</button>`);
  const next = {
    draft: [['sent', 'Gönderdim'], ['skipped', 'Atla'], ['not_interested', 'İlgilenmiyor']],
    sent: [['replied', 'Cevap geldi'], ['interested', 'İlgileniyor'], ['meeting', 'Görüşme'], ['not_interested', 'İlgilenmiyor']],
    replied: [['interested', 'İlgileniyor'], ['meeting', 'Görüşme'], ['not_interested', 'İlgilenmiyor']],
    interested: [['meeting', 'Görüşme'], ['not_interested', 'İlgilenmiyor']],
    meeting: [['not_interested', 'İlgilenmiyor']],
  };
  const names = { draft: 'Taslak', sent: 'Gönderildi', replied: 'Cevap geldi', interested: 'İlgileniyor', meeting: 'Görüşme' };

  const card = (row) => {
    const search = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${row.company_name} ${row.target_role || ''}`.trim())}`;
    const contact = row.contact
      ? `<p>Kişi: ${link(row.contact.source_url, `${row.contact.full_name || '(adsız)'} · ${row.contact.job_title}`)} ${form('delete_contact', { contact_id: row.contact.id }, '<button>Kişiyi sil</button>')}</p>`
      : form('contact', { company_id: row.company_id },
        '<input name="job_title" placeholder="Pozisyon" required><input name="full_name" placeholder="Ad (isteğe bağlı)"><input name="source_url" type="url" placeholder="Profil / kaynak bağlantısı" required><button>Kişiyi kaydet</button>');
    const evidence = (row.evidence || []).map((e) => `<li>${esc(e.claim)}: “${esc(e.quote)}” ${link(e.url, 'kaynak')}</li>`).join('');
    return `<div class="card"><strong>${esc(row.company_name)}</strong> <span class="muted">${esc(row.city)} · puan ${esc(row.lead_score)} · ${esc(names[row.status] || row.status)}</span>`
      + `<p>${esc(row.summary)}</p>`
      + `<p class="muted">${link(row.website, 'Web sitesi')} · ${link(row.source_url, 'Kayıt kaynağı')} · ${link(search, 'LinkedIn’de ara')} · Hedef: ${esc(row.target_role)}${row.generic_email ? ` · ${esc(row.generic_email)}` : ''}</p>`
      + (evidence ? `<details><summary>Kanıtlar</summary><ul>${evidence}</ul></details>` : '<p class="warn">Doğrulanmış kanıt yok, mesajı dikkatle kontrol edin.</p>')
      + `<p class="muted">Bağlantı notu (${String(row.draft_text || '').length} karakter)</p><textarea rows="3" readonly>${esc(row.draft_text)}</textarea><p class="muted">Gerekçe: ${esc(row.personalization_reason)}</p>`
      + contact + '<div>' + (next[row.status] || []).map(([s, l]) => statusButton(row, s, l)).join('') + '</div></div>';
  };

  const labels = { bulunan_firma: 'Bulunan firma', incelenen_firma: 'İncelenen', analiz_edilen: 'Analiz edilen', esik_ustu: 'Eşik üstü', taslak: 'Taslak', gonderildi: 'Gönderildi', cevap: 'Cevap', ilgileniyor: 'İlgileniyor', toplanti: 'Görüşme', ilgilenmiyor: 'İlgilenmiyor', ai_cagrisi: 'AI çağrısı', ai_basarisiz: 'AI başarısız', giris_token: 'Giriş token', cikis_token: 'Çıkış token', hata: 'Hata' };
  const reports = (data.reports || []).map((r) => `<details><summary>${r.type === 'weekly' ? 'Haftalık' : 'Günlük'} rapor (${esc(r.start)})</summary><table>`
    + Object.entries(labels).map(([k, l]) => `<tr><td>${l}</td><td>${esc((r.content || {})[k])}</td></tr>`).join('') + '</table></details>').join('');
  const c = data.counts || {};
  const errors = (data.errors || []).map((e) => `<li>${esc(e.at)} · ${esc(e.workflow)}: ${esc(e.message)}</li>`).join('');

  return page(`<h1>Lead Hunter</h1>${message}`
    + `<p>Otomasyon: <strong>${data.paused ? 'DURDURULDU' : 'çalışıyor'}</strong> ${form(data.paused ? 'resume' : 'pause', {}, `<button>${data.paused ? 'Devam ettir' : 'Durdur'}</button>`)}</p>`
    + (data.config_warning ? `<p class="warn">Eksik ayar: ${esc(data.config_warning)}</p>` : '')
    + `<p class="muted">Firma ${esc(c.firma)} · incelenmeyi bekleyen ${esc(c.bekleyen_inceleme)} · sitesi okunamayan ${esc(c.okunamayan)} · analizli ${esc(c.analiz)} · dışlanan ${esc(c.dislanan)} · Veri: © OpenStreetMap katkıcıları (ODbL)</p>`
    + `<h2>Hazır taslaklar (${data.drafts.length})</h2><p class="muted">Sistem hiçbir şey göndermez. Notu seçip kopyalayın, LinkedIn’de bağlantı isteğini kendiniz gönderin, sonra işaretleyin.</p>`
    + (data.followup ? `<div class="card"><strong>Bağlantı kabul edilince göndereceğiniz mesaj</strong><textarea rows="14" readonly>${esc(data.followup)}</textarea></div>` : '')
    + (data.drafts.map(card).join('') || '<p>Bekleyen taslak yok.</p>')
    + `<h2>Takipte (${data.active.length})</h2>` + (data.active.map(card).join('') || '<p>Henüz yok.</p>')
    + `<h2>Raporlar</h2>${reports || '<p>Henüz rapor yok.</p>'}<h2>Son hatalar</h2>${errors ? `<ul>${errors}</ul>` : '<p>Yok.</p>'}`);
}
