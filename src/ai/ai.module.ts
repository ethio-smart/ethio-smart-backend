import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { AiService } from "./ai.service";
import { AiController } from "./ai.controller";
import { EmbeddingsService } from "./embeddings/embeddings.service";
import { ResumeService } from "./resume/resume.service";

import { GroqProvider } from "./providers/groq.provider";
import { OllamaProvider } from "./providers/ollama.provider";

@Module({
  imports: [ConfigModule],
  controllers: [AiController],
  providers: [
    {
      provide: "AI_SERVICE",
      useFactory: (config: ConfigService) => {
        const nodeEnv = config.get<string>("NODE_ENV");
        return nodeEnv === "production"
          ? new GroqProvider(config.get<string>("GROQ_API_KEY"))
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
