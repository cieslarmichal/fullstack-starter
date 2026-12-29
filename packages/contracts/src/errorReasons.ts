// Values of `context.reason` in API error responses that the frontend reacts to.
// Kept free of other imports so that the frontend can use it at runtime without bundling TypeBox.
export const errorReasons = {
  emailNotVerified: 'User email is not verified.',
  currentPasswordIncorrect: 'Current password is incorrect',
  resetTokenInvalid: 'Reset password token is invalid or has been used',
} as const;
