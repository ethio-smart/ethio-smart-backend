export interface IAiProvider {
  chat(prompt: string): Promise<string>;
}
