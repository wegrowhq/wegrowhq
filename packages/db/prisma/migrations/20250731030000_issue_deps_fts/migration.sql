-- CreateTable
CREATE TABLE "issue_dependencies" (
    "id" TEXT NOT NULL,
    "project_id" TEXT NOT NULL,
    "blocker_issue_id" TEXT NOT NULL,
    "blocked_issue_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "issue_dependencies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "issue_dependencies_blocker_issue_id_blocked_issue_id_key" ON "issue_dependencies"("blocker_issue_id", "blocked_issue_id");

-- CreateIndex
CREATE INDEX "issue_dependencies_project_id_idx" ON "issue_dependencies"("project_id");

-- CreateIndex
CREATE INDEX "issue_dependencies_blocked_issue_id_idx" ON "issue_dependencies"("blocked_issue_id");

-- CreateIndex
CREATE INDEX "issues_parent_issue_id_idx" ON "issues"("parent_issue_id");

-- AddForeignKey
ALTER TABLE "issue_dependencies" ADD CONSTRAINT "issue_dependencies_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_dependencies" ADD CONSTRAINT "issue_dependencies_blocker_issue_id_fkey" FOREIGN KEY ("blocker_issue_id") REFERENCES "issues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "issue_dependencies" ADD CONSTRAINT "issue_dependencies_blocked_issue_id_fkey" FOREIGN KEY ("blocked_issue_id") REFERENCES "issues"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Full-text search vectors (generated, HTML stripped from description/body)
ALTER TABLE "issues"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(key, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(
      to_tsvector(
        'english',
        coalesce(regexp_replace(description, '<[^>]+>', ' ', 'g'), '')
      ),
      'B'
    )
  ) STORED;

CREATE INDEX "issues_search_vector_idx" ON "issues" USING GIN ("search_vector");

ALTER TABLE "issue_comments"
  ADD COLUMN "search_vector" tsvector
  GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      coalesce(regexp_replace(body, '<[^>]+>', ' ', 'g'), '')
    )
  ) STORED;

CREATE INDEX "issue_comments_search_vector_idx" ON "issue_comments" USING GIN ("search_vector");
