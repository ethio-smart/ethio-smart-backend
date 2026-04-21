import Groq from "groq-sdk";
import { IAiProvider } from "../interfaces/ai.interface";

export class GroqProvider implements IAiProvider {
  private readonly client: Groq;

  constructor(apiKey?: string) {
    const normalizedApiKey = apiKey?.trim();
    if (!normalizedApiKey) {
      throw new Error(
        "GROQ_API_KEY is required when NODE_ENV=production. Set it in your deployment environment.",
      );
    }

    this.client = new Groq({ apiKey: normalizedApiKey });
  }

  async chat(prompt: string) {
    const res = await this.client.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [{ role: "user", content: prompt }],
    });
    const content = res.choices[0]?.message?.content;
    if (!content) {
      throw new Error("Groq returned an empty response");
    }
    return content;
  }
}
