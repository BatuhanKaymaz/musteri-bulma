import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import * as q from './queries.mjs';

const OKUMA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const json = (veri) => ({ content: [{ type: 'text', text: JSON.stringify(veri, null, 2) }] });
const hata = (mesaj) => ({ isError: true, content: [{ type: 'text', text: mesaj }] });

// Her arac sorguyu calistirir; veritabani hatasini baglanti bilgisi sizdirmadan bildirir.
function arac(calistir) {
  return async (girdi) => {
    try {
      const sonuc = await calistir(girdi);
      return sonuc === null ? hata('Kayit bulunamadi.') : json(sonuc);
    } catch (e) {
      return hata(`Veritabani sorgusu basarisiz: ${String(e.message ?? e).slice(0, 200)}`);
    }
  };
}

export function createServer(db) {
  const server = new McpServer({ name: 'lead-hunter', version: '1.0.0' });
  const kayit = (ad, tanim, calistir) =>
    server.registerTool(ad, { ...tanim, annotations: { ...OKUMA, title: tanim.title } }, arac(calistir));

  kayit('en_iyi_firmalar', {
    title: 'En yuksek puanli firmalar',
    description: 'Yapay zeka puanina gore en iyi firmalari listeler (dislananlar haric). Sehir ve en dusuk puan ile suzulebilir.',
    inputSchema: {
      limit: z.number().int().min(1).max(50).default(10).describe('Kac firma (en cok 50)'),
      min_puan: z.number().int().min(0).max(100).default(50).describe('En dusuk puan (0-100)'),
      sehir: z.string().max(60).optional().describe('Yalnizca bu sehir, ornek: Ankara'),
    },
  }, ({ limit, min_puan, sehir }) => q.enIyiFirmalar(db, { limit, minPuan: min_puan, sehir }));

  kayit('firma_ara', {
    title: 'Firma ara',
    description: 'Firma adinda gecen metne gore arar (buyuk/kucuk harf ve Turkce karakter farki onemsiz). Dislanan firmalar da gorunur.',
    inputSchema: {
      sorgu: z.string().trim().min(2).max(80).describe('Firma adinin bir parcasi'),
      limit: z.number().int().min(1).max(50).default(20),
    },
  }, ({ sorgu, limit }) => q.firmaAra(db, { sorgu, limit }));

  kayit('firma_detay', {
    title: 'Firma detayi',
    description: 'Bir firmanin bilgileri, son AI analizi, mesaj taslagi ve durum gecmisi. Kisi (contacts) verisi icermez.',
    inputSchema: { id: z.number().int().positive().describe('Firma numarasi (en_iyi_firmalar veya firma_ara cikti verir)') },
  }, ({ id }) => q.firmaDetay(db, { id }));

  kayit('bekleyen_taslaklar', {
    title: 'Gonderilmeyi bekleyen taslaklar',
    description: 'Durumu "draft" olan LinkedIn taslaklari, puana gore. Sistem mesaj gondermez; gonderimi kullanici elle yapar.',
    inputSchema: { limit: z.number().int().min(1).max(50).default(10) },
  }, ({ limit }) => q.bekleyenTaslaklar(db, { limit }));

  kayit('durum_ozeti', {
    title: 'Genel durum ozeti',
    description: 'Firma sayilari, inceleme ve temas durumlari ile ortalama puan.',
    inputSchema: {},
  }, () => q.durumOzeti(db));

  kayit('son_rapor', {
    title: 'Son gunluk/haftalik rapor',
    description: 'Sistemin urettigi en son raporu getirir.',
    inputSchema: { tur: z.enum(['daily', 'weekly']).default('weekly').describe('daily: gunluk, weekly: haftalik') },
  }, ({ tur }) => q.sonRapor(db, { tur }));

  kayit('yapay_zeka_kullanimi', {
    title: 'Yapay zeka kullanimi',
    description: 'Gunluk ve modele gore cagri sayisi, basarisiz cagri ve token toplamlari (maliyet takibi).',
    inputSchema: { gun: z.number().int().min(1).max(90).default(7).describe('Son kac gun') },
  }, ({ gun }) => q.yapayZekaKullanimi(db, { gun }));

  return server;
}
