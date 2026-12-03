import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  type AddWorkspaceMemberInput,
  type CreateWorkspaceInput,
  type CreateWorkspaceInvitationInput,
  type ListWorkspacesQuery,
  type SwitchWorkspaceInput,
  type UpdateWorkspaceInput,
  type UpdateWorkspaceMembershipInput,
  type UpdateWorkspaceSettingsInput,
} from '@bitone/shared';
import { workspaceService } from './workspace.service.js';

export const workspaceController = {
  async listWorkspaces(req: Request, res: Response): Promise<void> {
    const query = req.query as unknown as ListWorkspacesQuery;
    const workspaces = await workspaceService.listWorkspaces(req.auth!.userId, query);
    res.status(200).json(createApiSuccessResponse({ workspaces }, req.requestId));
  },

  async createWorkspace(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateWorkspaceInput;
    const workspace = await workspaceService.createWorkspace(
      req.auth!.userId,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async switchWorkspace(req: Request, res: Response): Promise<void> {
    const body = req.body as SwitchWorkspaceInput;
    const result = await workspaceService.switchWorkspace(req.auth!.userId, body.workspaceId);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async getWorkspace(req: Request, res: Response): Promise<void> {
    const workspace = await workspaceService.getWorkspaceDetail(req.workspace!);
    res.status(200).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async updateWorkspace(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateWorkspaceInput;
    const workspace = await workspaceService.updateWorkspace(req.workspace!, body, req.requestId);
    res.status(200).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async getSettings(req: Request, res: Response): Promise<void> {
    const settings = await workspaceService.getSettings(req.workspace!);
    res.status(200).json(createApiSuccessResponse({ settings }, req.requestId));
  },

  async updateSettings(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateWorkspaceSettingsInput;
    const settings = await workspaceService.updateSettings(req.workspace!, body, req.requestId);
    res.status(200).json(createApiSuccessResponse({ settings }, req.requestId));
  },

  async deactivateWorkspace(req: Request, res: Response): Promise<void> {
    const workspace = await workspaceService.deactivateWorkspace(req.workspace!, req.requestId);
    res.status(200).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async activateWorkspace(req: Request, res: Response): Promise<void> {
    const workspace = await workspaceService.activateWorkspace(req.workspace!, req.requestId);
    res.status(200).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async listMembers(req: Request, res: Response): Promise<void> {
    const members = await workspaceService.listMembers(req.workspace!);
    res.status(200).json(createApiSuccessResponse({ members }, req.requestId));
  },

  async addMember(req: Request, res: Response): Promise<void> {
    const body = req.body as AddWorkspaceMemberInput;
    const member = await workspaceService.addMember(req.workspace!, body, req.requestId);
    res.status(201).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async updateMembershipStatus(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateWorkspaceMembershipInput;
    const member = await workspaceService.updateMembershipStatus(
      req.workspace!,
      req.params.membershipId as string,
      body.status,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async removeMember(req: Request, res: Response): Promise<void> {
    await workspaceService.removeMember(
      req.workspace!,
      req.params.membershipId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ message: 'Member removed' }, req.requestId));
  },

  async leaveWorkspace(req: Request, res: Response): Promise<void> {
    await workspaceService.leaveWorkspace(req.workspace!, req.requestId);
    res.status(200).json(createApiSuccessResponse({ message: 'Left workspace' }, req.requestId));
  },

  async listInvitations(req: Request, res: Response): Promise<void> {
    const invitations = await workspaceService.listInvitations(req.workspace!);
    res.status(200).json(createApiSuccessResponse({ invitations }, req.requestId));
  },

  async createInvitation(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateWorkspaceInvitationInput;
    const invitation = await workspaceService.createInvitation(
      req.workspace!,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ invitation }, req.requestId));
  },

  async revokeInvitation(req: Request, res: Response): Promise<void> {
    const invitation = await workspaceService.revokeInvitation(
      req.workspace!,
      req.params.invitationId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ invitation }, req.requestId));
  },

  async resendInvitation(req: Request, res: Response): Promise<void> {
    const invitation = await workspaceService.resendInvitation(
      req.workspace!,
      req.params.invitationId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ invitation }, req.requestId));
  },

  async listMyInvitations(req: Request, res: Response): Promise<void> {
    const invitations = await workspaceService.listMyPendingInvitations(req.auth!.email);
    res.status(200).json(createApiSuccessResponse({ invitations }, req.requestId));
  },

  async acceptInvitation(req: Request, res: Response): Promise<void> {
    const workspace = await workspaceService.acceptInvitation(
      req.auth!.userId,
      req.auth!.email,
      req.params.token as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ workspace }, req.requestId));
  },

  async rejectInvitation(req: Request, res: Response): Promise<void> {
    await workspaceService.rejectInvitation(
      req.auth!.userId,
      req.auth!.email,
      req.params.token as string,
      req.requestId,
    );
    res
      .status(200)
      .json(createApiSuccessResponse({ message: 'Invitation rejected' }, req.requestId));
  },
};
