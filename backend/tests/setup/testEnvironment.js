// Isolated test environment.
// This file never reads the real .env file. It only sets harmless,
// non-secret placeholder values so tests run in a predictable environment.
process.env.NODE_ENV = "test";

process.env.PORT = "0";
process.env.CORS_ORIGIN = "http://localhost:3000";

// Use a pre-pulled local image; tests must never contact a registry.
process.env.MONGODB_TEST_IMAGE = process.env.MONGODB_TEST_IMAGE || "mongo:latest";

process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret";
process.env.ACCESS_TOKEN_EXPIRY = "1h";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-token-secret";
process.env.REFRESH_TOKEN_EXPIRY = "7d";

process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
process.env.CLOUDINARY_URL = "cloudinary://test-key:test-secret@test-cloud";
