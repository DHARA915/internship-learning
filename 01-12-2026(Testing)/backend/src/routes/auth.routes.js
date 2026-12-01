import express from "express";
import { login,getProfile } from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = express.Router();



router.post("/login", login);
router.get("/profile", authenticate, getProfile);

router.get("/test", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Auth routes are working"
  });
});

export default router;