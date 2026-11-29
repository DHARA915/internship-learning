
import "dotenv/config";
import { Worker } from "bullmq";
import IORedis from "ioredis";

const connection = new IORedis({
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT) || 6379,
  maxRetriesPerRequest: null,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
});

const emailWorker = new Worker(
  "email-queue",
  async (job) => {
    console.log("Processing email job:", job.name);

    if (job.name === "order-confirmation") {
      const { orderId, orderNumber, email, totalAmount } = job.data;

      console.log("--------------------------------");
      console.log("MOCK EMAIL");
      console.log("To:", email);
      console.log("Subject: Order Confirmation");
      console.log("Order ID:", orderId);
      console.log("Order Number:", orderNumber);
      console.log("Total Amount:", totalAmount);
      console.log("--------------------------------");

      return {
        success: true,
        message: "Mock order confirmation processed",
      };
    }

    throw new Error(`Unknown job type: ${job.name}`);
  },
  {
    connection,
    concurrency: 1,
  }
);

emailWorker.on("completed", (job, result) => {
  console.log(`Job ${job.id} completed:`, result.message);
});

emailWorker.on("failed", (job, error) => {
  console.error(`Job ${job?.id} failed:`, error.message);
});

emailWorker.on("error", (error) => {
  console.error("Email worker error:", error.message);
});

console.log("Email worker is running...");

export default emailWorker;
