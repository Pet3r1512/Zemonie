const ALLOWED_ORIGINS_BY_ENV = new Map<string, readonly string[]>([
  ["production", ["https://www.zemonie.site", "https://zemonie.site"]],
  ["staging", ["https://staging.www.zemonie.site", "https://staging.zemonie.site"]],
  ["development", ["http://localhost:5173", "http://localhost:8080"]],
]);

export function getAllowedOrigins(nodeEnv: string | undefined): readonly string[] {
  if (!nodeEnv) return [];
  return ALLOWED_ORIGINS_BY_ENV.get(nodeEnv) ?? [];
}

export function getCorsOrigin(origin: string, nodeEnv: string | undefined): string {
  if (!origin) return "";
  return getAllowedOrigins(nodeEnv).includes(origin) ? origin : "";
}
