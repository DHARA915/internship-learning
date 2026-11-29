
import test from "node:test";
import assert from "node:assert/strict";

test("Addition should return correct result", () => {
    const result = 10 + 20;

    assert.equal(result, 30);
});

test("User name should match expected value", () => {
    const user = {
        id: 1,
        name: "Dhara"
    };

    assert.equal(user.name, "Dhara");
});

test("Array should contain the expected product", () => {
    const products = ["Laptop", "Mouse", "Keyboard"];

    assert.ok(products.includes("Laptop"));
});
