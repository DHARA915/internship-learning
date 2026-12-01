
import { test, expect } from "@playwright/test";

test("Complete user login and profile journey", async ({ request }) => {

  // Step 1: Login
  const loginResponse = await request.post("/api/auth/login", {
    data: {
      email: "admin@example.com",
      password: "admin123"
    }
  });

  expect(loginResponse.status()).toBe(200);

  const loginData = await loginResponse.json();

  expect(loginData.success).toBe(true);

  // Step 2: Extract access token
  const token = loginData.data.accessToken;

  expect(token).toBeTruthy();

  // Step 3: Access protected profile
  const profileResponse = await request.get("/api/auth/profile", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  expect(profileResponse.status()).toBe(200);

  // Step 4: Verify profile information
  const profileData = await profileResponse.json();

  expect(profileData.success).toBe(true);
  expect(profileData.data.user.email).toBe("admin@example.com");
  expect(profileData.data.user.role).toBe("admin");

});


test.describe("Negative Authentication Tests", () => {

  test("should reject login with incorrect password", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: {
        email: "admin@example.com",
        password: "wrong123"
      }
    });

    expect(response.status()).toBe(401);

    const data = await response.json();

    expect(data.success).toBe(false);
    expect(data.message).toBe("Invalid email or password");
  });

  test("should reject login with unknown email", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: {
        email: "unknown@example.com",
        password: "admin123"
      }
    });

    expect(response.status()).toBe(401);
    expect((await response.json()).success).toBe(false);
  });

  test("should reject login without email", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: {
        password: "admin123"
      }
    });

    expect(response.status()).toBe(400);
  });

  test("should reject login without password", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: {
        email: "admin@example.com"
      }
    });

    expect(response.status()).toBe(400);
  });

  test("should reject login with empty body", async ({ request }) => {
    const response = await request.post("/api/auth/login", {
      data: {}
    });

    expect(response.status()).toBe(400);
  });

  test("should reject profile request without token", async ({ request }) => {
    const response = await request.get("/api/auth/profile");

    expect(response.status()).toBe(401);
  });

  test("should reject profile request with invalid token", async ({ request }) => {
    const response = await request.get("/api/auth/profile", {
      headers: {
        Authorization: "Bearer invalidtoken123"
      }
    });

    expect(response.status()).toBe(401);
  });

  test("should reject malformed authorization header", async ({ request }) => {
    const response = await request.get("/api/auth/profile", {
      headers: {
        Authorization: "Basic abc123"
      }
    });

    expect(response.status()).toBe(401);
  });

});


