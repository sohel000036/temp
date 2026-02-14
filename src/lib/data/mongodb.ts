import { MongoClient, Db } from "mongodb";

type MongoGlobal = typeof globalThis & {
  _mongoClientPromise?: Promise<MongoClient>;
};

const globalMongo = globalThis as MongoGlobal;

function getClientPromise(): Promise<MongoClient> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error("Missing MONGODB_URI in environment variables.");
  }

  if (!globalMongo._mongoClientPromise) {
    globalMongo._mongoClientPromise = new MongoClient(uri, {
      maxPoolSize: 10,
    }).connect();
  }

  return globalMongo._mongoClientPromise;
}

export async function getDb(): Promise<Db> {
  const dbName = process.env.MONGODB_DB || "langgraph_multi_agent";
  const client = await getClientPromise();
  return client.db(dbName);
}
