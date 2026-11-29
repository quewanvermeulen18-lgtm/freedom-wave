-- Daily POPIA data-retention job at 02:00 South African time (00:00 UTC).
create extension if not exists pg_cron;

select cron.schedule('freedom-wave-data-retention', '0 0 * * *', $$select public.run_data_retention()$$);
