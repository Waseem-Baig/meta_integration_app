/*
  Warnings:

  - You are about to drop the column `indentityId` on the `Conversation` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[identityId]` on the table `Conversation` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `identityId` to the `Conversation` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "Conversation" DROP CONSTRAINT "Conversation_indentityId_fkey";

-- DropIndex
DROP INDEX "Conversation_indentityId_key";

-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "indentityId",
ADD COLUMN     "identityId" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_identityId_key" ON "Conversation"("identityId");

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_identityId_fkey" FOREIGN KEY ("identityId") REFERENCES "GuestIdentity"("id") ON DELETE CASCADE ON UPDATE CASCADE;
