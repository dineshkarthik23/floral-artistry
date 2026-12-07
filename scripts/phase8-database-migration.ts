import fs from "node:fs";
import path from "node:path";
import mongoose, { type Model } from "mongoose";
import type { Collection } from "mongodb";

const KNOWN_LEGACY_ORDER_NUMBER = "FA-20261206-ZY883F";
const REQUIRED_EXISTING_COLLECTIONS = ["orders", "products"] as const;
const RELEVANT_INDEX_OPTIONS = ["unique", "sparse", "partialFilterExpression", "expireAfterSeconds", "collation"] as const;

function loadLocalEnvironment() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, "$2");
    }
  }
}

type IndexSpec = { key: Record<string, 1 | -1>; options: Record<string, unknown> };
type MigrationModel = Model<unknown> & { collection: { name: string } };
type KnownOrderSnapshot = { exists: boolean; inventoryState?: string; orderStatus?: string; paymentStatus?: string; productStocks: Map<string, number>; reservationCount: number };

function normalized(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, normalized(item)]));
  }
  return value;
}

function relevantOptions(options: Record<string, unknown>) {
  return Object.fromEntries(RELEVANT_INDEX_OPTIONS.map((key) => {
    const value = options[key];
    if (key === "unique" || key === "sparse") return [key, Boolean(value)];
    return [key, value === undefined ? null : normalized(value)];
  }));
}

function sameKeys(left: Record<string, unknown>, right: Record<string, unknown>) {
  return JSON.stringify(Object.entries(left)) === JSON.stringify(Object.entries(right));
}

function sameRelevantOptions(left: Record<string, unknown>, right: Record<string, unknown>) {
  return JSON.stringify(relevantOptions(left)) === JSON.stringify(relevantOptions(right));
}

function indexName(key: Record<string, 1 | -1>, options: Record<string, unknown>) {
  return typeof options.name === "string" ? options.name : Object.entries(key).map(([field, direction]) => `${field}_${direction}`).join("_");
}

