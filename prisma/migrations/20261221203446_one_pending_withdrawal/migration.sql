CREATE UNIQUE INDEX "one_pending_withdrawal_per_tailor" ON "WithdrawalRequest"("tailorId") WHERE "status" = 'PENDING';
