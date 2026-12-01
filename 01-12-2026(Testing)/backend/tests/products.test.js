import { describe, it, expect, beforeEach } from "@jest/globals";
import request from "supertest";

import app from "../src/app.js";
import { resetProducts } from "../src/data/product.js";

describe("GET /api/products", () => {

    beforeEach(() => {
        resetProducts();
    });

    it("should return all products", async () => {

        const response = await request(app)
            .get("/api/products");

        expect(response.status).toBe(200);

        expect(response.body.success).toBe(true);

        expect(response.body.count).toBe(3);

        expect(response.body.data).toHaveLength(3);

        expect(response.body.data[0].name).toBe("Laptop");

    });

});

describe("GET /api/products/:id", () => {
    it("should return a product by ID", async () => {
        const response = await request(app)
            .get("/api/products/1");

        expect(response.status).toBe(200);
        expect(response.body.data.name).toBe("Laptop");
    });

    it("should return 404 if product does not exist", async () => {
        const response = await request(app)
            .get("/api/products/100");

        expect(response.status).toBe(404);
        expect(response.body.message).toBe("Product not found");
    });

    it("should return 400 for invalid product ID", async () => {
        const response = await request(app)
            .get("/api/products/abc");

        expect(response.status).toBe(400);
        expect(response.body.message).toBe("Invalid product ID");
    });
})

describe("POST /api/products", () => {
    it("should create a new product", async () => {
        const response = await request(app)
            .post("/api/products")
            .send({
                name: "Monitor",
                price: 12000
            });

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toMatchObject({
            id: 4,
            name: "Monitor",
            price: 12000
        });
    });

    it("should return 400 if name is missing", async () => {
        const response = await request(app)
            .post("/api/products")
            .send({ price: 12000 });

        expect(response.status).toBe(400);
        expect(response.body.message).toBe(
            "Product name is required"
        );
    });

    it("should return 400 if price is missing", async () => {
        const response = await request(app)
            .post("/api/products")
            .send({ name: "Monitor" });

        expect(response.status).toBe(400);
    });

    it("should return 400 if price is zero or negative", async () => {
        const response = await request(app)
            .post("/api/products")
            .send({
                name: "Monitor",
                price: 0
            });

        expect(response.status).toBe(400);
    });
});

describe("PUT /api/products/:id", () => {
    it("should update an existing product", async () => {
        const response = await request(app)
            .put("/api/products/1")
            .send({
                name: "Gaming Laptop",
                price: 75000
            });

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toMatchObject({
            id: 1,
            name: "Gaming Laptop",
            price: 75000
        });
    });

    it("should return 404 if product does not exist", async () => {
        const response = await request(app)
            .put("/api/products/100")
            .send({
                name: "Monitor",
                price: 12000
            });

        expect(response.status).toBe(404);
        expect(response.body.message).toBe("Product not found");
    });

    it("should return 400 for an invalid product ID", async () => {
        const response = await request(app)
            .put("/api/products/abc")
            .send({
                name: "Monitor",
                price: 12000
            });

        expect(response.status).toBe(400);
    });

    it("should return 400 if name is missing", async () => {
        const response = await request(app)
            .put("/api/products/1")
            .send({ price: 12000 });

        expect(response.status).toBe(400);
    });

    it("should return 400 if price is invalid", async () => {
        const response = await request(app)
            .put("/api/products/1")
            .send({
                name: "Monitor",
                price: -100
            });

        expect(response.status).toBe(400);
    });
});

describe("DELETE /api/products/:id", () => {
    it("should delete an existing product", async () => {
        const response = await request(app)
            .delete("/api/products/1");

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.id).toBe(1);
        expect(response.body.message).toBe(
            "Product deleted successfully"
        );
    });

    it("should return 404 if product does not exist", async () => {
        const response = await request(app)
            .delete("/api/products/100");

        expect(response.status).toBe(404);
        expect(response.body.message).toBe("Product not found");
    });

    it("should return 400 for an invalid product ID", async () => {
        const response = await request(app)
            .delete("/api/products/abc");

        expect(response.status).toBe(400);
        expect(response.body.message).toBe("Invalid product ID");
    });

    it("should remove the product from the list", async () => {
        await request(app).delete("/api/products/1");

        const response = await request(app)
            .get("/api/products");

        expect(response.status).toBe(200);
        expect(response.body.count).toBe(3);
        expect(
            response.body.data.some((product) => product.id === 1)
        ).toBe(false);
    });
});

