-- CreateTable
CREATE TABLE "Converstion" (
    "id" TEXT NOT NULL,
    "channel" "Channel" NOT NULL,
    "guestId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "lastInboundAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Converstion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Converstion_channel_guestId_accountId_key" ON "Converstion"("channel", "guestId", "accountId");
