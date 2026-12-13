export function passwordErrors(password: string, confirmPassword: string) {
	const errors: { password?: string; confirmPassword?: string } = {};

	if (password.length < 8) errors.password = 'Use at least 8 characters.';
	else if (password.length > 128) errors.password = 'Use no more than 128 characters.';

	if (password !== confirmPassword) errors.confirmPassword = 'Passwords do not match.';

	return errors;
}
