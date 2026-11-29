-- Fréquence cardiaque moyenne et max des activités : sert à estimer la VO2max par la réserve cardiaque.
alter table public.activities add column if not exists avg_hr double precision;
alter table public.activities add column if not exists max_hr double precision;
