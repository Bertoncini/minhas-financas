-- Compras de cartão: fatura e parcela, enviadas pelo Pluggy em creditCardMetadata.
alter table public.transactions
  add column if not exists bill_month text,          -- billForecastDate (YYYY-MM): fatura em que a compra cai
  add column if not exists bill_id text,             -- billId: só depois que a fatura fecha
  add column if not exists installment_number int,
  add column if not exists total_installments int,
  add column if not exists purchase_date date;
