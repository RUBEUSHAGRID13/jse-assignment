ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'shopper';

CREATE TABLE "GuestSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "GuestSession_tokenHash_key" ON "GuestSession"("tokenHash");

ALTER TABLE "Order" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Order" ADD COLUMN "guestSessionId" TEXT;

ALTER TABLE "Order"
  ADD CONSTRAINT "Order_guestSessionId_fkey"
  FOREIGN KEY ("guestSessionId") REFERENCES "GuestSession"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "Order_guestSessionId_idx" ON "Order"("guestSessionId");
