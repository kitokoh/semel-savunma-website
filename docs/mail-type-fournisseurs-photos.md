# Mail type — demande de photos produit aux fournisseurs

Prêt à copier-coller. Deux versions : **français** (fournisseur francophone)
et **anglais** (fournisseur international). Rien n'est envoyé : le texte est
à copier dans votre boîte.

Les coordonnées de l'expéditeur viennent de `client/src/content/legal.ts`
(`COMPANY`) : à remplacer si vous écrivez depuis une autre adresse.

---

## 1. Version française

**Objet :** Demande de photos produit — [NOM DU FOURNISSEUR] — [NOMBRE] références

Bonjour,

Nous sommes Semel Savunma (Konya, Türkiye), distributeur de pièces de
rechange pour véhicules militaires et équipements de défense.

Nous complétons les fiches produit de notre catalogue en ligne et il nous
manque une photo pour [NOMBRE] références que vous fournissez. Vous trouverez
la liste en pièce jointe (fichier CSV : code interne, référence P/N,
désignation, plateforme).

Pourriez-vous nous transmettre, pour chaque référence de la liste :

- une photo nette de la pièce (de face, sur fond neutre si possible) ;
- le format le plus grand dont vous disposez (JPEG ou PNG) ;
- une photo par référence, ou plusieurs si la pièce a plusieurs faces utiles.

Merci de nous confirmer aussi, pour chaque photo, que nous sommes autorisés à
la publier sur notre catalogue (semelsavunma.com.tr) et sur nos documents
commerciaux.

Si certaines références ne sont plus disponibles ou ne sont pas de votre
production, indiquez-le simplement dans votre réponse : nous les retirerons
de la demande.

Nous restons à votre disposition pour tout complément (nombre de photos,
format, délai).

Bien cordialement,

[Nom et prénom]
Semel Savunma Teknoloji Sanayi ve Ticaret Limited Şirketi
Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye
Tél. : +90 532 345 18 74 — info@semelsavunma.com.tr
www.semelsavunma.com.tr

**Pièce jointe :** `fiches-a-demander-fournisseurs.csv` (ou l'extrait par
plateforme : 5-TON, ABRAMS M1A2, M 911 Serisi, HMMWV, BRADLEY M2A2, etc.)

---

## 2. Version anglaise

**Subject:** Product photo request — [SUPPLIER NAME] — [NUMBER] references

Dear Sir or Madam,

We are Semel Savunma (Konya, Türkiye), a distributor of spare parts for
military vehicles and defence equipment.

We are completing the product pages of our online catalogue and are missing a
photo for [NUMBER] references supplied by your company. The list is attached
(CSV file: internal code, P/N reference, description, platform).

Could you please send us, for each reference in the list:

- a clear photo of the part (front view, neutral background where possible);
- the largest file you have (JPEG or PNG);
- one photo per reference, or several where the part has several useful sides.

Please also confirm, for each photo, that we are allowed to publish it in our
catalogue (semelsavunma.com.tr) and in our commercial documents.

If some references are no longer available or are not manufactured by you,
just say so in your reply: we will remove them from the request.

We remain available for any further detail (number of photos, format,
deadline).

Best regards,

[First and last name]
Semel Savunma Teknoloji Sanayi ve Ticaret Limited Şirketi
Tatlıcak Mahallesi, Mesnevi-1 Sokak, A Blok No: 43 B, Karatay / Konya, Türkiye
Phone: +90 532 345 18 74 — info@semelsavunma.com.tr
www.semelsavunma.com.tr

**Attachment:** `fiches-a-demander-fournisseurs.csv` (or the extract for one
platform: 5-TON, ABRAMS M1A2, M 911 Serisi, HMMWV, BRADLEY M2A2, etc.)

---

## 3. Version courte (relance ou premier contact)

**Objet :** Photo produit — [NOM DU FOURNISSEUR] — [NOMBRE] références

Bonjour,

Nous mettons à jour notre catalogue de pièces (Semel Savunma, Konya) et il
nous manque une photo pour [NOMBRE] références de votre production. La liste
est en pièce jointe (référence P/N, désignation, plateforme).

Pouvez-vous nous envoyer une photo par référence, au plus grand format
disponible, et nous confirmer que nous pouvons la publier sur notre site
(semelsavunma.com.tr) ?

Merci d'avance,

[Nom et prénom] — Semel Savunma — +90 532 345 18 74 —
info@semelsavunma.com.tr

---

## 4. Ce qu'il faut joindre, et à qui l'envoyer

- Le CSV `docs/fiches-a-demander-fournisseurs.csv` (1 311 lignes) ou un
  extrait par plateforme — voir `docs/fiches-a-demander-fournisseurs.md` pour
  la répartition (5-TON 304, ABRAMS M1A2 222, M 911 Serisi 166, etc.).
- Un fournisseur par plateforme est le plus lisible : un même fournisseur ne
  couvre jamais toutes les plateformes.
- Les 185 fiches qui ont un P/N **et** un NSN et les 62 fiches sans aucune
  référence ne sont pas dans le CSV : même mail, en précisant le NSN quand il
  existe.

## 5. À réception des photos

1. Passer chaque photo par la charte du catalogue :
   `python scripts/python/visuel_upload.py <fichier>` (carré 760 px, fond du
   catalogue, filigrane Semel).
2. Renseigner `products.image_key` (jamais écraser une photo déjà présente).
3. Conserver la réponse écrite du fournisseur qui autorise la publication.
