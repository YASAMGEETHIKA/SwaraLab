import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client for text / JSON coaching plans
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client for speech transcription (gemini-3.5-transcribe) and TTS (gemini-3.8-flash-lite-tts)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/mp3',
  'audio/mpeg',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/m4a',
  'audio/aac',
]);

function normalizeAudioMime(mime: string): string {
  const clean = mime.split(';')[0].trim().toLowerCase();
  if (clean === 'audio/mpeg') return 'audio/mp3';
  if (clean === 'audio/x-wav' || clean === 'audio/wave') return 'audio/wav';
  if (clean === 'audio/m4a') return 'audio/mp4';
  return clean;
}

const app = express();
app.use(express.json({ limit: '20mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.GEMINI_API_KEY),
    hasDavaInferenceServer: Boolean(process.env.DAVA_INFERENCE_URL),
  });
});

// Check status of optional deployed PyTorch DAVA / DAVA-Pro FastAPI inference server
app.get('/api/dava-status', async (_req: Request, res: Response) => {
  const baseUrl = (process.env.DAVA_INFERENCE_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    res.json({
      configured: false,
      modelLoaded: false,
      message: 'DAVA_INFERENCE_URL not configured. Run training/inference_api.py after training on VocalSet.',
    });
    return;
  }
  try {
    const resp = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(4000) });
    if (!resp.ok) {
      res.status(502).json({ configured: true, modelLoaded: false, message: `Inference server returned ${resp.status}.` });
      return;
    }
    const data = (await resp.json()) as Record<string, unknown>;
    res.json({ configured: true, ...data });
  } catch (err: unknown) {
    res.status(502).json({
      configured: true,
      modelLoaded: false,
      message: err instanceof Error ? err.message : 'Unable to reach DAVA inference server.',
    });
  }
});

// Proxy audio clip to the real PyTorch DAVA / DAVA-Pro FastAPI server (never fakes predictions)
app.post('/api/dava-predict', async (req: Request, res: Response) => {
  const baseUrl = (process.env.DAVA_INFERENCE_URL || '').trim().replace(/\/+$/, '');
  if (!baseUrl) {
    res.status(503).json({
      error:
        'Trained DAVA inference server is not connected. Set DAVA_INFERENCE_URL to your deployed training/inference_api.py endpoint.',
    });
    return;
  }
  try {
    const { audioBase64, mimeType, fileName } = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      fileName?: unknown;
    };
    if (typeof audioBase64 !== 'string' || audioBase64.length < 16) {
      res.status(400).json({ error: 'Missing valid base64 audio payload.' });
      return;
    }
    if (audioBase64.length > 18_000_000) {
      res.status(413).json({ error: 'Audio payload exceeds 12 MB limit.' });
      return;
    }
    const buffer = Buffer.from(audioBase64, 'base64');
    const safeMime = typeof mimeType === 'string' ? mimeType.split(';')[0].trim() : 'audio/wav';
    const safeName = typeof fileName === 'string' ? fileName.slice(0, 80) : 'clip.wav';

    const form = new FormData();
    form.append('file', new Blob([buffer], { type: safeMime }), safeName);

    const upstream = await fetch(`${baseUrl}/predict`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(30000),
    });
    const text = await upstream.text();
    if (!upstream.ok) {
      res.status(upstream.status).json({ error: text || 'DAVA inference failed.' });
      return;
    }
    res.json(JSON.parse(text));
  } catch (err: unknown) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach DAVA inference server.',
    });
  }
});

