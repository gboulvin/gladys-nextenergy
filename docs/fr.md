# NextEnergy

Prix horaires de votre contrat dynamique NextEnergy (Pays-Bas) dans Gladys : un capteur de prix, des scènes qui réagissent au prix, un widget de tableau de bord et la tarification de votre contrat d'énergie.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le magasin d'intégrations externes.
2. Cherchez **NextEnergy** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Identifiant** et **Mot de passe** : ceux de votre compte client NextEnergy (celui de l'application NextEnergy). Le mot de passe est stocké comme un secret.
- **Prix affiché** : **Market+** est le prix tout compris (prix du marché, taxe énergie et TVA), **Market** le prix brut de la bourse.

Enregistrez, puis utilisez **Tester la connexion NextEnergy** : l'intégration se connecte et affiche le prix actuel.

NextEnergy n'a pas d'API publique. L'intégration lit les prix via le portail client, comme le fait l'application. Si NextEnergy modifie son portail, l'intégration peut cesser de fonctionner jusqu'à sa mise à jour.

## Utilisation

Dans l'onglet **Appareils**, lancez une recherche et ajoutez l'appareil **NextEnergy dynamic contract**. Il montre le prix de l'heure en cours et de la suivante, le prix le plus bas, le plus haut et moyen du jour (EUR/kWh) et le prix du gaz. Les prix sont vérifiés chaque minute ; le portail n'est appelé que lorsqu'un jour manque (les prix de demain arrivent dans l'après-midi).

### Contrat d'énergie

Dans l'assistant de contrat d'énergie de Gladys, choisissez le modèle **Contrat dynamique NextEnergy**. Gladys valorise alors votre consommation avec le prix NextEnergy de chaque heure. Un prix négatif (un crédit) est compté à 0.

## Scènes et tableaux de bord

**Déclencheurs**

- **Le prix horaire a changé** : à chaque nouvelle heure. Filtres : capteur et niveau de prix (bas, normal, élevé : le tiers inférieur et supérieur de la plage du jour). Variables : prix, prix suivant, niveau, heure.
- **Prix négatif** : le prix de la nouvelle heure est inférieur à zéro. Mêmes variables.

**Actions**

- **Actualiser les prix** : relit les prix. Sorties : prix, niveau.
- **Trouver les heures les moins chères** : la série d'heures consécutives (1 à 12) la moins chère à partir de maintenant, parmi les prix connus aujourd'hui et demain. Sorties : début, fin (dates ISO) et prix moyen.

**Widget** : **Prix de l'électricité du jour** montre le prix actuel en direct, la courbe du jour, le niveau, l'heure suivante, les heures les moins et plus chères, et un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-nextenergy/issues).
