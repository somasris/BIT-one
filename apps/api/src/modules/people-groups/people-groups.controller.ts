import type { Request, Response } from 'express';
import {
  createApiSuccessResponse,
  listGroupMembersQuerySchema,
  listGroupsQuerySchema,
  peopleDirectoryQuerySchema,
  type AddGroupMemberInput,
  type CreateGroupInput,
  type UpdateGroupInput,
  type UpdateGroupMemberRoleInput,
  type UpdateMemberProfileInput,
} from '@bitone/shared';
import { groupsService } from './groups.service.js';
import { peopleService } from './people.service.js';

export const peopleGroupsController = {
  // People
  async listPeople(req: Request, res: Response): Promise<void> {
    const query = peopleDirectoryQuerySchema.parse(req.query);
    const result = await peopleService.listPeople(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async getPersonProfile(req: Request, res: Response): Promise<void> {
    const profile = await peopleService.getPersonProfile(
      req.workspace!,
      req.params.membershipId as string,
    );
    res.status(200).json(createApiSuccessResponse({ profile }, req.requestId));
  },

  async updatePersonProfile(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateMemberProfileInput;
    const profile = await peopleService.updatePersonProfile(
      req.workspace!,
      req.params.membershipId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ profile }, req.requestId));
  },

  // Groups
  async listGroups(req: Request, res: Response): Promise<void> {
    const query = listGroupsQuerySchema.parse(req.query);
    const result = await groupsService.listGroups(req.workspace!, query);
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async createGroup(req: Request, res: Response): Promise<void> {
    const body = req.body as CreateGroupInput;
    const group = await groupsService.createGroup(req.workspace!, body, req.requestId);
    res.status(201).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async getGroup(req: Request, res: Response): Promise<void> {
    const group = await groupsService.getGroup(req.workspace!, req.params.groupId as string);
    res.status(200).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async updateGroup(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateGroupInput;
    const group = await groupsService.updateGroup(
      req.workspace!,
      req.params.groupId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async archiveGroup(req: Request, res: Response): Promise<void> {
    const group = await groupsService.archiveGroup(
      req.workspace!,
      req.params.groupId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async unarchiveGroup(req: Request, res: Response): Promise<void> {
    const group = await groupsService.unarchiveGroup(
      req.workspace!,
      req.params.groupId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async listGroupMembers(req: Request, res: Response): Promise<void> {
    const query = listGroupMembersQuerySchema.parse(req.query);
    const result = await groupsService.listGroupMembers(
      req.workspace!,
      req.params.groupId as string,
      query,
    );
    res.status(200).json(createApiSuccessResponse(result, req.requestId));
  },

  async addGroupMember(req: Request, res: Response): Promise<void> {
    const body = req.body as AddGroupMemberInput;
    const member = await groupsService.addGroupMember(
      req.workspace!,
      req.params.groupId as string,
      body,
      req.requestId,
    );
    res.status(201).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async joinGroup(req: Request, res: Response): Promise<void> {
    const group = await groupsService.joinGroup(
      req.workspace!,
      req.params.groupId as string,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ group }, req.requestId));
  },

  async leaveGroup(req: Request, res: Response): Promise<void> {
    await groupsService.leaveGroup(req.workspace!, req.params.groupId as string, req.requestId);
    res.status(200).json(createApiSuccessResponse({ message: 'Left group' }, req.requestId));
  },

  async updateGroupMemberRole(req: Request, res: Response): Promise<void> {
    const body = req.body as UpdateGroupMemberRoleInput;
    const member = await groupsService.updateGroupMemberRole(
      req.workspace!,
      req.params.groupId as string,
      req.params.membershipId as string,
      body,
      req.requestId,
    );
    res.status(200).json(createApiSuccessResponse({ member }, req.requestId));
  },

  async removeGroupMember(req: Request, res: Response): Promise<void> {
    await groupsService.removeGroupMember(
      req.workspace!,
      req.params.groupId as string,
      req.params.membershipId as string,
      req.requestId,
    );
    res
      .status(200)
      .json(createApiSuccessResponse({ message: 'Member removed from group' }, req.requestId));
  },
};
