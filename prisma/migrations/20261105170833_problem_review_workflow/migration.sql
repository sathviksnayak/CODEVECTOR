CREATE TYPE "ProblemReviewStatus" AS ENUM ('UNREVIEWED', 'APPROVED', 'REJECTED');

ALTER TABLE "Problem"
ADD COLUMN "reviewStatus" "ProblemReviewStatus" NOT NULL DEFAULT 'UNREVIEWED',
ADD COLUMN "reviewRevision" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "reviewedRevision" INTEGER,
ADD COLUMN "reviewChecklist" JSONB,
ADD COLUMN "reviewedAt" TIMESTAMP(3),
ADD COLUMN "reviewedByUserId" INTEGER,
ADD COLUMN "rejectionReason" TEXT,
ADD COLUMN "publishedAt" TIMESTAMP(3),
ADD COLUMN "publishedByUserId" INTEGER;

CREATE INDEX "Problem_publicationStatus_reviewStatus_id_idx"
ON "Problem"("publicationStatus", "reviewStatus", "id");

ALTER TABLE "Problem"
ADD CONSTRAINT "Problem_reviewedByUserId_fkey"
FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Problem"
ADD CONSTRAINT "Problem_publishedByUserId_fkey"
FOREIGN KEY ("publishedByUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
