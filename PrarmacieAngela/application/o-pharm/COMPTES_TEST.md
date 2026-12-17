# O-Pharm — comptes de test

> Comptes **de démonstration uniquement**, créés automatiquement dans une base neuve (`data/o-pharm.db`)
> par `lib/db.ts`. Ils ne sont volontairement plus affichés sur la page de connexion.
> Ne pas réutiliser ces mots de passe ailleurs ; supprimer le dossier `data/` pour repartir de zéro.

Mot de passe commun : `demo1234`

| E-mail | Rôle | Pharmacie | Formule | Montage | À tester |
|---|---|---|---|---|---|
| `gerant@o-pharm.cm` | Gérante (Aïcha Mbarga) | Pharmacie Angela, Yaoundé | Premium (30 jours) | 2 compteurs, 27C512 | parcours complet, Studio, achat, équipe |
| `employe@o-pharm.cm` | Employé (Paul Essomba) | Pharmacie Angela | — | 2 compteurs, 27C512 | applique des animations, **ne peut rien acheter** |
| `gare@o-pharm.cm` | Gérant (Brice Nkoulou) | Pharmacie de la Gare, Yaoundé | Gratuite | 2 compteurs | motifs Premium **verrouillés**, « Débloquer », paiement simulé, séquences |
| `admin@o-pharm.cm` | Administrateur | — | — | — | catalogue, prix, suivi des pharmacies |

## Paiement simulé

Aucun vrai paiement : choisissez MTN MoMo, Orange Money ou carte, puis confirmez.
Numéro de test accepté : n'importe quel numéro camerounais au format `6XXXXXXXX` (9 chiffres).
Le code de confirmation simulé est affiché à l'écran.
