import bcrypt from "bcrypt";

const initialUsers = [
    {
        id: 1,
        name: "Admin User",
        email: "admin@example.com",
        password: "admin123",
        role: "admin"
    },
    {
        id: 2,
        name: "Normal User",
        email: "user@example.com",
        password: "user123",
        role: "user"
    }
];

export const users = await Promise.all(
    initialUsers.map(async (user) => ({
        id: user.id,
        name: user.name,
        email: user.email,
        passwordHash: await bcrypt.hash(user.password, 10),
        role: user.role
    }))
);
