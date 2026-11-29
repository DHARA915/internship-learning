
import test, { describe } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/app.js";

describe("Authentication API Tests", () => {
    const testUser = {
        name: "Test Customer",
        email: `test_${Date.now()}@example.com`,
        password: "Test@123456"
    };

    let accessToken;

    // Test 1: Register a new user
    test("POST /api/auth/register - should register a new user", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send(testUser);

        assert.equal(response.statusCode, 201);
        assert.equal(response.body.success, true);
    });

    // Test 2: Reject duplicate email
    test("POST /api/auth/register - should reject duplicate email", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send(testUser);

        assert.equal(response.statusCode, 409);
        assert.equal(response.body.success, false);
    });

    // Test 3: Login with correct credentials
    test("POST /api/auth/login - should login successfully", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: testUser.email,
                password: testUser.password
            });

        assert.equal(response.statusCode, 200);
        assert.equal(response.body.success, true);

        accessToken = response.body.data.accessToken;

        assert.ok(accessToken);
    });

    // Test 4: Reject incorrect password
    test("POST /api/auth/login - should reject incorrect password", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: testUser.email,
                password: "WrongPassword@123"
            });

        assert.equal(response.statusCode, 401);
        assert.equal(response.body.success, false);
    });

    // Test 5: Reject protected route without token
    test("GET /api/users - should reject request without access token", async () => {
        const response = await request(app)
            .get("/api/users");

        assert.equal(response.statusCode, 401);
        assert.equal(response.body.success, false);
    });
});
