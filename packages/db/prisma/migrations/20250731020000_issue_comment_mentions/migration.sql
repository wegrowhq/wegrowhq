-- AlterTable
ALTER TABLE "issue_comments" ADD COLUMN "mentioned_user_ids" TEXT[] DEFAULT ARRAY[]::TEXT[];
