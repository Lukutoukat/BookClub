export const PASSWORD_MIN_LENGTH = 10
export const PASSWORD_MAX_LENGTH = 72

export const isValidPassword = (password: string) =>
	password.length >= PASSWORD_MIN_LENGTH &&
	new TextEncoder().encode(password).length <= PASSWORD_MAX_LENGTH
