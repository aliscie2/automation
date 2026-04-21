const API_URL = "https://api.deepseek.com/v1/chat/completions";
const MODEL = "deepseek-chat";

function getApiKey(): string {
  return import.meta.env.VITE_DEEPSEEK_API_KEY;
}

export interface Message {
  role: "system" | "user" | "assistant";
  content: string | { type: string; text?: string; image_url?: { url: string } }[];
}

export async function chat(
  messages: Message[],
  opts: { temperature?: number; max_tokens?: number } = {}
): Promise<string> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${getApiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.max_tokens ?? 4096,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`[groq] ${res.status}: ${err}`);
  }

  const data = await res.json();
  return data.choices[0].message.content;
}

export async function chatWithVision(
  prompt: string,
  imageBase64: string,
  systemPrompt?: string
): Promise<string> {
  const messages: Message[] = [];
  if (systemPrompt) {
    messages.push({ role: "system", content: systemPrompt });
  }
  messages.push({
    role: "user",
    content: [
      { type: "text", text: prompt },
      {
        type: "image_url",
        image_url: { url: `data:image/png;base64,${imageBase64}` },
      },
    ],
  });
  return chat(messages);
}
