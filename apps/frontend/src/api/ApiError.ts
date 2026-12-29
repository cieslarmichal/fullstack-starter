export interface ApiErrorContext {
  [key: string]: unknown;
}

export class ApiError extends Error {
  public override readonly name: string;
  public readonly status: number;
  public readonly context: ApiErrorContext | undefined;

  constructor(name: string, message: string, status: number, context?: ApiErrorContext) {
    super(message);
    this.name = name;
    this.status = status;
    this.context = context;
  }

  public isErrorType(errorName: string): boolean {
    return this.name === errorName;
  }

  public getContextValue<T = unknown>(key: string): T | undefined {
    return this.context?.[key] as T | undefined;
  }
}
