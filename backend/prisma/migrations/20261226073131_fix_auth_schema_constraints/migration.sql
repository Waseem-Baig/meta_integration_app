/*
  Warnings:

  - You are about to drop the column `userName` on the `ChannelAccount` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE "ChannelAccount" DROP CONSTRAINT "ChannelAccount_connectedByUserId_fkey";

-- AlterTable
ALTER TABLE "ChannelAccount" DROP COLUMN "userName",
ADD COLUMN     "username" TEXT;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "tokenVersion" SET DEFAULT 0;

-- AddForeignKey
ALTER TABLE "ChannelAccount" ADD CONSTRAINT "ChannelAccount_connectedByUserId_fkey" FOREIGN KEY ("connectedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
