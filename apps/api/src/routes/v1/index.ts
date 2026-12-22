import { Router } from 'express';
import { authRouter } from '../../modules/auth/auth.routes.js';
import { peopleGroupsRouter } from '../../modules/people-groups/people-groups.routes.js';
import { projectsRouter } from '../../modules/projects/projects.routes.js';
import { rbacRouter } from '../../modules/rbac/rbac.routes.js';
import { responsibilitiesRouter } from '../../modules/responsibilities/responsibilities.routes.js';
import { tasksRouter } from '../../modules/tasks/tasks.routes.js';
import { milestonesCalendarRouter } from '../../modules/milestones-calendar/milestones-calendar.routes.js';
import { availabilityRouter } from '../../modules/availability/availability.routes.js';
import { communicationRouter } from '../../modules/communication/communication.routes.js';
import { workspaceRouter } from '../../modules/workspace/workspace.routes.js';
import { healthRouter } from '../health.routes.js';

export const v1Router: Router = Router();

v1Router.use(healthRouter);
v1Router.use('/auth', authRouter);
v1Router.use(rbacRouter);
v1Router.use(workspaceRouter);
v1Router.use(peopleGroupsRouter);
v1Router.use(projectsRouter);
v1Router.use(responsibilitiesRouter);
v1Router.use(tasksRouter);
v1Router.use(milestonesCalendarRouter);
v1Router.use(availabilityRouter);
v1Router.use(communicationRouter);
