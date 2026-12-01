import { loginUser } from "../services/auth.service.js";
import jwt from "jsonwebtoken";

export const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const user = await loginUser(email, password);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const accessToken = jwt.sign(
            {
                id: user.id,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "15m"
            }
        );

        res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user,
                accessToken
            }
        });

    } catch (error) {

         console.error("Login Error:", error);

        res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const getProfile = (req, res) => {
    res.status(200).json({
        success: true,
        message: "Profile fetched successfully",
        data: {
            user: req.user
        }
    });
};