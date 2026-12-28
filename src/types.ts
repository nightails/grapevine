export type AppEnv = {
  Bindings: {
    DB: D1Database;
    ACCESS_TEAM_DOMAIN: string;
    ACCESS_AUD: string;
    OWNER_EMAIL: string;
    OWNER_USER_ID: string;
  };
  Variables: {
    userId: string;
  };
};
