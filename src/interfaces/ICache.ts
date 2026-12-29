export interface ICacheObject {}

export interface ICache {
  Read(key: string, defaultValue?: object): any;

  Has(key: string): boolean;

  Create(key: string, value: object, expiration?: number): Thenable<void>;

  Update(key: string, value: object, expiration?: number): Thenable<void>;

  Delete(key: string): Thenable<void>;

  ReadAll(): ICacheObject;

  DeleteAll(): Thenable<void>;

  GetExpiration(key: string): number | undefined;

  IsExpired(key: string): boolean;
}
