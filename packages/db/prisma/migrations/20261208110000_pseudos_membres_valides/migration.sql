-- PSEUDOS INVALIDES : « prenom.nom » → « prenom_nom ».
--
-- Relevé en production (2026-12-08, lecture seule) : 120 membres sur 135 avaient un pseudo avec un POINT
-- (« aicha.zinsou », « eric.keita »…), hérité d'un ancien jeu de démonstration. `handleSchema`
-- (packages/shared/src/validation/pagination.ts) le refuse : l'API répondait 200, mais le site rejetait la réponse
-- entière (`ApiShapeError`) dès qu'un de ces membres y figurait — auteur d'une demande d'entraide, professionnel de
-- l'annuaire, offre d'emploi… — et affichait « Une erreur est survenue de notre côté » sur ces pages, TOUT LE TEMPS.
-- Le commit fd3d786 avait corrigé la source du jeu de démonstration, pas les lignes déjà créées.
--
-- RÈGLE (handleSchema) : 3 à 30 signes, minuscules / chiffres / « _ » / « - », sans séparateur doublé, ni au début
-- ni à la fin, et sans commencer par un chiffre.
--
-- On ne touche QUE les pseudos invalides. Le pseudo propre garde sa forme lisible (« eric_keita ») quand il est libre ;
-- en cas de collision (deux anciens pseudos qui donnent le même, ou un pseudo déjà pris), on ajoute « _ » et les six
-- derniers signes de l'identifiant, ce qui reste unique et tient dans 30 signes (23 + 1 + 6).
--
-- Aucun lien n'est cassé : les pages de profil se retrouvent par l'identifiant ; l'ancien pseudo n'est conservé nulle
-- part ailleurs que dans l'index de recherche, que le travailleur reconstruit au prochain événement du membre.

WITH invalides AS (
  SELECT id, handle::text AS ancien
  FROM users
  WHERE NOT (
    handle::text ~ '^[a-z0-9]([a-z0-9]|[_-](?![_-]))*[a-z0-9]$'
    AND length(handle::text) BETWEEN 3 AND 30
    AND handle::text !~ '^[0-9]'
  )
),
nettoyes AS (
  SELECT
    id,
    trim(both '_-' FROM regexp_replace(lower(ancien), '[^a-z0-9_-]+', '_', 'g')) AS brut
  FROM invalides
),
bases AS (
  SELECT
    id,
    left(
      CASE
        WHEN brut = '' THEN 'membre'
        WHEN brut ~ '^[0-9]' THEN 'm' || brut
        WHEN length(brut) < 3 THEN 'm' || brut || 'x'
        ELSE brut
      END,
      23
    ) AS base
  FROM nettoyes
),
numerotes AS (
  SELECT id, base, row_number() OVER (PARTITION BY base ORDER BY id) AS rang
  FROM bases
)
UPDATE users u
SET handle = CASE
  WHEN n.rang = 1
    AND NOT EXISTS (SELECT 1 FROM users x WHERE x.handle = n.base::citext AND x.id <> u.id)
    THEN n.base
  ELSE n.base || '_' || right(replace(u.id::text, '-', ''), 6)
END
FROM numerotes n
WHERE u.id = n.id;
