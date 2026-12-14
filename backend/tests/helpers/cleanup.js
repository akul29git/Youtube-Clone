import { cleanupTestDB, closeTestDB } from "./database.js";

export const afterEachTest = async () => {
    await cleanupTestDB();
};

export const afterAllTests = async () => {
    await closeTestDB();
};

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));