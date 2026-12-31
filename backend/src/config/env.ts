import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT ?? 4000),
  corsOrigin: process.env.CORS_ORIGIN ?? '*',
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-insecure-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  databasePath: path.resolve(process.env.DATABASE_PATH ?? './data/lecturelens.db'),
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? './uploads'),
  openaiApiKey: process.env.OPENAI_API_KEY ?? '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  openaiTranscribeModel: process.env.OPENAI_TRANSCRIBE_MODEL ?? 'whisper-1',
};

if (env.isProduction && env.jwtSecret === 'dev-only-insecure-secret-change-in-production') {
  throw new Error('JWT_SECRET must be set to a strong secret in production.');
}
