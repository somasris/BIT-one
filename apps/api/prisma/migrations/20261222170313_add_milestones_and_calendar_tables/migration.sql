-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "milestone_id" UUID;

-- CreateTable
CREATE TABLE "milestones" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'planned',
    "start_date" DATE,
    "target_date" DATE,
    "completed_at" TIMESTAMPTZ,
    "archived_at" TIMESTAMPTZ,
    "owner_membership_id" UUID,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "calendar_events" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "scope_type" TEXT NOT NULL DEFAULT 'workspace',
    "project_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "is_all_day" BOOLEAN NOT NULL DEFAULT false,
    "start_at" TIMESTAMPTZ,
    "end_at" TIMESTAMPTZ,
    "all_day_start_date" DATE,
    "all_day_end_date" DATE,
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "owner_membership_id" UUID,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "calendar_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "milestones_workspace_id_project_id_status_archived_at_idx" ON "milestones"("workspace_id", "project_id", "status", "archived_at");

-- CreateIndex
CREATE INDEX "milestones_workspace_id_target_date_idx" ON "milestones"("workspace_id", "target_date");

-- CreateIndex
CREATE INDEX "milestones_workspace_id_owner_membership_id_idx" ON "milestones"("workspace_id", "owner_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "milestones_workspace_id_id_key" ON "milestones"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "milestones_workspace_id_project_id_id_key" ON "milestones"("workspace_id", "project_id", "id");

-- CreateIndex
CREATE INDEX "calendar_events_workspace_id_start_at_end_at_idx" ON "calendar_events"("workspace_id", "start_at", "end_at");

-- CreateIndex
CREATE INDEX "calendar_events_workspace_id_all_day_start_date_all_day_end_idx" ON "calendar_events"("workspace_id", "all_day_start_date", "all_day_end_date");

-- CreateIndex
CREATE INDEX "calendar_events_workspace_id_project_id_start_at_idx" ON "calendar_events"("workspace_id", "project_id", "start_at");

-- CreateIndex
CREATE INDEX "calendar_events_workspace_id_owner_membership_id_idx" ON "calendar_events"("workspace_id", "owner_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_events_workspace_id_id_key" ON "calendar_events"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "tasks_workspace_id_project_id_milestone_id_idx" ON "tasks"("workspace_id", "project_id", "milestone_id");

-- AddForeignKey
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_workspace_id_project_id_milestone_id_fkey" FOREIGN KEY ("workspace_id", "project_id", "milestone_id") REFERENCES "milestones"("workspace_id", "project_id", "id") ON DELETE SET NULL ("milestone_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "projects"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_workspace_id_owner_membership_id_fkey" FOREIGN KEY ("workspace_id", "owner_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE SET NULL ("owner_membership_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "milestones" ADD CONSTRAINT "milestones_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "projects"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_workspace_id_owner_membership_id_fkey" FOREIGN KEY ("workspace_id", "owner_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE SET NULL ("owner_membership_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calendar_events" ADD CONSTRAINT "calendar_events_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
