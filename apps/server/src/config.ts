import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SERVER_PORT: z.coerce.number().int().positive().default(3001),
  WEB_ORIGIN: z.string().default("http://localhost:3000"),
  DATABASE_URL: z
    .string()
    .default("postgresql://sequence:sequence_dev_password@localhost:5432/sequence"),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("dev_only_secret_change_in_production_123456"),
  COOKIE_NAME: z.string().default("sequence_session"),
});

export const env = EnvSchema.parse(process.env);
