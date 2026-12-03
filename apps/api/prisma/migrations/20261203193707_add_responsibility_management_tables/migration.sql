-- CreateTable
CREATE TABLE "responsibilities" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'operational',
    "type_label" TEXT,
    "scope_type" TEXT NOT NULL DEFAULT 'workspace',
    "scope_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'active',
    "allow_multiple_assignees" BOOLEAN NOT NULL DEFAULT true,
    "created_by_user_id" UUID,
    "archived_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "responsibilities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsibility_assignments" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "responsibility_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "is_in_charge" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "starts_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMPTZ,
    "ended_at" TIMESTAMPTZ,
    "end_reason" TEXT,
    "notes" TEXT,
    "assigned_by_user_id" UUID,
    "ended_by_user_id" UUID,
    "transferred_from_assignment_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "responsibility_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "responsibilities_workspace_id_status_idx" ON "responsibilities"("workspace_id", "status");

-- CreateIndex
CREATE INDEX "responsibilities_workspace_id_scope_type_scope_id_idx" ON "responsibilities"("workspace_id", "scope_type", "scope_id");

-- CreateIndex
CREATE INDEX "responsibilities_workspace_id_category_idx" ON "responsibilities"("workspace_id", "category");

-- CreateIndex
CREATE UNIQUE INDEX "responsibilities_workspace_id_slug_key" ON "responsibilities"("workspace_id", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "responsibilities_workspace_id_id_key" ON "responsibilities"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "responsibility_assignments_workspace_id_responsibility_id_s_idx" ON "responsibility_assignments"("workspace_id", "responsibility_id", "status");

-- CreateIndex
CREATE INDEX "responsibility_assignments_workspace_id_membership_id_statu_idx" ON "responsibility_assignments"("workspace_id", "membership_id", "status");

-- CreateIndex
CREATE INDEX "responsibility_assignments_workspace_id_is_in_charge_status_idx" ON "responsibility_assignments"("workspace_id", "is_in_charge", "status");

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibilities" ADD CONSTRAINT "responsibilities_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibility_assignments" ADD CONSTRAINT "responsibility_assignments_workspace_id_responsibility_id_fkey" FOREIGN KEY ("workspace_id", "responsibility_id") REFERENCES "responsibilities"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibility_assignments" ADD CONSTRAINT "responsibility_assignments_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibility_assignments" ADD CONSTRAINT "responsibility_assignments_assigned_by_user_id_fkey" FOREIGN KEY ("assigned_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibility_assignments" ADD CONSTRAINT "responsibility_assignments_ended_by_user_id_fkey" FOREIGN KEY ("ended_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "responsibility_assignments" ADD CONSTRAINT "responsibility_assignments_transferred_from_assignment_id_fkey" FOREIGN KEY ("transferred_from_assignment_id") REFERENCES "responsibility_assignments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Partial unique indexes (OD-6.1)
CREATE UNIQUE INDEX "uq_active_responsibility_member"
ON "responsibility_assignments"("workspace_id", "responsibility_id", "membership_id")
WHERE "status" IN ('active', 'scheduled');

CREATE UNIQUE INDEX "uq_active_responsibility_in_charge"
ON "responsibility_assignments"("workspace_id", "responsibility_id")
WHERE "status" = 'active' AND "is_in_charge" = true;
