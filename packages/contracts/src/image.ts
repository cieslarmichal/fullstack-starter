import { Type, type Static } from 'typebox';

export const uploadImageResponseSchema = Type.Object({
  imageId: Type.String(),
});

export type UploadImageResponse = Static<typeof uploadImageResponseSchema>;
