export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';

/** Project → Tasks: one piece of work inside a project, moved between the Board's fixed columns. */
export interface Task {
  id: number;
  project_id: number;
  project_title: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: number | null;
  assignee_name: string | null;
  due_date: string | null;
  subtask_count: number;
  subtask_done_count: number;
  created_at: string;
  /** Full edit/delete only for the task's own project manager; moving its status (or ticking its subtasks) is its own assignee's job instead. */
  can: { edit: boolean; delete: boolean };
}

export interface TaskPage { data: Task[]; total: number; page: number; per_page: number }

/** `view`: "My Tasks" (own, assigned to the viewer) or "Team Tasks" (team, every task of a project the viewer manages). */
export interface TaskParams {
  search?: string; project_id?: number; status?: TaskStatus; priority?: TaskPriority; assignee_id?: number; view?: 'own' | 'team'; page: number; per_page: number;
}

export interface TaskCreateBody {
  project_id: number; title: string; description: string | null; status: TaskStatus; priority: TaskPriority; assignee_id: number | null; due_date: string | null;
}

/** Editing never touches status: moving it is a separate call, the assignee's job, not the manager editing the task's fields. */
export type TaskUpdateBody = Omit<TaskCreateBody, 'project_id' | 'status'>;

/** Project → Tasks: one step of a task's own checklist. */
export interface Subtask { id: number; task_id: number; title: string; is_done: boolean; created_at: string }
