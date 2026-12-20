from pathlib import Path
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import NearestNeighbors
from dataclasses import dataclass

@dataclass
class Pakket:
    pakket: str
    data_mb: int
    minuten: int
    prijs_srd: int


@dataclass
class AanbevelingResultaat:
    top3: list[Pakket]
    reden_per_pakket: list[str]
    binnen_budget: bool
    goedkoopste_info: Pakket | None
    waarschuwing: str | None

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "pakketten.csv"

pakketten = pd.read_csv(DATA_PATH)


def filter_op_budget(budget_srd):
    betaalbare_pakketten = pakketten[
        pakketten["prijs_srd"] <= budget_srd
    ]

    return betaalbare_pakketten


def scale_en_fit(df):
    features = df[["data_mb", "minuten"]]

    scaler = StandardScaler()
    scaler.fit(features)

    return scaler


scaler = scale_en_fit(pakketten)

def genereer_reden(pakket, data_mb, minuten, budget_srd):
    data_verschil = pakket["data_mb"] - data_mb
    minuten_verschil = pakket["minuten"] - minuten
    budget_over = budget_srd - pakket["prijs_srd"]

    if data_verschil > 0:
        data_reden = f"{data_verschil} MB extra"
    elif data_verschil == 0:
        data_reden = "Exact voldoende data"
    else:
        data_reden = f"{abs(data_verschil)} MB tekort"

    if minuten_verschil > 0:
        minuten_reden = f"{minuten_verschil} belminuten extra"
    elif minuten_verschil == 0:
        minuten_reden = "Exact voldoende belminuten"
    else:
        minuten_reden = f"{abs(minuten_verschil)} belminuten tekort"

    budget_reden = f"SRD {budget_over} over binnen budget"

    return f"{data_reden}, {minuten_reden}, {budget_reden}."

def maak_pakket(rij):
    return Pakket(
        pakket=str(rij["pakket"]),
        data_mb=int(rij["data_mb"]),
        minuten=int(rij["minuten"]),
        prijs_srd=int(rij["prijs_srd"])
    )

def aanbevelen(
    data_mb: int,
    minuten: int,
    budget_srd: int
) -> AanbevelingResultaat:

    betaalbare_pakketten = filter_op_budget(budget_srd)

    if betaalbare_pakketten.empty:
        goedkoopste = pakketten.loc[
            pakketten["prijs_srd"].idxmin()
        ]

        return AanbevelingResultaat(
            top3=[],
            reden_per_pakket=[],
            binnen_budget=False,
            goedkoopste_info=maak_pakket(goedkoopste),
            waarschuwing="Geen pakketten binnen budget."
        )

    geschaalde_pakketten = scaler.transform(
        betaalbare_pakketten[["data_mb", "minuten"]]
    )

    klant = pd.DataFrame({
        "data_mb": [data_mb],
        "minuten": [minuten]
    })

    geschaalde_klant = scaler.transform(klant)

    aantal_buren = min(3, len(betaalbare_pakketten))

    knn = NearestNeighbors(
        n_neighbors=aantal_buren,
        metric="euclidean"
    )

    knn.fit(geschaalde_pakketten)

    afstanden, indices = knn.kneighbors(geschaalde_klant)

    top3 = betaalbare_pakketten.iloc[indices[0]]

    aanbevolen_pakketten = []
    redenen = []

    for index, pakket in top3.iterrows():
        aanbevolen_pakketten.append(maak_pakket(pakket))

        reden = genereer_reden(
            pakket, data_mb, minuten, budget_srd
        )

        redenen.append(reden)

    waarschuwing = None

    if aantal_buren < 3:
        waarschuwing = "Minder dan drie pakketten binnen budget."

    return AanbevelingResultaat(
        top3=aanbevolen_pakketten,
        reden_per_pakket=redenen,
        binnen_budget=True,
        goedkoopste_info=None,
        waarschuwing=waarschuwing
    )


if __name__ == "__main__":

    print("Test 1 - Budget SRD 100:")
    resultaat = aanbevelen(3000, 150, 100)
    print(resultaat)

    print("\nTest 2 - Budget SRD 50:")
    resultaat = aanbevelen(3000, 150, 50)
    print(resultaat)

    print("\nTest 3 - Budget SRD 20:")
    resultaat = aanbevelen(3000, 150, 20)
    print(resultaat)