// Step 5: AI Vocal Coach — analyzes detected mistakes and returns structured corrective drills
app.post('/api/coach', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      songTitle?: unknown;
      raagaName?: unknown;
      bpm?: unknown;
      pitchAccuracyPct?: unknown;
      raagaAdherencePct?: unknown;
      rhythmStabilityPct?: unknown;
      tempoDriftBpm?: unknown;
      avgLatencyMs?: unknown;
      aestheticScore?: unknown;
      dominantTechnique?: unknown;
      mistakes?: unknown;
      nativeLanguage?: unknown;
      nativeLanguageName?: unknown;
    };

    const songTitle = typeof body.songTitle === 'string' ? body.songTitle.slice(0, 120) : 'Vocal Session';
    const raagaName = typeof body.raagaName === 'string' ? body.raagaName.slice(0, 80) : 'General Scale';
    const mistakes = Array.isArray(body.mistakes) ? body.mistakes.slice(0, 12) : [];
    const langCode = typeof body.nativeLanguage === 'string' ? body.nativeLanguage.slice(0, 12) : 'en';
    const langName =
      typeof body.nativeLanguageName === 'string' ? body.nativeLanguageName.slice(0, 40) : 'English';

    const prompt = [
      `Analyze this singing session for "${songTitle}" in ${raagaName} (${Number(body.bpm) || 96} BPM).`,
      `Performance metrics:`,
      `- Pitch Accuracy: ${Number(body.pitchAccuracyPct) || 0}%`,
      `- Raaga Adherence: ${Number(body.raagaAdherencePct) || 0}%`,
      `- Rhythm Stability: ${Number(body.rhythmStabilityPct) || 0}%`,
      `- Tempo Drift: ${Number(body.tempoDriftBpm) || 0} BPM`,
      `- Monitoring Latency: ${Number(body.avgLatencyMs) || 0} ms`,
      `- Aesthetic Score (DAVA scale 0-1): ${Number(body.aestheticScore) || 0}`,
      `- Dominant Technique: ${typeof body.dominantTechnique === 'string' ? body.dominantTechnique : 'Straight'}`,
      `Detected mistakes (up to 12):`,
      JSON.stringify(mistakes),
      `Produce a concrete, actionable vocal coaching plan teaching the singer exactly how to fix their raaga/swara tuning, rhythm onsets, tempo stability, monitoring latency, and vocal technique (referencing VocalSet concepts like Straight, Vibrato, Belt, Breathy, Trill, Fry where helpful). Keep each string crisp and practical.`,
      `IMPORTANT: Write ALL text field values (summary, priorityFocus, breathingTip, raagaGuidance, rhythmAndTempoTip, latencyAdvice, techniqueCue, every drill title/duration/steps/targetMetric, and encouragement) in ${langName} (${langCode}).`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are a master vocal coach trained in both Hindustani/Carnatic raaga pedagogy and contemporary vocal science (DAVA multi-task vocal analysis). Write every coaching string clearly in ${langName} (${langCode}). Return only valid structured JSON matching the requested schema.`,
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            priorityFocus: { type: 'string' },
            breathingTip: { type: 'string' },
            raagaGuidance: { type: 'string' },
            rhythmAndTempoTip: { type: 'string' },
            latencyAdvice: { type: 'string' },
            techniqueCue: { type: 'string' },
            drills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  duration: { type: 'string' },
                  steps: { type: 'string' },
                  targetMetric: { type: 'string' },
                },
                required: ['title', 'duration', 'steps', 'targetMetric'],
              },
            },
            encouragement: { type: 'string' },
          },
          required: [
            'summary',
            'priorityFocus',
            'breathingTip',
            'raagaGuidance',
            'rhythmAndTempoTip',
            'latencyAdvice',
            'techniqueCue',
            'drills',
            'encouragement',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Model returned an empty coaching response.' });
      return;
    }

    const parsed = JSON.parse(raw) as Record<string, unknown>;
    res.json({
      ...parsed,
      generatedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to generate coaching plan.';
    console.error('[/api/coach] error:', message);
    res.status(500).json({ error: message });
  }
});

// Step 2: Audio lyric transcription with native-vs-English language rule
app.post('/api/transcribe', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const { audioBase64, mimeType, nativeLanguage, songLanguage, durationSec } = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      nativeLanguage?: unknown;
      songLanguage?: unknown;
      durationSec?: unknown;
    };

    if (typeof audioBase64 !== 'string' || audioBase64.length < 16) {
      res.status(400).json({ error: 'Missing valid base64 audio payload.' });
      return;
    }
    if (audioBase64.length > 18_000_000) {
      res.status(413).json({ error: 'Audio file is too large (limit ~12 MB).' });
      return;
    }

    const rawMime = typeof mimeType === 'string' ? mimeType : 'audio/mp3';
    if (!ALLOWED_AUDIO_MIMES.has(rawMime.split(';')[0].trim().toLowerCase())) {
      res.status(400).json({ error: `Unsupported audio MIME type: ${rawMime}` });
      return;
    }
    const normalizedMime = normalizeAudioMime(rawMime);
    const safeNative = typeof nativeLanguage === 'string' ? nativeLanguage.slice(0, 12) : 'en';
    const safeSongLang = typeof songLanguage === 'string' ? songLanguage.slice(0, 12) : 'auto';
    const safeDuration =
      typeof durationSec === 'number' && Number.isFinite(durationSec) && durationSec > 0
        ? Math.min(600, durationSec)
        : 0;

    // 1. Run dedicated ASR (gemini-3.5-transcribe) for crisp multi-language lyric wording
    let rawTranscript = '';
    try {
      const transcribeRes = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: normalizedMime,
          },
          {
            type: 'text',
            text: 'Transcribe ONLY the sung lyrics verbatim in their original spoken language script, separating each sung line cleanly.',
          },
        ],
        store: false,
      });
      rawTranscript = transcribeRes.output_text?.trim() ?? '';
    } catch (asrErr) {
      console.warn('[/api/transcribe] ASR step skipped, falling back to multimodal audio timing:', asrErr);
    }

    // 2. Listen DIRECTLY to the audio in gemini-helium to extract EXACT line-by-line startSec/endSec
    //    (skipping instrumental intros, beats, music breaks, and outros!)
    const durationHint =
      safeDuration > 0
        ? `Exact audio duration: ${safeDuration.toFixed(1)} seconds (${Math.floor(safeDuration / 60)}:${(safeDuration % 60).toFixed(1).padStart(4, '0')}). All timestamps MUST stay strictly within 0.0 to ${safeDuration.toFixed(1)}.`
        : 'Listen to the entire audio from start (0.0s) to finish.';

    const promptParts = [
      durationHint,
      `User dashboard native language code: "${safeNative}".`,
      `User-indicated song language (if not auto): "${safeSongLang}".`,
      rawTranscript
        ? `Reference lyric text from speech recognizer (use this to keep spelling accurate, but trust the AUDIO directly for EXACT timing):\n${rawTranscript}`
        : 'No reference transcript available; transcribe directly from the audio.',
      [
        'TASK: Align the sung lyrics LINE BY LINE directly against the AUDIO above.',
        '1. Find the EXACT second (`introEndSec`) when the singer FIRST starts singing words (NOT when background music/drums/flute/guitar starts!).',
        '2. Split into short, singable melodic lines (~3 to 8 words per line). Do NOT merge verses together.',
        '3. For EVERY line, listen carefully and set `startSec` to the exact second the FIRST syllable of that line is sung, and `endSec` to the exact second the LAST syllable finishes.',
        '4. NEVER start line 1 at 0.0 unless singing literally begins in the first 0.2 seconds of the track!',
        '5. Preserve true gaps (`endSec` of line i < `startSec` of line i+1) during instrumental interludes, solos, or breaths.',
        '6. Return `originalTimedLines` in the song\'s original script AND `englishTimedLines` with the EXACT same count and identical `startSec`/`endSec` written in Romanized English letters preserving the EXACT SAME pronunciation (DO NOT translate meaning into English!).',
        '7. If no singing/vocals exist in the audio at all, return empty arrays.',
      ].join('\n'),
    ].join('\n\n');

    const alignRes = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a precision audio forced-aligner and music lyricist. Listen directly to the attached audio timeline and timestamp every sung lyric line accurately in seconds (decimal precision like 12.4, 15.8). Never start at 0.0 during instrumental intros. For englishTimedLines, write ONLY phonetic English transliteration (same original pronunciation, NEVER translate meaning). Return strictly valid JSON matching the schema.',
      input: [
        {
          type: 'audio',
          data: audioBase64,
          mime_type: normalizedMime,
        },
        {
          type: 'text',
          text: promptParts,
        },
      ],
      generation_config: {
        thinking_level: 'medium',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedLanguage: { type: 'string' },
            introEndSec: { type: 'number' },
            originalTimedLines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['startSec', 'endSec', 'text'],
              },
            },
            englishTimedLines: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  startSec: { type: 'number' },
                  endSec: { type: 'number' },
                  text: { type: 'string' },
                },
                required: ['startSec', 'endSec', 'text'],
              },
            },
          },
          required: ['detectedLanguage', 'introEndSec', 'originalTimedLines', 'englishTimedLines'],
        },
      },
    });

    const parsedText = alignRes.output_text?.trim();
    if (parsedText) {
      const parsed = JSON.parse(parsedText) as {
        detectedLanguage?: string;
        introEndSec?: number;
        originalTimedLines?: Array<{ startSec: number; endSec: number; text: string }>;
        englishTimedLines?: Array<{ startSec: number; endSec: number; text: string }>;
      };
      const detected =
        safeSongLang !== 'auto'
          ? safeSongLang
          : (parsed.detectedLanguage || 'en').toLowerCase().slice(0, 5);

      const maxDur = safeDuration > 0 ? safeDuration : 600;
      const sanitizeTimed = (arr: unknown) => {
        if (!Array.isArray(arr)) return [];
        const items = arr
          .filter(
            (item): item is { startSec: number; endSec: number; text: string } =>
              Boolean(
                item &&
                  typeof item === 'object' &&
                  typeof (item as { text?: unknown }).text === 'string' &&
                  (item as { text: string }).text.trim()
              )
          )
          .map((item) => ({
            startSec: Number.isFinite(item.startSec)
              ? Math.max(0, Math.min(maxDur - 0.15, Number(item.startSec.toFixed(2))))
              : 0,
            endSec: Number.isFinite(item.endSec)
              ? Math.max(0, Math.min(maxDur, Number(item.endSec.toFixed(2))))
              : 0,
            text: item.text.trim(),
          }))
          .sort((a, b) => a.startSec - b.startSec);

        // Enforce strictly monotonic, non-overlapping timestamps while keeping intro/interlude gaps intact
        const out: Array<{ startSec: number; endSec: number; text: string }> = [];
        for (let i = 0; i < items.length; i++) {
          const cur = items[i];
          const prevEnd = out.length > 0 ? out[out.length - 1].endSec : 0;
          const nextStart = i + 1 < items.length ? items[i + 1].startSec : maxDur;
          const start = Math.max(prevEnd, Math.min(maxDur - 0.15, cur.startSec));
          const ceiling = nextStart > start + 0.15 ? nextStart : maxDur;
          const end = Math.min(
            maxDur,
            Math.min(ceiling, Math.max(start + 0.2, cur.endSec > start ? cur.endSec : start + 2.8))
          );
          out.push({
            startSec: Number(start.toFixed(2)),
            endSec: Number(end.toFixed(2)),
            text: cur.text,
          });
        }
        return out;
      };

      const origTimed = sanitizeTimed(parsed.originalTimedLines);
      const engRaw = sanitizeTimed(parsed.englishTimedLines);
      // Lock English transliteration timestamps 1:1 with original line timestamps when lengths match
      const fallbackEng =
        engRaw.length === origTimed.length
          ? engRaw.map((e, i) => ({
              startSec: origTimed[i].startSec,
              endSec: origTimed[i].endSec,
              text: e.text,
            }))
          : engRaw.length > 0
          ? engRaw
          : origTimed;

      const introEndSec =
        origTimed.length > 0
          ? origTimed[0].startSec
          : typeof parsed.introEndSec === 'number' && Number.isFinite(parsed.introEndSec)
          ? Number(Math.max(0, parsed.introEndSec).toFixed(2))
          : 0;

      console.log(
        `[/api/transcribe] lang=${detected} lines=${origTimed.length} introEndSec=${introEndSec}`
      );

      res.json({
        detectedLanguage: detected,
        introEndSec,
        originalTimedLines: origTimed,
        englishTimedLines: fallbackEng,
        originalLines: origTimed.map((l) => l.text),
        englishLines: fallbackEng.map((l) => l.text),
        transcript:
          detected === safeNative
            ? origTimed.map((l) => l.text).join('\n')
            : fallbackEng.map((l) => l.text).join('\n'),
      });
      return;
    }

    res.json({
      detectedLanguage: safeSongLang === 'auto' ? 'en' : safeSongLang,
      introEndSec: 0,
      originalLines: [],
      englishLines: [],
      originalTimedLines: [],
      englishTimedLines: [],
      transcript: rawTranscript,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to transcribe audio.';
    console.error('[/api/transcribe] error:', message);
    res.status(500).json({ error: message });
  }
});

// Search bar endpoint: Ask AI for singing suggestions in user's native language
app.post('/api/ask-coach', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      nativeLanguage?: unknown;
      nativeLanguageName?: unknown;
      songTitle?: unknown;
      raagaName?: unknown;
      bpm?: unknown;
      mistakes?: unknown;
    };

    const question = typeof body.question === 'string' ? body.question.trim().slice(0, 400) : '';
    if (question.length < 2) {
      res.status(400).json({ error: 'Please enter a singing question or topic.' });
      return;
    }

    const langCode = typeof body.nativeLanguage === 'string' ? body.nativeLanguage.slice(0, 12) : 'en';
    const langName =
      typeof body.nativeLanguageName === 'string' ? body.nativeLanguageName.slice(0, 40) : 'English';
    const songTitle = typeof body.songTitle === 'string' ? body.songTitle.slice(0, 120) : '';
    const raagaName = typeof body.raagaName === 'string' ? body.raagaName.slice(0, 80) : '';
    const mistakes = Array.isArray(body.mistakes) ? body.mistakes.slice(0, 6) : [];

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are an expert vocal coach trained in Hindustani/Carnatic raagas and modern vocal technique (DAVA framework: Straight, Vibrato, Belt, Breathy, Trill, Fry). Answer concisely and practically in ${langName} (${langCode}). Return strictly JSON matching the schema.`,
      input: [
        `Singer's question: "${question}"`,
        songTitle ? `Current song: "${songTitle}" (${raagaName}, ${Number(body.bpm) || 96} BPM)` : '',
        mistakes.length > 0 ? `Recent detected mistakes: ${JSON.stringify(mistakes)}` : '',
        `Provide a direct answer, one crisp focusArea (2-4 words), one immediate practiceStep, and one short suggestedDrill with duration.`,
      ]
        .filter(Boolean)
        .join('\n'),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            answer: { type: 'string' },
            focusArea: { type: 'string' },
            practiceStep: { type: 'string' },
            suggestedDrill: { type: 'string' },
          },
          required: ['answer', 'focusArea', 'practiceStep', 'suggestedDrill'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Model returned an empty suggestion.' });
      return;
    }

    const parsed = JSON.parse(raw) as {
      answer: string;
      focusArea: string;
      practiceStep: string;
      suggestedDrill: string;
    };

    res.json({
      question,
      ...parsed,
      answeredInLanguage: langName,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to fetch AI suggestion.';
    console.error('[/api/ask-coach] error:', message);
    res.status(500).json({ error: message });
  }
});

