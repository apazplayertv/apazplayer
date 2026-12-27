-- Restore Lifetime license regular price to 9.99 EUR (999 cents)
update public.pricing_plans
set price_cents = 999
where code = 'b2c_lifetime';
