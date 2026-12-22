import { describe, expect, it } from 'vitest';
import {
  assignTaskMemberSchema,
  createTaskCommentSchema,
  createTaskSchema,
  listMyTasksQuerySchema,
  listProjectTasksQuerySchema,
  transitionTaskStatusSchema,
  updateTaskSchema,
} from './tasks.js';

describe('tasks shared schemas', () => {
  it('validates createTaskSchema defaults and date ordering', () => {
    const valid = createTaskSchema.parse({
      title: 'Implement task endpoints',
      startDate: '2026-12-01',
      dueDate: '2026-12-10',
    });
    expect(valid.status).toBe('todo');
    expect(valid.priority).toBe('medium');

    expect(() =>
      createTaskSchema.parse({
        title: 'Invalid dates',
        startDate: '2026-12-10',
        dueDate: '2026-12-01',
      }),
    ).toThrow(/Due date must be on or after start date/);
  });

  it('requires at least one field in updateTaskSchema', () => {
    expect(() => updateTaskSchema.parse({})).toThrow(/At least one task field/);
    const updated = updateTaskSchema.parse({ status: 'in_review', priority: 'urgent' });
    expect(updated.status).toBe('in_review');
    expect(updated.priority).toBe('urgent');
  });

  it('validates status transitions, queries, assignments, and comments', () => {
    expect(transitionTaskStatusSchema.parse({ status: 'blocked' }).status).toBe('blocked');
    const q1 = listProjectTasksQuerySchema.parse({});
    expect(q1.archived).toBe('active');
    expect(q1.includeSubtasks).toBe(true);

    const q2 = listMyTasksQuerySchema.parse({});
    expect(q2.scope).toBe('assigned');
    expect(q2.sortBy).toBe('dueDate');

    expect(
      assignTaskMemberSchema.parse({ membershipId: '11111111-1111-4111-8111-111111111111' })
        .membershipId,
    ).toBe('11111111-1111-4111-8111-111111111111');

    expect(() => createTaskCommentSchema.parse({ body: '   ' })).toThrow(/Comment cannot be empty/);
  });
});
