import { Worker } from "bullmq";
import { createMigratorClient } from "@/server/db/migrator";
import { drainOutbox } from "@/server/jobs/outbox";
import { getRedis, outboxQueue, QUEUE_OUTBOX } from "@/server/jobs/queues";

async function main() {
  const db = createMigratorClient();
  const queue = outboxQueue();
  // BullMQ 6 เลิกใช้ option `repeat` — scheduler id เดิมทำให้รันซ้ำแล้วไม่สร้างตัวตั้งเวลาซ้อน
  await queue.upsertJobScheduler("outbox-drain-repeat", { every: 5_000 }, { name: "drain", data: {} });

  const worker = new Worker(
    QUEUE_OUTBOX,
    async () => {
      const n = await drainOutbox(db);
      return { processed: n };
    },
    { connection: getRedis() },
  );

  worker.on("failed", (job, err) => {
    console.error(`job ${job?.id} ล้มเหลว:`, err.message);
  });

  console.log("worker พร้อมแล้ว — กำลังดึง OutboxEvent ทุก 5 วินาที");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
