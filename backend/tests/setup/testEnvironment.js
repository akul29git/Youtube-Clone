// Isolated test environment.
// This file never reads the real .env file. It only sets harmless,
// non-secret placeholder values so tests run in a predictable environment.
process.env.NODE_ENV = "test";

process.env.PORT = "0";
process.env.CORS_ORIGIN = "http://localhost:3000";

// Placeholder only. Unit tests must never connect to a real database.
process.env.DATABASE_URL = "mongodb://127.0.0.1:27017/opencode-test";

process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret";
process.env.ACCESS_TOKEN_EXPIRY = "1h";
process.env.REFRESH_TOKEN_SECRET = "test-refresh-token-secret";
process.env.REFRESH_TOKEN_EXPIRY = "7d";

process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
process.env.CLOUDINARY_URL = "cloudinary://test-key:test-secret@test-cloud";
