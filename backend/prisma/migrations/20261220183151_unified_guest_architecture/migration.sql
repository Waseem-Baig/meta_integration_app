/*
  Warnings:

  - You are about to drop the column `accountId` on the `Conversation` table. All the data in the column will be lost.
  - You are about to drop the column `channel` on the `Conversation` table. All the data in the column will be lost.
  - You are about to drop the column `guestId` on the `Conversation` table. All the data in the column will be lost.
  - You are about to drop the column `accountId` on the `Guest` table. All the data in the column will be lost.
  - You are about to drop the column `channel` on the `Guest` table. All the data in the column will be lost.
  - You are about to drop the column `externalId` on the `Guest` table. All the data in the column will be lost.
  - You are about to drop the column `accountId` on the `Message` table. All the data in the column will be lost.
  - You are about to drop the column `guestId` on the `Message` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[indentityId]` on the table `Conversation` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `indentityId` to the `Conversation` table without a default value. This is not possible if the table is not empty.
  - Added the required column `updatedAt` to the `Guest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `conversationId` to the `Message` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "Channel" ADD VALUE 'whatsapp';

-- DropIndex
DROP INDEX "Conversation_channel_guestId_accountId_key";

-- DropIndex
DROP INDEX "Guest_channel_externalId_key";

-- DropIndex
DROP INDEX "Message_guestId_createdAt_idx";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "accountId",
DROP COLUMN "channel",
DROP COLUMN "guestId",
ADD COLUMN     "indentityId" TEXT NOT NULL,
ADD COLUMN     "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ALTER COLUMN "lastInboundAt" DROP NOT NULL,
ALTER COLUMN "lastInboundAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Guest" DROP COLUMN "accountId",
DROP COLUMN "channel",
DROP COLUMN "externalId",
ADD COLUMN     "email" TEXT,
ADD COLUMN     "isKnown" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "mergedIntoId" TEXT,
ADD COLUMN     "name" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "Message" DROP COLUMN "accountId",
DROP COLUMN "guestId",
ADD COLUMN     "conversationId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "GuestIdentity" (
    "id" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "externalId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestIdentity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GuestIdentity_guestId_idx" ON "GuestIdentity"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "GuestIdentity_channel_externalId_accountId_key" ON "GuestIdentity"("channel", "externalId", "accountId");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_indentityId_key" ON "Conversation"("indentityId");

-- CreateIndex
CREATE INDEX "Guest_mergedIntoId_lastMessageAt_idx" ON "Guest"("mergedIntoId", "lastMessageAt" DESC);

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");

-- AddForeignKey
ALTER TABLE "Guest" ADD CONSTRAINT "Guest_mergedIntoId_fkey" FOREIGN KEY ("mergedIntoId") REFERENCES "Guest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestIdentity" ADD CONSTRAINT "GuestIdentity_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "Guest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_indentityId_fkey" FOREIGN KEY ("indentityId") REFERENCES "GuestIdentity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
