import { users } from '@apps/backend/database/schema';
import bcrypt from 'bcrypt';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { randomUUIDv7 } from 'node:crypto';
import { Pool } from 'pg';

const databaseUrl = process.env['DATABASE_URL'];
const adminEmail = process.env['ADMIN_EMAIL'];
const adminPassword = process.env['ADMIN_PASSWORD'];

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not defined');
}

const pool = new Pool({ connectionString: databaseUrl });
const db = drizzle(pool);

async function seedAdmin(): Promise<void> {
  if (!adminEmail) {
    throw new Error('ADMIN_EMAIL is not defined');
  }

  if (!adminPassword) {
    throw new Error('ADMIN_PASSWORD is not defined');
  }

  try {
    const [existing] = await db.select().from(users).where(eq(users.email, adminEmail));

    if (existing) {
      console.log(`Admin user with email ${adminEmail} already exists. Skipping.`);
      return;
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 14);

    await db.insert(users).values({
      id: randomUUIDv7(),
      email: adminEmail,
      password: hashedPassword,
      role: 'admin',
      isEmailVerified: true,
    });

    console.log(`Successfully created admin user with email: ${adminEmail}`);
  } catch (error) {
    console.error('Error creating admin user:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await seedAdmin();
