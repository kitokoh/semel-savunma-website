# SEMEL AI — pilote local

Depuis services/semel_ai, Python 3.11+, PowerShell, avec Ollama déjà démarré en local et accès au cloud désactivé côté Ollama. Choisir un modèle installé compatible avec les sorties structurées. Utiliser uniquement des données fictives pendant les essais.

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -q
$env:SEMEL_MODEL = Read-Host "Nom du modèle local installé"
$env:SEMEL_TOKEN = [guid]::NewGuid().ToString('N')
.\.venv\Scripts\python.exe -m uvicorn engine:app --host 127.0.0.1 --port 8081
~~~

POST /draft avec Authorization Bearer suivi du jeton, depuis le serveur uniquement. Exemple JSON

~~~json
{"company":"Example","language":"fr","facts":{"a":"Réunion mercredi"}}
~~~

Le test simule le modèle. Vérifier ensuite manuellement le texte et les faits. Les références sont contrôlées par identifiant uniquement. Aucun envoi, stockage, accès web ou fournisseur payant. Ne pas exposer sur Internet.

## Vérification locale avant de lancer Uvicorn

Après installation des dépendances et sélection du modèle, exécuter dans PowerShell

~~~powershell
.\.venv\Scripts\python.exe check_local.py
~~~

Le test utilise le service en mémoire et le modèle Ollama installé. Vérifier les six langues, mercredi à 14 h et Istanbul. Aucune donnée du fichier Excel n’est lue. Aucun message ne part.

Import hors ligne avec contacts.prepare(path) pour CSV UTF-8 ou XLSX. Colonnes company,email,language,source,approved_contact. Seules les lignes yes passent en revue manuelle. Aucun envoi.
