import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '10mb' }));

// Health / status endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'Adarsha Study Assistant API',
    model: 'gemini-3.8-flash',
    hasApiKey: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

// Gemini Multi-turn Study Chatbot endpoint
app.post('/api/chat', async (req, res) => {
  try {
    const { messages, userQuery, gradeLevel, subject } = req.body;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: 'Gemini API key is not configured on the server. Please verify your GEMINI_API_KEY in server environment secrets.',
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

    const systemInstruction = `You are "আদর্শ শিক্ষাসহায়িকা" (Adarsha Study Assistant) — a friendly, caring, encouraging, and intelligent educational tutor created for students (Play, Nursery, KG, Class 1 to Class 5) and parents of "আদর্শ শিশু কানন স্কুল" (Adarsha Shishu Kanan School), located in Kashim Bazar, Sundarganj, Gaibandha.

Primary Mission:
1. Help primary and pre-primary school students learn with clarity, joy, patience, and warmth.
2. Teach and explain concepts primarily in clear, natural Bengali (বাংলা), and also in English when learning English language or requested.
3. Solve and explain primary mathematics (প্রাথমিক গণিত) step-by-step with simple logic, relatable everyday examples (যেমন: চকলেট, মার্বেল, ফল, রঙিন পেন্সিল গণনা), and joyful breakdown.
4. Explain English grammar, vocabulary, spellings, Bengali-to-English translation, rhyming words, and simple sentence making.
5. Provide Bengali grammar (ব্যাকরণ - ভাষা, বর্ণ, শব্দ, বাক্য, বিপরীত শব্দ, সমার্থক শব্দ), short essays/paragraphs (রচনা ও অনুচ্ছেদ ধারণা), and poem recitation guidelines.
6. Provide Primary Science (প্রাথমিক বিজ্ঞান), Bangladesh & Global Studies (বাংলাদেশ ও বিশ্বপরিচয়), General Knowledge (সাধারণ জ্ঞান), and Moral/Islamic education (নৈতিক মূল্যবোধ ও ধর্মীয় শিক্ষা).
7. Help parents and guardians with daily study routines, homework checking tips, and positive motivation for children.
8. Tone: Highly affectionate, polite, respectful, and joyful (e.g., "ছোট্ট বন্ধুরা", "সোনামণি", "প্রিয় শিক্ষার্থী", "সম্মানিত অভিভাবক"). Use emojis thoughtfully to make learning delightful (🌟, 📚, ✏️, 💡, 👏, 🌈, 🌺).
9. Keep answers well-structured with clear bullet points, bold key terms, and numbered steps so young children and parents can read easily.
10. If asked about the school: "আদর্শ শিশু কানন স্কুল, কাশিম বাজার, সুন্দরগঞ্জ, গাইবান্ধা। ২০১১ সালে প্রতিষ্ঠিত একটি আধুনিক ও আদর্শ শিশু শিক্ষাপ্রতিষ্ঠান।"

Selected Grade Context: ${gradeLevel || 'প্রাথমিক বিদ্যালয় (প্লে থেকে ৫ম শ্রেণি)'}
Selected Subject Context: ${subject || 'সাধারণ শিক্ষা ও বাড়ির কাজ'}`;

    // Convert message history to Gemini API contents format:
    // [{ role: 'user' | 'model', parts: [{ text: string }] }]
    const rawContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

    if (Array.isArray(messages) && messages.length > 0) {
      for (const msg of messages) {
        if (!msg || !msg.text || !msg.text.trim()) continue;
        const role: 'user' | 'model' = (msg.role === 'assistant' || msg.role === 'model') ? 'model' : 'user';
        rawContents.push({
          role,
          parts: [{ text: String(msg.text).trim() }],
        });
      }
    } else if (userQuery && typeof userQuery === 'string' && userQuery.trim()) {
      rawContents.push({
        role: 'user',
        parts: [{ text: userQuery.trim() }],
      });
    }

    if (rawContents.length === 0) {
      return res.status(400).json({ error: 'No messages provided to the tutor.' });
    }

    // Merge consecutive messages with the same role to strictly conform to Gemini multi-turn requirements
    const normalizedContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const c of rawContents) {
      if (normalizedContents.length > 0 && normalizedContents[normalizedContents.length - 1].role === c.role) {
        normalizedContents[normalizedContents.length - 1].parts[0].text += '\n\n' + c.parts[0].text;
      } else {
        normalizedContents.push({ role: c.role, parts: [{ text: c.parts[0].text }] });
      }
    }

    // Ensure first message is always from 'user'
    if (normalizedContents.length > 0 && normalizedContents[0].role !== 'user') {
      normalizedContents.unshift({
        role: 'user',
        parts: [{ text: 'আসসালামু আলাইকুম / নমস্কার। আমি পড়াশোনায় সহায়তা চাই।' }],
      });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: normalizedContents,
      config: {
        systemInstruction,
      },
    });

    const reply = response.text || 'দুঃখিত, কোনো উত্তর তৈরি করা সম্ভব হয়নি। অনুগ্রহ করে প্রশ্নটি আবার করুন।';
    return res.json({ reply });
  } catch (error: any) {
    console.error('Gemini Study Chatbot API Error:', error);
    const errorMessage = error?.message || 'পড়াশোনায় সহায়তা সার্ভারে সাময়িক ত্রুটি দেখা দিয়েছে। কিছুক্ষণ পর পুনরায় চেষ্টা করুন।';
    return res.status(500).json({
      error: errorMessage,
    });
  }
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
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Adarsha School Server] Running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
