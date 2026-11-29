// Workflow JSON dosyalarini uretir:  node n8n/build.mjs
// Kaynak bu dosya ve code/*.js'dir. n8n arayuzunde yapilan degisiklikler
// bir sonraki kurulumda bu JSON'larla ezilir.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const lib = (file) => fs.readFileSync(path.join(here, 'code', file), 'utf8').replace(/\r\n/g, '\n');

const DB = { postgres: { id: 'lhCredPostgres01', name: 'LeadHunter DB' } };
const AI = { httpHeaderAuth: { id: 'lhCredAiHeader01', name: 'LeadHunter AI' } };
const PANEL = { httpBasicAuth: { id: 'lhCredPanelAuth1', name: 'LeadHunter Panel' } };
const ERROR_WF = 'lhWf00Error00001';
const USER_AGENT = 'ai-lead-hunter/1.1';

const node = (name, type, typeVersion, parameters, extra = {}) => ({ name, type: `n8n-nodes-base.${type}`, typeVersion, parameters, ...extra });
const manual = () => node('Elle çalıştır', 'manualTrigger', 1, {});
const schedule = (cron) => node('Zamanlama', 'scheduleTrigger', 1.2, { rule: { interval: [{ field: 'cronExpression', expression: cron }] } });
const code = (name, jsCode) => node(name, 'code', 2, { jsCode });
const sql = (name, query, params) => node(name, 'postgres', 2.6,
  { operation: 'executeQuery', query, options: params ? { queryReplacement: `={{ [ ${params} ] }}` } : {} },
  { credentials: DB });

const page = (name) => node(name, 'httpRequest', 4.2, {
  url: '={{ $json.url }}',
  sendHeaders: true,
  headerParameters: { parameters: [{ name: 'User-Agent', value: USER_AGENT }] },
  options: { timeout: 15000, response: { response: { fullResponse: true, neverError: true, responseFormat: 'file', outputPropertyName: 'data' } } },
}, { onError: 'continueRegularOutput' });

const aiCall = () => node('AI çağrısı', 'httpRequest', 4.2, {
  method: 'POST',
  url: '={{ $json.url }}',
  authentication: 'genericCredentialType',
  genericAuthType: 'httpHeaderAuth',
  sendHeaders: true,
  headerParameters: { parameters: [{ name: 'anthropic-version', value: '2026-10-21' }] },
  sendBody: true,
  specifyBody: 'json',
  jsonBody: '={{ JSON.stringify($json.body) }}',
  options: { timeout: 180000, batching: { batch: { batchSize: 1, batchInterval: 2000 } } },
}, { credentials: AI, onError: 'continueRegularOutput', retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 });

// triggers: ayni ilk dugume baglanan tetikleyiciler; chain: sirali dugumler.
function workflow(id, name, chains, settings = {}) {
  const nodes = [];
  const connections = {};
  chains.forEach(({ triggers, chain }, row) => {
    [...triggers, ...chain].forEach((n) => {
      const column = triggers.includes(n) ? 0 : chain.indexOf(n) + 1;
      const offset = triggers.includes(n) ? triggers.indexOf(n) * 120 : 0;
      nodes.push({ id: `${id}-${nodes.length}`, position: [column * 220, row * 320 + offset], ...n });
    });
    const link = (from, to) => { connections[from.name] = { main: [[{ node: to.name, type: 'main', index: 0 }]] }; };
    triggers.forEach((t) => link(t, chain[0]));
    chain.slice(1).forEach((n, i) => link(chain[i], n));
  });
  return {
    id, name, active: false, nodes, connections, pinData: {},
    settings: { executionOrder: 'v1', timezone: 'Europe/Istanbul', ...(id === ERROR_WF ? {} : { errorWorkflow: ERROR_WF }), ...settings },
  };
}
const single = (triggers, chain) => [{ triggers, chain }];

const workflows = {};

