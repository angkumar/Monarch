import { migrate } from 'drizzle-orm/bun-sqlite/migrator';
import { db } from './index';

export function runMigrations(): void {
  migrate(db, { migrationsFolder: './drizzle' });
}

if (import.meta.main) {
  runMigrations();
  console.log('Database migrations applied.');
}
