import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { taskController } from '../../controllers/project/project.task.controller.js';
import { taskQuerySchema } from '../../validators/project/project.task.validator.js';

/** /api/project/tasks: the service checks the same keys again (and the viewer's scope) and validates the body. Subtasks are part of editing a task, so they share its keys. */
export const taskRouter = Router();
taskRouter.get('/', authorize(keys.task.view), validateQuery(taskQuerySchema), taskController.list);
taskRouter.post('/', authorize(keys.task.create), taskController.create);
taskRouter.get('/:id', authorize(keys.task.view), taskController.get);
taskRouter.put('/:id', authorize(keys.task.edit), taskController.update);
taskRouter.put('/:id/status', authorize(keys.task.edit), taskController.updateStatus);
taskRouter.get('/:id/usage', authorize(keys.task.delete), taskController.usage);
taskRouter.delete('/:id', authorize(keys.task.delete), taskController.remove);

taskRouter.get('/:id/subtasks', authorize(keys.task.view), taskController.listSubtasks);
taskRouter.post('/:id/subtasks', authorize(keys.task.edit), taskController.addSubtask);
taskRouter.put('/subtasks/:subtaskId', authorize(keys.task.edit), taskController.updateSubtask);
taskRouter.delete('/subtasks/:subtaskId', authorize(keys.task.edit), taskController.removeSubtask);
