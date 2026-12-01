
import request from "supertest";
import app from "../src/app.js";

describe("Authentication API Tests", () => {
  let adminToken;
  let userToken;

  beforeAll(async () => {
    // Login as admin
    const adminResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "admin@example.com",
        password: "admin123"
      });

    adminToken = adminResponse.body.data.accessToken;

    // Login as normal user
    const userResponse = await request(app)
      .post("/api/auth/login")
      .send({
        email: "user@example.com",
        password: "user123"
      });

    userToken = userResponse.body.data.accessToken;
  });

  describe("POST /api/auth/login", () => {
    test("should login admin successfully", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "admin@example.com",
          password: "admin123"
        });

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.role).toBe("admin");
      expect(response.body.data.accessToken).toBeDefined();
    });

    test("should login normal user successfully", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "user@example.com",
          password: "user123"
        });

      expect(response.statusCode).toBe(200);
      expect(response.body.data.user.role).toBe("user");
    });

    test("should reject incorrect password", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "admin@example.com",
          password: "wrong123"
        });

      expect(response.statusCode).toBe(401);
      expect(response.body.success).toBe(false);
    });

    test("should reject unknown email", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "unknown@example.com",
          password: "admin123"
        });

      expect(response.statusCode).toBe(401);
    });

    test("should reject missing email", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          password: "admin123"
        });

      expect(response.statusCode).toBe(400);
    });

    test("should reject missing password", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({
          email: "admin@example.com"
        });

      expect(response.statusCode).toBe(400);
    });

    test("should reject empty request body", async () => {
      const response = await request(app)
        .post("/api/auth/login")
        .send({});

      expect(response.statusCode).toBe(400);
    });
  });

  describe("GET /api/auth/profile", () => {
    test("should reject request without token", async () => {
      const response = await request(app)
        .get("/api/auth/profile");

      expect(response.statusCode).toBe(401);
    });

    test("should return admin profile with valid token", async () => {
      const response = await request(app)
        .get("/api/auth/profile")
        .set("Authorization", `Bearer ${adminToken}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.data.user.role).toBe("admin");
      expect(response.body.data.user.email)
        .toBe("admin@example.com");
    });

    test("should return normal user profile with valid token", async () => {
      const response = await request(app)
        .get("/api/auth/profile")
        .set("Authorization", `Bearer ${userToken}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.data.user.role).toBe("user");
    });

    test("should reject invalid token", async () => {
      const response = await request(app)
        .get("/api/auth/profile")
        .set("Authorization", "Bearer invalidtoken123");

      expect(response.statusCode).toBe(401);
    });
  });
});
