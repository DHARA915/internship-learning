import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { taskService } from '../../services/project/project.task.service.js';
import type { TaskQuery } from '../../validators/project/project.task.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

/** HTTP layer for Project → Tasks (and their Subtasks). */
export const taskController = {
  async list(req: Request, res: Response) { res.json(await taskService.list(await loadAccess(req), res.locals.query as TaskQuery)); },
  async get(req: Request, res: Response) { res.json(await taskService.get(await loadAccess(req), idParam(req, 'Task'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await taskService.create(await actor(req), req.body)); },
  async update(req: Request, res: Response) { res.json(await taskService.update(await actor(req), idParam(req, 'Task'), req.body)); },
  async updateStatus(req: Request, res: Response) { res.json(await taskService.updateStatus(await actor(req), idParam(req, 'Task'), req.body)); },
  async usage(req: Request, res: Response) { res.json(await taskService.usage(await loadAccess(req), idParam(req, 'Task'))); },
  async remove(req: Request, res: Response) { res.json(await taskService.remove(await actor(req), idParam(req, 'Task'))); },

  async listSubtasks(req: Request, res: Response) { res.json(await taskService.listSubtasks(await loadAccess(req), idParam(req, 'Task'))); },
  async addSubtask(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await taskService.addSubtask(await actor(req), idParam(req, 'Task'), req.body)); },
  async updateSubtask(req: Request, res: Response) { res.json(await taskService.updateSubtask(await actor(req), idParam(req, 'Subtask', 'subtaskId'), req.body)); },
  async removeSubtask(req: Request, res: Response) { res.json(await taskService.removeSubtask(await actor(req), idParam(req, 'Subtask', 'subtaskId'))); },
};
