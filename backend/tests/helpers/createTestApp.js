import express from "express";
import cookieParser from "cookie-parser";
import { errorHandler } from "#src/middleware/errorHandler.js";
import userRouter from "#src/routes/user.js";

export const app = () => {
    const expressApp = express();

    expressApp.use(express.json({ limit: "16kb" }));
    expressApp.use(express.urlencoded({ extended: true, limit: "16kb" }));
    expressApp.use(cookieParser());

    expressApp.use((req, res, next) => {
        res.setHeader("Access-Control-Allow-Origin", "http://localhost:3000");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
        next();
    });

    expressApp.use("/api/v1/user", userRouter);
    expressApp.use(errorHandler);

    return { app: expressApp };
};

export default app;
