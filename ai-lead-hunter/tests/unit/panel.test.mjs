import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { renderPanel } = load('panel.js', ['renderPanel']);
const evil = '<script>alert(1)</script>"\'';
const payload = {
  token: 'tok123', message: '',
  data: {
    paused: false, base_url: 'http://localhost:5678', config_warning: null,
    counts: { firma: 1, bekleyen_inceleme: 0, analiz: 1, dislanan: 0 }, reports: [], errors: [{ workflow: evil, message: evil, at: 'x' }],
    drafts: [{
      outreach_id: 3, company_id: 9, status: 'draft', company_name: evil, city: 'Bursa', website: 'javascript:alert(1)', summary: evil,
      draft_text: '</textarea>' + evil, target_role: 'Genel Müdür', personalization_reason: evil, lead_score: 81,
      evidence: [{ claim: evil, quote: evil, url: 'javascript:x' }], contact: null,
    }],
    active: [],
  },
};

test('tum dis veri kacirilir', () => {
  const html = renderPanel(payload);
  assert.doesNotMatch(html, /<script>alert/);
  assert.equal(html.split('</textarea>').length, 2);
  assert.doesNotMatch(html, /href="\s*javascript:/i);
});

test('formlar mutlak adrese ve oturum anahtariyla gider', () => {
  const html = renderPanel(payload);
  assert.match(html, /action="http:\/\/localhost:5678\/webhook\/panel-action"/);
  assert.match(html, /name="token" value="tok123"/);
  assert.match(html, /name="outreach_id" value="3"/);
});

test('LinkedIn arama baglantisi kullanicinin tiklayacagi bir adrestir', () => {
  assert.match(renderPanel(payload), /href="https:\/\/www\.linkedin\.com\/search\/results\/people\/\?keywords=/);
});

test('takip mesaji satirlariyla ve kacirilarak gosterilir, not uzunlugu yazilir', () => {
  const html = renderPanel({ ...payload, data: { ...payload.data, followup: 'Birinci satır\nİkinci </textarea><b>satır' } });
  assert.match(html, /Birinci satır\nİkinci &lt;\/textarea&gt;&lt;b&gt;satır/);
  assert.match(html, /Bağlantı notu \(\d+ karakter\)/);
  assert.doesNotMatch(renderPanel(payload), /kabul edilince/);
});

test('gecersiz oturumda yalnizca mesaj gosterilir', () => {
  const html = renderPanel({ token: '', data: null, message: 'Oturum gecersiz' });
  assert.match(html, /Oturum gecersiz/);
  assert.doesNotMatch(html, /<form/);
});
