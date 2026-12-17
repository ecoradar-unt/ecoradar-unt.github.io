#!/usr/bin/env node
/**
 * EcoRadar — Recolector Editorial en Tiempo Real
 * Jerarquía geográfica: 1) Trujillo / La Libertad, 2) Perú, 3) Latinoamérica, 4) Mundo.
 * Sin dependencias externas (Node.js 18+).
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '..', 'data', 'eco-data.json');

const FEEDS = [
  {
    id: 'trujillo-lalibertad',
    name: 'Trujillo y La Libertad',
    category: 'regional',
    region: 'trujillo',
    url: 'https://news.google.com/rss/search?q=(Trujillo+OR+%22La+Libertad%22+OR+Huanchaco+OR+Moche+OR+Salaverry)+(ambiental+OR+contaminaci%C3%B3n+OR+reciclaje+OR+lluvias+OR+SENAMHI+OR+OEFA+OR+agua+OR+playas)&hl=es-419&gl=PE&ceid=PE:es-419',
    maxItems: 8,
  },
  {
    id: 'mongabay-peru',
    name: 'Mongabay Latam · Perú',
    category: 'biodiversidad',
    region: 'peru',
    url: 'https://es.mongabay.com/tag/peru/feed/',
    maxItems: 10,
  },
  {
    id: 'el-nino-pe',
    name: 'El Niño · ENFEN / SENAMHI Perú',
    category: 'el-nino',
    region: 'peru',
    url: 'https://news.google.com/rss/search?q=(%22Fen%C3%B3meno+del+Ni%C3%B1o%22+OR+ENFEN+OR+SENAMHI+OR+%22Ni%C3%B1o+Costero%22)+Per%C3%BA&hl=es-419&gl=PE&ceid=PE:es-419',
    maxItems: 8,
  },
  {
    id: 'ing-ambiental-pe',
    name: 'Ingeniería Ambiental · Perú',
    category: 'ingenieria',
    region: 'peru',
    url: 'https://news.google.com/rss/search?q=(%22ingenier%C3%ADa+ambiental%22+OR+%22gesti%C3%B3n+ambiental%22+OR+OEFA+OR+MINAM+OR+%22residuos+s%C3%B3lidos%22+OR+%22calidad+del+aire%22)+Per%C3%BA&hl=es-419&gl=PE&ceid=PE:es-419',
    maxItems: 7,
  },
  {
    id: 'mongabay-latam',
    name: 'Mongabay Latam',
    category: 'latam',
    region: 'latam',
    url: 'https://es.mongabay.com/feed/',
    maxItems: 8,
  },
  {
    id: 'onu-clima',
    name: 'ONU Noticias · Clima',
    category: 'mundo',
    region: 'mundo',
    url: 'https://news.un.org/feed/subscribe/es/news/topic/climate-change/feed/rss.xml',
    maxItems: 6,
  },
  {
    id: 'efeverde',
    name: 'EFE Verde',
    category: 'mundo',
    region: 'mundo',
    url: 'https://efeverde.com/feed/',
    maxItems: 6,
  },
];

const FALLBACK_IMAGES = {
  regional: [
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1200&q=80',
  ],
  'el-nino': [
    'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1518837695005-2083093ee35b?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1527482797697-8795b05a13fe?auto=format&fit=crop&w=1200&q=80',
  ],
  ingenieria: [
    'https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1509391366360-2e959784a276?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=1200&q=80',
  ],
  biodiversidad: [
    'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1200&q=80',
  ],
  latam: [
    'https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
  ],
  mundo: [
    'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1569163139599-0f4517e36f51?auto=format&fit=crop&w=1200&q=80',
  ],
};

const CURATED_VIDEOS = [
  {
    id: 'el-nino-explained',
    youtubeId: 'WPA-KpldDVc',
    title: '¿Qué es el Fenómeno del Niño y cómo altera las costas del Pacífico y Perú?',
    source: 'Met Office · Ciencia Climática',
    duration: '03:20',
    category: 'Fenómeno del Niño',
    description:
      'Explicación visual de los vientos alisios, el calentamiento superficial del océano Pacífico y sus efectos en lluvias y sequías en Sudamérica y la costa peruana.',
  },
  {
    id: 'wind-energy-eng',
    youtubeId: 'xy9nj94xvKA',
    title: 'Cómo la Ingeniería Eólica transforma el viento en energía limpia',
    source: 'TED-Ed · Ingeniería',
    duration: '05:02',
    category: 'Ingeniería Ambiental',
    description:
      'Principios aerodinámicos y de ingeniería detrás de los modernos aerogeneradores y cómo reducen la huella de carbono industrial.',
  },
  {
    id: 'circular-economy',
    youtubeId: 'zCRKvDyyHmI',
    title: 'Economía Circular: rediseñando la industria para cero residuos',
    source: 'Ellen MacArthur Foundation',
    duration: '03:48',
    category: 'Ingeniería Industrial y Ambiental',
    description:
      'Cómo la ingeniería industrial y ambiental se unen para eliminar desperdicios, regenerar ecosistemas y crear ciclos productivos sostenibles.',
  },
  {
    id: 'nasa-earth-climate',
    youtubeId: 'G4H1N_yXBiA',
    title: 'Cómo funciona el Cambio Climático: evidencia satelital global',
    source: 'National Geographic',
    duration: '03:05',
    category: 'Clima Global',
    description:
      'Evidencia visual de alto impacto sobre el efecto invernadero, el calentamiento oceánico y su relación directa con fenómenos extremos.',
  },
];

function decodeHtmlEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8216;/g, '‘')
    .replace(/&#8220;/g, '“')
    .replace(/&#8221;/g, '”')
    .replace(/&#8211;/g, '–')
    .replace(/&#8212;/g, '—')
    .replace(/&hellip;/g, '…')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)));
}

function stripHtml(str = '') {
  return decodeHtmlEntities(str)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block, tag) {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(regex);
  return match ? match[1].trim() : '';
}

function extractImageFromItem(rawItem, descRaw, contentRaw) {
  const mediaMatch = rawItem.match(/<media:content[^>]+url=["']([^"']+)["']/i);
  if (mediaMatch && /^https?:\/\//i.test(mediaMatch[1])) return mediaMatch[1];

  const thumbMatch = rawItem.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i);
  if (thumbMatch && /^https?:\/\//i.test(thumbMatch[1])) return thumbMatch[1];

  const encMatch = rawItem.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i);
  if (encMatch && /^https?:\/\//i.test(encMatch[1])) return encMatch[1];

  const htmlSource = decodeHtmlEntities(`${contentRaw} ${descRaw}`);
  const imgMatch = htmlSource.match(/<img[^>]+src=["']([^"']+)["']/i);
  if (imgMatch && /^https?:\/\//i.test(imgMatch[1]) && !imgMatch[1].includes('googleusercontent.com/proxy')) {
    return imgMatch[1];
  }
  return null;
}

function extractParagraphs(contentRaw, descRaw) {
  const raw = decodeHtmlEntities(contentRaw || descRaw || '');
  const pMatches = raw.match(/<p[^>]*>[\s\S]*?<\/p>/gi);
  if (pMatches && pMatches.length > 0) {
    const cleanPs = pMatches
      .map((p) => stripHtml(p))
      .filter((p) => p.length > 45 && !/^leer más|read more|la entrada .* apareció primero/i.test(p));
    if (cleanPs.length > 0) return cleanPs.slice(0, 4);
  }
  const plain = stripHtml(raw);
  return plain.length > 40 ? [plain] : [];
}

function detectRegion(title, summary, defaultRegion) {
  const text = `${title} ${summary}`.toLowerCase();
  if (/trujillo|la libertad|huanchaco|moche|salaverry|virú|chavimochic|pacasmayo|chepén|otuzco|sánchez carrión/.test(text)) {
    return 'trujillo';
  }
  if (/perú|peruano|peruana|lima|piura|lambayeque|tumbes|ancash|áncash|arequipa|cusco|loreto|madre de dios|ucayali|cajamarca|senamhi|enfen|minam|oefa|sernanp|serfor|imarpe|ana\b/.test(text)) {
    return 'peru';
  }
  if (defaultRegion === 'trujillo' || defaultRegion === 'peru') return defaultRegion;
  if (/latinoam|sudamér|américa latina|amazonía|amazonas|andes|ecuador|colombia|chile|bolivia|brasil|argentina|méxico|panamá|costa rica|pacífico sur/.test(text)) {
    return 'latam';
  }
  return defaultRegion || 'mundo';
}

function regionOrderScore(region) {
  if (region === 'trujillo') return 400;
  if (region === 'peru') return 300;
  if (region === 'latam') return 150;
  return 0;
}

function inferImpact(title, summary, category) {
  const text = `${title} ${summary}`.toLowerCase();
  if (
    /emergencia|alerta roja|extremo|desastre|incendio|inundaci|derrame|crítico|crisis|récord|severo|huaico|sequía|colapso|amenaza|ilegal/.test(
      text
    )
  ) {
    return 'critico';
  }
  if (
    category === 'el-nino' ||
    /niño|niña|enfen|senamhi|oefa|minam|contaminación|glaciar|deforestación|emisiones|agua|océano/.test(text)
  ) {
    return 'alto';
  }
  return 'relevante';
}

function inferEngineeringAngle(title, category) {
  const text = `${title}`.toLowerCase();
  if (/niño|niña|lluvia|inundaci|huaico|senamhi|enfen/.test(text) || category === 'el-nino') {
    return 'Impacto directo en gestión de riesgos hídricos, infraestructura resiliente y planificación de contingencias industriales ante anomalías térmicas.';
  }
  if (/agua|río|mar|océano|contaminación|derrame|residuo|plástico|minería/.test(text)) {
    return 'Clave para sistemas de tratamiento de efluentes, monitoreo de estándares de calidad ambiental (ECA) y economía circular en procesos productivos.';
  }
  if (/energía|eólica|solar|emisiones|carbono|clima|calentamiento/.test(text)) {
    return 'Directamente vinculado a eficiencia energética, transición a renovables, huella de carbono corporativa y cumplimiento de metas ESG.';
  }
  return 'Relevante para la evaluación de impacto ambiental (EIA), conservación de ecosistemas y gestión sostenible en Ingeniería Industrial y Ambiental.';
}

function parseRssXml(xml, feed) {
  const items = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
  const fallbackPool = FALLBACK_IMAGES[feed.category] || FALLBACK_IMAGES.regional;

  for (let idx = 0; idx < Math.min(itemMatches.length, feed.maxItems); idx++) {
    const rawItem = itemMatches[idx];
    let title = stripHtml(extractTag(rawItem, 'title'));
    const link = stripHtml(extractTag(rawItem, 'link'));
    const pubDateRaw = stripHtml(extractTag(rawItem, 'pubDate'));
    const sourceTag = stripHtml(extractTag(rawItem, 'source'));
    const descRaw = extractTag(rawItem, 'description');
    const contentRaw = extractTag(rawItem, 'content:encoded');

    if (!title || !link) continue;

    let source = sourceTag || feed.name;
    const dashIndex = title.lastIndexOf(' - ');
    if (dashIndex > 20 && !sourceTag) {
      source = title.slice(dashIndex + 3).trim();
      title = title.slice(0, dashIndex).trim();
    } else if (dashIndex > 20 && sourceTag && title.endsWith(` - ${sourceTag}`)) {
      title = title.slice(0, dashIndex).trim();
    }

    const paragraphs = extractParagraphs(contentRaw, descRaw);
    let lead = paragraphs[0] || stripHtml(descRaw);
    if (!lead || lead.toLowerCase() === title.toLowerCase() || lead.length < 40) {
      lead = `Reporte periodístico de ${source} sobre actualidad ambiental en ${feed.name}. Abre el enlace oficial para consultar el informe completo.`;
    }
    if (lead.length > 240) {
      lead = lead.slice(0, 237).trimEnd() + '…';
    }

    const bodyParagraphs =
      paragraphs.length >= 2
        ? paragraphs.map((p) => (p.length > 480 ? p.slice(0, 477).trimEnd() + '…' : p))
        : [
            lead,
            `Esta cobertura de ${source} presenta información verificable sobre la situación ambiental actual. Puedes revisar las cifras y fuentes completas en la publicación original.`,
          ];

    const extractedImg = extractImageFromItem(rawItem, descRaw, contentRaw);
    const hasRealPhoto = Boolean(extractedImg);
    const imageUrl = extractedImg || fallbackPool[idx % fallbackPool.length];

    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : new Date();
    const isoDate = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const region = detectRegion(title, lead, feed.region);
    const impact = inferImpact(title, lead, feed.category);

    items.push({
      id: `${feed.id}-${Buffer.from(link).toString('base64url').slice(0, 12)}`,
      title,
      summary: lead,
      paragraphs: bodyParagraphs,
      engineeringAngle: inferEngineeringAngle(title, feed.category),
      url: link,
      source,
      imageUrl,
      hasRealPhoto,
      region,
      category: feed.category,
      impact,
      publishedAt: isoDate,
    });
  }

  return items;
}

async function fetchWithTimeout(url, timeoutMs = 13000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'EcoRadar-UNT/2.1 (Universidad Nacional de Trujillo)',
        Accept: 'application/rss+xml, application/xml, application/json, text/xml, */*',
      },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchNasaEonet() {
  const res = await fetchWithTimeout(
    'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=16'
  );
  const json = await res.json();
  return (json.events || []).map((ev) => {
    const latestGeo = ev.geometry?.[ev.geometry.length - 1] || {};
    const coords = Array.isArray(latestGeo.coordinates) ? latestGeo.coordinates : null;
    const cat = ev.categories?.[0] || { id: 'other', title: 'Evento Natural' };
    const sourceUrl = ev.sources?.[0]?.url || ev.link || 'https://eonet.gsfc.nasa.gov/';
    return {
      id: ev.id,
      title: ev.title,
      categoryId: cat.id,
      categoryTitle: cat.title,
      date: latestGeo.date || new Date().toISOString(),
      coordinates: coords,
      url: sourceUrl,
      source: ev.sources?.[0]?.id || 'NASA EONET',
    };
  });
}

