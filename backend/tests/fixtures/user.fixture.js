
export const validUser = {
    username: "testuser123",
    email: "testuser123@example.com",
    password: "StrongPass123!",
    fullname: "Test User",
    avatar: "https://res.cloudinary.com/test/image/upload/test-avatar.jpg",
};

export const duplicateEmailUser = {
    username: "testuser456",
    email: "testuser123@example.com", // Same as validUser
    password: "AnotherPass456!",
    fullname: "Test User 2",
    avatar: "https://res.cloudinary.com/test/image/upload/test-avatar2.jpg",
};


export const duplicateUsernameUser = {
    username: "testuser123", // Same as validUser
    email: "newuser456@example.com",
    password: "AnotherPass456!",
    fullname: "Test User 2",
    avatar: "https://res.cloudinary.com/test/image/upload/test-avatar2.jpg",
};


export const userWithoutAvatar = {
    username: "userwithoutavatar",
    email: "userwithoutavatar@example.com",
    password: "TestPass123!",
    fullname: "User Without Avatar",
};