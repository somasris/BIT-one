-- CreateTable
CREATE TABLE "communication_channels" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "scope_type" TEXT NOT NULL DEFAULT 'workspace',
    "group_id" UUID,
    "project_id" UUID,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "visibility" TEXT NOT NULL DEFAULT 'public',
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "archived_at" TIMESTAMPTZ,
    "created_by_user_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "communication_channels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_channel_members" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'member',
    "status" TEXT NOT NULL DEFAULT 'active',
    "added_by_membership_id" UUID,
    "joined_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "communication_channel_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "communication_messages" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "parent_message_id" UUID,
    "sender_membership_id" UUID,
    "body" TEXT NOT NULL,
    "edited_at" TIMESTAMPTZ,
    "deleted_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "communication_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_reactions" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "emoji" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_reactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_mentions" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "mentioned_membership_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_mentions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "message_attachments" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "message_id" UUID NOT NULL,
    "uploaded_by_membership_id" UUID,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "message_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "channel_read_states" (
    "id" UUID NOT NULL,
    "workspace_id" UUID NOT NULL,
    "channel_id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "last_read_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "channel_read_states_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "communication_channels_workspace_id_scope_type_archived_at_idx" ON "communication_channels"("workspace_id", "scope_type", "archived_at");

-- CreateIndex
CREATE INDEX "communication_channels_workspace_id_group_id_idx" ON "communication_channels"("workspace_id", "group_id");

