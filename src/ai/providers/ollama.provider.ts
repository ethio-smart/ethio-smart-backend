// ollama.provider.ts
import ollama from "ollama";
import { IAiProvider } from "../interfaces/ai.interface";

export class OllamaProvider implements IAiProvider {
  async chat(prompt: string) {
    const res = await ollama.chat({
      model: "qwen3:4b ",
      messages: [{ role: "user", content: prompt }],
    });
    return res.message.content;
  }
}
