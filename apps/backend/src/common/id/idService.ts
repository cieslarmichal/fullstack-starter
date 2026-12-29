import { customAlphabet } from 'nanoid';
import { randomUUIDv7 } from 'node:crypto';

export class IdService {
  private static readonly allowedNanoidCharacters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  private static readonly nanoidLength = 32;
  private static readonly nanoidGenerator = customAlphabet(this.allowedNanoidCharacters, this.nanoidLength);

  public static generateUuid(): string {
    return randomUUIDv7();
  }

  public static generateNanoid(): string {
    return this.nanoidGenerator();
  }
}