workflows['wf-00-error-handler'] = workflow(ERROR_WF, 'WF-00 Hata Kaydı', single(
  [node('Hata tetikleyici', 'errorTrigger', 1, {})],
  [sql('Hatayı yaz', 'SELECT log_error($1, $2, $3, $4)',
    `String($json.workflow?.name ?? '?'), String($json.execution?.lastNodeExecuted ?? $json.trigger?.error?.node?.name ?? '?'), String($json.execution?.error?.message ?? $json.trigger?.error?.message ?? 'bilinmeyen hata'), String($json.execution?.id ?? '')`)],
));

workflows['wf-01-company-discovery'] = workflow('lhWf01Discovry01', 'WF-01 Firma Keşfi', single(
  [schedule('0 7 * * *'), manual()],
  [
    sql('Bağlam', 'SELECT ctx_discovery() AS ctx'),
    code('Sorgu hazırla', `${lib('osm.js')}
const ctx = $input.first().json.ctx;
if (!(ctx.quota > 0)) return [];
return [{ json: { url: ctx.overpass_url, query: buildOverpassQuery(ctx.city), city: ctx.city, quota: ctx.quota } }];`),
    node('Overpass', 'httpRequest', 4.2, {
      method: 'POST',
      url: '={{ $json.url }}',
      sendHeaders: true,
      headerParameters: { parameters: [{ name: 'User-Agent', value: USER_AGENT }] },
      sendBody: true,
      contentType: 'form-urlencoded',
      bodyParameters: { parameters: [{ name: 'data', value: '={{ $json.query }}' }] },
      options: { timeout: 90000 },
    }, { retryOnFail: true, maxTries: 3, waitBetweenTries: 5000 }),
    code('Sonuçları dönüştür', `${lib('osm.js')}
const request = $('Sorgu hazırla').first().json;
const companies = parseOverpass($input.first().json, request.city);
return [{ json: { companies, quota: request.quota } }];`),
    sql('Kaydet', 'SELECT import_companies($1::jsonb, $2::int) AS eklenen', 'JSON.stringify($json.companies), $json.quota'),
  ],
));

workflows['wf-01b-csv-import'] = workflow('lhWf01bCsvImp001', 'WF-01b CSV İçe Aktarma', single(
  [node('CSV formu', 'formTrigger', 2.2, {
    path: 'csv-import',
    authentication: 'basicAuth',
    formTitle: 'Firma listesi yükle',
    formDescription: 'UTF-8 CSV. Sütunlar: company_name, website, city, sector, source_url',
    formFields: { values: [{ fieldLabel: 'Dosya', fieldType: 'file', acceptFileTypes: '.csv', multipleFiles: false, requiredField: true }] },
    options: {},
  }, { credentials: PANEL, webhookId: 'csv-import' })],
  [
    node('CSV oku', 'extractFromFile', 1, { operation: 'csv', binaryPropertyName: 'Dosya', options: { headerRow: true } }),
    code('Satırları hazırla', `const today = new Date().toISOString().slice(0, 10);
const pick = (row, ...names) => {
  for (const [key, value] of Object.entries(row)) {
    if (names.includes(key.replace(/^\\uFEFF/, '').trim().toLowerCase())) return String(value ?? '').trim();
  }
  return '';
};
const companies = $input.all().map(({ json: row }) => ({
  company_name: pick(row, 'company_name', 'firma_adi', 'firma'),
  website: pick(row, 'website', 'web_sitesi'),
  city: pick(row, 'city', 'sehir', 'il'),
  sector: pick(row, 'sector', 'sektor'),
  source_url: pick(row, 'source_url', 'kaynak') || 'csv-import:' + today,
  source_name: 'csv',
}));
return [{ json: { companies } }];`),
    sql('Kaydet', 'SELECT import_companies($1::jsonb, 5000) AS eklenen', 'JSON.stringify($json.companies)'),
  ],
));

