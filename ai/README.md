
# TeleWijs – AI Recommendation Engine

## 1. Introductie

TeleWijs is een AI-pakketadviseur die klanten helpt bij het
selecteren van geschikte telecommunicatiepakketten op basis
van hun maandelijkse internetgebruik, belminuten en budget.

De KNN-engine selecteert maximaal drie pakketten die het
dichtst bij de behoeften van de klant liggen, zonder het
opgegeven budget te overschrijden.

## 2. Gebruikte technologieën

| Technologie  | Functie                                  |
| ------------ | ---------------------------------------- |
| Python       | Programmeertaal                          |
| Pandas       | Inladen en verwerken van datasets        |
| Scikit-learn | StandardScaler en NearestNeighbors       |
| Pathlib      | Beheren van bestandspaden                |
| Dataclasses  | Gestructureerde gegevensobjecten         |
| Unittest     | Automatisch testen van functionaliteiten |

## 3. Projectstructuur

```text
ai/
├── data/
│   ├── pakketten.csv
│   ├── klantprofielen.csv
│   └── randgevallen.csv
├── knn_engine.py
├── test_knn.py
├── requirements.txt
└── README.md
```

## 4. Dataset

De aanbevelingsengine gebruikt `pakketten.csv`.
Deze dataset bevat 18 fictieve telecommunicatiepakketten.

| Kolom     | Beschrijving                   |
| --------- | ------------------------------ |
| pakket    | Naam van het pakket            |
| data_mb   | Hoeveelheid internetdata in MB |
| minuten   | Aantal belminuten              |
| prijs_srd | Prijs van het pakket in SRD    |

De dataset is gecontroleerd op ontbrekende waarden,
duplicaten en datatypes.

De bestanden `klantprofielen.csv` en `randgevallen.csv`
zijn beschikbaar voor evaluatie en validatie.

## 5. Werking van het algoritme

### 5.1 Klantinvoer

De aanbevelingsfunctie ontvangt drie parameters:

- `data_mb`: gewenste hoeveelheid internetdata.
- `minuten`: gewenst aantal belminuten.
- `budget_srd`: maximaal beschikbaar budget in SRD.

### 5.2 Budgetfilter

Pakketten worden eerst gefilterd op prijs.
Alleen pakketten waarvan de prijs kleiner dan of gelijk
is aan het budget worden meegenomen in de aanbevelingen.

### 5.3 StandardScaler

StandardScaler wordt gebruikt om internetdata en
belminuten op een vergelijkbare schaal te brengen.

De scaler wordt gefit op de volledige pakketdataset.
Vervolgens worden de betaalbare pakketten en de
klantinvoer met dezelfde scaler getransformeerd.

Hierdoor wordt voorkomen dat een kenmerk uitsluitend
door zijn grotere numerieke schaal de afstandsberekening
domineert.

### 5.4 K-Nearest Neighbors

Met NearestNeighbors uit Scikit-learn worden maximaal
drie pakketten geselecteerd die het dichtst bij de
klantbehoeften liggen.

De afstand wordt berekend met de Euclidische afstand.

De prijs wordt niet gebruikt als feature bij de
afstandsberekening, omdat deze vooraf wordt gebruikt
voor het budgetfilter.

### 5.5 Redenen genereren

Voor ieder aanbevolen pakket wordt een uitleg gegenereerd.

De uitleg bevat:

- Het verschil tussen aangeboden en gewenste internetdata.
- Het verschil tussen aangeboden en gewenste belminuten.
- Het resterende budget.

Een aanbevolen pakket hoeft niet volledig aan alle
klantbehoeften te voldoen, maar behoort tot de
dichtstbijzijnde betaalbare pakketten.

## 6. Belangrijkste functies

