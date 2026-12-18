-- ============================================================================
-- Migration 004 : Grille tarifaire revendeur Option A (Équilibrée & rentable)
-- + Alignement de la durée d'essai gratuit à 14 jours
-- ============================================================================

-- 1) Essai gratuit ApazPlayer : 14 jours
update public.apps
set trial_days = 14
where id = 'apazplayer';

-- 2) Mise à jour des 4 packs revendeurs (Option A)
--    Descriptions sans prix unitaire en dur (calculé dynamiquement dans l'UI)
update public.pricing_plans
set label = 'Pack 10 Crédits',
    description = 'Idéal pour démarrer et activer vos premiers clients.',
    price_cents = 1500,
    credits_granted = 10,
    active = true
where code = 'b2b_10';

update public.pricing_plans
set label = 'Pack 50 Crédits',
    description = 'Le plus choisi par nos revendeurs actifs.',
    price_cents = 6500,
    credits_granted = 50,
    active = true
where code = 'b2b_50';

update public.pricing_plans
set label = 'Pack 100 Crédits',
    description = 'Volume Pro pour équipes et réseaux de sous-revendeurs.',
    price_cents = 11000,
    credits_granted = 100,
    active = true
where code = 'b2b_100';

update public.pricing_plans
set label = 'Pack 500 Crédits',
    description = 'Tarif Master Revendeur VIP à marge maximale.',
    price_cents = 45000,
    credits_granted = 500,
    active = true
where code = 'b2b_500';
