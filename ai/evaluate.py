from pathlib import Path

import pandas as pd
from sklearn.neighbors import NearestNeighbors

from knn_engine import aanbevelen, pakketten


BASE_DIR = Path(__file__).resolve().parent
PROFIELEN_PATH = BASE_DIR / "data" / "klantprofielen.csv"


def zoek_beste_pakket(data_mb, minuten, budget_srd):
    """
    Berekent onafhankelijk het goedkoopste pakket
    dat aan de wensen en het budget voldoet.
    """

    geschikte_pakketten = pakketten[
        (pakketten["data_mb"] >= data_mb)
        & (pakketten["minuten"] >= minuten)
        & (pakketten["prijs_srd"] <= budget_srd)
    ]

    if geschikte_pakketten.empty:
        return None

    beste_pakket = geschikte_pakketten.sort_values(
        by=["prijs_srd", "data_mb", "pakket"],
        ascending=[True, False, True]
    ).iloc[0]

    return str(beste_pakket["pakket"])


def controleer_budget(resultaat, budget_srd):
    """
    Controleert of alle aanbevolen pakketten
    binnen het budget van de klant vallen.
    """

    return all(
        pakket.prijs_srd <= budget_srd
        for pakket in resultaat.top3
    )


def controleer_geen_budget(resultaat):
    """
    Controleert of het goedkoopste pakket correct
    wordt getoond wanneer er geen betaalbaar pakket is.
    """

    goedkoopste_pakket = pakketten.loc[
        pakketten["prijs_srd"].idxmin()
    ]

    return (
        len(resultaat.top3) == 0
        and resultaat.binnen_budget is False
        and resultaat.goedkoopste_info is not None
        and resultaat.goedkoopste_info.prijs_srd
        == int(goedkoopste_pakket["prijs_srd"])
    )


def aanbevelen_zonder_scaling(data_mb, minuten, budget_srd):
    """
    Voert hetzelfde KNN-principe uit zonder StandardScaler.
    Deze functie wordt alleen gebruikt voor het experiment.
    """

    betaalbare_pakketten = pakketten[
        pakketten["prijs_srd"] <= budget_srd
    ]

    if betaalbare_pakketten.empty:
        return []

    features = betaalbare_pakketten[["data_mb", "minuten"]]

    klant = pd.DataFrame({
        "data_mb": [data_mb],
        "minuten": [minuten]
    })

    aantal_buren = min(3, len(betaalbare_pakketten))

    knn = NearestNeighbors(
        n_neighbors=aantal_buren,
        metric="euclidean"
    )

    knn.fit(features)

    afstanden, indices = knn.kneighbors(klant)

    return betaalbare_pakketten.iloc[indices[0]]


