import "dotenv/config";
import { sendMessage } from "../meta/send-messages";

async function main() {
  const recipientId = process.argv[2];
  const text = process.argv[3] ?? "Reply from the app";

  if (!recipientId) {
    throw new Error(
      "Usage: npx tsx src/scripts/send-reply.ts <senderId> 'Your Text'",
    );
  }

  const result = await sendMessage(recipientId, text);
  console.log(result.status, result.body);
}

main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
})
