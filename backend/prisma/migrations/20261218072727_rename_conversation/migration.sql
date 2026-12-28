/*
  Warnings:

  - You are about to drop the `Converstion` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
DROP TABLE "Converstion";

-- CreateTable
CREATE TABLE "Conversation" (
    "id" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "guestId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "lastInboundAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_channel_guestId_accountId_key" ON "Conversation"("channel", "guestId", "accountId");
