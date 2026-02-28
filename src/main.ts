import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  
  const app = await NestFactory.create(AppModule);

  // ✅ ENABLE CORS
  app.enableCors({
    origin: true, // allow all origins (dev only)
    credentials: true,
  });


   const config = new DocumentBuilder()
    .setTitle('Task Marketplace API')
    .setDescription('API documentation for the Task Marketplace backend')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const documentFactory = () =>
    SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api', app, documentFactory);


  await app.listen(process.env.PORT ?? 3002);
  console.log('access the api http://localhost:3002/');
  console.log('access the swagger api documentation http://localhost:3002/api');
  
}
bootstrap();

  
