import { readFileSync } from "fs";
import { BetaAnalyticsDataClient } from "@google-analytics/data";

export class Ga4ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Ga4ConfigError";
  }
}

type ServiceAccount = {
  client_email?: string;
  private_key?: string;
  project_id?: string;
};

function looksLikeFilePath(value: string) {
  const trimmed = value.trim();
  if (trimmed.startsWith("{")) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../") ||
    trimmed.endsWith(".json")
  );
}

function parseJsonObject(raw: string): ServiceAccount {
  try {
    return JSON.parse(raw) as ServiceAccount;
  } catch {
    throw new Ga4ConfigError("Invalid service account JSON for GA4.");
  }
}

function loadServiceAccount(): ServiceAccount {
  const pathEnv = process.env.GA4_SERVICE_ACCOUNT_PATH?.trim();
  if (pathEnv) {
    try {
      return parseJsonObject(readFileSync(pathEnv, "utf8"));
    } catch (error) {
      if (error instanceof Ga4ConfigError) throw error;
      throw new Ga4ConfigError(
        `Could not read GA4_SERVICE_ACCOUNT_PATH (${pathEnv}).`,
      );
    }
  }

  const raw =
    process.env.GA4_SERVICE_ACCOUNT_JSON?.trim() ||
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();

  if (!raw) {
    throw new Ga4ConfigError(
      "Missing GA4_SERVICE_ACCOUNT_JSON / GA4_SERVICE_ACCOUNT_PATH (or FIREBASE_SERVICE_ACCOUNT_JSON fallback).",
    );
  }

  // Allow putting a file path in GA4_SERVICE_ACCOUNT_JSON by mistake/convenience.
  if (looksLikeFilePath(raw)) {
    try {
      return parseJsonObject(readFileSync(raw, "utf8"));
    } catch (error) {
      if (error instanceof Ga4ConfigError) throw error;
      throw new Ga4ConfigError(
        `GA4_SERVICE_ACCOUNT_JSON looks like a path but could not be read (${raw}).`,
      );
    }
  }

  return parseJsonObject(raw);
}

export function getGa4PropertyId() {
  const id = process.env.GA4_PROPERTY_ID?.trim();
  if (!id) {
    throw new Ga4ConfigError(
      "Missing GA4_PROPERTY_ID (numeric property id, not G-…).",
    );
  }
  return id.replace(/^properties\//, "");
}

let client: BetaAnalyticsDataClient | null = null;

export function getGa4Client() {
  if (client) return client;
  const credentials = loadServiceAccount();
  if (!credentials.client_email || !credentials.private_key) {
    throw new Ga4ConfigError(
      "Service account JSON must include client_email and private_key.",
    );
  }
  client = new BetaAnalyticsDataClient({
    credentials: {
      client_email: credentials.client_email,
      private_key: credentials.private_key,
    },
    projectId: credentials.project_id,
  });
  return client;
}

export function ga4PropertyPath() {
  return `properties/${getGa4PropertyId()}`;
}
