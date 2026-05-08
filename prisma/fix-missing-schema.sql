-- Idempotent fix: apply all DDL from migrations 20260507140000–20260508010000
-- Safe to run multiple times; uses IF NOT EXISTS and exception blocks.

-- ── Enum types ────────────────────────────────────────────────────────────────
DO $$ BEGIN CREATE TYPE "PlatformRole" AS ENUM ('ADMIN', 'SUPERVISOR', 'EMPLOYEE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "TrainingRole" AS ENUM ('SUPERVISOR_PEDIDOS', 'AUXILIAR_INVENTARIO', 'COORDINADOR_RUTAS', 'COMPRADOR_PROVEEDORES', 'ANALISTA_KPIS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "AssignmentStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "ActivityType" AS ENUM ('QUIZ', 'TRUE_FALSE', 'MULTIPLE_CHOICE', 'SCENARIO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "WeaknessSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── users: add missing columns ────────────────────────────────────────────────
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "name" VARCHAR(255);
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "platform_role" "PlatformRole" NOT NULL DEFAULT 'EMPLOYEE';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "training_role" "TrainingRole";
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true;

-- ── learning_processes ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "learning_processes" (
    "id"                SERIAL        NOT NULL,
    "slug"              VARCHAR(255)  NOT NULL,
    "title"             VARCHAR(255)  NOT NULL,
    "description"       TEXT,
    "training_role"     "TrainingRole" NOT NULL,
    "estimated_minutes" INTEGER       NOT NULL DEFAULT 0,
    "is_published"      BOOLEAN       NOT NULL DEFAULT false,
    "created_at"        TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"        TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "learning_processes_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "learning_processes_slug_key" ON "learning_processes"("slug");

-- ── learning_steps ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "learning_steps" (
    "id"                SERIAL        NOT NULL,
    "process_id"        INTEGER       NOT NULL,
    "order"             INTEGER       NOT NULL,
    "title"             VARCHAR(255)  NOT NULL,
    "objective"         TEXT,
    "explanation"       TEXT,
    "action"            TEXT,
    "validation"        TEXT,
    "common_error"      TEXT,
    "rule"              TEXT,
    "example"           TEXT,
    "expected_result"   TEXT,
    "estimated_minutes" INTEGER       NOT NULL DEFAULT 5,
    "created_at"        TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"        TIMESTAMP(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "learning_steps_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "learning_steps_process_id_order_key"
    ON "learning_steps"("process_id", "order");

DO $$ BEGIN
  ALTER TABLE "learning_steps" ADD CONSTRAINT "learning_steps_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── learning_activities ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "learning_activities" (
    "id"             SERIAL         NOT NULL,
    "process_id"     INTEGER        NOT NULL,
    "step_id"        INTEGER,
    "type"           "ActivityType" NOT NULL,
    "question"       TEXT           NOT NULL,
    "options"        JSONB,
    "correct_answer" TEXT           NOT NULL,
    "explanation"    TEXT,
    "difficulty"     INTEGER        NOT NULL DEFAULT 1,
    "points"         INTEGER        NOT NULL DEFAULT 10,
    "created_at"     TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "learning_activities_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "learning_activities" ADD CONSTRAINT "learning_activities_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "learning_activities" ADD CONSTRAINT "learning_activities_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── user_training_assignments ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "user_training_assignments" (
    "id"             SERIAL           NOT NULL,
    "user_id"        INTEGER          NOT NULL,
    "process_id"     INTEGER          NOT NULL,
    "assigned_by_id" INTEGER          NOT NULL,
    "status"         "AssignmentStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "progress"       DOUBLE PRECISION NOT NULL DEFAULT 0,
    "assigned_at"    TIMESTAMP(6)     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at"     TIMESTAMP(6),
    "completed_at"   TIMESTAMP(6),
    CONSTRAINT "user_training_assignments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_training_assignments_user_id_process_id_key"
    ON "user_training_assignments"("user_id", "process_id");

DO $$ BEGIN
  ALTER TABLE "user_training_assignments" ADD CONSTRAINT "user_training_assignments_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_training_assignments" ADD CONSTRAINT "user_training_assignments_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_training_assignments" ADD CONSTRAINT "user_training_assignments_assigned_by_id_fkey"
    FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── user_progress (INTEGER step_id — final schema) ────────────────────────────
CREATE TABLE IF NOT EXISTS "user_progress" (
    "id"                SERIAL        NOT NULL,
    "user_id"           INTEGER       NOT NULL,
    "process_id"        INTEGER       NOT NULL,
    "step_id"           INTEGER       NOT NULL,
    "completed"         BOOLEAN       NOT NULL DEFAULT false,
    "score"             DOUBLE PRECISION,
    "attempts"          INTEGER       NOT NULL DEFAULT 0,
    "time_spent_seconds" INTEGER      NOT NULL DEFAULT 0,
    "last_viewed_at"    TIMESTAMP(6),
    "completed_at"      TIMESTAMP(6),
    CONSTRAINT "user_progress_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_progress_user_id_process_id_step_id_key"
    ON "user_progress"("user_id", "process_id", "step_id");

DO $$ BEGIN
  ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_progress" ADD CONSTRAINT "user_progress_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── user_activity_attempts (INTEGER activity_id — final schema) ───────────────
CREATE TABLE IF NOT EXISTS "user_activity_attempts" (
    "id"                 SERIAL       NOT NULL,
    "user_id"            INTEGER      NOT NULL,
    "activity_id"        INTEGER      NOT NULL,
    "answer"             TEXT,
    "is_correct"         BOOLEAN,
    "score"              DOUBLE PRECISION,
    "time_spent_seconds" INTEGER      NOT NULL DEFAULT 0,
    "created_at"         TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_activity_attempts_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "user_activity_attempts" ADD CONSTRAINT "user_activity_attempts_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_activity_attempts" ADD CONSTRAINT "user_activity_attempts_activity_id_fkey"
    FOREIGN KEY ("activity_id") REFERENCES "learning_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── user_weaknesses ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "user_weaknesses" (
    "id"          SERIAL              NOT NULL,
    "user_id"     INTEGER             NOT NULL,
    "process_id"  INTEGER             NOT NULL,
    "step_id"     INTEGER,
    "tag"         VARCHAR(100)        NOT NULL,
    "description" TEXT,
    "severity"    "WeaknessSeverity"  NOT NULL DEFAULT 'LOW',
    "detected_at" TIMESTAMP(6)        NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_weaknesses_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "user_weaknesses" ADD CONSTRAINT "user_weaknesses_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_weaknesses" ADD CONSTRAINT "user_weaknesses_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "user_weaknesses" ADD CONSTRAINT "user_weaknesses_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── admin_documents ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "admin_documents" (
    "id"             SERIAL      NOT NULL,
    "original_name"  TEXT        NOT NULL,
    "mime_type"      TEXT        NOT NULL DEFAULT '',
    "size_bytes"     INTEGER     NOT NULL DEFAULT 0,
    "status"         TEXT        NOT NULL DEFAULT 'PENDING',
    "uploaded_by_id" INTEGER     NOT NULL,
    "uploaded_at"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_documents_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "admin_documents" ADD CONSTRAINT "admin_documents_uploaded_by_id_fkey"
    FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── access_requests ───────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS "access_requests" (
    "id"                  SERIAL                NOT NULL,
    "name"                VARCHAR(255)           NOT NULL,
    "email"               VARCHAR(255)           NOT NULL,
    "message"             TEXT,
    "status"              "AccessRequestStatus"  NOT NULL DEFAULT 'PENDING',
    "platform_role"       "PlatformRole",
    "training_role"       "TrainingRole",
    "learning_process_id" INTEGER,
    "reviewed_by_id"      INTEGER,
    "reviewed_at"         TIMESTAMP(6),
    "rejection_note"      TEXT,
    "created_at"          TIMESTAMP(6)           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"          TIMESTAMP(6)           NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "access_requests_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_reviewed_by_id_fkey"
    FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "access_requests" ADD CONSTRAINT "access_requests_learning_process_id_fkey"
    FOREIGN KEY ("learning_process_id") REFERENCES "learning_processes"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
