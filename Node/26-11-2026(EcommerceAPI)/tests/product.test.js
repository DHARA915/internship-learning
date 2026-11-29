
import test, { describe, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";
import pool from "../src/config/db.js";

describe("Product API Tests", { concurrency: false }, () => {
    const uniqueId = `${Date.now()}`;

    const adminUser = {
        name: "Test Admin",
        email: `admin_${uniqueId}@example.com`,
        password: "Admin@123456",
    };

    const customerUser = {
        name: "Test Customer",
        email: `customer_${uniqueId}@example.com`,
        password: "Customer@123456",
    };

    let adminToken;
    let customerToken;
    let productId;

    const productData = {
        name: "Test Laptop",
        description: "Laptop created for API testing",
        price: 55000,
        stock: 10,
        image_url: "https://example.com/laptop.jpg",
    };

    // Create test users and obtain access tokens
    before(async () => {
        // Register admin
        const adminRegister = await request(app)
            .post("/api/auth/register")
            .send(adminUser);

        assert.equal(adminRegister.statusCode, 201);

        // Promote registered user to admin
        await pool.query(
            "UPDATE users SET role = $1 WHERE email = $2",
            ["admin", adminUser.email]
        );

        // Register customer
        const customerRegister = await request(app)
            .post("/api/auth/register")
            .send(customerUser);

        assert.equal(customerRegister.statusCode, 201);

        // Login admin
        const adminLogin = await request(app)
            .post("/api/auth/login")
            .send({
                email: adminUser.email,
                password: adminUser.password,
            });

        assert.equal(adminLogin.statusCode, 200);
        adminToken = adminLogin.body.data.accessToken;

        // Login customer
        const customerLogin = await request(app)
            .post("/api/auth/login")
            .send({
                email: customerUser.email,
                password: customerUser.password,
            });

        assert.equal(customerLogin.statusCode, 200);
        customerToken = customerLogin.body.data.accessToken;
    });

    // Test 1: Admin creates a product
    test("POST /api/products - admin should create product", async () => {
        const response = await request(app)
            .post("/api/products")
            .set("Authorization", `Bearer ${adminToken}`)
            .send(productData);

        assert.equal(response.statusCode, 201);
        assert.equal(response.body.success, true);

        productId = response.body.data.product.id;

        assert.ok(productId);
        assert.equal(response.body.data.product.name, productData.name);
    });

    // Test 2: Public can get all products
    test("GET /api/products - should return product list", async () => {
        const response = await request(app)
            .get("/api/products");

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.ok(Array.isArray(response.body.data.products));
    });

    // Test 3: Customer can get product by ID
    test("GET /api/products/:id - customer should get product", async () => {
        const response = await request(app)
            .get(`/api/products/${productId}`)
            .set("Authorization", `Bearer ${customerToken}`);

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.equal(
            response.body.data.product.id,
            productId
        );
    });

    // Test 4: Admin updates product
    test("PATCH /api/products/:id - admin should update product", async () => {
        const response = await request(app)
            .patch(`/api/products/${productId}`)
            .set("Authorization", `Bearer ${adminToken}`)
            .send({
                price: 60000,
                stock: 15,
            });

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);
        assert.equal(Number(response.body.data.product.price), 60000);
        assert.equal(response.body.data.product.stock, 15);
    });

    // Test 5: Customer cannot create product
    test("POST /api/products - customer should not create product", async () => {
        const response = await request(app)
            .post("/api/products")
            .set("Authorization", `Bearer ${customerToken}`)
            .send({
                ...productData,
                name: "Unauthorized Product",
            });

        assert.equal(response.statusCode, 403);
        assert.equal(response.body.success, false);
    });

    // Clean up test data
    after(async () => {
        try {
            if (productId) {
                await pool.query(
                    "DELETE FROM products WHERE id = $1",
                    [productId]
                );
            }

            await pool.query(
                "DELETE FROM users WHERE email = ANY($1::text[])",
                [[adminUser.email, customerUser.email]]
            );
        } finally {
            // Database connections are shared with the app.
            // Do not close the pool here.
        }
    });
});
