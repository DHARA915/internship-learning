import {products} from "../data/product.js";

export const getAllProducts = (req, res) => {
    res.status(200).json({
        success: true,
        count: products.length,
        data: products
    });
};

export const getProductById = (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid product ID"
        });
    }

    const product = products.find(
        (product) => product.id === id
    );

    if (!product) {
        return res.status(404).json({
            success: false,
            message: "Product not found"
        });
    }

    res.status(200).json({
        success: true,
        data: product
    });
};

export const createProduct = (req, res) => {
    const { name, price } = req.body;

    // Validate product name
    if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: "Product name is required"
        });
    }

    // Validate price
    if (typeof price !== "number" || price <= 0) {
        return res.status(400).json({
            success: false,
            message: "Price must be a number greater than 0"
        });
    }

    const newProduct = {
        id: Math.max(0, ...products.map((product) => product.id)) + 1,
        name: name.trim(),
        price
    };

    products.push(newProduct);

    res.status(201).json({
        success: true,
        data: newProduct
    });
};

export const updateProduct = (req, res) => {
    const id = Number(req.params.id);
    const { name, price } = req.body;

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid product ID"
        });
    }

    const product = products.find((product) => product.id === id);

    if (!product) {
        return res.status(404).json({
            success: false,
            message: "Product not found"
        });
    }

    if (!name || typeof name !== "string" || !name.trim()) {
        return res.status(400).json({
            success: false,
            message: "Product name is required"
        });
    }

    if (typeof price !== "number" || price <= 0) {
        return res.status(400).json({
            success: false,
            message: "Price must be a number greater than 0"
        });
    }

    product.name = name.trim();
    product.price = price;

    res.status(200).json({
        success: true,
        data: product
    });
};

export const deleteProduct = (req, res) => {
    const id = Number(req.params.id);

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({
            success: false,
            message: "Invalid product ID"
        });
    }

    const productIndex = products.findIndex(
        (product) => product.id === id
    );

    if (productIndex === -1) {
        return res.status(404).json({
            success: false,
            message: "Product not found"
        });
    }

    const deletedProduct = products.splice(productIndex, 1)[0];

    res.status(200).json({
        success: true,
        message: "Product deleted successfully",
        data: deletedProduct
    });
};
