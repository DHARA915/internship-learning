import pool from "./src/config/db.js";

try {
    const result = await pool.query(`
        SELECT
            current_database() AS database_name,
            current_schema() AS schema_name,
            pg_get_serial_sequence('public.users', 'id') AS identity_sequence
    `);

    console.log(result.rows);
} catch (error) {
    console.error(error.message);
} finally {
    await pool.end();
}