export type AppEnv = {
  Bindings: {
    DB: D1Database;
    PEPPER: string;
  };
  Variables: {
    userId: string;
  };
};