workflows['wf-02-company-enrichment'] = workflow('lhWf02Enrich0001', 'WF-02 Firma İnceleme', single(
  [schedule('*/30 * * * *'), manual()],
  [
    sql('Bağlam', 'SELECT ctx_enrichment() AS ctx'),
    code('Adresleri hazırla', `${lib('site.js')}
return $input.first().json.ctx.companies.map((c) => ({ json: { id: c.id, url: safeUrl(c.website) || 'http://gecersiz.invalid/' } }));`),
    page('Ana sayfa'),
    code('Bağlantıları seç', `${lib('site.js')}
const requests = $('Adresleri hazırla').all();
const out = [];
const responses = $input.all();
for (let i = 0; i < responses.length; i++) {
  const { id, url } = requests[i].json;
  const res = responses[i];
  const type = String(res.json.headers?.['content-type'] ?? '');
  let html = '';
  if (res.json.statusCode >= 200 && res.json.statusCode < 300 && res.binary?.data && /html/i.test(type)) {
    const buffer = await this.helpers.getBinaryDataBuffer(i, 'data');
    html = decodeHtml(buffer.subarray(0, 600000), type);
  }
  const home = { url, text: extractText(html).slice(0, 4000), emails: roleEmails(html) };
  const links = html ? pickLinks(html, url) : [];
  if (links.length === 0) out.push({ json: { id, url: 'http://gecersiz.invalid/', home, skip: true } });
  links.forEach((link, n) => out.push({ json: { id, url: link, home: n === 0 ? home : null, skip: false } }));
}
return out;`),
    page('Alt sayfalar'),
    code('Birleştir', `${lib('site.js')}
const requests = $('Bağlantıları seç').all();
const responses = $input.all();
const companies = new Map();
for (let i = 0; i < responses.length; i++) {
  const req = requests[i].json;
  if (!companies.has(req.id)) companies.set(req.id, { id: req.id, home: null, pages: [], emails: [] });
  const company = companies.get(req.id);
  if (req.home) { company.home = req.home; company.emails.push(...req.home.emails); }
  const res = responses[i];
  const type = String(res.json.headers?.['content-type'] ?? '');
  if (!req.skip && res.json.statusCode >= 200 && res.json.statusCode < 300 && res.binary?.data && /html/i.test(type)) {
    const buffer = await this.helpers.getBinaryDataBuffer(i, 'data');
    const html = decodeHtml(buffer.subarray(0, 600000), type);
    company.pages.push({ url: req.url, text: extractText(html).slice(0, 3000) });
    company.emails.push(...roleEmails(html));
  }
}
return [...companies.values()].map((c) => {
  const homeOk = Boolean(c.home && c.home.text);
  const pages = homeOk ? [{ url: c.home.url, text: c.home.text }, ...c.pages.filter((p) => p.text)] : [];
  return { json: {
    id: c.id,
    site_text: pages.map((p) => 'URL: ' + p.url + '\\n' + p.text).join('\\n\\n'),
    evidence_urls: pages.map((p) => p.url),
    generic_email: c.emails[0] ?? '',
    description: homeOk ? c.home.text.slice(0, 300) : '',
  } };
});`),
    sql('Kaydet', 'SELECT save_enrichment($1::jsonb)', 'JSON.stringify($json)'),
  ],
));

workflows['wf-04-ai-lead-analysis'] = workflow('lhWf04Analysis01', 'WF-04 AI Analizi', single(
  [schedule('10 * * * *'), manual()],
  [
    sql('Bağlam', 'SELECT ctx_analysis() AS ctx'),
    code('İstekleri hazırla', `${lib('ai.js')}
const ctx = $input.first().json.ctx;
return ctx.companies.map((c) => {
  const prompt = analysisPrompt(c);
  return { json: {
    ...buildRequest(ctx.ai, prompt.system, prompt.user, prompt.schema),
    company_id: c.id, provider: ctx.ai.provider, model: ctx.ai.model, site_text: c.site_text, evidence_urls: c.evidence_urls,
  } };
});`),
    aiCall(),
    code('Doğrula', `${lib('ai.js')}
const requests = $('İstekleri hazırla').all();
return $input.all().map((item, i) => {
  const req = requests[i].json;
  const reply = parseReply(req.provider, item.json);
  const result = { company_id: req.company_id, model: req.model, input_tokens: reply.input_tokens, output_tokens: reply.output_tokens };
  if (reply.error) return { json: { ...result, error: reply.error } };
  try {
    return { json: { ...result, analysis: validateAnalysis(reply.data, req.site_text, req.evidence_urls) } };
  } catch (e) {
    return { json: { ...result, error: e.message } };
  }
});`),
    sql('Kaydet', 'SELECT save_analysis($1::jsonb)', 'JSON.stringify($json)'),
  ],
));

