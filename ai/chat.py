"""
chat.py — Gesprekslaag voor TeleWijs (persoon 4).

Verantwoordelijkheden:
- NL-parsing van data, minuten en budget uit een klantbericht.
- Ontbrekende waarden één voor één opvragen.
- Scope-restrictie: alleen Telesur/pakket-vragen.
- Begroetingen vriendelijk beantwoorden.
- Aanroepen van validatie.valideer() en knn_engine.aanbevelen().
- Korte "waarom past dit"-tekst op basis van reden_per_pakket.
- Geen-budget-scenario met goedkoopste pakket + optie budget vergroten.
"""

from __future__ import annotations

import re

from knn_engine import aanbevelen
from validation import valideer


WEIGERING = "Ik help alleen met Telesur-pakketten. Vraag gerust naar data, belminuten en budget."

# Kernwoorden die duiden op een Telesur/pakketvraag
SCOPE_WOORDEN = (
    "telesur", "pakket", "data", "mb", "gb", "minuut", "minuten",
    "belminuten", "budget", "srd", "internet", "abonnement", "telefoon",
)

# Begroetingswoorden
BEGROETINGEN = (
    "hoi", "hallo", "hey", "hi", "goedemorgen", "goedemiddag",
    "goedenavond", "goedendag",
)


class ChatSessie:
    """Houdt de invoer van één gesprek bij."""

    def __init__(self) -> None:
        self.data_mb: int | None = None
        self.minuten: int | None = None
        self.budget_srd: int | None = None
        self.wacht_op_budget_vergroting: bool = False

    def reset(self) -> None:
        self.data_mb = None
        self.minuten = None
        self.budget_srd = None
        self.wacht_op_budget_vergroting = False


def _is_in_scope(bericht: str) -> bool:
    tekst = bericht.lower()
    return any(w in tekst for w in SCOPE_WOORDEN)


def _is_begroeting(bericht: str) -> bool:
    """True als het bericht (alleen) een begroeting is, zonder cijfers."""
    tekst = bericht.lower().strip()
    if any(ch.isdigit() for ch in tekst):
        return False
    return any(
        tekst == woord or tekst.startswith(woord + " ") or tekst.startswith(woord + "!")
        for woord in BEGROETINGEN
    )


def _parse_getallen(bericht: str) -> dict[str, int]:
    """Haalt data (MB/GB), minuten en budget (SRD) uit vrije tekst."""
    tekst = bericht.lower().replace(",", ".")

    resultaat: dict[str, int] = {}

    # GB -> MB
    gb_match = re.search(r"(\d+(?:\.\d+)?)\s*gb", tekst)
    if gb_match:
        resultaat["data_mb"] = int(float(gb_match.group(1)) * 1024)
    else:
        mb_match = re.search(r"(\d+(?:\.\d+)?)\s*mb", tekst)
        if mb_match:
            resultaat["data_mb"] = int(float(mb_match.group(1)))

    # minuten
    min_match = re.search(r"(\d+(?:\.\d+)?)\s*(?:bel)?minuten", tekst)
    if min_match:
        resultaat["minuten"] = int(float(min_match.group(1)))

    # budget
    budget_match = re.search(r"(?:budget[^\d]*|srd\s*)(\d+(?:\.\d+)?)", tekst)
    if budget_match:
        resultaat["budget_srd"] = int(float(budget_match.group(1)))
    else:
        # Fallback: "150 srd"
        srd_match = re.search(r"(\d+(?:\.\d+)?)\s*srd", tekst)
        if srd_match:
            resultaat["budget_srd"] = int(float(srd_match.group(1)))

    # Fallback voor losse getallen zonder eenheid: 3 getallen in volgorde data, minuten, budget
    if not resultaat:
        losse = re.findall(r"\d+(?:\.\d+)?", tekst)
        if len(losse) >= 3:
            resultaat["data_mb"] = int(float(losse[0]))
            resultaat["minuten"] = int(float(losse[1]))
            resultaat["budget_srd"] = int(float(losse[2]))

    return resultaat


def _vraag_ontbrekende(sessie: ChatSessie) -> str | None:
    """Geeft de volgende vraag terug als er nog invoer mist."""
    if sessie.data_mb is None:
        return "Hoeveel data (MB of GB) wilt u per maand?"
    if sessie.minuten is None:
        return "Hoeveel belminuten wilt u per maand?"
    if sessie.budget_srd is None:
        return "Wat is uw maximale budget in SRD per maand?"
    return None


