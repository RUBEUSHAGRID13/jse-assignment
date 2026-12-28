-- Add shopper/admin roles and guest checkout sessions.
-- Existing signed-in orders keep their userId. Guest orders use guestSessionId.
PRAGMA foreign_keys=OFF;

ALTER TABLE "User" ADD COLUMN "role" TEXT NOT NULL DEFAULT 'shopper';

CREATE TABLE "GuestSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "new_Order" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "guestSessionId" TEXT,
    "status" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerEmail" TEXT NOT NULL,
    "subtotalCents" INTEGER NOT NULL,
    "shippingCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Order_guestSessionId_fkey" FOREIGN KEY ("guestSessionId") REFERENCES "GuestSession" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_Order" ("id", "userId", "guestSessionId", "status", "customerName", "customerEmail", "subtotalCents", "shippingCents", "totalCents", "createdAt", "updatedAt")
SELECT "id", "userId", NULL, "status", "customerName", "customerEmail", "subtotalCents", "shippingCents", "totalCents", "createdAt", "updatedAt" FROM "Order";

DROP TABLE "Order";
ALTER TABLE "new_Order" RENAME TO "Order";

CREATE UNIQUE INDEX "GuestSession_tokenHash_key" ON "GuestSession"("tokenHash");
CREATE INDEX "Order_userId_idx" ON "Order"("userId");
CREATE INDEX "Order_guestSessionId_idx" ON "Order"("guestSessionId");

PRAGMA foreign_keys=ON;
