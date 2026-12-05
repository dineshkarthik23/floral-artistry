
import { loadEnvConfig } from "@next/env";
import mongoose from "mongoose";

loadEnvConfig(process.cwd());

async function migrateCatalog() {
  const uri = process.env.MONGODB_URI;

  if (!uri) throw new Error("MONGODB_URI is missing");

  // Connect to the application database.
  await mongoose.connect(uri);
  const targetDB = mongoose.connection.db;

  if (!targetDB) throw new Error("Target database unavailable");

  // Connect to the old test database.
  const sourceClient = new mongoose.mongo.MongoClient(uri);
  await sourceClient.connect();

  try {
    const sourceDB = sourceClient.db("test");

    const categories = await sourceDB
      .collection("categories")
      .find({})
      .toArray();

    const products = await sourceDB
      .collection("products")
      .find({})
      .toArray();

    console.log("Source categories:", categories.length);
    console.log("Source products:", products.length);
    console.log("Target database:", targetDB.databaseName);

    // Ensure category IDs are preserved.
    const categoryIds = new Set(
      categories.map((category) => category._id.toString())
    );

    for (const product of products) {
      if (
        product.category &&
        !categoryIds.has(product.category.toString())
      ) {
        throw new Error(
          `Product ${product._id} references a category not found in source.`
        );
      }
    }

    // Copy documents without overwriting existing records.
    for (const [name, documents] of [
      ["categories", categories],
      ["products", products],
    ] as const) {
      if (documents.length === 0) continue;

      const target = targetDB.collection(name);

      for (const document of documents) {
        const existing = await target.findOne({ _id: document._id });

        if (existing) {
          console.log(`Already exists: ${name} ${document._id}`);
          continue;
        }

        await target.insertOne(document);
        console.log(`Copied: ${name} ${document._id}`);
      }
    }

    const targetCategoryCount = await targetDB
      .collection("categories")
      .countDocuments();

    const targetProductCount = await targetDB
      .collection("products")
      .countDocuments();

    console.log("\nMigration completed.");
    console.log("Target categories:", targetCategoryCount);
    console.log("Target products:", targetProductCount);
  } finally {
    await sourceClient.close();
    await mongoose.disconnect();
  }
}

migrateCatalog().catch((error) => {
  console.error("Migration failed:", error);
  process.exitCode = 1;
});
