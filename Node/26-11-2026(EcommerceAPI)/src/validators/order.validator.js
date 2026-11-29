import { z } from "zod";

export const orderIdSchema = z.object({
    id: z.string().regex(/^[1-9]\d*$/, "Invalid order ID")
});

export const updateOrderStatusSchema = z.object({
    status: z.enum([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled"
    ])
});

// Admin Get All Orders Query Validation
export const getAllOrdersSchema = z.object({
    status: z.enum([
        "pending",
        "confirmed",
        "processing",
        "shipped",
        "delivered",
        "cancelled"
    ]).optional(),

    page: z.coerce
        .number()
        .int()
        .positive()
        .default(1),

    limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(100)
        .default(10)
});
