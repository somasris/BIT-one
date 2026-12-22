-- CreateTable
CREATE TABLE "availability_schedule_slots" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" TEXT NOT NULL,
    "end_time" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "availability_schedule_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "availability_exceptions" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'unavailable',
    "is_all_day" BOOLEAN NOT NULL DEFAULT true,
    "all_day_start_date" DATE,
    "all_day_end_date" DATE,
    "start_at" TIMESTAMPTZ,
    "end_at" TIMESTAMPTZ,
    "reason" TEXT,
    "is_reason_private" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "availability_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "availability_schedule_slots_workspace_id_membership_id_day__idx" ON "availability_schedule_slots"("workspace_id", "membership_id", "day_of_week");

-- CreateIndex
CREATE UNIQUE INDEX "availability_schedule_slots_workspace_id_id_key" ON "availability_schedule_slots"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "availability_exceptions_workspace_id_membership_id_idx" ON "availability_exceptions"("workspace_id", "membership_id");

-- CreateIndex
CREATE INDEX "availability_exceptions_workspace_id_all_day_start_date_all_idx" ON "availability_exceptions"("workspace_id", "all_day_start_date", "all_day_end_date");

-- CreateIndex
CREATE INDEX "availability_exceptions_workspace_id_start_at_end_at_idx" ON "availability_exceptions"("workspace_id", "start_at", "end_at");

-- CreateIndex
CREATE UNIQUE INDEX "availability_exceptions_workspace_id_id_key" ON "availability_exceptions"("workspace_id", "id");

-- AddForeignKey
ALTER TABLE "availability_schedule_slots" ADD CONSTRAINT "availability_schedule_slots_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_schedule_slots" ADD CONSTRAINT "availability_schedule_slots_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "availability_exceptions" ADD CONSTRAINT "availability_exceptions_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
