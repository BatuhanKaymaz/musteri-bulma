// Uctan uca test: izole "lh-test" projesinde, sahte servislerle.
// Calistirma:  node tests/e2e.mjs        (ortami sonunda siler)
//              node tests/e2e.mjs --keep (ortami acik birakir)
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = ['compose', '-p', 'lh-test', '--env-file', 'tests/test.env', '-f', 'docker-compose.yml', '-f', 'docker-compose.test.yml'];
// Kabuktaki degiskenler test.env'i ezmesin.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(AI_|SENDER_|FOLLOWUP_|POSTGRES_|N8N_|PANEL_|APP_DB)/.test(k)));
const dc = (args, opts = {}) => execFileSync('docker', [...base, ...args], { cwd: root, env, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'], ...opts });
const URL_BASE = 'http://localhost:5690';
const AUTH = 'Basic ' + Buffer.from('test:testonlypanel').toString('base64');

const query = (sql) => dc(['exec', '-T', 'postgres', 'psql', '-U', 'postgres', '-d', 'leadhunter', '-tA', '-v', 'ON_ERROR_STOP=1', '-c', sql]).trim();
function run(id) {
  const out = dc(['exec', '-T', '-e', 'N8N_RUNNERS_BROKER_PORT=5699', 'n8n', 'n8n', 'execute', `--id=${id}`]);
  assert.match(out, /Execution was successful/, `workflow ${id}:\n${out.slice(-2000)}`);
}
let passed = 0;
const check = (label, actual, expected) => {
  assert.deepEqual(actual, expected, label);
  passed += 1;
  console.log('gecti:', label);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function ready() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${URL_BASE}/webhook/panel`);
      if (res.status === 401) return;
    } catch { /* henuz acilmadi */ }
    await sleep(2000);
  }
  throw new Error('panel hazir olmadi');
}

const MAIN = 'lhMain0000000001';

try {
  dc(['down', '-v', '--remove-orphans']);
  dc(['up', '-d', '--wait', 'postgres']);
  dc(['run', '--rm', 'migrate']);
  dc(['up', '-d', '--wait', 'n8n']);
  dc(['exec', '-T', 'n8n', 'sh', '/opt/lead-hunter/bootstrap.sh']);
  dc(['restart', 'n8n']);
  dc(['up', '-d', '--wait', 'n8n']);
  await ready();
  check('kurulum: workflow ice aktarma ve yayinlama', true, true);

  // Tek calistirma butun asamalari sirayla yurutur.
  run(MAIN);
  check('kesif: ayni domain tek kayit', query('SELECT count(*) FROM companies'), '4');
  check('kesif: butun iller ayni calismada', query("SELECT (SELECT string_agg(city, ',' ORDER BY city) FROM city_scans WHERE succeeded_at IS NOT NULL) || ':' || (SELECT city FROM companies WHERE domain = 'konyaun.test')"), 'Bursa,Konya:Konya');
  check('kesif: kaynak ve tarih saklanir', query("SELECT count(*) FROM companies WHERE source_url LIKE 'https://www.openstreetmap.org/node/%' AND collected_at IS NOT NULL"), '4');
  const makine = "(SELECT id FROM companies WHERE domain = 'testmakine.test')";
  check('inceleme: alt sayfalar okunur', query(`SELECT enrichment_status || ':' || jsonb_array_length(evidence_urls) FROM companies WHERE id = ${makine}`), 'enriched:3');
  check('inceleme: yalnizca kurumsal adres', query(`SELECT generic_email FROM companies WHERE id = ${makine}`), 'info@testmakine.test');
  check('inceleme: script metne girmez', query(`SELECT site_text LIKE '%gizli()%' FROM companies WHERE id = ${makine}`), 'f');
  check('inceleme: windows-1254 bozulmaz', query("SELECT site_text LIKE '%Şehirler arası taşımacılık%Iğdır, İzmir%' FROM companies WHERE domain = 'testlojistik.test'"), 't');
  check('inceleme: SSRF korumasi ic adresi engeller', query("SELECT enrichment_status || ':' || coalesce(site_text, '-') FROM companies WHERE domain = 'ic-ag.test'"), 'failed:-');
  check('analiz: yalnizca gecerli yanit kaydedilir', query('SELECT count(*) FROM lead_analysis'), '1');
  check('analiz: uydurma alinti atilir', query("SELECT jsonb_array_length(analysis_json -> 'evidence') || ':' || jsonb_array_length(analysis_json -> 'unverified_claims') FROM lead_analysis"), '1:1');
  check('analiz: gecersiz JSON sayilir ve loglanir', query("SELECT c.analysis_failures || ':' || (SELECT count(*) FROM workflow_errors WHERE workflow_name = 'WF-04') FROM companies c WHERE domain = 'testlojistik.test'"), '1:1');
  check('puanlama ayni calismada', query('SELECT lead_score FROM lead_analysis'), '79');
  check('taslak ayni calismada', query("SELECT count(*) || ':' || min(status) || ':' || min(target_role) FROM outreach"), '1:draft:Genel Müdür');
  check('token kullanimi yazilir', query("SELECT count(*) || ':' || sum(input_tokens) FROM ai_usage"), '3:300');
  check('rapor ayni calismada', query("SELECT (content ->> 'bulunan_firma') || ':' || (content ->> 'taslak') || ':' || (content ->> 'gonderildi') FROM reports WHERE period_type = 'daily'"), '4:1:0');
  run(MAIN);
  run(MAIN);
  check('tekrar calisinca firma, analiz, taslak cogalmaz', query("SELECT (SELECT count(*) FROM companies) || ':' || (SELECT count(*) FROM lead_analysis) || ':' || (SELECT count(*) FROM outreach)"), '4:1:1');
  check('analiz: iki denemeden sonra birakilir', query("SELECT analysis_failures || ':' || (SELECT count(*) FROM ai_usage) FROM companies WHERE domain = 'testlojistik.test'"), '2:4');

  // Bir asama hata verirse digerleri calismaya devam eder.
  query("UPDATE app_settings SET value = 'http://mock.test/yok' WHERE key = 'overpass_url'");
  query('DELETE FROM city_scans');
  query("UPDATE companies SET enrichment_status = 'pending', enriched_at = NULL WHERE domain = 'testlojistik.test'");
  run(MAIN);
  check('kesif hatasi sonraki asamalari durdurmaz ve loglanir', query("SELECT enrichment_status || ':' || (SELECT count(*) FROM workflow_errors WHERE workflow_name = 'WF-01') FROM companies WHERE domain = 'testlojistik.test'"), 'enriched:1');
  query("UPDATE app_settings SET value = 'http://mock.test/api/interpreter' WHERE key = 'overpass_url'");

  // Bir il hata verince digerinin sonucu kaydedilir ve yalnizca basarisiz il loglanir.
  query('DELETE FROM city_scans');
  query("UPDATE app_settings SET value = 'http://mock.test/api/konya-hata' WHERE key = 'overpass_url'");
  run(MAIN);
  check('il bazinda kayit: biri hata verse de digeri islenir', query("SELECT string_agg(city || '=' || (succeeded_at IS NOT NULL), ',' ORDER BY city) FROM city_scans"), 'Bursa=true,Konya=false');
  check('il bazinda kayit: ozet yalnizca basarisiz ili yazar', query("SELECT count(*) FROM workflow_errors WHERE message LIKE '1 il sorgulanamadi%Konya%' AND message NOT LIKE '%Bursa%'"), '1');
  // Ana sunucu hata verirse yedek sunucudan alinir.
  query('DELETE FROM city_scans');
  query("UPDATE app_settings SET value = 'http://mock.test/api/konya-hata,http://mock.test/api/interpreter' WHERE key = 'overpass_url'");
  run(MAIN);
  check('yedek sunucu: ana sunucu hata verince il yine alinir', query("SELECT string_agg(city || '=' || (succeeded_at IS NOT NULL), ',' ORDER BY city) FROM city_scans"), 'Bursa=true,Konya=true');
  query("UPDATE app_settings SET value = 'http://mock.test/api/interpreter' WHERE key = 'overpass_url'");

  // WF-11
  check('panel: parolasiz 401', (await fetch(`${URL_BASE}/webhook/panel`)).status, 401);
  const res = await fetch(`${URL_BASE}/webhook/panel`, { headers: { authorization: AUTH } });
  const page = await res.text();
  const raw = page.replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  check('panel: taslak gorunur', res.status === 200 && raw.includes('siparişlerin elle takip edildiğini'), true);
  check('takip mesaji .env satirlariyla gelir', query("SELECT value = E'Takip birinci satır.\n\n• İkinci satır | son' FROM app_settings WHERE key = 'followup_message'"), 't');
  check('panel: takip mesaji gorunur', raw.includes('Takip birinci satır.\n\n• İkinci satır | son'), true);
  const token = /name="token" value="([0-9a-f]{64})"/.exec(raw)?.[1];
  check('panel: oturum anahtari ve mutlak form adresi', Boolean(token) && raw.includes(`action="${URL_BASE}/webhook/panel-action"`), true);
  check('panel: AI metni HTML olarak calismaz', page.includes('<b>Metal'), false);
  console.log('panel yanit basligi CSP:', res.headers.get('content-security-policy'));

  const post = async (fields) => (await fetch(`${URL_BASE}/webhook/panel-action`, { method: 'POST', body: new URLSearchParams(fields) })).text();
  const outreachId = query('SELECT id FROM outreach');
  const companyId = query('SELECT company_id FROM outreach');
  const denied = await post({ token: 'yanlis', action: 'status', outreach_id: outreachId, status: 'sent' });
  check('panel: gecersiz anahtar reddedilir ve veri sizmaz', denied.includes('Oturum gecersiz') && !denied.includes('Test Makine') && !denied.includes('TEST MAK'), true);
  check('panel: reddedilen islem uygulanmaz', query('SELECT status FROM outreach'), 'draft');
  await post({ token, action: 'status', outreach_id: outreachId, status: 'sent' });
  check('panel: gonderildi isaretlenir', query('SELECT status FROM outreach'), 'sent');
  await post({ token, action: 'contact', company_id: companyId, job_title: 'Genel Müdür', full_name: 'Örnek Kişi', source_url: 'https://www.linkedin.com/in/ornek-kisi' });
  check('panel: karar verici kaynagiyla saklanir', query("SELECT full_name || '|' || source_url FROM contacts"), 'Örnek Kişi|https://www.linkedin.com/in/ornek-kisi');
  await post({ token, action: 'status', outreach_id: outreachId, status: 'not_interested' });
  check('panel: ilgilenmiyor firmayi dislar', query("SELECT (SELECT excluded_at IS NOT NULL FROM companies WHERE domain = 'testmakine.test') || ':' || (SELECT count(*) FROM suppression_list)"), 'true:1');
  await post({ token, action: 'pause' });
  check('panel: otomasyon durdurulur', query("SELECT value FROM app_settings WHERE key = 'automation_paused'"), 'true');
  query('DELETE FROM companies WHERE domain = \'testlojistik.test\'');
  run(MAIN);
  check('durdurma: kesif calismaz', query('SELECT count(*) FROM companies'), '3');
  await post({ token, action: 'resume' });
  query('DELETE FROM city_scans');
  run(MAIN);
  check('devam: silinen firma geri gelir, dislanan degismez', query("SELECT count(*) || ':' || count(*) FILTER (WHERE excluded_at IS NOT NULL) FROM companies"), '4:1');

  await sleep(500); // uzun senkron calismadan sonra bos baglanti kapanmis olabilir

  // WF-01b: CSV formu
  const form = new FormData();
  form.append('field-0', new Blob(['firma_adi,web_sitesi,sehir\nCSV Örnek Gıda,http://csvornek.test,Konya\nTest Makine,http://testmakine.test,Bursa\n'], { type: 'text/csv' }), 'liste.csv');
  check('csv: parolasiz 401', (await fetch(`${URL_BASE}/form/csv-import`)).status, 401);
  const upload = await fetch(`${URL_BASE}/form/csv-import`, { method: 'POST', headers: { authorization: AUTH }, body: form });
  check('csv: yukleme kabul edilir', upload.status, 200);
  for (let i = 0; i < 20 && query("SELECT count(*) FROM companies WHERE source_name = 'csv'") === '0'; i++) await sleep(1000);
  check('csv: yeni firma eklenir, dislanan geri gelmez', query("SELECT count(*) || ':' || min(company_name) FROM companies WHERE source_name = 'csv'"), '1:CSV Örnek Gıda');

  // WF-00: canli (webhook) bir calisma hata verince kaydedilir.
  query('REVOKE EXECUTE ON FUNCTION panel_open() FROM PUBLIC, app_user');
  await fetch(`${URL_BASE}/webhook/panel`, { headers: { authorization: AUTH } });
  for (let i = 0; i < 20 && query("SELECT count(*) FROM workflow_errors WHERE workflow_name = 'AI Lead Hunter'") === '0'; i++) await sleep(1000);
  check('hata workflow\'u hatayi kaydeder', query("SELECT count(*) FROM workflow_errors WHERE workflow_name = 'AI Lead Hunter'"), '1');
  query('GRANT EXECUTE ON FUNCTION panel_open() TO PUBLIC');

  // Kalicilik
  const before = query('SELECT (SELECT count(*) FROM companies) || \':\' || (SELECT count(*) FROM outreach)');
  dc(['down']);
  dc(['up', '-d', '--wait', 'n8n']);
  await ready();
  check('container silinip yeniden olusunca veri korunur', query('SELECT (SELECT count(*) FROM companies) || \':\' || (SELECT count(*) FROM outreach)'), before);

  console.log(`\nUCTAN UCA TEST GECTI: ${passed} kontrol`);
} finally {
  if (!process.argv.includes('--keep')) dc(['down', '-v', '--remove-orphans']);
}
