import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AiService } from "./ai.service";
import { AiController } from "./ai.controller";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";

import { GroqProvider } from "./providers/groq.provider";
import { OllamaProvider } from "./providers/ollama.provider";

@Module({
  controllers: [AiController],
  providers: [
    {
      provide: "AI_SERVICE",
      useFactory: (config: ConfigService) => {
        return config.get("NODE_ENV") === "production"
          ? new GroqProvider()
          : new OllamaProvider();
      },
      inject: [ConfigService],
    },
    AiService,
    EmbeddingsService,
    ResumeService,
  ],
  exports: [AiService],
})
export class AiModule {}
