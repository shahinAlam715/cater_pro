import { MongoClient } from 'mongodb';

const client = new MongoClient(`mongodb://${process.env.MONGODB_USER}:${process.env.MONGODB_PASS}@ac-sq5wzfg-shard-00-00.yh9wwfg.mongodb.net:27017,ac-sq5wzfg-shard-00-01.yh9wwfg.mongodb.net:27017,ac-sq5wzfg-shard-00-02.yh9wwfg.mongodb.net:27017/?ssl=true&replicaSet=atlas-rkgax5-shard-0&authSource=admin`);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}