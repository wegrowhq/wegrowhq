-- CreateTable
CREATE TABLE "system_settings" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("key")
);

-- Seed default platform marker (verifies migrations ran)
INSERT INTO "system_settings" ("key", "value", "updated_at")
VALUES ('platform.initialized', 'true', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
