import bcrypt from "bcrypt";
import { users } from "../data/users.js";

export const loginUser = async (email, password) => {
    const user = users.find(
        (user) => user.email === email
    );

    if (!user) {
        return null;
    }

    const isPasswordValid = await bcrypt.compare(
        password,
        user.passwordHash
    );

    if (!isPasswordValid) {
        return null;
    }

    return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
    };
};