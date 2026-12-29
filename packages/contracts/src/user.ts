import { Type, type Static } from 'typebox';

export const roleSchema = Type.Union([Type.Literal('admin'), Type.Literal('user')]);

export const userSchema = Type.Object({
  id: Type.String({ format: 'uuid' }),
  email: Type.String({ minLength: 1, maxLength: 255, format: 'email' }),
  role: roleSchema,
  isEmailVerified: Type.Boolean(),
  isDeleted: Type.Boolean(),
  createdAt: Type.String({ format: 'date-time' }),
});

export const adminUsersQuerySchema = Type.Object({
  email: Type.Optional(Type.String({ minLength: 1, maxLength: 255 })),
  page: Type.Optional(Type.Number({ minimum: 1 })),
  pageSize: Type.Optional(Type.Number({ minimum: 1, maximum: 100 })),
});

export const adminUsersResponseSchema = Type.Object({
  data: Type.Array(userSchema),
  metadata: Type.Object({
    total: Type.Number(),
  }),
});

export const registerRequestSchema = Type.Object({
  email: Type.String({ minLength: 1, maxLength: 255, format: 'email' }),
  password: Type.String({ minLength: 8, maxLength: 64 }),
});

export const changePasswordRequestSchema = Type.Object({
  currentPassword: Type.String({ minLength: 8, maxLength: 64 }),
  newPassword: Type.String({ minLength: 8, maxLength: 64 }),
});

export const loginRequestSchema = Type.Object({
  email: Type.String({ format: 'email' }),
  password: Type.String({ minLength: 8, maxLength: 64 }),
});

export const loginResponseSchema = Type.Object({
  accessToken: Type.String(),
});

export const refreshTokenResponseSchema = Type.Object({
  accessToken: Type.String(),
});

export const verifyEmailRequestSchema = Type.Object({
  token: Type.String({ minLength: 1 }),
});

export const resendVerificationRequestSchema = Type.Object({
  email: Type.String({ format: 'email' }),
});

export const sendResetPasswordEmailRequestSchema = Type.Object({
  email: Type.String({ format: 'email' }),
});

export const changePasswordByTokenRequestSchema = Type.Object({
  token: Type.String({ minLength: 1 }),
  newPassword: Type.String({ minLength: 8, maxLength: 64 }),
});

export const validateOneTimeTokenRequestSchema = Type.Object({
  token: Type.String({ minLength: 1 }),
  purpose: Type.Union([Type.Literal('email-verification'), Type.Literal('reset-password')]),
});

export const validateOneTimeTokenResponseSchema = Type.Object({
  valid: Type.Boolean(),
});

export type UserRole = Static<typeof roleSchema>;
export type UserDto = Static<typeof userSchema>;
export type AdminUsersQuery = Static<typeof adminUsersQuerySchema>;
export type AdminUsersResponse = Static<typeof adminUsersResponseSchema>;
export type RegisterRequest = Static<typeof registerRequestSchema>;
export type ChangePasswordRequest = Static<typeof changePasswordRequestSchema>;
export type LoginRequest = Static<typeof loginRequestSchema>;
export type LoginResponse = Static<typeof loginResponseSchema>;
export type RefreshTokenResponse = Static<typeof refreshTokenResponseSchema>;
export type VerifyEmailRequest = Static<typeof verifyEmailRequestSchema>;
export type ResendVerificationRequest = Static<typeof resendVerificationRequestSchema>;
export type SendResetPasswordEmailRequest = Static<typeof sendResetPasswordEmailRequestSchema>;
export type ChangePasswordByTokenRequest = Static<typeof changePasswordByTokenRequestSchema>;
export type ValidateOneTimeTokenRequest = Static<typeof validateOneTimeTokenRequestSchema>;
export type ValidateOneTimeTokenResponse = Static<typeof validateOneTimeTokenResponseSchema>;
