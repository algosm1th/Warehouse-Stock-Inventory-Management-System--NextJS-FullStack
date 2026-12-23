import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_TOKEN
});

export const loginRateLimit = new Ratelimit ({
redis: redis,
limiter: Ratelimit.slidingWindow(3,"1 m"),
prefix: "login rate-limit"
});
