import express from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', true);
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// ============================================================
// Dynamic Admin School Logo for Link Previews (og:image / favicon / manifest)
// ============================================================
let firebaseProjectId = '';
let firestoreDatabaseId = '';
try {
  const cfgRaw = fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8');
  const cfg = JSON.parse(cfgRaw);
  firebaseProjectId = cfg.projectId || '';
  firestoreDatabaseId = cfg.firestoreDatabaseId || '';
} catch {
  // ignore if config file is missing
}

let cachedLogo: { url: string; version: number; fetchedAt: number } = {
  url: '',
  version: 0,
  fetchedAt: 0,
};
const LOGO_CACHE_TTL_MS = 60 * 1000;

async function fetchAdminSchoolLogo(forceRefresh = false): Promise<{ url: string; version: number }> {
  const now = Date.now();
  if (!forceRefresh && cachedLogo.fetchedAt > 0 && now - cachedLogo.fetchedAt < LOGO_CACHE_TTL_MS) {
    return { url: cachedLogo.url, version: cachedLogo.version };
  }
  if (!firebaseProjectId || !firestoreDatabaseId) {
    return { url: '', version: 0 };
  }

  try {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseProjectId
    )}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/school_info/main`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timer);

    if (!resp.ok) {
      cachedLogo = { ...cachedLogo, fetchedAt: now };
      return { url: cachedLogo.url, version: cachedLogo.version };
    }

    const docJson = (await resp.json()) as {
      fields?: { logoUrl?: { stringValue?: string } };
      updateTime?: string;
    };
    const rawUrl = (docJson?.fields?.logoUrl?.stringValue || '').trim();
    const cleanUrl = rawUrl === '/icon.svg' ? '' : rawUrl;
    const version = docJson?.updateTime ? Date.parse(docJson.updateTime) || now : now;

    cachedLogo = { url: cleanUrl, version, fetchedAt: now };
    return { url: cleanUrl, version };
  } catch {
    cachedLogo = { ...cachedLogo, fetchedAt: now };
    return { url: cachedLogo.url, version: cachedLogo.version };
  }
}

function getRequestOrigin(req: express.Request): string {
  const protoHeader = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const hostHeader = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const proto = protoHeader || req.protocol || 'https';
  const host = hostHeader || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildDynamicLogoMetaTags(req: express.Request, logo: { url: string; version: number }): string {
  if (!logo.url) {
    return '<meta name="twitter:card" content="summary" />';
  }
  const absLogoUrl = /^https?:\/\//i.test(logo.url)
    ? logo.url
    : `${getRequestOrigin(req)}/api/school-logo?v=${logo.version}`;
  const safeUrl = escapeHtmlAttr(absLogoUrl);
  return [
    `<meta property="og:image" content="${safeUrl}" />`,
    `<meta property="og:image:secure_url" content="${safeUrl}" />`,
    `<meta property="og:image:alt" content="আদর্শ শিশু কানন স্কুল লোগো" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image" content="${safeUrl}" />`,
    `<link id="app-favicon" rel="icon" href="${safeUrl}" />`,
    `<link id="app-shortcut-icon" rel="shortcut icon" href="${safeUrl}" />`,
    `<link rel="apple-touch-icon" href="${safeUrl}" />`,
  ].join('\n    ');
}

function injectDynamicLogoMeta(html: string, req: express.Request, logo: { url: string; version: number }): string {
  const metaTags = buildDynamicLogoMetaTags(req, logo);
  if (html.includes('<!-- DYNAMIC_SCHOOL_LOGO_META -->')) {
    return html.replace('<!-- DYNAMIC_SCHOOL_LOGO_META -->', metaTags);
  }
  return html.replace('</head>', `    ${metaTags}\n  </head>`);
}

