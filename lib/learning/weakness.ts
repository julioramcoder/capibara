import type { PrismaClient } from "@prisma/client";

const CONSECUTIVE_FAIL_THRESHOLD = 3;
const HIGH_SCORE_THRESHOLD = 40;  // avg below this → HIGH after N attempts
const LOW_SCORE_THRESHOLD = 60;   // avg below this → LOW after N attempts
const MIN_ATTEMPTS_FOR_DETECTION = 3;

type WeaknessInput = {
  userId: number;
  processId: number;
  stepId: number | null;
  activityId: number;
  db: PrismaClient;
};

export async function detectWeaknessAfterAttempt(input: WeaknessInput): Promise<void> {
  const { userId, processId, stepId, activityId, db } = input;

  const attempts = await db.userActivityAttempt.findMany({
    where: { userId, activityId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { isCorrect: true, score: true },
  });

  if (attempts.length < MIN_ATTEMPTS_FOR_DETECTION) return;

  const recentThree = attempts.slice(0, CONSECUTIVE_FAIL_THRESHOLD);
  const allRecentFailed = recentThree.every((a) => a.isCorrect === false);

  const scores = attempts.filter((a) => a.score !== null).map((a) => a.score!);
  const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  type Detection = { severity: "LOW" | "MEDIUM" | "HIGH"; tag: string; description: string };
  let detected: Detection | null = null;

  if (allRecentFailed) {
    detected = {
      severity: "MEDIUM",
      tag: `consecutive_failures:activity:${activityId}`,
      description: `${CONSECUTIVE_FAIL_THRESHOLD} intentos fallidos consecutivos en la misma actividad.`,
    };
  } else if (avgScore < HIGH_SCORE_THRESHOLD) {
    detected = {
      severity: "HIGH",
      tag: `low_score:activity:${activityId}`,
      description: `Puntaje promedio ${Math.round(avgScore)}% por debajo del umbral crítico (${HIGH_SCORE_THRESHOLD}%).`,
    };
  } else if (avgScore < LOW_SCORE_THRESHOLD) {
    detected = {
      severity: "LOW",
      tag: `below_average:activity:${activityId}`,
      description: `Puntaje promedio ${Math.round(avgScore)}% por debajo del nivel recomendado (${LOW_SCORE_THRESHOLD}%).`,
    };
  }

  if (!detected) return;

  const { severity, tag, description } = detected;

  const existing = await db.userWeakness.findFirst({
    where: { userId, processId, tag },
  });

  if (existing) {
    const SEVERITY_RANK = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
    if (SEVERITY_RANK[severity] > SEVERITY_RANK[existing.severity]) {
      await db.userWeakness.update({
        where: { id: existing.id },
        data: { severity, description, detectedAt: new Date() },
      });
    }
    return;
  }

  await db.userWeakness.create({
    data: { userId, processId, stepId, tag, description, severity },
  });
}
