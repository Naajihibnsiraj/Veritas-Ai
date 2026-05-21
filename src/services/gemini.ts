import { GoogleGenAI, Type } from "@google/genai";

export enum TruthVerdict {
  TRUE = "TRUE",
  FALSE = "FALSE",
  MISLEADING = "MISLEADING",
  INCONCLUSIVE = "INCONCLUSIVE",
}

export interface VerificationResult {
  verdict: TruthVerdict;
  credibilityScore: number;
  biasIndicator: {
    label: string;
    score: number;
  };
  summary: string;
  explanation: string;
  intentAnalysis: string;
  contextEngine: {
    background: string;
    missingInfo: string;
    impact: string;
  };
  regionalContext: string;
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_INSTRUCTION = `
You are Veritas AI, a next-generation truth intelligence engine. Your goal is to analyze content (text, image screenshots, or audio transcriptions/files) to provide a deep, accurate, and unbiased verification.

Follow these rules:
1. Provide a clear verdict (TRUE, FALSE, MISLEADING, INCONCLUSIVE).
2. Calculate a credibility score (0-100).
3. Identify the bias (label and a score from -100 to 100 where 0 is neutral).
4. Write a concise summary of the findings.
5. Provide a simplified explanation in everyday language (accessible to non-experts).
6. Analyze the intent behind the content (e.g., fear tactics, propaganda, commercial interest, helpful information).
7. Use the "Context Engine" to explain the full story, what led to it, what might be missing, and the real-world impact.
8. Incorporate regional, cultural, and linguistic nuances where relevant.
9. Be objective, calm, and evidence-based. Avoid emotive language in your own analysis.
`;

export interface GlobalTrend {
  claim: string;
  verdict: TruthVerdict;
  location: string;
  source: string;
  timestamp: string;
  description: string;
}

export async function getGlobalTrends(): Promise<GlobalTrend[]> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: { parts: [{ text: "Identify 6 currently trending news claims or potential misinformation circulating globally today. For each, provide a claim, a verdict (TRUE, FALSE, MISLEADING, INCONCLUSIVE), a primary geographic location, the type of source, and a brief description. Focus on real-world events from the last 48 hours." }] },
      config: {
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              claim: { type: Type.STRING },
              verdict: { type: Type.STRING, enum: Object.values(TruthVerdict) },
              location: { type: Type.STRING },
              source: { type: Type.STRING },
              timestamp: { type: Type.STRING },
              description: { type: Type.STRING }
            },
            required: ["claim", "verdict", "location", "source", "timestamp", "description"]
          }
        }
      }
    });

    const result = JSON.parse(response.text || "[]");
    return result as GlobalTrend[];
  } catch (error) {
    console.error("Trends fetch failed:", error);
    return [];
  }
}
export async function analyzeContent(
  input: { text?: string; image?: string; audio?: string; mimeType?: string }
): Promise<VerificationResult | null> {
  try {
    const parts: any[] = [];
    
    if (input.text) {
      parts.push({ text: input.text });
    }
    
    if (input.image) {
      parts.push({
        inlineData: {
          mimeType: input.mimeType || "image/jpeg",
          data: input.image,
        },
      });
    }

    if (input.audio) {
      parts.push({
        inlineData: {
          mimeType: input.mimeType || "audio/mpeg",
          data: input.audio,
        },
      });
    }

    if (parts.length === 0) return null;

    // Use gemini-3.1-pro-preview for complex reasoning tasks
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: { parts },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        tools: [{ googleSearch: {} }],
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verdict: { type: Type.STRING, enum: Object.values(TruthVerdict) },
            credibilityScore: { type: Type.NUMBER },
            biasIndicator: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                score: { type: Type.NUMBER },
              },
              required: ["label", "score"],
            },
            summary: { type: Type.STRING },
            explanation: { type: Type.STRING },
            intentAnalysis: { type: Type.STRING },
            contextEngine: {
              type: Type.OBJECT,
              properties: {
                background: { type: Type.STRING },
                missingInfo: { type: Type.STRING },
                impact: { type: Type.STRING },
              },
              required: ["background", "missingInfo", "impact"],
            },
            regionalContext: { type: Type.STRING },
          },
          required: [
            "verdict",
            "credibilityScore",
            "biasIndicator",
            "summary",
            "explanation",
            "intentAnalysis",
            "contextEngine",
            "regionalContext",
          ],
        },
      },
    });

    const result = JSON.parse(response.text || "{}");
    return result as VerificationResult;
  } catch (error) {
    console.error("Verification failed:", error);
    return null;
  }
}