| Functie            | Beschrijving                                 |
| ------------------ | -------------------------------------------- |
| filter_op_budget() | Selecteert betaalbare pakketten              |
| scale_en_fit()     | Fit een StandardScaler op de features        |
| genereer_reden()   | Genereert een uitleg per pakket              |
| maak_pakket()      | Zet een Pandas-rij om naar een Pakket-object |
| aanbevelen()       | Voert het volledige aanbevelingsproces uit   |

## 7. Gegevensstructuren

De engine gebruikt twee dataclasses:

### Pakket

Bevat de eigenschappen van een pakket:

- pakket
- data_mb
- minuten
- prijs_srd

### AanbevelingResultaat

Bevat het resultaat van de aanbevelingsfunctie:

- top3
- reden_per_pakket
- binnen_budget
- goedkoopste_info
- waarschuwing

Deze structuur maakt het mogelijk om de resultaten
te gebruiken in andere onderdelen van TeleWijs.

## 8. Afhandeling van uitzonderingen

| Situatie                          | Afhandeling                 |
| --------------------------------- | --------------------------- |
| Drie of meer betaalbare pakketten | Drie aanbevelingen          |
| Twee betaalbare pakketten         | Twee aanbevelingen          |
| Eén betaalbaar pakket            | Eén aanbeveling            |
| Geen betaalbare pakketten         | Geen aanbevelingen          |
| Prijs gelijk aan budget           | Pakket wordt meegenomen     |
| Hoog budget                       | Maximaal drie aanbevelingen |

Wanneer er geen betaalbare pakketten zijn, wordt het
goedkoopste pakket uitsluitend ter informatie getoond.

## 9. Installatie

Voer de volgende commando's uit vanuit de hoofdmap
van het project.

Maak een virtuele Python-omgeving aan:

```powershell
cd ai
python -m venv .venv
```

Activeer de virtuele omgeving op Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Installeer de benodigde libraries:

```powershell
python -m pip install -r requirements.txt
```

## 10. Gebruik

Voer vanuit de ai-map het volgende commando uit:

```powershell
python knn_engine.py
```

De aanbevelingsfunctie kan vanuit een Python-bestand
in de ai-map worden geïmporteerd:

```python
from knn_engine import aanbevelen

resultaat = aanbevelen(3000, 150, 100)

print(resultaat)
```

Voor deze invoer worden de volgende pakketten aanbevolen:

| Pakket          | Data (MB) | Minuten | Prijs (SRD) |
| --------------- | --------- | ------- | ----------- |
| Basis Plus      | 2500      | 150     | 85          |
| Midden          | 3000      | 120     | 90          |
| Studentenpakket | 3500      | 100     | 65          |

## 11. Automatische tests

De KNN-engine wordt getest met de ingebouwde
Python-module unittest.

Voer vanuit de ai-map het volgende commando uit:

```powershell
python test_knn.py -v
```

De volgende functionaliteiten worden getest:

1. Drie aanbevelingen.
2. Budgetcontrole.
3. Eén betaalbaar pakket.
4. Twee betaalbare pakketten.
5. Geen betaalbare pakketten.
6. Goedkoopste pakket ter informatie.
7. Correct aantal redenen.
8. Exact budget.
9. Hoog budget.
10. Correcte KNN-volgorde.

### Testresultaten

- Uitgevoerde tests: 10
- Geslaagde tests: 10
- Mislukte tests: 0

## 12. Beperkingen en integratie

De KNN-engine gebruikt fictieve pakketgegevens en
is niet gekoppeld aan echte Telesur-systemen.

De engine zoekt naar vergelijkbare pakketten en
voorspelt geen toekomstig klantgebruik.

Invoervalidatie, tie-breaking, nauwkeurigheidsevaluatie,
chatbotfunctionaliteit en API-integratie worden binnen
andere onderdelen van het groepsproject behandeld.

De uiteindelijke integratieafspraken en de vereiste
nauwkeurigheid moeten nog worden bevestigd.

## 13. Ontwikkelaar

- Naam: Charissa Kalka
- Rol: Data & KNN Core
- Project: TeleWijs
