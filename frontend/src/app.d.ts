// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		type UserRole = 'admin' | 'user';
		interface User {
			id: string;
			username: string;
			email: string | null;
			role: UserRole;
			isActive: boolean;
		}
		interface Locals {
			user: User | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
