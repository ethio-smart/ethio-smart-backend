import { Injectable, OnModuleInit } from '@nestjs/common';
import { pipeline } from '@huggingface/transformers';

@Injectable()
export class ResumeService implements OnModuleInit {
  private generator: any;

  async onModuleInit() {
    console.log('Loading resume model...');
    this.generator = await pipeline(
      'text2text-generation',
      'google/flan-t5-small'
    );
    console.log('Resume model loaded');
  }

  async generateResume(profile: any) {
    const prompt = `
Generate a professional resume:

Name: ${profile.name}
Skills: ${profile.skills.join(', ')}
Experience: ${profile.experience} years
Projects: ${profile.projects?.join(', ') || ''}
Education: ${profile.education}
`;

    const output = await this.generator(prompt, {
      max_new_tokens: 300,
    });

    return output[0].generated_text;
  }
}