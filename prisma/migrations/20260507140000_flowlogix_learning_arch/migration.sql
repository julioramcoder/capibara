-- FlowLogix Learning Architecture
-- Adds: PlatformRole, TrainingRole, AssignmentStatus enums
-- Adds: name, platform_role, training_role, is_active to users
-- Creates: learning_processes, user_training_assignments, user_progress, user_activity_attempts

CREATE TYPE "PlatformRole" AS ENUM ('ADMIN', 'SUPERVISOR', 'EMPLOYEE');
CREATE TYPE "TrainingRole" AS ENUM ('SUPERVISOR_PEDIDOS', 'AUXILIAR_INVENTARIO', 'COORDINADOR_RUTAS', 'COMPRADOR_PROVEEDORES', 'ANALISTA_KPIS');
CREATE TYPE "AssignmentStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'BLOCKED');

ALTER TABLE "users"
  ADD COLUMN "name" VARCHAR(255),
  ADD COLUMN "platform_role" "PlatformRole" NOT NULL DEFAULT 'EMPLOYEE',
  ADD COLUMN "training_role" "TrainingRole",
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "learning_processes" (
    "id" SERIAL NOT NULL,
    "slug" VARCHAR(255) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "training_role" "TrainingRole" NOT NULL,
    "estimated_minutes" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_processes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "learning_processes_slug_key" ON "learning_processes"("slug");

CREATE TABLE "user_training_assignments" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "process_id" INTEGER NOT NULL,
    "assigned_by_id" INTEGER NOT NULL,
    "status" "AssignmentStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "assigned_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "started_at" TIMESTAMP(6),
    "completed_at" TIMESTAMP(6),

    CONSTRAINT "user_training_assignments_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_training_assignments_user_id_process_id_key"
  ON "user_training_assignments"("user_id", "process_id");

ALTER TABLE "user_training_assignments"
  ADD CONSTRAINT "user_training_assignments_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_training_assignments"
  ADD CONSTRAINT "user_training_assignments_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_training_assignments"
  ADD CONSTRAINT "user_training_assignments_assigned_by_id_fkey"
    FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "user_progress" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "process_id" INTEGER NOT NULL,
    "step_id" VARCHAR(255) NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "score" DOUBLE PRECISION,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "time_spent_seconds" INTEGER NOT NULL DEFAULT 0,
    "last_viewed_at" TIMESTAMP(6),
    "completed_at" TIMESTAMP(6),

    CONSTRAINT "user_progress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_progress_user_id_process_id_step_id_key"
  ON "user_progress"("user_id", "process_id", "step_id");

ALTER TABLE "user_progress"
  ADD CONSTRAINT "user_progress_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_progress"
  ADD CONSTRAINT "user_progress_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "user_activity_attempts" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "activity_id" VARCHAR(255) NOT NULL,
    "answer" TEXT,
    "is_correct" BOOLEAN,
    "score" DOUBLE PRECISION,
    "time_spent_seconds" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_activity_attempts_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "user_activity_attempts"
  ADD CONSTRAINT "user_activity_attempts_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
