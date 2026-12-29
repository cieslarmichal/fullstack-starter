import sharp from 'sharp';

import { InputNotValidError } from '../errors/inputNotValidError.ts';

export interface OptimizedImage {
  readonly buffer: Buffer;
  readonly mimeType: string;
  readonly width: number;
  readonly height: number;
  readonly size: number;
}

export interface ImageOptimizationOptions {
  readonly maxWidth?: number;
  readonly maxHeight?: number;
  readonly quality?: number;
  readonly format?: 'webp' | 'jpeg' | 'png';
}

export class ImageOptimizationService {
  public async optimizeImage(buffer: Buffer, options: ImageOptimizationOptions = {}): Promise<OptimizedImage> {
    const { maxWidth = 2048, maxHeight = 2048, quality = 85, format = 'webp' } = options;

    try {
      // autoOrient applies the EXIF orientation, which is lost on output: without it phone photos end up rotated.
      const image = sharp(buffer).autoOrient().resize(maxWidth, maxHeight, { fit: 'inside', withoutEnlargement: true });

      // Convert to specified format with compression
      let processedImage = image;

      switch (format) {
        case 'webp':
          processedImage = image.webp({ quality, effort: 4 });
          break;
        case 'jpeg':
          processedImage = image.jpeg({ quality, mozjpeg: true });
          break;
        case 'png':
          processedImage = image.png({ quality, compressionLevel: 9 });
          break;
      }

      const optimizedBuffer = await processedImage.toBuffer();
      const optimizedMetadata = await sharp(optimizedBuffer).metadata();

      return {
        buffer: optimizedBuffer,
        mimeType: this.getMimeType(format),
        width: optimizedMetadata.width || 0,
        height: optimizedMetadata.height || 0,
        size: optimizedBuffer.length,
      };
    } catch (error) {
      throw new InputNotValidError({ reason: 'Invalid image', originalError: error });
    }
  }

  /**
   * Validates image format and size
   * @param buffer - Image buffer
   * @param maxSizeBytes - Maximum file size in bytes
   * @returns True if valid, throws error otherwise
   */
  public async validateImage(buffer: Buffer, maxSizeBytes = 10 * 1024 * 1024): Promise<boolean> {
    if (buffer.length > maxSizeBytes) {
      throw new InputNotValidError({
        reason: `Image size exceeds maximum allowed size of ${String(maxSizeBytes)} bytes`,
      });
    }

    try {
      const metadata = await sharp(buffer).metadata();
      const format = metadata.format as string;

      const allowedFormats = ['jpeg', 'jpg', 'png', 'webp'];
      if (!allowedFormats.includes(format.toLowerCase())) {
        throw new InputNotValidError({ reason: `Unsupported image format: ${format}` });
      }

      return true;
    } catch (error) {
      throw new InputNotValidError({ reason: 'Invalid image', originalError: error });
    }
  }

  private getMimeType(format: 'webp' | 'jpeg' | 'png'): string {
    const mimeTypes: Record<string, string> = {
      webp: 'image/webp',
      jpeg: 'image/jpeg',
      png: 'image/png',
    };

    return mimeTypes[format] ?? 'image/webp';
  }
}
