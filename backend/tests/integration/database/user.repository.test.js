import { after, afterEach, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { User } from "#src/modles/user.js";
import { connectTestDB, cleanupTestDB, closeTestDB } from "#tests/helpers/database.js";

describe("user repository", () => {
    before(async () => {
        await connectTestDB();
    });

    afterEach(async () => {
        await cleanupTestDB();
    });

    after(async () => {
        await closeTestDB();
    });

    describe("user creation", () => {
        it("should create user with valid data", async () => {
            const validUserData = {
                username: "repo-testuser",
                email: "repo-test@example.com",
                password: "StrongPass123!",
                fullname: "Repo Test User",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            };
            const user = await User.create(validUserData);
            assert.ok(user._id);
            assert.equal(user.username, validUserData.username);
            assert.equal(user.email, validUserData.email);
            assert.ok(user.password);
        });

        it("should hash password before saving", async () => {
            const userData = {
                username: "hash-testuser",
                email: "hash-test@example.com",
                password: "PlainPassword123!",
                fullname: "Hash Test User",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            };
            const user = await User.create(userData);
            assert.notEqual(user.password, "PlainPassword123!");
            assert.ok(user.password.length > 10);
            const isMatch = await user.isPasswordCorrect("PlainPassword123!");
            assert.ok(isMatch);
        });
    });

    describe("user queries", () => {
        beforeEach(async () => {
            await User.create({
                username: "queryuser1",
                email: "query1@example.com",
                password: "Pass123!",
                fullname: "Query User 1",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            });
            await User.create({
                username: "queryuser2",
                email: "query2@example.com",
                password: "Pass456!",
                fullname: "Query User 2",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            });
        });

        it("should find user by email", async () => {
            const user = await User.findOne({ email: "query1@example.com" });
            assert.ok(user);
            assert.equal(user.username, "queryuser1");
        });

        it("should find user by username", async () => {
            const user = await User.findOne({ username: "queryuser2" });
            assert.ok(user);
            assert.equal(user.email, "query2@example.com");
        });

        it("should not find nonexistent user", async () => {
            const user = await User.findOne({ email: "nonexistent@example.com" });
            assert.equal(user, null);
        });
    });

    describe("user uniqueness", () => {
        it("should reject duplicate email", async () => {
            await User.create({
                username: "unique-test",
                email: "duplicate-test@example.com",
                password: "Pass123!",
                fullname: "Unique Test",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            });
            try {
                await User.create({
                    username: "unique-test",
                    email: "duplicate-test@example.com",
                    password: "Pass123!",
                    fullname: "Unique Test",
                    avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
                });
                assert.fail("Should have thrown an error");
            } catch (error) {
                assert.ok(error.code === 11000);
            }
        });

        it("should reject duplicate username", async () => {
            await User.create({
                username: "dup-user",
                email: "dup1@example.com",
                password: "Pass123!",
                fullname: "Dup User 1",
                avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
            });
            try {
                await User.create({
                    username: "dup-user",
                    email: "dup1@example.com",
                    password: "Pass123!",
                    fullname: "Dup User 1",
                    avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
                });
                assert.fail("Should have thrown an error");
            } catch (error) {
                assert.ok(error.code === 11000);
            }
        });
    });
});