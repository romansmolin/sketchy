ALTER TABLE "user_credits" ALTER COLUMN "balance" TYPE DECIMAL(65,30) USING "balance"::text::decimal;
ALTER TABLE "credit_transaction" ALTER COLUMN "amount" TYPE DECIMAL(65,30) USING "amount"::text::decimal;