-- CreateIndex
CREATE INDEX "communication_channels_workspace_id_project_id_idx" ON "communication_channels"("workspace_id", "project_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_channels_workspace_id_id_key" ON "communication_channels"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_channels_workspace_id_slug_key" ON "communication_channels"("workspace_id", "slug");

-- CreateIndex
CREATE INDEX "communication_channel_members_workspace_id_channel_id_statu_idx" ON "communication_channel_members"("workspace_id", "channel_id", "status");

-- CreateIndex
CREATE INDEX "communication_channel_members_workspace_id_membership_id_st_idx" ON "communication_channel_members"("workspace_id", "membership_id", "status");

-- CreateIndex
CREATE INDEX "communication_messages_workspace_id_channel_id_created_at_idx" ON "communication_messages"("workspace_id", "channel_id", "created_at");

-- CreateIndex
CREATE INDEX "communication_messages_workspace_id_channel_id_parent_messa_idx" ON "communication_messages"("workspace_id", "channel_id", "parent_message_id", "created_at");

-- CreateIndex
CREATE INDEX "communication_messages_workspace_id_sender_membership_id_idx" ON "communication_messages"("workspace_id", "sender_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_messages_workspace_id_id_key" ON "communication_messages"("workspace_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_messages_workspace_id_channel_id_id_key" ON "communication_messages"("workspace_id", "channel_id", "id");

-- CreateIndex
CREATE INDEX "message_reactions_workspace_id_message_id_idx" ON "message_reactions"("workspace_id", "message_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_reactions_workspace_id_message_id_membership_id_emo_key" ON "message_reactions"("workspace_id", "message_id", "membership_id", "emoji");

-- CreateIndex
CREATE INDEX "message_mentions_workspace_id_mentioned_membership_id_idx" ON "message_mentions"("workspace_id", "mentioned_membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_mentions_workspace_id_message_id_mentioned_membersh_key" ON "message_mentions"("workspace_id", "message_id", "mentioned_membership_id");

-- CreateIndex
CREATE INDEX "message_attachments_workspace_id_channel_id_idx" ON "message_attachments"("workspace_id", "channel_id");

-- CreateIndex
CREATE INDEX "message_attachments_workspace_id_message_id_idx" ON "message_attachments"("workspace_id", "message_id");

-- CreateIndex
CREATE UNIQUE INDEX "message_attachments_workspace_id_id_key" ON "message_attachments"("workspace_id", "id");

-- CreateIndex
CREATE INDEX "channel_read_states_workspace_id_membership_id_idx" ON "channel_read_states"("workspace_id", "membership_id");

-- CreateIndex
CREATE UNIQUE INDEX "channel_read_states_workspace_id_channel_id_membership_id_key" ON "channel_read_states"("workspace_id", "channel_id", "membership_id");

-- AddForeignKey
ALTER TABLE "communication_channels" ADD CONSTRAINT "communication_channels_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channels" ADD CONSTRAINT "communication_channels_workspace_id_group_id_fkey" FOREIGN KEY ("workspace_id", "group_id") REFERENCES "groups"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channels" ADD CONSTRAINT "communication_channels_workspace_id_project_id_fkey" FOREIGN KEY ("workspace_id", "project_id") REFERENCES "projects"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channels" ADD CONSTRAINT "communication_channels_created_by_user_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channel_members" ADD CONSTRAINT "communication_channel_members_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channel_members" ADD CONSTRAINT "communication_channel_members_workspace_id_channel_id_fkey" FOREIGN KEY ("workspace_id", "channel_id") REFERENCES "communication_channels"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channel_members" ADD CONSTRAINT "communication_channel_members_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_channel_members" ADD CONSTRAINT "communication_channel_members_workspace_id_added_by_member_fkey" FOREIGN KEY ("workspace_id", "added_by_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE SET NULL ("added_by_membership_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_messages" ADD CONSTRAINT "communication_messages_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_messages" ADD CONSTRAINT "communication_messages_workspace_id_channel_id_fkey" FOREIGN KEY ("workspace_id", "channel_id") REFERENCES "communication_channels"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_messages" ADD CONSTRAINT "communication_messages_workspace_id_channel_id_parent_mess_fkey" FOREIGN KEY ("workspace_id", "channel_id", "parent_message_id") REFERENCES "communication_messages"("workspace_id", "channel_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "communication_messages" ADD CONSTRAINT "communication_messages_workspace_id_sender_membership_id_fkey" FOREIGN KEY ("workspace_id", "sender_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE SET NULL ("sender_membership_id") ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_workspace_id_message_id_fkey" FOREIGN KEY ("workspace_id", "message_id") REFERENCES "communication_messages"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_reactions" ADD CONSTRAINT "message_reactions_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_mentions" ADD CONSTRAINT "message_mentions_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_mentions" ADD CONSTRAINT "message_mentions_workspace_id_message_id_fkey" FOREIGN KEY ("workspace_id", "message_id") REFERENCES "communication_messages"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_mentions" ADD CONSTRAINT "message_mentions_workspace_id_mentioned_membership_id_fkey" FOREIGN KEY ("workspace_id", "mentioned_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_workspace_id_channel_id_fkey" FOREIGN KEY ("workspace_id", "channel_id") REFERENCES "communication_channels"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_workspace_id_message_id_fkey" FOREIGN KEY ("workspace_id", "message_id") REFERENCES "communication_messages"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message_attachments" ADD CONSTRAINT "message_attachments_workspace_id_uploaded_by_membership_id_fkey" FOREIGN KEY ("workspace_id", "uploaded_by_membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE SET NULL ("uploaded_by_membership_id") ON UPDATE CASCADE;

-- Partial unique index for active channel members
CREATE UNIQUE INDEX "uq_active_channel_member" ON "communication_channel_members"("workspace_id", "channel_id", "membership_id") WHERE "status" = 'active';

-- AddForeignKey
ALTER TABLE "channel_read_states" ADD CONSTRAINT "channel_read_states_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_read_states" ADD CONSTRAINT "channel_read_states_workspace_id_channel_id_fkey" FOREIGN KEY ("workspace_id", "channel_id") REFERENCES "communication_channels"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "channel_read_states" ADD CONSTRAINT "channel_read_states_workspace_id_membership_id_fkey" FOREIGN KEY ("workspace_id", "membership_id") REFERENCES "workspace_memberships"("workspace_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;
