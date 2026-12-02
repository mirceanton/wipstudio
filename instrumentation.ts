export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureBucketExists } = await import("./lib/storage/s3");
    await ensureBucketExists();
  }
}
