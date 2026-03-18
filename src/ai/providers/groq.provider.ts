import Groq from "groq-sdk";
import { IAiProvider } from "../interfaces/ai.interface";

export class GroqProvider implements IAiProvider {
  private client = new Groq({ apiKey: process.env.GROQ_API_KEY });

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
