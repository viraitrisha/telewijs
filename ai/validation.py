"""
validation.py

Invoervalidatie en tie-break voor TeleWijs.

Onderdelen:
    valideer()                      Controleert en schoont de klantinvoer op.
    melding_aantal_binnen_budget()  Melding bij minder dan drie betaalbare pakketten.
    tie_break()                     Sorteert pakketten bij gelijke afstand.
"""

from __future__ import annotations

import math
from dataclasses import dataclass


@dataclass
class ValidatieResultaat:
    """Resultaat van de invoercontrole."""
    geldig: bool                # True als de invoer gebruikt mag worden
    data_mb: int | None         # Opgeschoonde waarde (None bij een fout)
    minuten: int | None
    budget_srd: int | None
    foutmelding: str | None     # Alleen gevuld als geldig False is
    melding: str | None         # Informatieve melding bij geldige invoer


def _fout(tekst: str) -> ValidatieResultaat:
    """Maakt een ongeldig resultaat met een foutmelding."""
    return ValidatieResultaat(False, None, None, None, tekst, None)


def _naar_getal(waarde, naam: str):
    """Zet invoer om naar een getal. Geeft (getal, foutmelding) terug."""
    if waarde is None or isinstance(waarde, bool):
        return None, f"Vul een getal in voor {naam}."

    try:
        getal = float(str(waarde).strip().replace(",", "."))
    except ValueError:
        return None, f"'{waarde}' is geen geldig getal voor {naam}."

    if math.isnan(getal) or math.isinf(getal):
        return None, f"'{waarde}' is geen geldig getal voor {naam}."

    return getal, None


def _afronden(getal: float) -> int:
    """Rondt gewoon af (2.5 wordt 3), zonder de bankiersafronding van Python."""
    return int(math.floor(getal + 0.5))


def valideer(data_mb, minuten, budget_srd, pakketten=None) -> ValidatieResultaat:
    """
    Controleert de invoer van de klant.

    Parameters:
        data_mb:     Gewenste hoeveelheid data in MB per maand.
        minuten:     Gewenste belminuten per maand.
        budget_srd:  Maximaal budget in SRD per maand.
        pakketten:   Optioneel de DataFrame met alle pakketten. Wordt alleen
                     gebruikt om te herkennen dat de invoer groter is dan het
                     grootste pakket.

    Regels:
        - Geen getal of negatieve waarde: foutmelding.
        - Decimalen: data en minuten worden afgerond, het budget wordt naar
          beneden afgerond zodat nooit een duurder pakket wordt aanbevolen
          dan het budget.
        - Budget gelijk aan 0: foutmelding.
        - Alles 0, of data en minuten allebei 0: foutmelding.
        - Data of minuten gelijk aan 0 (niet beide): geldig.
        - Invoer boven het grootste pakket: geldig met melding.
    """
    data, fout = _naar_getal(data_mb, "data (MB)")
    if fout:
        return _fout(fout)

    mins, fout = _naar_getal(minuten, "belminuten")
    if fout:
        return _fout(fout)

    budget, fout = _naar_getal(budget_srd, "budget")
    if fout:
        return _fout(fout)

    if data < 0 or mins < 0 or budget < 0:
        return _fout("Waarden mogen niet negatief zijn. Vul 0 of een positief getal in.")

    data = _afronden(data)
    mins = _afronden(mins)
    budget = int(math.floor(budget))

    if data == 0 and mins == 0 and budget == 0:
        return _fout("Vul ten minste een budget in (groter dan 0).")

    if budget == 0:
        return _fout("Vul een budget groter dan 0 in.")

    if data == 0 and mins == 0:
        return _fout("Vul ten minste data of belminuten in.")

    melding = None
    if pakketten is not None and len(pakketten) > 0:
        if data > pakketten["data_mb"].max() or mins > pakketten["minuten"].max():
            melding = "Geen pakket dekt dit."

    return ValidatieResultaat(True, data, mins, budget, None, melding)


def melding_aantal_binnen_budget(aantal: int) -> str | None:
    """Geeft een melding als er minder dan drie pakketten binnen budget zijn."""
    if aantal >= 3:
        return None
    if aantal == 0:
        return "Geen pakket binnen uw budget. Het goedkoopste pakket wordt ter info getoond."
    if aantal == 1:
        return "Er is maar 1 pakket binnen uw budget."
    return f"Er zijn maar {aantal} pakketten binnen uw budget."


def tie_break(pakketten: list, afstanden: list[float]) -> list:
    """
    Sorteert pakketten op afstand. Bij gelijke afstand geldt:
        1. laagste prijs
        2. meeste data
        3. alfabetische volgorde van de naam

    Parameters:
        pakketten: Lijst met Pakket-objecten.
        afstanden: Afstand per pakket, in dezelfde volgorde.

    Geeft de gesorteerde lijst met Pakket-objecten terug.
    """
    if len(pakketten) != len(afstanden):
        raise ValueError("pakketten en afstanden moeten even lang zijn.")

    def sleutel(paar):
        pakket, afstand = paar
        return (
            round(float(afstand), 9),   # Floatruis telt niet als verschil
            pakket.prijs_srd,
            -pakket.data_mb,
            pakket.pakket.lower(),
        )

    gesorteerd = sorted(zip(pakketten, afstanden), key=sleutel)
    return [pakket for pakket, _ in gesorteerd]