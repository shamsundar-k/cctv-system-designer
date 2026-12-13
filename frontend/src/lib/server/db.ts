import { PGDATABASE, PGHOST, PGPASSWORD, PGPORT, PGUSER } from '$app/env/private';
import { Pool } from 'pg';
import type { PoolClient } from 'pg';

const pool = new Pool({
	host: PGHOST,
	port: Number(PGPORT),
	database: PGDATABASE,
	user: PGUSER,
	password: PGPASSWORD,
	max: 10,
	idleTimeoutMillis: 30_000
});

pool.on('error', (error) => {
	console.error('Unexpected PostgreSQL pool error', error);
});

export async function withTransaction<T>(run: (client: PoolClient) => Promise<T>): Promise<T> {
	const client = await pool.connect();
	try {
		await client.query('BEGIN');
		const result = await run(client);
		await client.query('COMMIT');
		return result;
	} catch (error) {
		await client.query('ROLLBACK');
		throw error;
	} finally {
		client.release();
	}
}

export { pool };
