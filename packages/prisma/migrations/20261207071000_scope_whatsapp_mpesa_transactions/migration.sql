ALTER TABLE "MPesaTransaction" ADD COLUMN "vendorUserId" INTEGER;
CREATE INDEX "MPesaTransaction_vendorUserId_idx" ON "MPesaTransaction"("vendorUserId");
ALTER TABLE "MPesaTransaction"
  ADD CONSTRAINT "MPesaTransaction_vendorUserId_fkey"
  FOREIGN KEY ("vendorUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
