import express from "express";
import "dotenv/config";
import productRoutes from "./routes/product.routes.js";
import authRoutes from "./routes/auth.routes.js";

const app = express();

console.log("JWT SECRET:", process.env.JWT_SECRET);

app.use(express.json());

app.use("/api/products", productRoutes);
app.use("/api/auth", authRoutes);

export default app;