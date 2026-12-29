import { MealCategory, ScannedFoodItem } from '../types';
import { SIMULATED_SCAN_RESULTS } from '../data/sampleMeals';

export interface FoodScanResponse {
  mealName: string;
  suggestedCategory: MealCategory;
  items: ScannedFoodItem[];
  source: 'gemini_live' | 'demo_simulator';
  modelUsed?: string;
  note: string;
}

export class FoodScanError extends Error {
  constructor(
    message: string,
    public readonly code: 'MISSING_API_KEY' | 'MISSING_IMAGE' | 'API_ERROR' | 'INVALID_RESPONSE'
  ) {
    super(message);
    this.name = 'FoodScanError';
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';

export function getConfiguredGeminiModel(): string {
  const envModel =
    typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_GEMINI_MODEL as string | undefined)
      : undefined;
  return envModel?.trim() || DEFAULT_GEMINI_MODEL;
}

const GEMINI_PROMPT = `You are a precision sports nutrition AI specialized in BOTH Indian home/restaurant meals (dal, roti/phulka, paneer, chole, rajma, dosa, idli, biryani, curd/raita, whey shake, eggs, chicken tikka) and global fitness foods.

Analyze the meal image and identify every visible food item with realistic portion sizes.
Return ONLY valid JSON (no markdown fences) matching this exact schema:
{
  "mealName": "Short descriptive title of the meal",
  "suggestedCategory": "breakfast" | "lunch" | "post_workout" | "dinner" | "snacks",
  "items": [
    {
      "item": "Food item name",
      "estimated_weight_g": 150,
      "katori_or_unit": "1 katori" | "2 rotis" | "3 eggs" | "1 scoop",
      "calories": 210,
      "protein_g": 12,
      "carbs_g": 24,
      "fat_g": 7,
      "confidence": 0.92
    }
  ]
}`;

async function fileToBase64(file: File): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      const commaIdx = result.indexOf(',');
      resolve({
        mimeType: file.type || 'image/jpeg',
        data: commaIdx >= 0 ? result.slice(commaIdx + 1) : result,
      });
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function getDefaultCategoryByHour(): MealCategory {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 15) return 'lunch';
  if (hour < 19) return 'post_workout';
  return 'dinner';
}

/**
 * Deterministic keyword matcher ordered from most-specific multi-word phrases
 * down to single words so e.g. "chicken rice" never mis-matches "chole rice".
 */
export function matchDemoPresetByHint(hint?: string): (typeof SIMULATED_SCAN_RESULTS)[number] {
  const lower = (hint ?? '').toLowerCase().trim();

  const rules: { keywords: string[]; resultIndex: number }[] = [
    // Specific multi-word matches FIRST
    { keywords: ['chicken rice', 'chicken and rice', 'jeera rice chicken', 'grilled chicken'], resultIndex: 3 },
    { keywords: ['chole rice', 'chole masala', 'rajma rice', 'rajma chawal'], resultIndex: 1 },
    { keywords: ['egg toast', 'eggs toast', 'eggs and toast', 'boiled egg'], resultIndex: 2 },
    { keywords: ['whey shake', 'protein shake', 'whey banana', 'banana shake'], resultIndex: 4 },
    { keywords: ['dal roti', 'paneer bhurji', 'dal tadka', 'home thali', 'roti paneer'], resultIndex: 0 },
    // Single-word fallbacks AFTER multi-word matches
    { keywords: ['chicken', 'breast', 'tikka', 'dinner'], resultIndex: 3 },
    { keywords: ['whey', 'protein', 'shake', 'banana', 'post_workout'], resultIndex: 4 },
    { keywords: ['egg', 'eggs', 'toast', 'breakfast', 'omelette'], resultIndex: 2 },
    { keywords: ['chole', 'rajma', 'rice'], resultIndex: 1 },
    { keywords: ['dal', 'roti', 'phulka', 'paneer', 'thali', 'lunch'], resultIndex: 0 },
  ];

  for (const rule of rules) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return SIMULATED_SCAN_RESULTS[rule.resultIndex];
    }
  }

  // Deterministic default when no hint matches (always Dal/Roti/Paneer, never random)
  return SIMULATED_SCAN_RESULTS[0];
}

/**
 * Explicit Demo Scan invoked ONLY when the user taps "Try Demo Scan".
 */
