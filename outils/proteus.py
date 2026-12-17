"""
Pilotage de Proteus depuis le terminal (utilisé par Claude pour la boucle « je modifie -> vous regardez »).

    outils/proteus.cmd ouvrir      ouvre proteus/feu_pharmacie.pdsprj
    outils/proteus.cmd play        lance la simulation (F12)
    outils/proteus.cmd stop        arrête la simulation (Shift+F12)
    outils/proteus.cmd relancer    stop puis play (les EPROM relisent leurs .BIN)
    outils/proteus.cmd capture [fichier.png]
"""
import os
import sys
import time

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
# Proteus : variable PROTEUS_HOME si elle existe, sinon copie locale, sinon installation standard
for _dossier in (os.path.join(RACINE, "Labcenter Electronics", "Proteus 8 Professional"),
                 r"C:\Program Files (x86)\Labcenter Electronics\Proteus 8 Professional",
                 r"C:\Program Files\Labcenter Electronics\Proteus 8 Professional"):
    if os.path.isdir(_dossier):
        os.environ.setdefault("PROTEUS_HOME", _dossier)
        break
sys.path.insert(0, os.path.join(ICI, "pm_zagorneanuadrian"))
import gui  # noqa: E402

PROJET = os.path.join(RACINE, "proteus", "feu_pharmacie.pdsprj")
# Identifiants des commandes du menu Debug de Proteus 8.4 (lus avec GetMenu) : envoyés par WM_COMMAND,
# ils marchent même si Proteus n'est pas au premier plan (aucune touche n'est envoyée au clavier).
CMD = {"play": 560, "pause": 565, "stop": 566}


def fenetre() -> int:
    for w in gui.list_proteus_windows():
        if "Schematic Capture" in w["title"] or "Proteus 8" in w["title"]:
            return w["hwnd"]
    raise SystemExit("Proteus n'est pas ouvert.")


def commande(nom: str) -> None:
    import win32gui
    win32gui.PostMessage(fenetre(), 0x0111, CMD[nom], 0)   # WM_COMMAND


def main(cmd: str, *args: str) -> None:
    if cmd == "ouvrir":
        r = gui.launch_proteus(args[0] if args else PROJET, timeout_sec=40)
        print("ouvert" if r["ready"] else "pas encore prêt", [w["title"] for w in r["windows"]])
    elif cmd in CMD:
        commande(cmd)
        print(cmd)
    elif cmd == "relancer":
        commande("stop")
        time.sleep(1.5)
        commande("play")
        print("relancé")
    elif cmd == "capture":
        import win32gui
        h = fenetre()
        l, t, r, b = win32gui.GetWindowRect(h)
        img = gui._capture_printwindow(h, r - l, b - t)
        chemin = args[0] if args else os.path.join(RACINE, "outils", "capture.png")
        img.convert("RGB").save(chemin)
        print(chemin)
    elif cmd == "fenetres":
        for w in gui.list_proteus_windows():
            print(w["title"], w["class"])
    else:
        print(__doc__)


if __name__ == "__main__":
    main(*(sys.argv[1:] or ["aide"]))
