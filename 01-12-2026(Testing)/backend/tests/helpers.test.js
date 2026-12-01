import { describe, it, expect } from "@jest/globals";

import {
    calculateDiscount,
    validateEmail,
    capitalize
} from "../src/utils/helper.js";

// Discount Test
describe("calculateDiscount()", () => {

    it("should calculate discount correctly", () => {
        const result = calculateDiscount(1000, 10);

        expect(result).toBe(900);
    });

    it("should return original price when discount is 0", () => {
        const result = calculateDiscount(1000, 0);

        expect(result).toBe(1000);
    });

    it("should return 0 when discount is 100%", () => {
        const result = calculateDiscount(1000, 100);

        expect(result).toBe(0);
    });

    it("should throw error for negative price", () => {
        expect(() => calculateDiscount(-100, 10))
            .toThrow("Invalid price or discount");
    });

    it("should throw error for discount above 100", () => {
        expect(() => calculateDiscount(1000, 150))
            .toThrow("Invalid price or discount");
    });

});

// Email Validation Tests
describe("validateEmail()", () => {

    it("should return true for valid email", () => {
        expect(validateEmail("test@gmail.com")).toBe(true);
    });

    it("should return false for invalid email", () => {
        expect(validateEmail("testgmail.com")).toBe(false);
    });

    it("should return false for empty email", () => {
        expect(validateEmail("")).toBe(false);
    });

    it("should return false for non-string input", () => {
        expect(validateEmail(123)).toBe(false);
    });

});

// Capitalize Tests
describe("capitalize()", () => {

    it("should capitalize first letter", () => {
        expect(capitalize("hello")).toBe("Hello");
    });

    it("should return empty string for empty input", () => {
        expect(capitalize("")).toBe("");
    });

    it("should throw error for non-string input", () => {
        expect(() => capitalize(123))
            .toThrow("Input must be a string");
    });

});