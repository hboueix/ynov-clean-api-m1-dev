# ADR 001 – Un service Réservation, seul responsable d'éviter les doublons

## Statut
Proposé — 2026-12-15

## Contexte
14 places ont été vendues en trop pour un concert de 300. **Notre priorité est de supprimer les doublons.** À la lecture du code, le prototype en permet deux sortes (à confirmer en les reproduisant) :

- **La même place vendue à deux clients** : deux requêtes simultanées lisent le même nombre de places prises, et les deux sont acceptées.
- **La même demande enregistrée deux fois** : après un double clic ou une erreur réseau, le client renvoie sa demande et obtient une seconde réservation.

De plus, tout le code est dans un seul fichier : le prix par événement, estimé à 1 jour, en a pris 4 et a cassé l'envoi des billets. La règle anti-doublon doit donc être isolée du reste.

## Options envisagées
**Contre la place vendue deux fois**
1. **Verrouiller la ligne de l'événement en base** (`SELECT … FOR UPDATE`) : simple et fiable, mais les demandes d'un même événement passent une par une. **Retenue.**
2. **Compteur de places mis à jour en une requête** : plus rapide, mais à tenir juste à chaque annulation. *Écartée pour l'instant*, c'est notre solution de repli.
3. **Verrou en mémoire dans l'API** : inefficace dès qu'il y a deux instances. *Écartée.*

**Contre la demande enregistrée deux fois**
1. **Une seule réservation par client et par événement** : simple, mais interdit un second achat légitime. *Écartée.*
2. **Clé d'idempotence** : le client joint un identifiant unique à sa demande et le réutilise s'il la renvoie. **Retenue.**

**Où placer ces protections**
1. **Dans le prototype** : le plus rapide, mais le fichier reste risqué à modifier. *Écartée comme cible.*
2. **Dans un monolithe modulaire** : tout aussi sûr contre les doublons et plus simple à exploiter, mais l'e-mail et le catalogue restent liés aux ventes. *Écartée de peu.*
3. **Dans un service Réservation avec sa propre base** : la règle est isolée, au prix de plus de composants. **Retenue.**

## Décision
Nous découpons TicketHub en trois services, chacun avec sa base : **Catalogue** (événements), **Réservation** (places, réservations, annulations, export) et **Notification** (billets). Ils communiquent par messages (RabbitMQ).

Nous confions la capacité à **Réservation seul**. Il traite chaque demande dans une seule transaction :

1. Verrouiller la ligne de l'événement.
2. Chercher la clé d'idempotence. Si elle existe déjà, renvoyer la réservation d'origine.
3. Refuser si `places prises + quantité > capacité`.
4. Enregistrer la réservation, sa clé et le message destiné à Notification, puis valider.

Nous ajoutons deux garde-fous en base : clé unique par client, et quantité de 1 à 10. Nous figeons la capacité d'un événement à sa publication.

## Conséquences
- ✅ Pas de survente, même avec plusieurs instances de l'API.
- ✅ Un client peut renvoyer sa demande sans créer de seconde réservation.
- ✅ Une panne d'e-mail n'empêche plus de réserver.
- ❌ Les réservations d'un même événement attendent leur tour.
- ❌ Les applications clientes doivent générer et conserver la clé.
- ❌ Trois services et un broker à exploiter : lourd pour trois personnes.
- ⚠️ Un billet peut encore partir deux fois par e-mail en cas de panne, mais sans place vendue en plus.
- ⚠️ Nous passerions au compteur si l'attente sur le verrou devenait trop longue.

**Vérification** : 30 demandes simultanées pour 10 places donnent 10 ventes ; la même demande envoyée 10 fois avec la même clé donne une seule réservation.
