import { db } from "../lib/db/db";
import { backfillMissingWaveformData } from "../lib/waveform-backfill";

try {
  await backfillMissingWaveformData();
  process.exitCode = 0;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
await db.$client.end();
