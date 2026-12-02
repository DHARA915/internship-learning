import 'dotenv/config';
import { createApp } from './app.js';
import { migrate } from './migrate.js';

const port = Number(process.env.PORT) || 5000;

await migrate();
createApp().listen(port, () => console.log(`PeopleHub API listening on http://localhost:${port}`));
