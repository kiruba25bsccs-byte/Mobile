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
