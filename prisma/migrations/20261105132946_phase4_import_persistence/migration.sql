-- CreateEnum
CREATE TYPE "ProblemPublicationStatus" AS ENUM ('DRAFT', 'REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProblemStatementFormat" AS ENUM ('PLAIN_TEXT', 'MARKDOWN');

-- CreateEnum
CREATE TYPE "TestCaseOrigin" AS ENUM ('MANUAL', 'SOURCE_PUBLIC', 'SOURCE_PRIVATE', 'GENERATED');

-- CreateEnum
CREATE TYPE "ProblemImportBatchStatus" AS ENUM ('RUNNING', 'COMPLETED', 'COMPLETED_WITH_ERRORS', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProblemImportRecordStatus" AS ENUM ('DISCOVERED', 'NORMALIZED', 'VALIDATED', 'IMPORTED', 'UNSUPPORTED', 'REJECTED', 'SKIPPED', 'FAILED');

-- CreateEnum
CREATE TYPE "ProblemImportEligibility" AS ENUM ('READY', 'UNSUPPORTED', 'REJECTED');

-- AlterTable
ALTER TABLE "Problem" ADD COLUMN     "inputFormat" TEXT,
ADD COLUMN     "outputFormat" TEXT,
ADD COLUMN     "publicationStatus" "ProblemPublicationStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "statementFormat" "ProblemStatementFormat" NOT NULL DEFAULT 'PLAIN_TEXT';

-- AlterTable
ALTER TABLE "TestCase" ADD COLUMN     "ordinal" INTEGER,
ADD COLUMN     "origin" "TestCaseOrigin" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "testGroup" TEXT;

-- CreateTable
CREATE TABLE "ProblemSource" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "homepageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProblemSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemSourceMapping" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "problemId" INTEGER,
    "externalProblemId" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "sourceMetadata" JSONB,
    "licenseMetadata" JSONB,
    "payloadHash" VARCHAR(64),
    "contentManagedBySource" BOOLEAN NOT NULL DEFAULT true,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastImportedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProblemSourceMapping_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemImportBatch" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "status" "ProblemImportBatchStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "totalRecords" INTEGER NOT NULL DEFAULT 0,
    "successfulRecords" INTEGER NOT NULL DEFAULT 0,
    "failedRecords" INTEGER NOT NULL DEFAULT 0,
    "unsupportedRecords" INTEGER NOT NULL DEFAULT 0,
    "rejectedRecords" INTEGER NOT NULL DEFAULT 0,
    "skippedRecords" INTEGER NOT NULL DEFAULT 0,
    "executionMetadata" JSONB,
    "requestedByUserId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemImportRecord" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "recordIndex" INTEGER NOT NULL,
    "externalProblemId" TEXT NOT NULL,
    "mappingId" TEXT,
    "problemId" INTEGER,
    "status" "ProblemImportRecordStatus" NOT NULL DEFAULT 'DISCOVERED',
    "eligibility" "ProblemImportEligibility",
    "payloadHash" VARCHAR(64) NOT NULL,
    "normalizedDraft" JSONB,
    "diagnostics" JSONB,
    "failureReason" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemImportRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProblemSource_key_key" ON "ProblemSource"("key");

-- CreateIndex
CREATE INDEX "ProblemSourceMapping_problemId_idx" ON "ProblemSourceMapping"("problemId");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemSourceMapping_sourceId_externalProblemId_key" ON "ProblemSourceMapping"("sourceId", "externalProblemId");

-- CreateIndex
CREATE INDEX "ProblemImportBatch_sourceId_startedAt_idx" ON "ProblemImportBatch"("sourceId", "startedAt");

-- CreateIndex
CREATE INDEX "ProblemImportRecord_batchId_status_idx" ON "ProblemImportRecord"("batchId", "status");

-- CreateIndex
CREATE INDEX "ProblemImportRecord_batchId_externalProblemId_idx" ON "ProblemImportRecord"("batchId", "externalProblemId");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemImportRecord_batchId_recordIndex_key" ON "ProblemImportRecord"("batchId", "recordIndex");

-- CreateIndex
CREATE UNIQUE INDEX "Problem_slug_key" ON "Problem"("slug");

-- CreateIndex
CREATE INDEX "Problem_publicationStatus_id_idx" ON "Problem"("publicationStatus", "id");

-- CreateIndex
CREATE INDEX "TestCase_problemId_isHidden_ordinal_idx" ON "TestCase"("problemId", "isHidden", "ordinal");

-- CreateIndex
CREATE UNIQUE INDEX "TestCase_problemId_ordinal_key" ON "TestCase"("problemId", "ordinal");

-- AddForeignKey
ALTER TABLE "ProblemSourceMapping" ADD CONSTRAINT "ProblemSourceMapping_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "ProblemSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemSourceMapping" ADD CONSTRAINT "ProblemSourceMapping_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemImportBatch" ADD CONSTRAINT "ProblemImportBatch_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "ProblemSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemImportBatch" ADD CONSTRAINT "ProblemImportBatch_requestedByUserId_fkey" FOREIGN KEY ("requestedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemImportRecord" ADD CONSTRAINT "ProblemImportRecord_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProblemImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemImportRecord" ADD CONSTRAINT "ProblemImportRecord_mappingId_fkey" FOREIGN KEY ("mappingId") REFERENCES "ProblemSourceMapping"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemImportRecord" ADD CONSTRAINT "ProblemImportRecord_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
