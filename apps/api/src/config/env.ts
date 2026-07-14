import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "production", "test"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    WEB_ORIGIN: z.string().url(),
    DATABASE_URL: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    JWT_REFRESH_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(604800),
    REFRESH_COOKIE_NAME: z.string().min(1).default("wegrowhq_refresh"),
    COOKIE_SECURE: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    CACHE_PROVIDER: z.enum(["redis", "memory"]).default("redis"),
    QUEUE_PROVIDER: z.enum(["rabbitmq", "memory"]).default("rabbitmq"),
    REDIS_URL: z.string().optional(),
    RABBITMQ_URL: z.string().optional(),
    EMAIL_PROVIDER: z.enum(["resend", "console", "none"]).default("console"),
    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().email().default("noreply@wegrowhq.com"),
    EMAIL_FROM_NAME: z.string().min(1).default("WeGrowHQ"),
    EMAIL_SUPPORT_ADDRESS: z.string().email().optional(),
    EMAIL_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
    EMAIL_QUEUE_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((value) => value === "true"),
  })
  .superRefine((data, ctx) => {
    if (
      data.EMAIL_ENABLED &&
      data.EMAIL_PROVIDER === "resend" &&
      !data.RESEND_API_KEY
    ) {
      ctx.addIssue({
        code: "custom",
        message: "RESEND_API_KEY is required when EMAIL_PROVIDER=resend",
        path: ["RESEND_API_KEY"],
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCacheForTests() {
  cachedEnv = null;
}
