-- AlterForeignKey: only null out owner_membership_id (not workspace_id) when a workspace membership is deleted (PostgreSQL 15+)
ALTER TABLE "projects" DROP CONSTRAINT "projects_workspace_id_owner_membership_id_fkey";

ALTER TABLE "projects"
ADD CONSTRAINT "projects_workspace_id_owner_membership_id_fkey"
FOREIGN KEY ("workspace_id", "owner_membership_id")
REFERENCES "workspace_memberships"("workspace_id", "id")
ON DELETE SET NULL ("owner_membership_id")
ON UPDATE CASCADE;