export async function runDemoFoodScan(hint?: string): Promise<FoodScanResponse> {
  await new Promise((r) => setTimeout(r, 700));
  const chosen = matchDemoPresetByHint(hint);
  return {
    mealName: chosen.label,
    suggestedCategory: chosen.category || getDefaultCategoryByHour(),
    items: chosen.items.map((item) => ({ ...item })),
    source: 'demo_simulator',
    note: 'Demo sample scan (not from a live AI model). Adjust items or oil/portion before logging.',
  };
}

/**
 * Live Gemini Vision food analysis.
 * Never silently falls back to fake meals: throws FoodScanError on missing key,
 * missing image, network/API failure, or malformed JSON response.
 */
export async function analyzeFoodImage(params: {
  file?: File;
  hint?: string;
  apiKey?: string;
  model?: string;
}): Promise<FoodScanResponse> {
  const { file, hint, apiKey } = params;
  const trimmedKey = apiKey?.trim();
  const model = params.model?.trim() || getConfiguredGeminiModel();

  if (!trimmedKey) {
    throw new FoodScanError(
      'No Gemini API key configured. Add your key in Recovery & Settings to scan real photos, or use "Try Demo Scan" / manual entry.',
      'MISSING_API_KEY'
    );
  }

  if (!file) {
    throw new FoodScanError(
      'Please choose or capture a meal photo to analyze with Gemini Vision.',
      'MISSING_IMAGE'
    );
  }

  let base64: { mimeType: string; data: string };
  try {
    base64 = await fileToBase64(file);
  } catch {
    throw new FoodScanError('Could not read the selected image file. Please try another photo.', 'API_ERROR');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': trimmedKey,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: hint ? `${GEMINI_PROMPT}\nUser note: ${hint}` : GEMINI_PROMPT },
              { inline_data: { mime_type: base64.mimeType, data: base64.data } },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });
  } catch (err) {
    throw new FoodScanError(
      `Network error reaching Gemini Vision (${model}): ${err instanceof Error ? err.message : 'request failed'}.`,
      'API_ERROR'
    );
  }

  if (!res.ok) {
    let detail = '';
    try {
      const errBody = await res.json();
      detail = errBody?.error?.message ? ` — ${errBody.error.message}` : '';
    } catch {
      // Ignore non-JSON error body
    }
    throw new FoodScanError(
      `Gemini Vision API (${model}) returned HTTP ${res.status}${detail}. Check your API key, model access, or use manual entry.`,
      'API_ERROR'
    );
  }

  let parsed: {
    mealName?: unknown;
    suggestedCategory?: unknown;
    items?: Partial<ScannedFoodItem>[];
  };
  try {
    const payload = await res.json();
    const rawText: string = payload?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    if (!rawText) {
      throw new Error('Model returned an empty response.');
    }
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    parsed = JSON.parse(cleaned);
  } catch (err) {
    throw new FoodScanError(
      `Could not parse structured meal JSON from Gemini Vision: ${err instanceof Error ? err.message : 'invalid JSON'}.`,
      'INVALID_RESPONSE'
    );
  }

  if (!Array.isArray(parsed?.items) || parsed.items.length === 0) {
    throw new FoodScanError(
      'Gemini Vision did not detect any food items in this photo. Try a clearer photo or add the meal manually.',
      'INVALID_RESPONSE'
    );
  }

  const toFinite = (val: unknown, fallback: number): number => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  };

  const items: ScannedFoodItem[] = parsed.items.map((it) => ({
    item: String(it.item ?? 'Detected Item'),
    estimated_weight_g: Math.max(1, Math.round(toFinite(it.estimated_weight_g, 100))),
    katori_or_unit: String(it.katori_or_unit ?? '1 serving'),
    calories: Math.max(0, Math.round(toFinite(it.calories, 0))),
    protein_g: Math.max(0, Math.round(toFinite(it.protein_g, 0))),
    carbs_g: Math.max(0, Math.round(toFinite(it.carbs_g, 0))),
    fat_g: Math.max(0, Math.round(toFinite(it.fat_g, 0))),
    confidence: Math.min(0.99, Math.max(0.1, toFinite(it.confidence, 0.8))),
  }));

  const suggestedCategory = (
    ['breakfast', 'lunch', 'post_workout', 'dinner', 'snacks'].includes(String(parsed.suggestedCategory))
      ? parsed.suggestedCategory
      : getDefaultCategoryByHour()
  ) as MealCategory;

  return {
    mealName: String(parsed.mealName ?? 'Scanned Meal'),
    suggestedCategory,
    items,
    source: 'gemini_live',
    modelUsed: model,
    note: `Analyzed live via ${model}. Review portions before logging.`,
  };
}