async function fetchTrujilloTelemetry() {
  const weatherUrl =
    'https://api.open-meteo.com/v1/forecast?latitude=-8.1116&longitude=-79.0288&current=temperature_2m,relative_humidity_2m,wind_speed_10m,cloud_cover&timezone=America%2FLima';
  const airUrl =
    'https://air-quality-api.open-meteo.com/v1/air-quality?latitude=-8.1116&longitude=-79.0288&current=us_aqi,pm10,pm2_5,uv_index&timezone=America%2FLima';

  const [wRes, aRes] = await Promise.all([fetchWithTimeout(weatherUrl), fetchWithTimeout(airUrl)]);
  const [weather, air] = await Promise.all([wRes.json(), aRes.json()]);

  return {
    location: 'Trujillo, La Libertad, Perú',
    latitude: -8.1116,
    longitude: -79.0288,
    currentWeather: weather.current || null,
    currentAir: air.current || null,
  };
}

async function main() {
  console.log('🌍 EcoRadar: Recolectando noticias (1° Trujillo/Perú -> 2° Latam -> 3° Mundo)...');

  const newsResults = await Promise.allSettled(
    FEEDS.map(async (feed) => {
      const res = await fetchWithTimeout(feed.url);
      const xml = await res.text();
      return parseRssXml(xml, feed);
    })
  );

  const allNews = [];
  const seenTitles = new Set();

  for (let i = 0; i < newsResults.length; i++) {
    const r = newsResults[i];
    if (r.status === 'fulfilled') {
      const realPhotos = r.value.filter((x) => x.hasRealPhoto).length;
      console.log(`  ✔ ${FEEDS[i].name}: ${r.value.length} noticias (${realPhotos} con foto original)`);
      for (const item of r.value) {
        const key = item.title.toLowerCase().slice(0, 62);
        if (!seenTitles.has(key)) {
          seenTitles.add(key);
          allNews.push(item);
        }
      }
    } else {
      console.warn(`  ⚠ Error en ${FEEDS[i].name}: ${r.reason?.message}`);
    }
  }

  // Orden estricto: 1° Trujillo/Perú (priorizando foto real e impacto), 2° Latam, 3° Mundo
  allNews.sort((a, b) => {
    const tierA = regionOrderScore(a.region);
    const tierB = regionOrderScore(b.region);
    if (tierA !== tierB) return tierB - tierA;

    const photoBonusA = a.hasRealPhoto ? 20 : 0;
    const photoBonusB = b.hasRealPhoto ? 20 : 0;
    const impactBonusA = a.impact === 'critico' ? 12 : a.impact === 'alto' ? 6 : 0;
    const impactBonusB = b.impact === 'critico' ? 12 : b.impact === 'alto' ? 6 : 0;

    const scoreA = photoBonusA + impactBonusA + new Date(a.publishedAt).getTime() / 864000000;
    const scoreB = photoBonusB + impactBonusB + new Date(b.publishedAt).getTime() / 864000000;
    return scoreB - scoreA;
  });

  // Asegurar que la portada principal (índice 0) sea la noticia de Perú/Trujillo con foto original más fuerte
  const bestPeruHeroIdx = allNews.findIndex(
    (n) => (n.region === 'peru' || n.region === 'trujillo') && n.hasRealPhoto
  );
  if (bestPeruHeroIdx > 0) {
    const [heroItem] = allNews.splice(bestPeruHeroIdx, 1);
    allNews.unshift(heroItem);
  }

  let nasaEvents = [];
  try {
    nasaEvents = await fetchNasaEonet();
    console.log(`  ✔ NASA EONET: ${nasaEvents.length} eventos activos`);
  } catch (err) {
    console.warn(`  ⚠ Error NASA EONET: ${err.message}`);
  }

  let telemetry = null;
  try {
    telemetry = await fetchTrujilloTelemetry();
    console.log('  ✔ Open-Meteo Trujillo: telemetría obtenida');
  } catch (err) {
    console.warn(`  ⚠ Error Open-Meteo: ${err.message}`);
  }

  const payload = {
    updatedAt: new Date().toISOString(),
    institution: {
      university: 'Universidad Nacional de Trujillo (UNT)',
      school: 'Escuela Profesional de Ingeniería Industrial',
      course: 'Ingeniería Ambiental — 8vo Ciclo',
      professor: 'Dr. Ing. Jorge Enrique Medina Rodríguez',
    },
    telemetry,
    nasaEvents,
    videos: CURATED_VIDEOS,
    news: allNews,
    officialLinks: [
      { name: 'ENFEN — Fenómeno El Niño Perú', url: 'https://enfen.imarpe.gob.pe/' },
      { name: 'SENAMHI Perú — Avisos Meteorológicos', url: 'https://www.senamhi.gob.pe/' },
      { name: 'Mongabay Latam · Perú', url: 'https://es.mongabay.com/tag/peru/' },
      { name: 'MINAM — Ministerio del Ambiente', url: 'https://www.gob.pe/minam' },
      { name: 'OEFA — Fiscalización Ambiental', url: 'https://www.gob.pe/oefa' },
      { name: 'ONU Noticias — Cambio Climático', url: 'https://news.un.org/es/news/topic/climate-change' },
      { name: 'EFE Verde — Medio Ambiente', url: 'https://efeverde.com/' },
      { name: 'NASA Earth Observatory (EONET)', url: 'https://eonet.gsfc.nasa.gov/' },
    ],
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`\n✅ Portada principal: [${allNews[0]?.region?.toUpperCase()}] ${allNews[0]?.title}`);
  console.log(`✅ Guardado en ${OUTPUT_PATH} (${allNews.length} noticias).`);
}

main().catch((err) => {
  console.error('❌ Error fatal:', err);
  process.exit(1);
});
