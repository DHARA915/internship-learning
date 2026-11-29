
import test, { describe, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

import app from "../src/app.js";
import pool from "../src/config/db.js";
import emailQueue, { connection } from "../src/queues/email.queue.js";

describe("Order API Tests", { concurrency: false }, () => {
    const uniqueId = Date.now();

    const customer = {
        name: "Order Test Customer",
        email: `order_${uniqueId}@example.com`,
        password: "Order@123456",
    };

    const product = {
        name: "Order Test Product",
        description: "Product created for checkout testing",
        price: 1500,
        stock: 20,
    };

    let customerId;
    let customerToken;
    let productId;
    let cartId;
    let orderId;
    let initialStock;

    // Prepare customer, product, cart and cart item
    before(async () => {
        const registerResponse = await request(app)
            .post("/api/auth/register")
            .send(customer);

        assert.equal(registerResponse.statusCode, 201);

        const loginResponse = await request(app)
            .post("/api/auth/login")
            .send({
                email: customer.email,
                password: customer.password,
            });

        assert.equal(loginResponse.statusCode, 200);

        customerToken = loginResponse.body.data.accessToken;
        customerId = loginResponse.body.data.user.id;

        // Create test product directly in the test database
        const productResult = await pool.query(
            `INSERT INTO products (name, description, price, stock)
             VALUES ($1, $2, $3, $4)
             RETURNING id, stock`,
            [
                product.name,
                product.description,
                product.price,
                product.stock,
            ]
        );

        productId = productResult.rows[0].id;
        initialStock = Number(productResult.rows[0].stock);

        // Create cart
        const cartResult = await pool.query(
            `INSERT INTO carts (user_id)
             VALUES ($1)
             RETURNING id`,
            [customerId]
        );

        cartId = cartResult.rows[0].id;

        // Add product to cart
        await pool.query(
            `INSERT INTO cart_items (cart_id, product_id, quantity)
             VALUES ($1, $2, $3)`,
            [cartId, productId, 2]
        );
    });

    // Test 1: Place order
    test("POST /api/orders - customer should place an order", async () => {
        const response = await request(app)
            .post("/api/orders")
            .set("Authorization", `Bearer ${customerToken}`);

        assert.equal(response.statusCode, 201);
        assert.equal(response.body.success, true);

        orderId = response.body.data.order.id;

        assert.ok(orderId);
        assert.equal(
            Number(response.body.data.order.total_amount),
            3000
        );

        // Verify stock was reduced
        const stockResult = await pool.query(
            "SELECT stock FROM products WHERE id = $1",
            [productId]
        );

        assert.equal(
            Number(stockResult.rows[0].stock),
            initialStock - 2
        );

        // Verify cart was cleared
        const cartItemsResult = await pool.query(
            "SELECT id FROM cart_items WHERE cart_id = $1",
            [cartId]
        );

        assert.equal(cartItemsResult.rows.length, 0);
    });

    // Test 2: Get customer's orders
    test("GET /api/orders - customer should get their orders", async () => {
        const response = await request(app)
            .get("/api/orders")
            .set("Authorization", `Bearer ${customerToken}`);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.ok(Array.isArray(response.body.data));

        assert.ok(
            response.body.data.some(
                (order) => String(order.id) === String(orderId)
            )
        );
    });

    // Test 3: Get order details
    test("GET /api/orders/:id - customer should get order details", async () => {
        const response = await request(app)
            .get(`/api/orders/${orderId}`)
            .set("Authorization", `Bearer ${customerToken}`);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);

        assert.equal(
            String(response.body.data.id),
            String(orderId)
        );
    });

    // Test 4: Cancel order
    test("PATCH /api/orders/:id/cancel - customer should cancel order", async () => {
        const response = await request(app)
            .patch(`/api/orders/${orderId}/cancel`)
            .set("Authorization", `Bearer ${customerToken}`);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.data.status, "cancelled");

        // Verify stock was restored
        const stockResult = await pool.query(
            "SELECT stock FROM products WHERE id = $1",
            [productId]
        );

        assert.equal(
            Number(stockResult.rows[0].stock),
            initialStock
        );
    });

    // Test 5: Reject unauthenticated order
    test("POST /api/orders - should reject unauthenticated user", async () => {
        const response = await request(app)
            .post("/api/orders");

        assert.equal(response.statusCode, 401);
        assert.equal(response.body.success, false);
    });

    // Clean up test data and Redis resources
    after(async () => {
        try {
            if (orderId) {
                await pool.query(
                    "DELETE FROM orders WHERE id = $1",
                    [orderId]
                );
            }

            if (cartId) {
                await pool.query(
                    "DELETE FROM carts WHERE id = $1",
                    [cartId]
                );
            }

            if (productId) {
                await pool.query(
                    "DELETE FROM products WHERE id = $1",
                    [productId]
                );
            }

            if (customerId) {
                await pool.query(
                    "DELETE FROM users WHERE id = $1",
                    [customerId]
                );
            }
        } finally {
            await emailQueue.close();
            await connection.quit();
        }
    });
});