def evalueer_model():

    profielen = pd.read_csv(PROFIELEN_PATH)

    verplichte_kolommen = [
        "profiel_id",
        "data_mb",
        "minuten",
        "budget_srd",
        "beste_pakket"
    ]

    for kolom in verplichte_kolommen:
        if kolom not in profielen.columns:
            print(f"FOUT: Kolom '{kolom}' ontbreekt.")
            return

    if profielen.empty:
        print("FOUT: Geen klantprofielen gevonden.")
        return


    budget_correct = 0
    beste_correct = 0
    aantal_met_beste = 0

    geen_budget_correct = 0
    aantal_geen_budget = 0

    scaling_verschillen = 0
    dataset_verschillen = 0

    totaal = len(profielen)

    print("=" * 50)
    print("TELEWIJS - KNN EVALUATIE")
    print("=" * 50)

    if totaal != 30:
        print(
            f"LET OP: Er zijn {totaal} profielen. "
            "De opdracht vraagt om 30 profielen."
        )

    for _, profiel in profielen.iterrows():

        profiel_id = profiel["profiel_id"]
        data_mb = int(profiel["data_mb"])
        minuten = int(profiel["minuten"])
        budget_srd = int(profiel["budget_srd"])

        verwacht_csv = str(
            profiel["beste_pakket"]
        ).strip()


        resultaat = aanbevelen(
            data_mb,
            minuten,
            budget_srd
        )

        top3_namen = [
            pakket.pakket
            for pakket in resultaat.top3
        ]

      
        binnen_budget = controleer_budget(
            resultaat,
            budget_srd
        )

        if binnen_budget:
            budget_correct += 1

        
        beste_pakket = zoek_beste_pakket(
            data_mb,
            minuten,
            budget_srd
        )

        beste_in_top3 = None

        if beste_pakket is not None:

            aantal_met_beste += 1

            beste_in_top3 = beste_pakket in top3_namen

            if beste_in_top3:
                beste_correct += 1

        
        geen_budget_ok = None

        if len(resultaat.top3) == 0:

            aantal_geen_budget += 1

            geen_budget_ok = controleer_geen_budget(
                resultaat
            )

            if geen_budget_ok:
                geen_budget_correct += 1

        zonder_scaling = aanbevelen_zonder_scaling(
            data_mb,
            minuten,
            budget_srd
        )

        zonder_scaling_namen = []

        if isinstance(zonder_scaling, pd.DataFrame):
            zonder_scaling_namen = (
                zonder_scaling["pakket"].tolist()
            )

      
        scaling_anders = (
            top3_namen != zonder_scaling_namen
        )

        if scaling_anders:
            scaling_verschillen += 1

       
        verwacht_berekend = (
            beste_pakket
            if beste_pakket is not None
            else "geen"
        )

        csv_correct = (
            verwacht_csv.casefold()
            == verwacht_berekend.casefold()
        )

        if not csv_correct:
            dataset_verschillen += 1

        
        print("\n" + "-" * 50)
        print(f"Profiel: {profiel_id}")
        print(f"Data: {data_mb} MB")
        print(f"Minuten: {minuten}")
        print(f"Budget: SRD {budget_srd}")

        print(f"Top 3 met scaling: {top3_namen}")
        print(
            f"Top 3 zonder scaling: "
            f"{zonder_scaling_namen}"
        )

        print(f"Alles binnen budget: {binnen_budget}")
        print(f"Beste pakket volgens CSV: {verwacht_csv}")
        print(f"Berekende beste pakket: {verwacht_berekend}")
        print(f"Beste pakket in top 3: {beste_in_top3}")
        print(f"Geen-budgettest correct: {geen_budget_ok}")
        print(f"CSV-antwoord correct: {csv_correct}")
        print(f"Scaling maakt verschil: {scaling_anders}")

        if resultaat.waarschuwing:
            print(f"Waarschuwing: {resultaat.waarschuwing}")

  
    budget_score = budget_correct / totaal * 100

    if aantal_met_beste > 0:
        beste_score = beste_correct / aantal_met_beste * 100
    else:
        beste_score = 0

   
    print("\n")
    print("=" * 50)
    print("EINDRAPPORT TELEWIJS")
    print("=" * 50)

    print(f"Totaal aantal profielen: {totaal}")

    print("\n1. BUDGETCONTROLE - 100% CRITERIUM")
    print(f"Correct: {budget_correct}/{totaal}")
    print(f"Score: {budget_score:.2f}%")

    if budget_score == 100:
        print("Status: GESLAAGD")
    else:
        print("Status: NIET GESLAAGD")

    print("\n2. BESTE PAKKET - 80% CRITERIUM")
    print(
        f"Correct: {beste_correct}/"
        f"{aantal_met_beste}"
    )
    print(f"Score: {beste_score:.2f}%")

    if aantal_met_beste == 0:
        print("Status: NIET TE BEOORDELEN")
    elif beste_score >= 80:
        print("Status: GESLAAGD")
    else:
        print("Status: NIET GESLAAGD")

    print("\n3. GEEN PAKKET BINNEN BUDGET")
    print(f"Aantal situaties: {aantal_geen_budget}")
    print(f"Correct afgehandeld: {geen_budget_correct}")

    print("\n4. EXPERIMENT STANDARD SCALER")
    print(f"Aantal profielen: {totaal}")
    print(
        f"Verschillende aanbevelingen: "
        f"{scaling_verschillen}"
    )
    print(
        f"Dezelfde aanbevelingen: "
        f"{totaal - scaling_verschillen}"
    )

    print("\n5. CONTROLE DATASET")
    print(
        f"Verschillen met beste_pakket "
        f"in CSV: {dataset_verschillen}"
    )

    if dataset_verschillen > 0:
        print("Controleer de kolom beste_pakket.")

    print("=" * 50)


if __name__ == "__main__":
    evalueer_model()