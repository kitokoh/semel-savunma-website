# Historique de contacts — format d’import

L’écran **Communication → Contacts** accepte un fichier `.csv` ou `.vcf` de 2,5 Mo maximum. Il affiche un aperçu avant l’import. L’import ne contacte personne, ne crée aucun consentement marketing et ne modifie pas les fiches déjà présentes.

Le CSV peut utiliser la virgule, le point-virgule ou la tabulation. Seule la colonne `email` est obligatoire. Les dates acceptent le format ISO 8601, par exemple `2026-12-28T09:30:00Z`.

```csv
email,first_seen_utc,last_seen_utc,last_received_utc,last_sent_utc,received_headers,sent_headers
person@example.com,2026-01-01T00:00:00Z,2026-01-02T00:00:00Z,2026-01-02T00:00:00Z,2026-01-01T12:00:00Z,2,1
```

`person@example.com` est un exemple fictif. Les adresses Semel et les adresses automatiques sont ignorées. Les nouveaux contacts restent « à qualifier » jusqu’à une revue humaine. Un import peut être annulé ; les contacts qui ont été modifiés ou qualifiés depuis l’import sont conservés.