async function duplicateCount(collection: Collection, spec: IndexSpec) {
  if (!spec.options.unique) return 0;
  const fields = Object.keys(spec.key);
  const predicates: Record<string, unknown>[] = [];
  if (spec.options.partialFilterExpression) predicates.push(spec.options.partialFilterExpression as Record<string, unknown>);
  if (spec.options.sparse) predicates.push({ $or: fields.map((field) => ({ [field]: { $exists: true } })) });
  const match = predicates.length === 0 ? {} : predicates.length === 1 ? predicates[0] : { $and: predicates };
  const groupId = Object.fromEntries(fields.map((field) => [field, `$${field}`]));
  const duplicates = await collection.aggregate([
    { $match: match },
    { $group: { _id: groupId, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
    { $limit: 1 },
  ]).toArray();
  return duplicates.length;
}

async function inspectIndexes(db: NonNullable<typeof mongoose.connection.db>, model: MigrationModel, collectionExists: boolean) {
  const collection = db.collection(model.collection.name);
  const actual = collectionExists ? await collection.indexes() : [];
  const desired = model.schema.indexes() as Array<[Record<string, 1 | -1>, Record<string, unknown>]>;
  const issues: string[] = [];
  const missing: IndexSpec[] = [];

  for (const [key, options] of desired) {
    if (collectionExists && await duplicateCount(collection, { key, options })) {
      issues.push(`${model.collection.name}.${indexName(key, options)} has duplicate data for a unique index`);
    }
    const byName = actual.find((index) => index.name === indexName(key, options));
    if (byName && (!sameKeys(byName.key, key) || !sameRelevantOptions(byName, options))) {
      issues.push(`${model.collection.name}.${byName.name} conflicts with the current schema`);
      continue;
    }
    const byKey = actual.find((index) => sameKeys(index.key, key));
    if (byKey) {
      if (!sameRelevantOptions(byKey, options)) issues.push(`${model.collection.name}.${byKey.name} has incompatible options`);
      continue;
    }
    missing.push({ key, options });
  }
  return { actual, desired, missing, issues };
}

async function knownOrderSnapshot(db: NonNullable<typeof mongoose.connection.db>, ordersName: string, reservationsName: string, productsName: string): Promise<KnownOrderSnapshot> {
  const order = await db.collection(ordersName).findOne({ orderNumber: KNOWN_LEGACY_ORDER_NUMBER }, { projection: { inventoryState: 1, orderStatus: 1, paymentStatus: 1, items: 1 } });
  const productStocks = new Map<string, number>();
  if (order?.items?.length) {
    const ids = order.items.map((item: { productId: mongoose.Types.ObjectId }) => item.productId);
    const products = await db.collection(productsName).find({ _id: { $in: ids } }, { projection: { stock: 1 } }).toArray();
    for (const product of products) productStocks.set(String(product._id), product.stock);
  }
  const reservationCount = order ? await db.collection(reservationsName).countDocuments({ orderId: order._id }) : 0;
  return { exists: Boolean(order), inventoryState: order?.inventoryState, orderStatus: order?.orderStatus, paymentStatus: order?.paymentStatus, productStocks, reservationCount };
}

async function verifyFinalState(db: NonNullable<typeof mongoose.connection.db>, models: MigrationModel[], snapshot: KnownOrderSnapshot) {
  const failures: string[] = [];
  const collections = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
  for (const model of models) {
    if (!collections.has(model.collection.name)) {
      failures.push(`missing collection ${model.collection.name}`);
      continue;
    }
    const inspection = await inspectIndexes(db, model, true);
    if (inspection.issues.length) failures.push(...inspection.issues);
    if (inspection.missing.length) failures.push(...inspection.missing.map((index) => `missing index ${model.collection.name}.${indexName(index.key, index.options)}`));
  }
  const current = await knownOrderSnapshot(db, models[0].collection.name, models[1].collection.name, "products");
  if (!current.exists) failures.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} is missing`);
  if (current.inventoryState !== "legacy_deducted") failures.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} is not legacy_deducted`);
  if (current.orderStatus !== snapshot.orderStatus) failures.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} orderStatus changed`);
  if (current.paymentStatus !== snapshot.paymentStatus) failures.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} paymentStatus changed`);
  if (current.reservationCount !== 0) failures.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} has reservations`);
  for (const [productId, stock] of snapshot.productStocks) {
    if (current.productStocks.get(productId) !== stock) failures.push(`stock changed for a product in ${KNOWN_LEGACY_ORDER_NUMBER}`);
  }
  const missingState = await db.collection(models[0].collection.name).countDocuments({ inventoryState: { $exists: false } });
  if (missingState !== 0) failures.push(`${missingState} orders still lack inventoryState`);
  return failures;
}

async function main() {
  loadLocalEnvironment();
  const apply = process.argv.includes("--apply");
  const verify = process.argv.includes("--verify");
  if (apply && verify) throw new Error("--apply and --verify cannot be used together");
  const dryRun = !apply && !verify;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing");

  mongoose.set("autoIndex", false);
  mongoose.set("autoCreate", false);
  const [{ default: Order }, { default: InventoryReservation }, { default: Payment }, { default: PaymentAttempt }, { default: WebhookEvent }] = await Promise.all([
    import("../backend/models/Order"), import("../backend/models/InventoryReservation"), import("../backend/models/Payment"), import("../backend/models/PaymentAttempt"), import("../backend/models/WebhookEvent"),
  ]);
  const models = [Order, InventoryReservation, Payment, PaymentAttempt, WebhookEvent] as unknown as MigrationModel[];

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000, autoIndex: false, autoCreate: false });
  const db = mongoose.connection.db;
  if (!db) throw new Error("MongoDB database handle unavailable");
  try {
    const collections = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    const preflightIssues: string[] = [];
    for (const collectionName of REQUIRED_EXISTING_COLLECTIONS) {
      if (!collections.has(collectionName)) preflightIssues.push(`required collection ${collectionName} is missing`);
    }
    const inspections = new Map<string, Awaited<ReturnType<typeof inspectIndexes>>>();
    for (const model of models) {
      const inspection = await inspectIndexes(db, model, collections.has(model.collection.name));
      inspections.set(model.collection.name, inspection);
      preflightIssues.push(...inspection.issues);
    }
    const snapshot = collections.has(Order.collection.name)
      ? await knownOrderSnapshot(db, Order.collection.name, InventoryReservation.collection.name, "products")
      : { exists: false, productStocks: new Map<string, number>(), reservationCount: 0 } satisfies KnownOrderSnapshot;
    const ordersToBackfill = collections.has(Order.collection.name)
      ? await db.collection(Order.collection.name).countDocuments({ inventoryState: { $exists: false } })
      : 0;
    if (!snapshot.exists) preflightIssues.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} is missing`);
    else if (snapshot.inventoryState && snapshot.inventoryState !== "legacy_deducted") preflightIssues.push(`known order ${KNOWN_LEGACY_ORDER_NUMBER} has non-legacy inventoryState`);

    console.log(JSON.stringify({ mode: verify ? "verify" : apply ? "apply" : "dry-run", database: db.databaseName, collections: [...collections].sort(), knownOrder: snapshot.exists ? { orderNumber: KNOWN_LEGACY_ORDER_NUMBER, inventoryState: snapshot.inventoryState ?? "missing", orderStatus: snapshot.orderStatus, paymentStatus: snapshot.paymentStatus, reservationCount: snapshot.reservationCount } : "missing", preflightIssues }, null, 2));

    if (verify) {
      const failures = await verifyFinalState(db, models, snapshot);
      if (failures.length) throw new Error(`Verification failed: ${failures.join("; ")}`);
      console.log("Verification passed.");
      return;
    }
    if (preflightIssues.length) throw new Error("Preflight failed; no database changes were applied");
    if (dryRun) {
      console.log(JSON.stringify({ collectionsToCreate: models.filter((model) => !collections.has(model.collection.name)).map((model) => model.collection.name), indexesToCreate: [...inspections.entries()].flatMap(([collection, inspection]) => inspection.missing.map((index) => `${collection}.${indexName(index.key, index.options)}`)), ordersToBackfill }, null, 2));
      console.log("Dry run complete. No database changes were applied.");
      return;
    }

    for (const model of models) {
      if (!collections.has(model.collection.name)) await db.createCollection(model.collection.name);
    }
    for (const model of models) {
      const inspection = inspections.get(model.collection.name)!;
      const collection = db.collection(model.collection.name);
      for (const index of inspection.missing) await collection.createIndex(index.key, index.options);
    }
    await db.collection(Order.collection.name).updateMany({ inventoryState: { $exists: false } }, { $set: { inventoryState: "legacy_deducted" } });
    const failures = await verifyFinalState(db, models, snapshot);
    if (failures.length) throw new Error(`Post-migration verification failed: ${failures.join("; ")}`);
    console.log("Migration applied and verified.");
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(`Phase 8 migration failed: ${error instanceof Error ? error.message : "unknown error"}`);
  process.exitCode = 1;
});
