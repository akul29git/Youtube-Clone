import { execFile } from "node:child_process";
import { promisify } from "node:util";
import mongoose from "mongoose";
import { DB_NAME } from "#src/constants.js";

const execFileAsync = promisify(execFile);
let testContainerId;

async function runDocker(args) {
    const { stdout } = await execFileAsync("docker", args, {
        encoding: "utf8",
        windowsHide: true,
    });
    return stdout.trim();
}

async function waitForMongo(containerId) {
    let lastError;

    for (let attempt = 0; attempt < 60; attempt += 1) {
        try {
            const result = await runDocker([
                "exec",
                containerId,
                "mongosh",
                "--quiet",
                "--eval",
                "db.adminCommand('ping').ok",
            ]);
            if (result === "1") {
                return;
            }
        } catch (error) {
            lastError = error;
        }

        await new Promise((resolve) => setTimeout(resolve, 250));
    }

    throw new Error("MongoDB Docker container did not become ready", { cause: lastError });
}

export const connectTestDB = async () => {
    if (process.env.NODE_ENV !== "test") {
        throw new Error("Refusing to connect unless NODE_ENV is test");
    }
    if (testContainerId || mongoose.connection.readyState !== 0) {
        throw new Error("The test database is already connected");
    }

    const image = process.env.MONGODB_TEST_IMAGE || "mongo:latest";
    testContainerId = await runDocker([
        "run",
        "--detach",
        "--rm",
        "--pull=never",
        "--publish",
        "127.0.0.1::27017",
        image,
    ]);

    try {
        await waitForMongo(testContainerId);
        const publishedPort = await runDocker(["port", testContainerId, "27017/tcp"]);
        const port = publishedPort.match(/127\.0\.0\.1:(\d+)/)?.[1];
        if (!port) {
            throw new Error(`Could not determine the mapped MongoDB port: ${publishedPort}`);
        }

        await mongoose.connect(`mongodb://127.0.0.1:${port}/${DB_NAME}`, {
            serverSelectionTimeoutMS: 5000,
        });
    } catch (error) {
        const containerId = testContainerId;
        testContainerId = undefined;
        try {
            await runDocker(["stop", containerId]);
        } catch (cleanupError) {
            throw new AggregateError(
                [error, cleanupError],
                "Test MongoDB startup failed and its container could not be stopped",
                { cause: cleanupError }
            );
        }
        throw error;
    }
};

export const cleanupTestDB = async () => {
    if (mongoose.connection.readyState !== 1) {
        throw new Error("Cannot clean up before the test database is connected");
    }

    await Promise.all(
        Object.values(mongoose.connection.collections).map((collection) =>
            collection.deleteMany({})
        )
    );
};

export const closeTestDB = async () => {
    const containerId = testContainerId;
    testContainerId = undefined;

    try {
        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    } finally {
        if (containerId) {
            await runDocker(["stop", containerId]);
        }
    }
};