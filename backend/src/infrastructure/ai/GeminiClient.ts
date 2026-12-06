import { AppError } from '../../core/errors/AppError';

/**
 * Minimal Google Gemini client (REST, no SDK) for structured JSON extraction.
 * Configure with GEMINI_API_KEY (and optionally GEMINI_MODEL) in backend/.env.
 */
export class GeminiClient {
  private static readonly ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {}

  get isConfigured(): boolean {
    return this.apiKey.trim().length > 0;
  }

  async generateJson<T>(prompt: string, timeoutMs = 60_000): Promise<T> {
    if (!this.isConfigured) {
      throw new AppError(503, 'AI_NOT_CONFIGURED', 'Gemini is not configured. Set GEMINI_API_KEY in backend/.env');
    }
    const res = await fetch(`${GeminiClient.ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': this.apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      throw new AppError(502, 'AI_REQUEST_FAILED', `Gemini request failed (${res.status}): ${detail}`);
    }
    const body = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    try {
      return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as T;
    } catch {
      throw new AppError(502, 'AI_BAD_RESPONSE', 'Gemini returned a response that is not valid JSON');
    }
  }
}
