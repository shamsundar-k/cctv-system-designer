export function homeForRole(role: App.UserRole) {
	return role === 'admin' ? '/admin' : '/dashboard';
}