// Step 5 (Optional audio cue): Spoken AI Vocal Coaching via gemini-3.8-flash-lite-tts
app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const { text, nativeLanguage } = req.body as { text?: unknown; nativeLanguage?: unknown };
    if (typeof text !== 'string' || text.trim().length === 0) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }
    const safeText = text.trim().slice(0, 600);
    const langMap: Record<string, string> = {
      en: 'en-US',
      te: 'te-IN',
      hi: 'hi-IN',
      ta: 'ta-IN',
      kn: 'kn-IN',
      ml: 'ml-IN',
      bn: 'bn-IN',
      mr: 'mr-IN',
      es: 'es-ES',
      fr: 'fr-FR',
    };
    const speechLang =
      typeof nativeLanguage === 'string' && langMap[nativeLanguage]
        ? langMap[nativeLanguage]
        : 'en-US';

    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text: safeText,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, encouraging, precise vocal instructor',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: speechLang,
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      res.status(502).json({ error: 'Speech synthesis did not return audio data.' });
      return;
    }

    res.json({
      audioBase64: audio.data,
      mimeType: audio.mime_type ?? 'audio/wav',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unable to synthesize speech cue.';
    console.error('[/api/tts] error:', message);
    res.status(500).json({ error: message });
  }
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SwaraLab server listening on http://localhost:${PORT}`);
  });
}

void startServer();
