export declare const PROJECT_REF: string;
export declare const REGION: string;
export declare function dbPassword(): string;
export declare function poolerUrl(): string;
export declare function pgPoolConfig(): {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl: { rejectUnauthorized: boolean };
};
export declare function directUrl(): string;
