-- ============================================================
-- FORGE FIELD — Données de démonstration
-- À exécuter après les migrations (supabase db reset les applique automatiquement).
-- Données fictives : société, chantiers et catalogue métallerie / tuyauterie / BTP.
-- ============================================================

INSERT INTO tenants (id, nom, taux_marge_defaut, taux_horaire_defaut, plan)
VALUES ('00000000-0000-4000-8000-000000000001', 'Atelier Démo Métallerie', 20.00, 45.00, 'pro')
ON CONFLICT (id) DO NOTHING;

INSERT INTO chantiers (id, tenant_id, nom, status, client_nom, localisation, description, date_debut)
VALUES
 ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000001',
  'Martin — Garde-corps', 'actif', 'M. Martin', 'Lyon (69)',
  'Fabrication et pose de garde-corps acier laqué sur terrasse.', CURRENT_DATE - 14),
 ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000001',
  'Legrand — Tuyauterie inox', 'actif', 'Société Legrand', 'Villeurbanne (69)',
  'Réseau de tuyauterie inox 316L DN50 pour local technique.', CURRENT_DATE - 5)
ON CONFLICT (id) DO NOTHING;

INSERT INTO catalog
  (id, tenant_id, code_interne, nom, nom_aliases, unite, quantite_depot, seuil_alerte, prix_achat_ht, famille, fournisseur_nom)
VALUES
 ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001', 'PRO-IPN120',
  'Profilé IPN 120 (barre 6 m)', ARRAY['ipn','ipn 120','profilé en i','profile en i','poutrelle'],
  'barre', 12, 3, 78.50, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000001', 'PRO-HEA120',
  'Profilé HEA 120 (barre 6 m)', ARRAY['hea','hea 120','profilé en h','profile en h'],
  'barre', 8, 2, 112.00, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000001', 'TUB-ACI-50',
  'Tube acier rond Ø50 mm (barre 6 m)', ARRAY['tube de 50','tube 50','tube rond 50'],
  'barre', 20, 5, 41.30, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-000000000001', 'TUB-INX-DN50',
  'Tube inox 316L DN50', ARRAY['tube inox','tube inox 50','inox dn50'],
  'm', 60, 12, 38.90, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-000000000001', 'COU-INX-DN50',
  'Coude inox 316L DN50 à souder', ARRAY['coude inox','coude dn50','coude 50'],
  'pcs', 25, 6, 14.20, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-000000000001', 'VAN-DN50',
  'Vanne à boisseau sphérique DN50', ARRAY['vanne','vanne dn50','vanne 50','robinet'],
  'pcs', 7, 3, 64.00, 'tuyauterie', 'Inox Distribution'),
 ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-000000000001', 'BOU-M12-60',
  'Boulon M12 x 60 classe 8.8 (boîte de 50)', ARRAY['boulon de 12','boulon 12','boulon m12'],
  'boite', 10, 3, 21.50, 'fixation', 'Quincaillerie Pro'),
 ('00000000-0000-4000-8000-0000000000a8', '00000000-0000-4000-8000-000000000001', 'BOU-M16-120',
  'Boulon M16 x 120 classe 8.8 (boîte de 25)', ARRAY['boulon de 16','boulon 16','boulon m16'],
  'boite', 6, 2, 29.90, 'fixation', 'Quincaillerie Pro'),
 ('00000000-0000-4000-8000-0000000000a9', '00000000-0000-4000-8000-000000000001', 'PLA-200-10',
  'Platine acier 200 x 200 x 10 mm', ARRAY['platine','platine 200'],
  'pcs', 30, 8, 9.80, 'metallerie', 'Aciers du Rhône'),
 ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000001', 'SOU-RUT-25',
  'Électrodes rutile Ø2,5 mm (boîte)', ARRAY['baguettes','electrodes','baguettes de soudure'],
  'boite', 14, 4, 12.60, 'soudure', 'Soudage Services'),
 ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000001', 'DIS-TRO-125',
  'Disque à tronçonner Ø125 mm inox/acier', ARRAY['disque','disque a tronconner','disque 125'],
  'pcs', 40, 10, 1.45, 'consommable', 'Soudage Services'),
 ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-000000000001', 'PEI-ANT-5L',
  'Peinture antirouille 5 L', ARRAY['antirouille','peinture antirouille','minium'],
  'pcs', 9, 3, 47.00, 'peinture', 'Peintures Pro'),
 ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-000000000001', 'CAB-3G25',
  'Câble U1000 R2V 3G2,5 (rouleau 100 m)', ARRAY['cable','cable 3g2,5','rouleau de cable'],
  'rouleau', 5, 2, 96.00, 'electrique', 'Elec Distribution')
ON CONFLICT (id) DO NOTHING;
