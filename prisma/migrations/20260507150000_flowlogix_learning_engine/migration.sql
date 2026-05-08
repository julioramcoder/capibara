-- FlowLogix Learning Engine
-- Adds: ActivityType, WeaknessSeverity enums
-- Creates: learning_steps, learning_activities, user_weaknesses
-- Alters: user_progress.step_id VARCHAR→INT FK, user_activity_attempts.activity_id VARCHAR→INT FK

CREATE TYPE "ActivityType" AS ENUM ('QUIZ', 'TRUE_FALSE', 'MULTIPLE_CHOICE', 'SCENARIO');
CREATE TYPE "WeaknessSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- learning_steps
CREATE TABLE "learning_steps" (
    "id" SERIAL NOT NULL,
    "process_id" INTEGER NOT NULL,
    "order" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "objective" TEXT,
    "explanation" TEXT,
    "action" TEXT,
    "validation" TEXT,
    "common_error" TEXT,
    "rule" TEXT,
    "example" TEXT,
    "expected_result" TEXT,
    "estimated_minutes" INTEGER NOT NULL DEFAULT 5,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_steps_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "learning_steps_process_id_order_key"
  ON "learning_steps"("process_id", "order");

ALTER TABLE "learning_steps"
  ADD CONSTRAINT "learning_steps_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- learning_activities
CREATE TABLE "learning_activities" (
    "id" SERIAL NOT NULL,
    "process_id" INTEGER NOT NULL,
    "step_id" INTEGER,
    "type" "ActivityType" NOT NULL,
    "question" TEXT NOT NULL,
    "options" JSONB,
    "correct_answer" TEXT NOT NULL,
    "explanation" TEXT,
    "difficulty" INTEGER NOT NULL DEFAULT 1,
    "points" INTEGER NOT NULL DEFAULT 10,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "learning_activities_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "learning_activities"
  ADD CONSTRAINT "learning_activities_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "learning_activities"
  ADD CONSTRAINT "learning_activities_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Migrate user_progress.step_id from VARCHAR to INTEGER FK
DROP INDEX IF EXISTS "user_progress_user_id_process_id_step_id_key";
ALTER TABLE "user_progress" DROP COLUMN "step_id";
ALTER TABLE "user_progress" ADD COLUMN "step_id" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "user_progress" ALTER COLUMN "step_id" DROP DEFAULT;

ALTER TABLE "user_progress"
  ADD CONSTRAINT "user_progress_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "user_progress_user_id_process_id_step_id_key"
  ON "user_progress"("user_id", "process_id", "step_id");

-- Migrate user_activity_attempts.activity_id from VARCHAR to INTEGER FK
ALTER TABLE "user_activity_attempts" DROP COLUMN "activity_id";
ALTER TABLE "user_activity_attempts" ADD COLUMN "activity_id" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "user_activity_attempts" ALTER COLUMN "activity_id" DROP DEFAULT;

ALTER TABLE "user_activity_attempts"
  ADD CONSTRAINT "user_activity_attempts_activity_id_fkey"
    FOREIGN KEY ("activity_id") REFERENCES "learning_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- user_weaknesses
CREATE TABLE "user_weaknesses" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "process_id" INTEGER NOT NULL,
    "step_id" INTEGER,
    "tag" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "severity" "WeaknessSeverity" NOT NULL DEFAULT 'LOW',
    "detected_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_weaknesses_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "user_weaknesses"
  ADD CONSTRAINT "user_weaknesses_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_weaknesses"
  ADD CONSTRAINT "user_weaknesses_process_id_fkey"
    FOREIGN KEY ("process_id") REFERENCES "learning_processes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_weaknesses"
  ADD CONSTRAINT "user_weaknesses_step_id_fkey"
    FOREIGN KEY ("step_id") REFERENCES "learning_steps"("id") ON DELETE SET NULL ON UPDATE CASCADE;
