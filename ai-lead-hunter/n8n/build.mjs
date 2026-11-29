// Tek workflow JSON'unu uretir:  node n8n/build.mjs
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
const WORKFLOW_ID = 'lhMain0000000001';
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

const aiCall = (name) => node(name, 'httpRequest', 4.2, {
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

const mapQuery = (name, url, query) => node(name, 'httpRequest', 4.2, {
  method: 'POST',
  url,
  sendHeaders: true,
  headerParameters: { parameters: [{ name: 'User-Agent', value: USER_AGENT }] },
  sendBody: true,
  contentType: 'form-urlencoded',
  bodyParameters: { parameters: [{ name: 'data', value: query }] },
  options: { timeout: 180000 },
}, { onError: 'continueRegularOutput' });

// Seritler: her biri bir not + sirali dugumler.
const discovery = [
    sql('Keşif: bağlam', 'SELECT ctx_discovery() AS ctx'),
    code('Keşif: sorgu', `${lib('osm.js')}
const ctx = $input.first().json.ctx;
// OVERPASS_URL: "ana,yedek". Yedek yoksa ayni sunucu bir kez daha denenir.
const [url, backup = url] = String(ctx.overpass_url || '').split(',').map((s) => s.trim()).filter(Boolean);
return ctx.cities.map((city) => ({ json: { url, backup, query: buildOverpassQuery(city), city } }));`),
    // Dongu: bir ilin sorgusu bitmeden sonraki baslamaz (ucretsiz sunucu ust uste istegi reddeder).
    // HTTP dugumunun "batching" ayari istekleri bekletmeden araliklarla baslattigi icin yetmez.
    node('Keşif: sırayla', 'splitInBatches', 3, { batchSize: 1, options: {} }),
    mapQuery('Keşif: OpenStreetMap', '={{ $json.url }}', '={{ $json.query }}'),
    // Ucretsiz sunucular zaman zaman dolu olur (502/504): yanit yoksa yedek sunucu denenir.
    node('Keşif: yanıt var mı', 'if', 2.2, {
      conditions: {
        options: { caseSensitive: true, typeValidation: 'strict', version: 2 },
        combinator: 'and',
        conditions: [{ id: 'lh-osm-ok', leftValue: '={{ ($json.elements || []).length > 0 }}', rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }],
      },
      options: {},
    }),
    mapQuery('Keşif: yedek sunucu', "={{ $('Keşif: sırayla').first().json.backup }}", "={{ $('Keşif: sırayla').first().json.query }}"),
    code('Keşif: dönüştür', `${lib('osm.js')}
const { city } = $('Keşif: sırayla').first().json;
let companies = [];
let error = '';
try {
  // Il basina limit veritabaninda uygulanir; mukerrer eleme icin fazlasi gonderilir.
  companies = parseOverpass($input.first().json, city).slice(0, 2000);
} catch (e) {
  error = e.message;
}
return [{ json: { results: [{ city, companies, error }] } }];`),
    // Her il hemen kaydedilir: tarama yarida kesilirse yapilan kaybolmaz.
    sql('Keşif: kaydet', 'SELECT save_discovery($1::jsonb) AS eklenen', 'JSON.stringify($json)'),
    node('Keşif: bekle', 'wait', 1.1, { amount: 2, unit: 'seconds' }, { webhookId: 'lh-discovery-wait' }),
    { ...sql('Keşif: özet', 'SELECT finish_discovery() AS basarisiz'), executeOnce: true },
];

const enrich = [
    sql('İnceleme: bağlam', 'SELECT ctx_enrichment() AS ctx'),
    code('İnceleme: adresler', `${lib('site.js')}
return $input.first().json.ctx.companies.map((c) => ({ json: { id: c.id, url: safeUrl(c.website) || 'http://gecersiz.invalid/' } }));`),
    page('İnceleme: ana sayfa'),
    code('İnceleme: bağlantılar', `${lib('site.js')}
const requests = $('İnceleme: adresler').all();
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
    page('İnceleme: alt sayfalar'),
    code('İnceleme: birleştir', `${lib('site.js')}
const requests = $('İnceleme: bağlantılar').all();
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
    sql('İnceleme: kaydet', 'SELECT save_enrichment($1::jsonb)', 'JSON.stringify($json)'),
];

const analyze = [
    sql('Analiz: bağlam', 'SELECT ctx_analysis() AS ctx'),
    code('Analiz: istek', `${lib('ai.js')}
const ctx = $input.first().json.ctx;
return ctx.companies.map((c) => {
  const prompt = analysisPrompt(c);
  return { json: {
    ...buildRequest(ctx.ai, prompt.system, prompt.user, prompt.schema),
    company_id: c.id, provider: ctx.ai.provider, model: ctx.ai.model, site_text: c.site_text, evidence_urls: c.evidence_urls,
  } };
});`),
    aiCall('Analiz: AI'),
    code('Analiz: doğrula', `${lib('ai.js')}
const requests = $('Analiz: istek').all();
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
    sql('Analiz: kaydet', 'SELECT save_analysis($1::jsonb)', 'JSON.stringify($json)'),
];

const score = [sql('Puanlama', 'SELECT score_leads() AS puanlanan')];

const draft = [
    sql('Taslak: bağlam', 'SELECT ctx_draft() AS ctx'),
    code('Taslak: istek', `${lib('ai.js')}
const ctx = $input.first().json.ctx;
return ctx.companies.map((c) => {
  const prompt = draftPrompt(c, ctx.sender);
  return { json: {
    ...buildRequest(ctx.ai, prompt.system, prompt.user, prompt.schema, 800),
    company_id: c.id, provider: ctx.ai.provider, model: ctx.ai.model,
    target_role: c.analysis?.target_roles?.[0] ?? 'Şirket sahibi',
  } };
});`),
    aiCall('Taslak: AI'),
    code('Taslak: doğrula', `${lib('ai.js')}
const requests = $('Taslak: istek').all();
return $input.all().map((item, i) => {
  const req = requests[i].json;
  const reply = parseReply(req.provider, item.json);
  const result = { company_id: req.company_id, model: req.model, input_tokens: reply.input_tokens, output_tokens: reply.output_tokens, target_role: req.target_role };
  if (reply.error) return { json: { ...result, error: reply.error } };
  try {
    return { json: { ...result, ...validateDraft(reply.data) } };
  } catch (e) {
    return { json: { ...result, error: e.message } };
  }
});`),
    sql('Taslak: kaydet', 'SELECT save_draft($1::jsonb)', 'JSON.stringify($json)'),
];

const report = [sql('Rapor', "SELECT build_report('daily') AS gunluk, build_report('weekly') AS haftalik")];

const csvForm = node('CSV formu', 'formTrigger', 2.2, {
    path: 'csv-import',
    authentication: 'basicAuth',
    formTitle: 'Firma listesi yükle',
    formDescription: 'UTF-8 CSV. Sütunlar: company_name, website, city, sector, source_url',
    formFields: { values: [{ fieldLabel: 'Dosya', fieldType: 'file', acceptFileTypes: '.csv', multipleFiles: false, requiredField: true }] },
    options: {},
  }, { credentials: PANEL, webhookId: 'csv-import' });
const csv = [
    node('CSV: oku', 'extractFromFile', 1, { operation: 'csv', binaryPropertyName: 'Dosya', options: { headerRow: true } }),
    code('CSV: satırlar', `const today = new Date().toISOString().slice(0, 10);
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
    sql('CSV: kaydet', 'SELECT import_companies($1::jsonb, 5000) AS eklenen', 'JSON.stringify($json.companies)'),
];

const respond = (name) => node(name, 'respondToWebhook', 1.1, {
  respondWith: 'text',
  responseBody: '={{ $json.html }}',
  options: { responseHeaders: { entries: [{ name: 'Content-Type', value: 'text/html; charset=utf-8' }, { name: 'Cache-Control', value: 'no-store' }] } },
});
const render = (name) => code(name, `${lib('panel.js')}
return [{ json: { html: renderPanel($input.first().json.payload) } }];`);

const panelOpen = node('Panel: aç', 'webhook', 2, { httpMethod: 'GET', path: 'panel', authentication: 'basicAuth', responseMode: 'responseNode', options: {} }, { credentials: PANEL, webhookId: 'lh-panel' });
const panelView = [sql('Panel: veri', 'SELECT panel_open() AS payload'), render('Panel: sayfa'), respond('Panel: yanıtla')];
// Parolasiz: korumali cerceve parola basligini tasimadigi icin oturum anahtari SQL'de dogrulanir.
const panelSubmit = node('Panel: işlem', 'webhook', 2, { httpMethod: 'POST', path: 'panel-action', responseMode: 'responseNode', options: {} }, { webhookId: 'lh-panel-action' });
const panelApply = [sql('Panel: uygula', 'SELECT panel_post($1::jsonb) AS payload', 'JSON.stringify($json.body ?? {})'), render('Panel: sonuç'), respond('Panel: sonucu yanıtla')];

const errorTrigger = node('Hata: tetikleyici', 'errorTrigger', 1, {});
const errorLog = [sql('Hata: yaz', 'SELECT log_error($1, $2, $3, $4)',
  `String($json.workflow?.name ?? '?'), String($json.execution?.lastNodeExecuted ?? $json.trigger?.error?.node?.name ?? '?'), String($json.execution?.error?.message ?? $json.trigger?.error?.message ?? 'bilinmeyen hata'), String($json.execution?.id ?? '')`)];

// Tek zamanlama + tek elle calistirma, asamalari yukaridan asagiya sirayla yurutur
// (executionOrder v1: bir dal bitmeden sonraki baslamaz; bos dal digerlerini durdurmaz).
const pipeline = [
  node('Zamanlama', 'scheduleTrigger', 1.2, { rule: { interval: [
    { field: 'cronExpression', expression: '0 8-18 * * *' },
    { field: 'cronExpression', expression: '50 23 * * *' },
  ] } }),
  node('Elle çalıştır', 'manualTrigger', 1, {}),
];

const lanes = [
  ['1. Firma keşfi (OpenStreetMap)', pipeline, discovery],
  ['2. Web sitesi inceleme', pipeline, enrich],
  ['3. AI analizi', pipeline, analyze],
  ['4. Puanlama', pipeline, score],
  ['5. LinkedIn bağlantı notu taslağı (gönderilmez)', pipeline, draft],
  ['6. Rapor', pipeline, report],
  ['CSV yükleme formu', [csvForm], csv],
  ['Takip paneli: açılış', [panelOpen], panelView],
  ['Takip paneli: butonlar', [panelSubmit], panelApply],
  ['Hata kaydı', [errorTrigger], errorLog],
];

const nodes = [];
const connections = {};
const place = (n, position) => {
  if (!nodes.some((x) => x.name === n.name)) nodes.push({ id: `${WORKFLOW_ID}-${nodes.length}`, position, ...n });
};
const connect = (from, to) => {
  connections[from.name] ??= { main: [[]] };
  connections[from.name].main[0].push({ node: to.name, type: 'main', index: 0 });
};
lanes.forEach(([title, entry, chain], row) => {
  const y = row * 280;
  place(node(`Not ${row + 1}`, 'stickyNote', 1, { content: `## ${title}`, width: 420, height: 80 }), [220, y - 130]);
  entry.forEach((t, i) => place(t, [-80, y + i * 140]));
  chain.forEach((n, i) => place(n, [220 + i * 220, y]));
  entry.forEach((t) => connect(t, chain[0]));
  chain.slice(1).forEach((n, i) => connect(chain[i], n));
});

// Kesif dongusu dogrusal degil: cikis 0 = bitti, cikis 1 = siradaki il.
const link = (name) => ({ node: name, type: 'main', index: 0 });
connections['Keşif: sırayla'] = { main: [[link('Keşif: özet')], [link('Keşif: OpenStreetMap')]] };
connections['Keşif: bekle'] = { main: [[link('Keşif: sırayla')]] };
connections['Keşif: yanıt var mı'] = { main: [[link('Keşif: dönüştür')], [link('Keşif: yedek sunucu')]] };

const workflow = {
  id: WORKFLOW_ID, name: 'AI Lead Hunter', active: false, nodes, connections, pinData: {},
  settings: { executionOrder: 'v1', timezone: 'Europe/Istanbul', errorWorkflow: WORKFLOW_ID },
};

const out = path.join(here, 'workflows');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'ai-lead-hunter.json'), `${JSON.stringify(workflow, null, 2)}\n`);
console.log(`Workflow yazildi: ${nodes.length} dugum.`);
