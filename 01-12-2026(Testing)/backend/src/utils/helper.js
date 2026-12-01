// 1. Calculate discounted price
export const calculateDiscount = (price, discount) => {
    if (price < 0 || discount < 0 || discount > 100) {
        throw new Error("Invalid price or discount");
    }

    return price - (price * discount) / 100;
};

// 2. Validate email
export const validateEmail = (email) => {
    if (typeof email !== "string") {
        return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return emailRegex.test(email);
};

// 3. Capitalize first letter
export const capitalize = (str) => {
    if (typeof str !== "string") {
        throw new Error("Input must be a string");
    }

    if (str.length === 0) {
        return "";
    }

    return str.charAt(0).toUpperCase() + str.slice(1);
};