"""
Agent local Pharmacie Angela : relie la version en ligne de l'application (Vercel) au projet Proteus de ce PC.

Le navigateur ne peut pas écrire sur le disque et le serveur en ligne ne voit pas votre ordinateur.
Ce petit serveur, lancé sur votre PC, écoute uniquement sur 127.0.0.1 : quand vous cliquez sur
« Publier dans Proteus » dans Pharmacie Angela, la page lui envoie les 4 fichiers .BIN, il les écrit à côté de
feu_pharmacie.pdsprj puis relance la simulation (outils/proteus.py relancer).

    python outils/agent_proteus.py              (ou double-clic sur outils/agent_proteus.cmd)
    python outils/agent_proteus.py --dossier D:\\mon\\projet --port 8765

Aucune dépendance en dehors de Python 3 (la relance de la simulation utilise pywin32, déjà requis par proteus.py).
"""
import argparse
import base64
import json
import os
import re
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(ICI)
FICHIERS = ("U3_HG.BIN", "U4_HD.BIN", "U5_BG.BIN", "U6_BD.BIN")
VERSION = 1

# Pages autorisées à parler à l'agent : l'application en local et ses déploiements Vercel / Render.
ORIGINES = re.compile(r"^(https?://(localhost|127\.0\.0\.1)(:\d+)?|https://[a-z0-9-]+\.(vercel\.app|onrender\.com))$")


def etat(dossier: str) -> dict:
    projets = [f for f in os.listdir(dossier) if f.endswith(".pdsprj")] if os.path.isdir(dossier) else []
    fichiers = [
        {"nom": f, "taille": os.path.getsize(os.path.join(dossier, f))}
        for f in FICHIERS if os.path.isfile(os.path.join(dossier, f))
    ]
    tailles = {f["taille"] for f in fichiers}
    return {
        "agent": VERSION,
        "dossier": dossier,
        "projet": "feu_pharmacie.pdsprj" if "feu_pharmacie.pdsprj" in projets else (projets[0] if projets else None),
        "fichiers": fichiers,
        "tailleActuelle": tailles.pop() if len(tailles) == 1 else None,
    }


def relancer() -> tuple[bool, str]:
    script = os.path.join(ICI, "proteus.py")
    venv = os.path.join(ICI, "pm_zagorneanuadrian", ".venv", "Scripts", "python.exe")
    python = venv if os.path.isfile(venv) else sys.executable
    try:
        r = subprocess.run([python, script, "relancer"], capture_output=True, text=True, timeout=20,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except Exception as e:  # noqa: BLE001
        return False, f"Fichiers écrits. Relancez la simulation dans Proteus (■ puis ▶). ({e})"
    sortie = r.stdout + r.stderr
    if "relanc" in sortie:
        return True, "Simulation relancée dans Proteus."
    if "pas ouvert" in sortie:
        return False, "Proteus n'est pas ouvert : ouvrez feu_pharmacie.pdsprj et lancez la simulation (▶)."
    return False, "Fichiers écrits. Relancez la simulation dans Proteus (■ puis ▶)."


class Agent(BaseHTTPRequestHandler):
    dossier = os.path.join(RACINE, "proteus")

    def _entetes(self, code: int, longueur: int = 0) -> None:
        self.send_response(code)
        origine = self.headers.get("Origin", "")
        if ORIGINES.match(origine):
            self.send_header("Access-Control-Allow-Origin", origine)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            # Chrome : autorise une page publique (https) à joindre une adresse locale
            self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(longueur))
        self.end_headers()

    def _json(self, code: int, obj: dict) -> None:
        corps = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self._entetes(code, len(corps))
        self.wfile.write(corps)

    def do_OPTIONS(self) -> None:  # noqa: N802
        self._entetes(204)

    def do_GET(self) -> None:  # noqa: N802
        if self.path.rstrip("/") in ("", "/etat"):
            return self._json(200, etat(self.dossier))
        self._json(404, {"erreur": "Inconnu."})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.rstrip("/") != "/publier":
            return self._json(404, {"erreur": "Inconnu."})
        if not ORIGINES.match(self.headers.get("Origin", "")):
            return self._json(403, {"erreur": "Origine non autorisée."})
        try:
            longueur = int(self.headers.get("Content-Length", "0"))
            if longueur > 4 * 1024 * 1024:
                return self._json(413, {"erreur": "Envoi trop volumineux."})
            corps = json.loads(self.rfile.read(longueur))
            bins = {nom: base64.b64decode(corps["fichiers"][nom]) for nom in FICHIERS}
        except Exception:  # noqa: BLE001
            return self._json(400, {"erreur": "Les 4 fichiers .BIN attendus sont absents ou illisibles."})
        e = etat(self.dossier)
        if not e["projet"]:
            return self._json(409, {"erreur": f"Aucun projet Proteus (.pdsprj) dans {self.dossier}."})
        tailles = {len(b) for b in bins.values()}
        if len(tailles) != 1:
            return self._json(400, {"erreur": "Les 4 fichiers n'ont pas la même taille."})
        taille = tailles.pop()
        if e["tailleActuelle"] is not None and e["tailleActuelle"] != taille:
            return self._json(409, {"erreur": f"Les EPROM du schéma attendent {e['tailleActuelle'] // 1024} Ko, "
                                              f"votre montage produit {taille // 1024} Ko. Changez de montage dans « Ma croix »."})
        for nom, contenu in bins.items():
            with open(os.path.join(self.dossier, nom), "wb") as f:
                f.write(contenu)
        relancee, message = relancer()
        print(f"  4 fichiers de {taille // 1024} Ko écrits. {message}")
        self._json(200, {"ok": True, "dossier": self.dossier, "tailleKo": taille // 1024, "relancee": relancee, "message": message})

    def log_message(self, *_args) -> None:  # journal discret
        pass


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--dossier", default=os.path.join(RACINE, "proteus"), help="dossier qui contient le .pdsprj")
    p.add_argument("--port", type=int, default=8765)
    a = p.parse_args()
    Agent.dossier = os.path.abspath(a.dossier)
    e = etat(Agent.dossier)
    print("Agent Pharmacie Angela prêt.")
    print(f"  Projet : {e['projet'] or 'AUCUN .pdsprj trouvé'}  ({Agent.dossier})")
    print(f"  Adresse : http://127.0.0.1:{a.port}  (laisser cette fenêtre ouverte, Ctrl+C pour arrêter)")
    ThreadingHTTPServer(("127.0.0.1", a.port), Agent).serve_forever()


if __name__ == "__main__":
    main()
