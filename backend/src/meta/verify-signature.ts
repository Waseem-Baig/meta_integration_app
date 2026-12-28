import crypto from "node:crypto";

function matchesSecret(
  rawBody: Buffer,
  receivedBuffer: Buffer,
  secret: string,
): boolean {
  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const expectedBuffer = Buffer.from(expectedHex, "hex");

  if (receivedBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(receivedBuffer, expectedBuffer);
}

export function verifyMetaSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
): boolean {
  if (!rawBody || !signatureHeader?.startsWith("sha256=")) {
    return false;
  }

  const secrets = [
    process.env.META_APP_SECRET?.trim(),
    process.env.META_INSTAGRAM_APP_SECRET?.trim(),
  ].filter((s): s is string => Boolean(s));

  if (secrets.length === 0) {
    return false;
  }

  const receivedBuffer = Buffer.from(
    signatureHeader.slice("sha256=".length),
    "hex",
  );

  return secrets.some((secret) =>
    matchesSecret(rawBody, receivedBuffer, secret),
  );
}
