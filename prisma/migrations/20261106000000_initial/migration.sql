-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PrimaryRole" AS ENUM ('BATSMAN', 'BOWLER', 'ALL_ROUNDER', 'WICKETKEEPER');

-- CreateEnum
CREATE TYPE "BattingStyle" AS ENUM ('RIGHT_HANDED', 'LEFT_HANDED');

-- CreateEnum
CREATE TYPE "BowlingStyle" AS ENUM ('RIGHT_ARM_FAST', 'LEFT_ARM_FAST', 'RIGHT_ARM_MEDIUM', 'LEFT_ARM_MEDIUM', 'OFF_SPIN', 'LEG_SPIN', 'OTHER');

-- CreateEnum
CREATE TYPE "SkillLevel" AS ENUM ('BEGINNER', 'INTERMEDIATE', 'ADVANCED');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('DRAFT', 'COMPLETED');

-- CreateEnum
CREATE TYPE "DrillCategory" AS ENUM ('BOWLING', 'BATTING', 'FIELDING');

-- CreateEnum
CREATE TYPE "BowlingMode" AS ENUM ('SUMMARY', 'BALL_BY_BALL');

-- CreateEnum
CREATE TYPE "TargetResult" AS ENUM ('ON_TARGET', 'OFF_TARGET');

-- CreateEnum
CREATE TYPE "DeliveryQuality" AS ENUM ('GOOD', 'LOOSE', 'BAD');

-- CreateEnum
CREATE TYPE "FieldingType" AS ENUM ('CATCHING', 'GROUND_FIELDING', 'THROWING');

-- CreateEnum
CREATE TYPE "PlanEnrollmentStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ABANDONED');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerProfile" (
    "userId" UUID NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "primaryRole" "PrimaryRole",
    "battingStyle" "BattingStyle",
    "bowlingStyle" "BowlingStyle",
    "skillLevel" "SkillLevel",
    "trainingDaysPerWeek" INTEGER,
    "dailyTrainingMinutes" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PlayerProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "familyId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "replacedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PracticeSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "practiceDate" DATE NOT NULL,
    "durationMinutes" INTEGER,
    "notes" VARCHAR(2000),
    "status" "SessionStatus" NOT NULL DEFAULT 'DRAFT',
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PracticeSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DrillDefinition" (
    "id" UUID NOT NULL,
    "systemKey" VARCHAR(80),
    "ownerId" UUID,
    "name" VARCHAR(120) NOT NULL,
    "category" "DrillCategory" NOT NULL,
    "description" VARCHAR(1000),
    "difficulty" "SkillLevel",
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "DrillDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Drill" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "drillDefinitionId" UUID,
    "category" "DrillCategory" NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "bowlingMode" "BowlingMode",
    "fieldingType" "FieldingType",
    "totalBalls" INTEGER,
    "onTargetBalls" INTEGER,
    "goodBalls" INTEGER,
    "looseBalls" INTEGER,
    "badBalls" INTEGER,
    "ballsFaced" INTEGER,
    "goodShots" INTEGER,
    "looseShots" INTEGER,
    "badShots" INTEGER,
    "noShotBalls" INTEGER,
    "dismissals" INTEGER,
    "attempts" INTEGER,
    "successes" INTEGER,
    "failures" INTEGER,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Drill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BowlingDelivery" (
    "id" UUID NOT NULL,
    "drillId" UUID NOT NULL,
    "deliveryNumber" INTEGER NOT NULL,
    "targetResult" "TargetResult" NOT NULL,
    "quality" "DeliveryQuality" NOT NULL,
    "notes" VARCHAR(500),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BowlingDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingPlan" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "level" "SkillLevel" NOT NULL,
    "durationWeeks" INTEGER NOT NULL,
    "sessionsPerWeek" INTEGER NOT NULL,
    "focus" VARCHAR(1000) NOT NULL,
    "isSystem" BOOLEAN NOT NULL DEFAULT true,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TrainingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingPlanDay" (
    "id" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000),
    "isRestDay" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "TrainingPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingPlanExercise" (
    "id" UUID NOT NULL,
    "dayId" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000),
    "durationMinutes" INTEGER,
    "targetRepetitions" INTEGER,
    "instructions" VARCHAR(1000),
    "category" "DrillCategory",
    "drillDefinitionId" UUID,

    CONSTRAINT "TrainingPlanExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlanEnrollment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "planId" UUID NOT NULL,
    "status" "PlanEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "PlanEnrollment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExerciseProgress" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "exerciseId" UUID NOT NULL,
    "completedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ExerciseProgress_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RefreshToken_tokenHash_key" ON "RefreshToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_revokedAt_idx" ON "RefreshToken"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "RefreshToken_familyId_revokedAt_idx" ON "RefreshToken"("familyId", "revokedAt");

