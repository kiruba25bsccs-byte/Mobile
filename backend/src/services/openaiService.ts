import fs from 'fs';
import OpenAI from 'openai';
import { env } from '../config/env';

let client: OpenAI | null = null;

export function isOpenAIConfigured(): boolean {
  return env.openaiApiKey.trim().length > 0;
}

export function getOpenAIClient(): OpenAI {
  if (!isOpenAIConfigured()) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }
  if (!client) {
    client = new OpenAI({ apiKey: env.openaiApiKey });
  }
  return client;
}

export interface TranscribedSegment {
  startMs: number;
  endMs: number;
  text: string;
}

export async function transcribeAudioFile(filePath: string): Promise<{
  text: string;
  segments: TranscribedSegment[];
}> {
  if (!isOpenAIConfigured()) {
    throw new Error(
      'Speech-to-text service is unavailable because OPENAI_API_KEY is not configured.',
    );
  }

  if (!fs.existsSync(filePath)) {
    throw new Error('Audio file could not be found on the server.');
  }

  const openai = getOpenAIClient();
  const stream = fs.createReadStream(filePath);

  const response = (await openai.audio.transcriptions.create({
    file: stream,
    model: env.openaiTranscribeModel,
    response_format: 'verbose_json',
  })) as {
    text?: string;
    segments?: Array<{ start?: number; end?: number; text?: string }>;
  };

  const fullText = (response.text ?? '').trim();
  const segments: TranscribedSegment[] =
    Array.isArray(response.segments) && response.segments.length > 0
      ? response.segments
          .map((seg) => ({
            startMs: Math.round((seg.start ?? 0) * 1000),
            endMs: Math.round((seg.end ?? 0) * 1000),
            text: (seg.text ?? '').trim(),
          }))
          .filter((seg) => seg.text.length > 0)
      : fullText
        ? [{ startMs: 0, endMs: 0, text: fullText }]
        : [];

  return { text: fullText, segments };
}

export async function generateStructuredNotes(input: {
  title: string;
  transcript: string;
  boardText: string;
}): Promise<{
  summary: string;
  contentMarkdown: string;
  keyConcepts: Array<{ term: string; definition: string }>;
  actionItems: string[];
}> {
  if (!isOpenAIConfigured()) {
    return {
      summary: 'AI summary unavailable because OPENAI_API_KEY is not configured.',
      contentMarkdown: [
        `# ${input.title}`,
        '',
        '## Transcript',
        input.transcript || '_No transcript available yet._',
        '',
        '## Board Text (OCR)',
        input.boardText || '_No board text captured yet._',
      ].join('\n'),
      keyConcepts: [],
      actionItems: [],
    };
  }

  const openai = getOpenAIClient();
  const completion = await openai.chat.completions.create({
    model: env.openaiModel,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content:
          'You convert classroom lecture transcripts and board OCR text into accessible, clear structured notes for hearing-impaired students. Return JSON with keys: summary (string), contentMarkdown (string), keyConcepts (array of {term, definition}), actionItems (array of strings).',
      },
      {
        role: 'user',
        content: `Lecture title: ${input.title}\n\nTranscript:\n${input.transcript}\n\nBoard OCR text:\n${input.boardText}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content ?? '{}';
  const parsed = JSON.parse(raw) as Partial<{
    summary: string;
    contentMarkdown: string;
    keyConcepts: Array<{ term: string; definition: string }>;
    actionItems: string[];
  }>;

  return {
    summary: parsed.summary ?? '',
    contentMarkdown: parsed.contentMarkdown ?? '',
    keyConcepts: parsed.keyConcepts ?? [],
    actionItems: parsed.actionItems ?? [],
  };
}