// Serve admin's uploaded logo image bytes (or redirect to external URL) — never a demo logo
app.get('/api/school-logo', async (_req, res) => {
  const logo = await fetchAdminSchoolLogo();
  if (!logo.url) {
    return res.status(404).end();
  }
  if (/^https?:\/\//i.test(logo.url)) {
    return res.redirect(302, logo.url);
  }
  const dataMatch = logo.url.match(/^data:(image\/(?:png|jpeg|jpg|webp|gif|svg\+xml));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!dataMatch) {
    return res.status(404).end();
  }
  const mimeType = dataMatch[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : dataMatch[1].toLowerCase();
  const buffer = Buffer.from(dataMatch[2], 'base64');
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
  return res.send(buffer);
});

app.post('/api/school-logo/refresh', async (_req, res) => {
  const logo = await fetchAdminSchoolLogo(true);
  res.json({ ok: true, hasLogo: Boolean(logo.url), version: logo.version });
});

// Dynamic PWA manifest using admin's real logo (zero demo logo fallback)
app.get('/manifest.webmanifest', async (req, res) => {
  const logo = await fetchAdminSchoolLogo();
  const absLogoUrl = logo.url
    ? /^https?:\/\//i.test(logo.url)
      ? logo.url
      : `${getRequestOrigin(req)}/api/school-logo?v=${logo.version}`
    : '';
  const iconType = logo.url.startsWith('data:image/jpeg') || logo.url.startsWith('data:image/jpg')
    ? 'image/jpeg'
    : logo.url.startsWith('data:image/webp')
    ? 'image/webp'
    : logo.url.startsWith('data:image/svg+xml')
    ? 'image/svg+xml'
    : 'image/png';

  const manifest = {
    id: '/',
    name: 'আদর্শ শিশু কানন স্কুল',
    short_name: 'আদর্শ শিশু কানন স্কুল',
    description: 'কাশিম বাজার, সুন্দরগঞ্জ, গাইবান্ধার আদর্শ শিশু কানন স্কুলের অফিসিয়াল ওয়েবসাইট ও অ্যাপ',
    theme_color: '#1e3a8a',
    background_color: '#1e3a8a',
    display: 'standalone',
    orientation: 'portrait-primary',
    start_url: '/',
    scope: '/',
    icons: absLogoUrl
      ? [
          { src: absLogoUrl, sizes: '192x192', type: iconType, purpose: 'any' },
          { src: absLogoUrl, sizes: '512x512', type: iconType, purpose: 'any' },
          { src: absLogoUrl, sizes: '512x512', type: iconType, purpose: 'maskable' },
        ]
      : [],
  };

  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  return res.send(JSON.stringify(manifest, null, 2));
});

// Health / status endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Adarsha School API',
    model: 'gemini-helium',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// AI School Helpdesk endpoint (Interactions API with gemini-helium)
app.post('/api/helpdesk', async (req, res) => {
  try {
    const { messages, question, schoolContext } = req.body ?? {};
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'Gemini API key is not configured on the server.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const clamp = (v: unknown, max: number) =>
      typeof v === 'string' ? v.trim().slice(0, max) : '';

    const infoSummary = schoolContext?.schoolInfo
      ? [
          `ঠিকানা: ${clamp(schoolContext.schoolInfo.address, 300)}`,
          `ফোন: ${clamp(schoolContext.schoolInfo.contactPhone, 40)}`,
          `হোয়াটসঅ্যাপ: ${clamp(schoolContext.schoolInfo.whatsappNumber, 40)}`,
          `ইমেইল: ${clamp(schoolContext.schoolInfo.contactEmail, 160)}`,
          `সংক্ষিপ্ত পরিচিতি: ${clamp(schoolContext.schoolInfo.about, 1000)}`,
          `ইতিহাস: ${clamp(schoolContext.schoolInfo.history, 1200)}`,
          `লক্ষ্য (Mission): ${clamp(schoolContext.schoolInfo.mission, 600)}`,
          `দৃষ্টিভঙ্গি (Vision): ${clamp(schoolContext.schoolInfo.vision, 600)}`,
          Array.isArray(schoolContext.schoolInfo.facilities) && schoolContext.schoolInfo.facilities.length > 0
            ? `সুযোগ-সুবিধা: ${schoolContext.schoolInfo.facilities.slice(0, 15).map((f: unknown) => clamp(f, 150)).filter(Boolean).join('; ')}`
            : '',
        ].filter(Boolean).join('\n')
      : 'আদর্শ শিশু কানন স্কুল, কাশিম বাজার, সুন্দরগঞ্জ, গাইবান্ধা। স্থাপিত: ২০১১ ইং।';

    const noticesSummary = Array.isArray(schoolContext?.notices) && schoolContext.notices.length > 0
      ? schoolContext.notices
          .slice(0, 10)
          .map((n: any, i: number) => `${i + 1}. [${clamp(n?.date, 40)}] ${clamp(n?.title, 200)} — ${clamp(n?.content, 300)}`)
          .join('\n')
      : 'বর্তমানে কোনো প্রকাশিত নোটিশ সংরক্ষিত নেই।';

    const classRoutinesSummary = Array.isArray(schoolContext?.classRoutines) && schoolContext.classRoutines.length > 0
      ? schoolContext.classRoutines
          .slice(0, 20)
          .map((r: any) => `- ${clamp(r?.className, 40)} | ${clamp(r?.day, 40)} | ${clamp(r?.subject, 120)} | সময়: ${clamp(r?.time, 60)} | শিক্ষক: ${clamp(r?.teacherName, 100)}`)
          .join('\n')
      : 'বর্তমানে কোনো ক্লাস রুটিন যুক্ত করা হয়নি।';

    const examRoutinesSummary = Array.isArray(schoolContext?.examRoutines) && schoolContext.examRoutines.length > 0
      ? schoolContext.examRoutines
          .slice(0, 20)
          .map((r: any) => `- ${clamp(r?.className, 40)} | ${clamp(r?.date, 60)} | ${clamp(r?.subject, 120)} | সময়: ${clamp(r?.time, 60)} | কক্ষ: ${clamp(r?.room, 40)}`)
          .join('\n')
      : 'বর্তমানে কোনো পরীক্ষার রুটিন যুক্ত করা হয়নি।';

    const publishedResultsCount = Number(schoolContext?.publishedResultsCount) || 0;

    const systemInstruction = `তুমি "আদর্শ স্কুল হেল্পডেস্ক" (Adarsha School Helpdesk AI) — "আদর্শ শিশু কানন স্কুল, কাশিম বাজার, সুন্দরগঞ্জ, গাইবান্ধা"-এর অফিসিয়াল ভার্চুয়াল তথ্য ও সহায়তা প্রতিনিধি।

নিয়মাবলি:
1. শুধুমাত্র সহজ, ভদ্র, পরিষ্কার ও নির্ভুল বাংলায় উত্তর দাও (প্রশ্ন ইংরেজিতে হলে ইংরেজিতে উত্তর দিতে পারো)।
2. নিচে দেওয়া লাইভ স্কুল তথ্যের ভিত্তিতেই উত্তর দাও। যে তথ্য এখানে দেওয়া নেই (যেমন নির্দিষ্ট ফি, আসন সংখ্যা, শিক্ষকের ব্যক্তিগত ফোন নম্বর বা কোনো শিক্ষার্থীর ব্যক্তিগত তথ্য), সে বিষয়ে কখনোই অনুমান করে ভুল তথ্য দেবে না; বরং নম্রভাবে জানাও যে সঠিক তথ্যের জন্য স্কুল অফিস বা প্রদত্ত ফোন/হোয়াটসঅ্যাপ নম্বরে যোগাযোগ করতে হবে।
3. ওয়েবসাইটের যেকোনো সেকশন সম্পর্কে জানতে চাইলে পরিষ্কারভাবে গাইড করো:
   - ভর্তি হতে: "ভর্তির আবেদন" পেজ থেকে অনলাইনে ফর্ম পূরণ ও রসিদ সংগ্রহ করা যায়।
   - রুটিন দেখতে: "রুটিন সমূহ" পেজে ক্লাস ও পরীক্ষার রুটিন পাওয়া যাবে।
   - ফলাফল দেখতে: "ফলাফল" পেজে শ্রেণি, রোল বা নাম দিয়ে মার্কশিট দেখা ও প্রিন্ট করা যায় (বর্তমানে প্রকাশিত ফলাফল সংখ্যা: ${publishedResultsCount}টি)।
   - ছুটির আবেদন করতে: "স্কুল টুলস" -> "ছুটির আবেদন" ট্যাব থেকে অনলাইনে ছুটির আবেদন জমা দিয়ে ট্র্যাকিং রসিদ নেওয়া যায়।
   - GPA হিসাব করতে: "স্কুল টুলস" -> "GPA ক্যালকুলেটর" ব্যবহার করে কাস্টম গ্রেডিং স্কেলে GPA/CGPA বের করা যায়।
4. উত্তর সংক্ষিপ্ত, গুছানো ও বুলেট পয়েন্টযুক্ত রাখো।

=== লাইভ স্কুল পরিচিতি ও যোগাযোগ ===
${infoSummary}

=== সাম্প্রতিক প্রকাশিত নোটিশ ===
${noticesSummary}

=== ক্লাস রুটিন সারসংক্ষেপ ===
${classRoutinesSummary}

=== পরীক্ষার রুটিন সারসংক্ষেপ ===
${examRoutinesSummary}`;

    const historyLines: string[] = [];
    if (Array.isArray(messages) && messages.length > 0) {
      for (const m of messages.slice(-10)) {
        const text = clamp(m?.text, 1500);
        if (!text) continue;
        const speaker = m?.role === 'assistant' ? 'হেল্পডেস্ক' : 'ব্যবহারকারী';
        historyLines.push(`${speaker}: ${text}`);
      }
    }

    const latestQuestion = clamp(question, 1500);
    if (!latestQuestion && historyLines.length === 0) {
      return res.status(400).json({ error: 'অনুগ্রহ করে একটি প্রশ্ন লিখুন।' });
    }

    const promptInput =
      historyLines.length > 0
        ? `আগের কথোপকথন:\n${historyLines.join('\n\n')}\n\n${latestQuestion ? `সর্বশেষ প্রশ্ন:\nব্যবহারকারী: ${latestQuestion}` : 'সর্বশেষ প্রশ্নের উত্তর দাও।'}`
        : latestQuestion;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptInput,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const reply =
      interaction.output_text?.trim() ||
      'দুঃখিত, এই মুহূর্তে উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে প্রশ্নটি আবার করুন।';

    return res.json({ reply });
  } catch (error: any) {
    console.error('Gemini School Helpdesk API Error:', error);
    const msg =
      error?.message ||
      'স্কুল হেল্পডেস্ক সার্ভারে সাময়িক সমস্যা দেখা দিয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।';
    return res.status(500).json({ error: msg });
  }
});

// Server entry point setup:
// In dev: mount Vite middlewares
// In prod: serve static dist files
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      plugins: [
        {
          name: 'disable-hmr-client-ws',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('vite/dist/client/client.mjs')) {
              return code
                .replace(
                  'transport.connect(createHMRHandler(handleMessage));',
                  '/* HMR WebSocket disabled in middlewareMode */'
                )
                .replace(
                  'throw new Error("send was called before connect");',
                  'return;'
                )
                .replace(
                  'ws.send(JSON.stringify(data));',
                  'ws?.send(JSON.stringify(data));'
                );
            }
            return null;
          },
        },
      ],
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // Inject admin's live logo into HTML responses so link previews (WhatsApp/Facebook/etc.) show real logo in dev too
    app.use(async (req, res, next) => {
      const reqPath = req.path;
      const isHtmlNav =
        req.method === 'GET' &&
        !reqPath.startsWith('/api/') &&
        !reqPath.startsWith('/@') &&
        !reqPath.startsWith('/src/') &&
        !reqPath.startsWith('/node_modules/') &&
        (reqPath === '/' || (!path.extname(reqPath) && (req.headers.accept || '').includes('text/html')));
      if (!isHtmlNav) return next();

      try {
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf8');
        const [transformed, logo] = await Promise.all([
          vite.transformIndexHtml(req.originalUrl, template),
          fetchAdminSchoolLogo(),
        ]);
        const html = injectDynamicLogoMeta(transformed, req, logo);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (e) {
        next(e);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const serveHtmlWithLogo = async (req: express.Request, res: express.Response) => {
      const indexFile = path.join(distDir, 'index.html');
      const template = fs.readFileSync(indexFile, 'utf8');
      const logo = await fetchAdminSchoolLogo();
      const html = injectDynamicLogoMeta(template, req, logo);
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
    };
    app.get('/', serveHtmlWithLogo);
    app.get('/index.html', serveHtmlWithLogo);
    app.use(express.static(distDir, { index: false }));
    app.get('*', serveHtmlWithLogo);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Adarsha School Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
