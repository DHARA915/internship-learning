import "dotenv/config";
import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { RedisStore } from "rate-limit-redis";
import redis from "../config/redis.js";

// Per Ip Rate Limiter
const ipRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100, // Maximum 100 requests
    standardHeaders: "draft-8",
    legacyHeaders: false,

    store: new RedisStore({
        sendCommand: (...args) => redis.call(...args),
    }),

    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

// Per User Rate Limiter
export const userRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100, // Maximum 100 requests per user
    standardHeaders: "draft-8",
    legacyHeaders: false,

    keyGenerator: (req) => `user:${req.user.id}`,
    store: new RedisStore({
        sendCommand: (...args) => redis.call(...args),
        prefix: "rate-limit:user:"
    }),

    message: {
        success: false,
        message: "Too many requests. Please try again later."
    }
});

export default ipRateLimiter;