workflows['wf-05-lead-qualification'] = workflow('lhWf05Qualify001', 'WF-05 Puanlama', single(
  [schedule('25 * * * *'), manual()],
  [sql('Puanla', 'SELECT score_leads() AS puanlanan')],
));

workflows['wf-07-message-draft'] = workflow('lhWf07Draft00001', 'WF-07 Mesaj Taslağı', single(
  [schedule('40 8-18 * * *'), manual()],
  [
    sql('Bağlam', 'SELECT ctx_draft() AS ctx'),
    code('İstekleri hazırla', `${lib('ai.js')}
const ctx = $input.first().json.ctx;
return ctx.companies.map((c) => {
  const prompt = draftPrompt(c, ctx.sender);
  return { json: {
    ...buildRequest(ctx.ai, prompt.system, prompt.user, prompt.schema),
    company_id: c.id, provider: ctx.ai.provider, model: ctx.ai.model, sender_name: ctx.sender.name,
    target_role: c.analysis?.target_roles?.[0] ?? 'Şirket sahibi',
  } };
});`),
    aiCall(),
    code('Doğrula', `${lib('ai.js')}
const requests = $('İstekleri hazırla').all();
return $input.all().map((item, i) => {
  const req = requests[i].json;
  const reply = parseReply(req.provider, item.json);
  const result = { company_id: req.company_id, model: req.model, input_tokens: reply.input_tokens, output_tokens: reply.output_tokens, target_role: req.target_role };
  if (reply.error) return { json: { ...result, error: reply.error } };
  try {
    return { json: { ...result, ...validateDraft(reply.data, req.sender_name) } };
  } catch (e) {
    return { json: { ...result, error: e.message } };
  }
});`),
    sql('Kaydet', 'SELECT save_draft($1::jsonb)', 'JSON.stringify($json)'),
  ],
));

workflows['wf-10-reporting'] = workflow('lhWf10Report0001', 'WF-10 Raporlama', single(
  [schedule('50 23 * * *'), manual()],
  [sql('Rapor üret', "SELECT build_report('daily') AS gunluk, build_report('weekly') AS haftalik")],
));

const respond = (name) => node(name, 'respondToWebhook', 1.1, {
  respondWith: 'text',
  responseBody: '={{ $json.html }}',
  options: { responseHeaders: { entries: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }] } },
});
const render = (name) => code(name, `${lib('panel.js')}
return [{ json: { html: renderPanel($input.first().json.payload) } }];`);

workflows['wf-11-panel'] = workflow('lhWf11Panel00001', 'WF-11 Takip Paneli', [
  {
    triggers: [node('Panel aç', 'webhook', 2, { httpMethod: 'GET', path: 'panel', authentication: 'basicAuth', responseMode: 'responseNode', options: {} }, { credentials: PANEL, webhookId: 'lh-panel' })],
    chain: [sql('Panel verisi', 'SELECT panel_open() AS payload'), render('Sayfa'), respond('Yanıtla')],
  },
  {
    // Parolasiz: korumali cerceve parola basligini tasimadigi icin oturum anahtari SQL'de dogrulanir.
    triggers: [node('Panel işlemi', 'webhook', 2, { httpMethod: 'POST', path: 'panel-action', responseMode: 'responseNode', options: {} }, { webhookId: 'lh-panel-action' })],
    chain: [sql('İşlemi uygula', 'SELECT panel_post($1::jsonb) AS payload', 'JSON.stringify($json.body ?? {})'), render('Sonuç sayfası'), respond('Sonucu yanıtla')],
  },
], { saveDataSuccessExecution: 'none', saveManualExecutions: false });

const out = path.join(here, 'workflows');
fs.mkdirSync(out, { recursive: true });
for (const [file, content] of Object.entries(workflows)) {
  fs.writeFileSync(path.join(out, `${file}.json`), `${JSON.stringify(content, null, 2)}\n`);
}
console.log(`${Object.keys(workflows).length} workflow yazildi.`);
