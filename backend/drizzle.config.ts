import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/db/schema.ts', // where our tables are described
  out: './drizzle', // where migration .sql files are written
  dialect: 'postgresql',
  dbCredentials: { url: process.env.DATABASE_URL! },
});