def _format_aanbeveling(resultaat) -> str:
    regels: list[str] = []

    if not resultaat.binnen_budget:
        if resultaat.goedkoopste_info:
            g = resultaat.goedkoopste_info
            regels.append(
                f"Er is geen pakket binnen uw budget. Het goedkoopste pakket is "
                f"{g.pakket} ({g.data_mb} MB, {g.minuten} min) voor SRD {g.prijs_srd}."
            )
            regels.append("Wilt u uw budget vergroten? Typ dan een nieuw budget.")
        return "\n".join(regels)

    regels.append("Op basis van uw wensen raad ik deze pakketten aan:")
    for idx, (pakket, reden) in enumerate(
        zip(resultaat.top3, resultaat.reden_per_pakket), start=1
    ):
        regels.append(
            f"{idx}. {pakket.pakket} — {pakket.data_mb} MB, {pakket.minuten} min, "
            f"SRD {pakket.prijs_srd}. Waarom: {reden}"
        )

    if resultaat.waarschuwing:
        regels.append(f"Let op: {resultaat.waarschuwing}")

    return "\n".join(regels)


def _verwerk_aanbeveling(sessie: ChatSessie) -> str:
    validatie = valideer(sessie.data_mb, sessie.minuten, sessie.budget_srd)

    if not validatie.geldig:
        return validatie.foutmelding or "De invoer is ongeldig."

    if validatie.melding:
        # bv. "Geen pakket dekt dit." — we gaan toch verder met de aanbeveling
        voor_melding = validatie.melding + "\n"
    else:
        voor_melding = ""

    resultaat = aanbevelen(
        validatie.data_mb, validatie.minuten, validatie.budget_srd
    )
    return voor_melding + _format_aanbeveling(resultaat)


def chat(bericht: str, sessie: ChatSessie | None = None) -> str:
    """
    Hoofdfunctie voor de gesprekslaag.

    Kan zowel los worden aangeroepen (chat("...")) als met een sessie-object
    om meerdere beurten te onthouden.
    """
    if sessie is None:
        sessie = ChatSessie()

    bericht = (bericht or "").strip()
    if not bericht:
        return "Typ een bericht met uw wensen (data, minuten en budget)."

    # Begroeting vriendelijk beantwoorden
    if _is_begroeting(bericht):
        return "Hallo! Waarmee kan ik u helpen? Vertel mij uw data, belminuten en budget."

    if not _is_in_scope(bericht):
        return WEIGERING

    # Scenario: wacht op nieuw budget na "geen pakket binnen budget"
    if sessie.wacht_op_budget_vergroting:
        nieuw = _parse_getallen(bericht)
        if "budget_srd" in nieuw:
            sessie.budget_srd = nieuw["budget_srd"]
            sessie.wacht_op_budget_vergroting = False
            return _verwerk_aanbeveling(sessie)
        return "Vul een nieuw budget in SRD in, bijvoorbeeld: 'budget 150'."

    # Parse wat in dit bericht staat
    gevonden = _parse_getallen(bericht)
    if "data_mb" in gevonden:
        sessie.data_mb = gevonden["data_mb"]
    if "minuten" in gevonden:
        sessie.minuten = gevonden["minuten"]
    if "budget_srd" in gevonden:
        sessie.budget_srd = gevonden["budget_srd"]

    # Vraag ontbrekende waarden één voor één
    vraag = _vraag_ontbrekende(sessie)
    if vraag:
        return vraag

    antwoord = _verwerk_aanbeveling(sessie)

    # Als er geen pakket binnen budget is, zet de sessie klaar voor budgetvergroting
    if "geen pakket binnen uw budget" in antwoord.lower():
        sessie.wacht_op_budget_vergroting = True
        sessie.budget_srd = None  # vraag om nieuw budget

    return antwoord


if __name__ == "__main__":
    # Simpele test van de gespreksflow in de terminal
    s = ChatSessie()
    for tekst in [
        "Hoi",
        "Ik wil 3000 MB, 100 minuten, budget 150",
        "Wat is het weer?",
    ]:
        print(f"> {tekst}")
        print(chat(tekst, s))
        print("-" * 40)