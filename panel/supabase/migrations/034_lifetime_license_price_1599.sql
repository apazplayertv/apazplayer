-- End of Christmas -38% promo on Lifetime license: restore regular price to 15.99 EUR (1599 cents)
update public.pricing_plans
set price_cents = 1599
where code = 'b2c_lifetime';
