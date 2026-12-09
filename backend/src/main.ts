import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { StandardSchemaValidationPipe } from '@nestjs/common';

async function boostrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1'); // every route starts with /api/v1
  app.enableCors({ origin: process.env.FRONTEND_URL ?? 'http://localhost:5173' });
  app.useGlobalPipes(new StandardSchemaValidationPipe()); // checks the zod schemas

  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port}/api/v1`);
}
await boostrap();