-- CreateIndex
CREATE INDEX "RefreshToken_expiresAt_idx" ON "RefreshToken"("expiresAt");

-- CreateIndex
CREATE INDEX "PracticeSession_userId_practiceDate_id_idx" ON "PracticeSession"("userId", "practiceDate" DESC, "id");

-- CreateIndex
CREATE INDEX "PracticeSession_userId_status_practiceDate_idx" ON "PracticeSession"("userId", "status", "practiceDate" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "DrillDefinition_systemKey_key" ON "DrillDefinition"("systemKey");

-- CreateIndex
CREATE INDEX "DrillDefinition_category_isSystem_difficulty_idx" ON "DrillDefinition"("category", "isSystem", "difficulty");

-- CreateIndex
CREATE INDEX "DrillDefinition_ownerId_category_idx" ON "DrillDefinition"("ownerId", "category");

-- CreateIndex
CREATE INDEX "Drill_sessionId_category_idx" ON "Drill"("sessionId", "category");

-- CreateIndex
CREATE INDEX "Drill_drillDefinitionId_idx" ON "Drill"("drillDefinitionId");

-- CreateIndex
CREATE INDEX "BowlingDelivery_drillId_deliveryNumber_idx" ON "BowlingDelivery"("drillId", "deliveryNumber");

-- CreateIndex
CREATE UNIQUE INDEX "BowlingDelivery_drillId_deliveryNumber_key" ON "BowlingDelivery"("drillId", "deliveryNumber");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingPlan_code_key" ON "TrainingPlan"("code");

-- CreateIndex
CREATE INDEX "TrainingPlan_isPublished_level_idx" ON "TrainingPlan"("isPublished", "level");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingPlanDay_planId_dayNumber_key" ON "TrainingPlanDay"("planId", "dayNumber");

-- CreateIndex
CREATE UNIQUE INDEX "TrainingPlanExercise_dayId_order_key" ON "TrainingPlanExercise"("dayId", "order");

-- CreateIndex
CREATE INDEX "PlanEnrollment_userId_status_startedAt_idx" ON "PlanEnrollment"("userId", "status", "startedAt" DESC);

-- CreateIndex
CREATE INDEX "PlanEnrollment_planId_userId_idx" ON "PlanEnrollment"("planId", "userId");

-- CreateIndex
CREATE INDEX "ExerciseProgress_exerciseId_idx" ON "ExerciseProgress"("exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "ExerciseProgress_enrollmentId_exerciseId_key" ON "ExerciseProgress"("enrollmentId", "exerciseId");

-- AddForeignKey
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeSession" ADD CONSTRAINT "PracticeSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrillDefinition" ADD CONSTRAINT "DrillDefinition_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "PracticeSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_drillDefinitionId_fkey" FOREIGN KEY ("drillDefinitionId") REFERENCES "DrillDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BowlingDelivery" ADD CONSTRAINT "BowlingDelivery_drillId_fkey" FOREIGN KEY ("drillId") REFERENCES "Drill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlanDay" ADD CONSTRAINT "TrainingPlanDay_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlanExercise" ADD CONSTRAINT "TrainingPlanExercise_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TrainingPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingPlanExercise" ADD CONSTRAINT "TrainingPlanExercise_drillDefinitionId_fkey" FOREIGN KEY ("drillDefinitionId") REFERENCES "DrillDefinition"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEnrollment" ADD CONSTRAINT "PlanEnrollment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlanEnrollment" ADD CONSTRAINT "PlanEnrollment_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseProgress" ADD CONSTRAINT "ExerciseProgress_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "PlanEnrollment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExerciseProgress" ADD CONSTRAINT "ExerciseProgress_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "TrainingPlanExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Row-local bounds are enforced by PostgreSQL even for writes outside the API.
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_training_days_check" CHECK ("trainingDaysPerWeek" IS NULL OR "trainingDaysPerWeek" BETWEEN 1 AND 7);
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_training_minutes_check" CHECK ("dailyTrainingMinutes" IS NULL OR "dailyTrainingMinutes" BETWEEN 15 AND 360);
ALTER TABLE "PracticeSession" ADD CONSTRAINT "PracticeSession_duration_nonnegative_check" CHECK ("durationMinutes" IS NULL OR "durationMinutes" >= 0);
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_counts_nonnegative_check" CHECK (
  ("totalBalls" IS NULL OR "totalBalls" >= 0) AND
  ("onTargetBalls" IS NULL OR "onTargetBalls" >= 0) AND
  ("goodBalls" IS NULL OR "goodBalls" >= 0) AND
  ("looseBalls" IS NULL OR "looseBalls" >= 0) AND
  ("badBalls" IS NULL OR "badBalls" >= 0) AND
  ("ballsFaced" IS NULL OR "ballsFaced" >= 0) AND
  ("goodShots" IS NULL OR "goodShots" >= 0) AND
  ("looseShots" IS NULL OR "looseShots" >= 0) AND
  ("badShots" IS NULL OR "badShots" >= 0) AND
  ("noShotBalls" IS NULL OR "noShotBalls" >= 0) AND
  ("dismissals" IS NULL OR "dismissals" >= 0) AND
  ("attempts" IS NULL OR "attempts" >= 0) AND
  ("successes" IS NULL OR "successes" >= 0) AND
  ("failures" IS NULL OR "failures" >= 0)
);
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_bowling_target_bound_check" CHECK ("onTargetBalls" IS NULL OR "totalBalls" IS NULL OR "onTargetBalls" <= "totalBalls");
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_bowling_outcomes_check" CHECK ("goodBalls" IS NULL OR "looseBalls" IS NULL OR "badBalls" IS NULL OR "totalBalls" IS NULL OR "goodBalls" + "looseBalls" + "badBalls" <= "totalBalls");
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_batting_dismissals_check" CHECK ("dismissals" IS NULL OR "ballsFaced" IS NULL OR "dismissals" <= "ballsFaced");
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_batting_outcomes_check" CHECK ("goodShots" IS NULL OR "looseShots" IS NULL OR "badShots" IS NULL OR "noShotBalls" IS NULL OR "ballsFaced" IS NULL OR "goodShots" + "looseShots" + "badShots" + "noShotBalls" <= "ballsFaced");
ALTER TABLE "Drill" ADD CONSTRAINT "Drill_fielding_outcomes_check" CHECK ("successes" IS NULL OR "failures" IS NULL OR "attempts" IS NULL OR "successes" + "failures" <= "attempts");
ALTER TABLE "BowlingDelivery" ADD CONSTRAINT "BowlingDelivery_number_positive_check" CHECK ("deliveryNumber" > 0);
ALTER TABLE "TrainingPlan" ADD CONSTRAINT "TrainingPlan_durations_positive_check" CHECK ("durationWeeks" > 0 AND "sessionsPerWeek" > 0);
ALTER TABLE "TrainingPlanDay" ADD CONSTRAINT "TrainingPlanDay_number_positive_check" CHECK ("dayNumber" > 0);
ALTER TABLE "TrainingPlanExercise" ADD CONSTRAINT "TrainingPlanExercise_order_positive_check" CHECK ("order" > 0);
ALTER TABLE "TrainingPlanExercise" ADD CONSTRAINT "TrainingPlanExercise_targets_nonnegative_check" CHECK (("durationMinutes" IS NULL OR "durationMinutes" >= 0) AND ("targetRepetitions" IS NULL OR "targetRepetitions" >= 0));

-- System definitions are shared library data. Refuse deletion after use; archive by removing publication from the API instead.
CREATE FUNCTION prevent_used_system_drill_delete() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."isSystem" AND EXISTS (SELECT 1 FROM "Drill" WHERE "drillDefinitionId" = OLD."id") THEN
    RAISE EXCEPTION 'Referenced system drill definitions cannot be deleted';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER "DrillDefinition_prevent_used_system_delete"
BEFORE DELETE ON "DrillDefinition"
FOR EACH ROW EXECUTE FUNCTION prevent_used_system_drill_delete();
