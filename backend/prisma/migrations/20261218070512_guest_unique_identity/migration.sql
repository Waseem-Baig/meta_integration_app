/*
  Warnings:

  - A unique constraint covering the columns `[channel,externalId]` on the table `Guest` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Guest_channel_externalId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "Guest_channel_externalId_key" ON "Guest"("channel", "externalId");
