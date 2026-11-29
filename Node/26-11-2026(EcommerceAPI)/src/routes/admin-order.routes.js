import { Router } from "express";
import orderController from "../controllers/order.controller.js";
import authenticate from "../middleware/auth.middleware.js";
import authorize from "../middleware/authorize.middleware.js";
import validate from "../middleware/validate.middleware.js";
import { orderIdSchema } from "../validators/order.validator.js";
import { updateOrderStatusSchema } from "../validators/order.validator.js";
import { getAllOrdersSchema } from "../validators/order.validator.js";

const router = Router();

// Get all orders with filtering and pagination
router.get(
    "/",
    authenticate,
    authorize("admin"),
    validate(getAllOrdersSchema, "query"),
    orderController.getAllOrders
);

// Get any order by ID (Admin only)
router.get(
    "/:id",
    authenticate,
    authorize("admin"),
    validate(orderIdSchema, "params"),
    orderController.getAnyOrderById
);

// Update order status (Admin only)
router.patch(
    "/:id/status",
    authenticate,
    authorize("admin"),
    validate(orderIdSchema, "params"),
    validate(updateOrderStatusSchema),
    orderController.updateOrderStatus
);

export default router;