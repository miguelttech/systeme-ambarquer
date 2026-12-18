# Genere architecture_o_pharm.drawio (3 pages, police Verdana) :
#   1. Architecture du systeme (icones, sans noms de fichiers)
#   2. Workflow general : une pharmacie veut afficher un motif (couloirs)
#   3. Chaine de calcul des fichiers .BIN
import base64, itertools, os
from xml.sax.saxutils import escape

ICI = os.path.dirname(os.path.abspath(__file__))
VERT, VERT_F, VERT_C = "#0B8A5F", "#087049", "#E8F6EF"
NUIT, LED, AMBRE, GRIS, ROUGE = "#0B1B2B", "#3DF59A", "#F5A524", "#4A5A6A", "#C93A3A"
POLICE = "fontFamily=Verdana;fontStyle=1;"  # tout en gras pour la lisibilite
ids = itertools.count(2)


def image(nom):
    """Icone locale -> URI de donnees au format draw.io (sans ';base64', le ';' separe les styles)."""
    chemin = os.path.join(ICI, "icones", nom)
    if nom.endswith(".svg"):
        return "data:image/svg+xml," + base64.b64encode(open(chemin, "rb").read()).decode()
    return "data:image/png," + base64.b64encode(open(chemin, "rb").read()).decode()


class Page:
    def __init__(s, nom, largeur=1600, hauteur=1000):
        s.nom, s.cells, s.l, s.h = nom, [], largeur, hauteur

    def boite(s, x, y, w, h, texte, style):
        i = f"c{next(ids)}"
        s.cells.append(f'<mxCell id="{i}" value="{escape(texte, {chr(34): "&quot;"})}" style="{style}{POLICE}" vertex="1" parent="1">'
                       f'<mxGeometry x="{x}" y="{y}" width="{w}" height="{h}" as="geometry"/></mxCell>')
        return i

    def icone(s, x, y, w, h, forme, texte="", couleur=None, taille=11):
        """Icone (stencil draw.io ou image) avec legende dessous."""
        st = (f"shape=image;image={forme};imageAspect=1;" if forme.startswith("data:") else
              f"shape={forme};aspect=fixed;html=1;dashed=0;fillColor={couleur or VERT};strokeColor=none;")
        st += f"verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontSize={taille};fontColor={NUIT};whiteSpace=wrap;"
        return s.boite(x, y, w, h, texte, st)

    def fleche(s, a, b, texte="", style="", points=None):
        i = f"c{next(ids)}"
        st = (f"edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeColor={VERT_F};strokeWidth=2;endArrow=block;endFill=1;"
              f"fontSize=11;fontColor={GRIS};labelBackgroundColor=#FFFFFF;{POLICE}" + style)
        pts = ('<Array as="points">' + "".join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in points) + "</Array>") if points else ""
        s.cells.append(f'<mxCell id="{i}" value="{escape(texte, {chr(34): "&quot;"})}" style="{st}" edge="1" parent="1" source="{a}" target="{b}">'
                       f'<mxGeometry relative="1" as="geometry">{pts}</mxGeometry></mxCell>')
        return i

    def xml(s, n):
        return (f'<diagram id="p{n}" name="{escape(s.nom)}"><mxGraphModel dx="1400" dy="900" grid="1" gridSize="10" guides="1" '
                f'page="1" pageScale="1" pageWidth="{s.l}" pageHeight="{s.h}" background="#FFFFFF" math="0" shadow="0"><root>'
                f'<mxCell id="0"/><mxCell id="1" parent="0"/>' + "".join(s.cells) + "</root></mxGraphModel></diagram>")


def st(fond, trait, police=NUIT, gras=False, taille=12, extra=""):
    return (f"rounded=1;whiteSpace=wrap;html=1;fillColor={fond};strokeColor={trait};fontColor={police};"
            f"fontSize={taille};arcSize=10;{'fontStyle=1;' if gras else ''}{extra}")


def zone(p, x, y, w, h, titre, fond="#F7FAF8", trait="#B9D9C9"):
    return p.boite(x, y, w, h, titre, st(fond, trait, VERT_F, True, 14, "verticalAlign=top;align=left;spacingLeft=12;spacingTop=8;arcSize=4;"))


TEXTE = lambda taille=12, couleur=NUIT, extra="": f"text;html=1;whiteSpace=wrap;fontSize={taille};fontColor={couleur};{extra}"

# =====================================================================================  page 1
p = Page("Architecture du système", 1700, 1060)
p.boite(20, 6, 1500, 36, "Architecture du système O-Pharm et du feu de pharmacie (état final, décembre 2026)", TEXTE(22, VERT_F, "fontStyle=1;"))

# --- zone 1 : la pharmacie (poste de l'utilisateur)
z1 = zone(p, 20, 70, 330, 900, "① La pharmacie")
ger = p.icone(60, 130, 56, 56, "mxgraph.office.users.user", "Gérant", VERT)
emp = p.icone(150, 130, 56, 56, "mxgraph.office.users.user", "Employé", "#3FA37A")
adm = p.icone(240, 130, 56, 56, "mxgraph.office.users.administrator", "Administrateur<br>(plateforme)", GRIS)
pc = p.icone(70, 300, 90, 70, "mxgraph.office.devices.laptop", "Ordinateur", NUIT)
tel = p.icone(225, 295, 44, 80, "mxgraph.office.devices.cell_phone_android_proportional", "Smartphone", NUIT)
nav = p.icone(150, 430, 56, 56, image("edge.png"), "")
p.boite(100, 490, 160, 40, "<b>Navigateur web</b><br>(interface O-Pharm)", TEXTE(11, NUIT, "align=center;"))
agent = p.boite(50, 600, 270, 110, "<b>Agent local O-Pharm</b><br>outils/agent_proteus.py<br>écoute sur 127.0.0.1:8765<br>écrit les 4 .BIN, relance la simulation",
                st("#FFF4E0", AMBRE, NUIT, False, 11, "align=center;"))
zipi = p.icone(130, 760, 60, 60, "mxgraph.office.concepts.archive", "", AMBRE)
p.boite(60, 825, 200, 60, "<b>ou archive .zip</b><br>4 .BIN + notice,<br>chargement à la main", TEXTE(11, NUIT, "align=center;"))
for u_ in (ger, emp, adm):
    p.fleche(u_, pc, "", "endArrow=none;strokeWidth=1;strokeColor=#9BB8A8;dashed=1;")
p.fleche(nav, agent, "4 .BIN<br>(HTTP local)", f"strokeColor={AMBRE};exitX=0.5;exitY=1;entryX=0.5;entryY=0;")

# --- zone 2 : la plateforme en ligne
z2 = zone(p, 400, 70, 860, 900, "② Plateforme O-Pharm en ligne (une application Next.js)")
gh = p.icone(440, 125, 56, 56, "mxgraph.office.concepts.web_page", "Dépôt GitHub<br>(code source)", NUIT, 10)
ver = p.boite(560, 115, 300, 90, "<b>Vercel</b> (production)<br>o-pharm.vercel.app<br>fonctions serveur à Francfort (fra1)",
              st("#FFFFFF", NUIT, NUIT, False, 11))
ren = p.boite(900, 115, 330, 90, "<b>Render</b> (seconde instance)<br>o-pharm.onrender.com<br>serveur Node.js permanent (Francfort)",
              st("#FFFFFF", NUIT, NUIT, False, 11))
p.fleche(gh, ren, "", "strokeWidth=1.5;dashed=1;exitX=0.5;exitY=1;entryX=0.5;entryY=1;", [(468, 212), (1065, 212)])
p.fleche(gh, ver, "", "strokeWidth=1.5;dashed=1;exitX=1;exitY=0.5;entryX=0;entryY=0.5;")
p.icone(590, 225, 110, 30, image("next.svg"), "")
p.boite(710, 222, 520, 40, "Next.js 16 · React 19 · TypeScript : interface, règles métier, génération des .BIN et accès aux données dans un même programme.",
        TEXTE(11, GRIS, "verticalAlign=middle;"))

blocs = [
    ("mxgraph.office.security.credentials", "Comptes et rôles", "e-mail + mot de passe (scrypt),<br>gérant · employé · admin"),
    ("mxgraph.office.concepts.marketplace_shopping_bag", "Catalogue", "51 animations, 9 catégories,<br>dont 2 spectacles de 65 s"),
    ("mxgraph.office.concepts.application_web", "Studio", "dessin, texte, formes, effets,<br>jusqu'à 512 images"),
    ("mxgraph.office.concepts.credit_card", "Abonnements", "4 formules, achat à l'unité,<br>paiement simulé avec code"),
    ("mxgraph.office.concepts.calendar", "Programmation", "créneaux horaires, mode garde,<br>séquences d'animations"),
    ("mxgraph.office.servers.server_side_code", "Générateur .BIN", "droits + compatibilité,<br>4 × 64 Ko (27C512) + notice"),
]
cell = {}
for k_, (forme, titre, desc) in enumerate(blocs):
    cx, cy = 430 + (k_ % 3) * 275, 290 + (k_ // 3) * 165
    b = p.boite(cx, cy, 255, 145, "", st("#FFFFFF", VERT, NUIT, False, 11, "arcSize=6;"))
    p.icone(cx + 12, cy + 14, 40, 40, forme, "", VERT)
    p.boite(cx + 60, cy + 10, 185, 50, f"<b>{titre}</b>", TEXTE(12, NUIT, "verticalAlign=middle;"))
    p.boite(cx + 10, cy + 66, 235, 70, desc, TEXTE(11, GRIS, "align=left;verticalAlign=top;"))
    cell[titre] = b
db = p.icone(450, 650, 64, 64, "mxgraph.office.databases.database", "", VERT)
p.boite(530, 640, 330, 90, "<b>Neon · PostgreSQL 17</b> (en ligne)<br>pharmacies, comptes, animations, achats,<br>paiements, générations, créneaux<br><i>SQLite (data/o-pharm.db) en local</i>",
        TEXTE(11, NUIT, "align=left;"))
seed = p.icone(910, 655, 50, 58, "mxgraph.office.concepts.documents", "", GRIS)
p.boite(970, 640, 270, 90, "<b>seed/motifs.json</b><br>catalogue exporté par le moteur<br>Python (animations/), chargé par<br><i>npm run init-db</i>", TEXTE(11, NUIT, "align=left;"))
p.boite(430, 790, 800, 60, "Catalogue gardé 60 s en mémoire par instance (3,7 Mo d'images), vidé à chaque modification par le Studio ou l'administration. "
        "Les deux hébergements partagent la même base Neon.", TEXTE(11, GRIS, "fontStyle=2;"))
p.fleche(nav, ver, "HTTPS", "exitX=1;exitY=0.5;entryX=0;entryY=0.75;", [(380, 458), (380, 182)])
p.boite(430, 860, 800, 90, "<b>Deux façons d'envoyer une animation à la croix</b><br>"
        "1. « Publier dans Proteus » : la page reçoit les 4 .BIN et les remet à l'agent local (ou, si l'application tourne sur le PC du projet, le serveur les écrit lui-même).<br>"
        "2. « Télécharger le zip » : l'utilisateur charge les fichiers dans les EPROM.",
        st("#FFFFFF", "#D5E3DB", NUIT, False, 11, "align=left;spacingLeft=10;"))
p.fleche(cell["Générateur .BIN"], zipi, "zip", f"strokeColor={AMBRE};exitX=1;exitY=0.5;entryX=1;entryY=0.5;", [(1248, 527), (1248, 772), (370, 772), (370, 790)])

# --- zone 3 : simulation
z3 = zone(p, 1310, 70, 370, 900, "", "#0F2132", "#24405A")
p.boite(1310, 70, 370, 40, "③ Poste de simulation (PC de la pharmacie)", TEXTE(14, "#FFFFFF", "fontStyle=1;spacingLeft=12;"))
pro = p.icone(1460, 120, 64, 64, image("proteus.png"), "")
p.boite(1330, 190, 330, 40, "<b>Proteus 8.4</b> · proteus/feu_pharmacie.pdsprj", TEXTE(12, "#FFFFFF", "align=center;"))
puces = [("Horloge DCLOCK 1 kHz", image("horloge_signal.png")),
         ("Compteurs U1 + U7 (74HC4040)<br>adresse 16 bits", image("puce_4040.png")),
         ("Décodeur U2 (74HC138)<br>ligne active", image("puce_138.png")),
         ("4 EPROM 27C512 (U3–U6)<br>64 Ko chacune", image("puce_27c512.png"))]
prec = pro
for k_, (t, forme) in enumerate(puces):
    y = 250 + k_ * 110
    ic = p.icone(1335, y - 8, 76, 62, forme, "")
    p.boite(1420, y - 4, 250, 56, t, TEXTE(12, "#FFFFFF", "verticalAlign=middle;"))
    if k_: p.fleche(prec, ic, "", f"strokeColor={LED};strokeWidth=1.5;exitX=0.5;exitY=1;entryX=0.5;entryY=0;")
    prec = ic
ecran = p.icone(1420, 720, 140, 140, image("matrice8x8.png"), "<font color='#3DF59A'><b>Écran LED 16×16</b><br>4 × MATRIX-8X8-GREEN</font>")
p.fleche(prec, ecran, "", f"strokeColor={LED};strokeWidth=1.5;")
p.fleche(agent, pro, "écrit U3…U6.BIN dans le dossier du projet, puis relance la simulation (■ ▶)", f"strokeColor={AMBRE};exitX=1;exitY=0.3;entryX=0;entryY=0.5;", [(338, 633), (338, 60), (1290, 60), (1290, 152)])

p.boite(20, 985, 1660, 50,
        "Un serveur en ligne ne peut pas écrire sur le disque d'une pharmacie : c'est l'agent local, lancé par l'utilisateur sur son PC, qui reçoit les fichiers. "
        "Paiements simulés, aucune donnée bancaire réelle.", TEXTE(12, GRIS, "align=center;"))

# =====================================================================================  page 2
q = Page("Workflow : obtenir un motif", 1180, 1740)
q.boite(20, 10, 1140, 40, "Workflow général : une pharmacie veut afficher un motif sur sa croix", TEXTE(20, VERT_F, "fontStyle=1;"))
COUL = [("Pharmacie (gérant ou employé)", "mxgraph.office.users.user", 20, 440, "#F2FAF6"),
        ("Application O-Pharm", "mxgraph.office.servers.application_server_green", 460, 340, "#EEF4F8"),
        ("Proteus (simulation)", None, 800, 360, "#0F2132")]
for nom, ic, x, w, fond in COUL:
    sombre = fond == "#0F2132"
    q.boite(x, 60, w, 1660, "", st(fond, "#C9D3CC" if not sombre else "#24405A", NUIT, False, 12, "arcSize=2;"))
    q.boite(x, 60, w, 60, "", st(VERT_F if not sombre else "#24405A", "none", "#FFFFFF", True, 14, "arcSize=2;"))
    q.icone(x + 14, 70, 40, 40, image("proteus.png") if ic is None else ic, "", "#FFFFFF")
    q.boite(x + 62, 60, w - 70, 60, nom, TEXTE(14, "#FFFFFF", "fontStyle=1;verticalAlign=middle;"))

ETAPE = lambda fond="#FFFFFF", trait=VERT, police=NUIT: st(fond, trait, police, False, 12)
DEC = f"rhombus;whiteSpace=wrap;html=1;fillColor=#FFF4E0;strokeColor={AMBRE};fontColor={NUIT};fontSize=11;"
DEB = f"ellipse;whiteSpace=wrap;html=1;fillColor={VERT};strokeColor={VERT_F};fontColor=#FFFFFF;fontSize=12;fontStyle=1;"
FIN = f"ellipse;whiteSpace=wrap;html=1;fillColor={NUIT};strokeColor={LED};strokeWidth=2;fontColor={LED};fontSize=12;fontStyle=1;"
OUI, NON = "Oui", "Non"

d0 = q.boite(130, 140, 220, 60, "Je veux afficher<br>un motif", DEB)
d1 = q.boite(120, 240, 240, 60, "Se connecter<br>(e-mail + mot de passe)", ETAPE())
d2 = q.boite(150, 330, 180, 110, "Le motif<br>existe déjà ?", DEC)
d3a = q.boite(40, 480, 180, 80, "Le choisir dans le <b>Catalogue</b><br>(recherche, catégories)", ETAPE())
d3b = q.boite(250, 480, 190, 80, "Le dessiner dans le <b>Studio</b><br>(LED par LED ou<br>message défilant)", ETAPE())
d3c = q.boite(250, 590, 190, 50, "Enregistrer dans<br>« Mes créations »", ETAPE())
d4 = q.boite(120, 680, 240, 70, "Prévisualiser sur la croix virtuelle<br>(nuit / jour, avant / après)", ETAPE())
d5 = q.boite(120, 790, 240, 50, "Cliquer « <b>Appliquer à ma croix</b> »", ETAPE(VERT_C))

a1 = q.boite(530, 770, 200, 110, "Inclus dans la formule<br>ou déjà acheté ?", DEC)
p1 = q.boite(60, 880, 300, 90, "<b>Débloquer</b> : changer de formule ou acheter à l'unité<br>(MTN MoMo, Orange Money, carte : simulé)<br><i>employé : demander au gérant</i>", ETAPE("#FFF4E0", AMBRE))
a2 = q.boite(530, 1000, 200, 110, "Compatible avec<br>le montage ?<br><font style='font-size:10px'>27C512 : ≤ 65,5 s<br>(2 048 images à 31 img/s)</font>", DEC)
p2 = q.boite(60, 1020, 300, 70, "Choisir le montage 27C512 dans « Ma croix »<br>ou raccourcir l'animation,<br>puis réessayer", ETAPE("#FFF4E0", AMBRE))
a3 = q.boite(520, 1150, 220, 70, "Générer les <b>4 fichiers .BIN</b><br>+ notice de chargement", ETAPE())
a4 = q.boite(520, 1250, 220, 60, "<b>Publier dans Proteus</b> (agent local)<br>ou envoyer le .zip — historisé", ETAPE())
p3 = q.boite(120, 1250, 240, 60, "Zip : décompresser à côté<br>du .pdsprj", ETAPE())

r1 = q.boite(860, 1250, 240, 60, "<font color='#FFFFFF'>Projet Proteus ouvert<br>(feu_pharmacie.pdsprj)</font>", ETAPE("#12263A", LED))
r2 = q.boite(840, 1350, 280, 100, "<font color='#FFFFFF'>Les 4 .BIN remplacent ceux du projet<br>(agent) ou sont choisis dans<br>« Image File » de chaque EPROM :<br>U3 → HG · U4 → HD · U5 → BG · U6 → BD</font>", ETAPE("#12263A", LED))
r3 = q.boite(860, 1490, 240, 50, "<font color='#FFFFFF'>Simulation relancée ■ ▶</font>", ETAPE("#12263A", LED))
r4 = q.boite(870, 1580, 220, 80, "La croix affiche<br>le motif", FIN)
p4 = q.boite(120, 1590, 240, 60, "Zip : confirmer « chargé »<br>dans O-Pharm", ETAPE(VERT_C))
a5 = q.boite(520, 1590, 220, 60, "Suivi mis à jour<br>(historique de la croix)", ETAPE())

for a, b, t, s_ in [(d0, d1, "", ""), (d1, d2, "", ""),
                    (d2, d3a, OUI, "exitX=0;exitY=0.5;entryX=0.5;entryY=0;"), (d2, d3b, NON, "exitX=1;exitY=0.5;entryX=0.5;entryY=0;"),
                    (d3b, d3c, "", ""), (d3a, d4, "", "exitX=0.5;exitY=1;entryX=0.25;entryY=0;"), (d3c, d4, "", "exitX=0.5;exitY=1;entryX=0.75;entryY=0;"),
                    (d4, d5, "", ""), (d5, a1, "", "exitX=1;exitY=0.5;entryX=0;entryY=0.5;"),
                    (a1, p1, NON, "exitX=0.5;exitY=1;entryX=1;entryY=0.5;"), (a1, a2, OUI, "exitX=1;exitY=0.5;entryX=1;entryY=0.5;"),
                    (a2, p2, NON, "exitX=0;exitY=0.5;entryX=1;entryY=0.5;"), (a2, a3, OUI, ""), (a3, a4, "", ""),
                    (a4, p3, "", "exitX=0;exitY=0.5;entryX=1;entryY=0.5;"),
                    (r1, r2, "", ""), (r2, r3, "", ""), (r3, r4, "", ""),
                    (p4, a5, "", "exitX=1;exitY=0.5;entryX=0;entryY=0.5;")]:
    q.fleche(a, b, t, s_)
q.fleche(p1, a1, "puis réessayer", "dashed=1;exitX=0.5;exitY=0;entryX=0;entryY=0.75;", [(210, 855), (500, 855)])
q.fleche(p3, r1, "", "exitX=0.5;exitY=1;entryX=0;entryY=0.5;", [(240, 1340), (790, 1340), (790, 1280)])
q.fleche(r4, p4, "", f"strokeColor={LED};dashed=1;exitX=0.5;exitY=1;entryX=0.5;entryY=1;", [(980, 1700), (240, 1700)])

# =====================================================================================  page 3
r = Page("Chaîne des fichiers .BIN", 1400, 720)
r.boite(20, 10, 1300, 40, "De l'animation aux 4 fichiers .BIN, puis à l'écran", TEXTE(20, VERT_F, "fontStyle=1;"))
r.boite(20, 60, 1300, 30, "Calcul d'une adresse EPROM et d'un octet (câblage du groupe)", TEXTE(15, VERT_F, "fontStyle=1;"))
MOD = st("#FFFFFF", VERT, NUIT, False, 12)
tr = r.icone(70, 110, 170, 170, image("ecran_led.png"), "<b>Trame t</b> : 16×16 LED<br>en 4 quarts 8×8")
qa = r.boite(320, 110, 300, 190, "<b>Quart → EPROM</b><br>haut-gauche → U3_HG.BIN<br>haut-droite → U4_HD.BIN<br>bas-gauche → U5_BG.BIN<br>bas-droite → U6_BD.BIN<br><font style='font-size:10px'>haut : lignes retournées (matrices en miroir)<br>U3 et U6 : colonnes inversées</font>", MOD)
ad = r.boite(680, 110, 310, 190, "<b>Adresse (16 bits)</b><br>= 8 × balayage + ligne<br>ligne = adresse & 7<br>image = adresse >> 5<br><font style='font-size:10px'>4 balayages (32 ms) par image,<br>2 048 images, boucle de 65,5 s</font>", MOD)
oc = r.boite(1050, 110, 270, 190, "<b>Octet</b><br>bit j = colonne j du quart<br>1 = LED allumée<br><br>65 536 octets par fichier<br>(27C512 = 64 Ko)", MOD)
r.fleche(tr, qa); r.fleche(qa, ad); r.fleche(ad, oc)
r.boite(20, 360, 1300, 30, "Lecture par le matériel (Proteus)", TEXTE(15, VERT_F, "fontStyle=1;"))
hw = [(image("horloge_signal.png"), "DCLOCK 1 kHz", "une impulsion par ms"),
      (image("puce_4040.png"), "U1 + U7 (74HC4040)", "adresse 16 bits A0–A15"),
      (image("puce_138.png"), "74HC138", "Q0–Q2 → ligne active"),
      (image("puce_27c512.png"), "4 × 27C512", "adresse → octet D0–D7"),
      (image("matrice8x8.png"), "4 × matrices 8×8", "écran unique 16 × 16")]
prec = None
for k, (forme, t, d) in enumerate(hw):
    x = 40 + k * 265
    b = r.boite(x, 410, 220, 150, "", st(NUIT, VERT, "#FFFFFF", False, 12))
    r.icone(x + 55, 418, 110, 64, forme, "")
    r.boite(x + 5, 485, 210, 70, f"<b>{t}</b><br>{d}", TEXTE(12, "#FFFFFF", "align=center;"))
    if prec: r.fleche(prec, b)
    prec = b
r.boite(20, 590, 1300, 40, "Second compteur U7 : son horloge est Q11 de U1 (il avance d'un pas à chaque tour de U1) ; ses sorties Q0–Q3 donnent A12–A15 ; même remise à zéro (RST) que U1.",
        TEXTE(12, GRIS))


# =====================================================================================  page 4
u = Page("Cas d'utilisation", 1420, 1240)
u.boite(20, 10, 1300, 40, "Diagramme de cas d'utilisation de l'application O-Pharm", TEXTE(20, VERT_F, "fontStyle=1;"))
u.boite(300, 60, 970, 1150, "Application O-Pharm", st("#FBFDFC", VERT_F, VERT_F, True, 16, "verticalAlign=top;arcSize=2;strokeWidth=2;spacingTop=6;"))
ACT = f"shape=umlActor;verticalLabelPosition=bottom;verticalAlign=top;html=1;outlineConnect=0;fillColor={VERT_C};strokeColor={VERT_F};strokeWidth=2;fontSize=14;fontColor={NUIT};"
UC = f"ellipse;whiteSpace=wrap;html=1;fillColor={VERT_C};strokeColor={VERT_F};strokeWidth=1.5;fontSize=12;fontColor={NUIT};"
UC2 = f"ellipse;whiteSpace=wrap;html=1;fillColor=#FFFFFF;strokeColor={VERT};strokeWidth=1.5;dashed=0;fontSize=12;fontColor={NUIT};"
ASSO = f"endArrow=none;html=1;strokeColor={GRIS};strokeWidth=1.5;edgeStyle=none;"
DEP = f"endArrow=open;endSize=12;html=1;dashed=1;strokeColor={VERT_F};strokeWidth=1.5;edgeStyle=none;fontSize=11;fontColor={VERT_F};labelBackgroundColor=#FBFDFC;"
GEN = f"endArrow=block;endFill=0;endSize=16;html=1;strokeColor={NUIT};strokeWidth=2;edgeStyle=none;"

def uc(x, y, t, style=UC, w=270, h=66):
    return u.boite(x, y, w, h, t, style)
def lien(a, b, style, texte="", points=None):
    i = f"c{next(ids)}"
    pts = ('<Array as="points">' + "".join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in points) + "</Array>") if points else ""
    u.cells.append(f'<mxCell id="{i}" value="{escape(texte)}" style="{style}{POLICE}" edge="1" parent="1" source="{a}" target="{b}"><mxGeometry relative="1" as="geometry">{pts}</mxGeometry></mxCell>')

X1, X2, X3 = 330, 640, 960
c_auth = uc(X1, 100, "S'authentifier")
c_cat  = uc(X1, 190, "Consulter le catalogue")
c_prev = uc(X1, 280, "Prévisualiser une animation")
c_fav  = uc(X1, 370, "Gérer ses favoris")
c_stu  = uc(X1, 460, "Créer ou modifier une animation (Studio)")
c_app  = uc(X1, 550, "Appliquer à ma croix")
c_conf = uc(X1, 640, "Confirmer le chargement<br>dans Proteus")
c_prog = uc(X1, 730, "Programmer, activer le mode garde")
c_deb  = uc(X1, 850, "Débloquer une animation")
c_mont = uc(X1, 940, "Choisir le montage<br>(27C64 ou 27C512)")
c_equ  = uc(X1, 1030, "Gérer la pharmacie et l'équipe")
c_ins  = uc(X1, 1120, "S'inscrire (créer sa pharmacie)")

c_msg  = uc(X2, 460, "Générer un message défilant", UC2, 300)
c_ver  = uc(X2, 530, "Vérifier droits et compatibilité", UC2, 300)
c_bin  = uc(X2, 620, "Générer les 4 .BIN : publier<br>dans Proteus ou télécharger", UC2, 300, 70)
c_pay  = uc(X2, 845, "Payer : MoMo, Orange Money,<br>carte (simulé)", UC2, 300, 76)

c_gcat = uc(X3, 300, "Gérer le catalogue d'animations")
c_gfor = uc(X3, 400, "Gérer les formules et les prix")
c_suiv = uc(X3, 500, "Suivre l'activité des pharmacies")

emp = u.boite(110, 380, 50, 90, "Employé", ACT)
ger = u.boite(110, 930, 50, 90, "Gérant", ACT)
adm = u.boite(1320, 380, 50, 90, "Administrateur", ACT)

for c in (c_auth, c_cat, c_prev, c_fav, c_stu, c_app, c_conf, c_prog):
    lien(emp, c, ASSO)
for c in (c_deb, c_mont, c_equ, c_ins):
    lien(ger, c, ASSO)
for c in (c_gcat, c_gfor, c_suiv):
    lien(adm, c, ASSO)
lien(ger, emp, GEN, "", [(60, 975), (60, 425)])
lien(c_msg, c_stu, DEP, "«extend»")
lien(c_app, c_ver, DEP, "«include»")
lien(c_app, c_bin, DEP, "«include»")
lien(c_deb, c_app, DEP, "«extend»", [(320, 883), (320, 583)])
lien(c_deb, c_pay, DEP, "«include»")
u.boite(640, 1010, 560, 110,
        "<b>Notes</b><br>• Le gérant hérite de tous les cas de l'employé (flèche de généralisation).<br>"
        "• Tous les cas, sauf « S'inscrire », exigent d'être authentifié.<br>"
        "• La publication directe passe par l'agent local installé sur le PC de la pharmacie.",
        st("#FFFFFF", "#C9D3CC", NUIT, False, 12, "align=left;verticalAlign=top;spacingLeft=10;spacingTop=6;"))

# =====================================================================================  page 5
k = Page("Diagramme de classes", 1680, 1000)
k.boite(20, 0, 1300, 36, "Diagramme de classes de l'application O-Pharm", TEXTE(20, VERT_F, "fontStyle=1;"))
CL = (f"rounded=0;whiteSpace=wrap;html=1;align=left;verticalAlign=top;spacing=0;overflow=fill;"
      f"fillColor=#FFFFFF;strokeColor={VERT_F};strokeWidth=1.5;fontSize=11;fontColor={NUIT};")
def classe(x, y, w, nom, attrs, ops=(), stereo="", fond=VERT_F):
    h = 30 + 15 * len(attrs) + (10 + 15 * len(ops) if ops else 0) + (14 if stereo else 0) + 10
    titre = (f"<div style='background:{fond};color:#fff;text-align:center;padding:4px 0'>"
             + (f"<span style='font-size:10px;font-weight:normal'>{stereo}</span><br>" if stereo else "")
             + f"<b>{nom}</b></div>")
    corps = "<div style='padding:4px 8px;font-weight:normal'>" + "<br>".join(attrs) + "</div>"
    if ops:
        corps += "<hr style='margin:0;border:none;border-top:1px solid #087049'><div style='padding:4px 8px;font-weight:normal'>" + "<br>".join(ops) + "</div>"
    return k.boite(x, y, w, h, titre + corps, CL)
LIEN = f"html=1;rounded=0;edgeStyle=orthogonalEdgeStyle;strokeColor={NUIT};strokeWidth=1.3;fontSize=11;fontColor={NUIT};labelBackgroundColor=#FFFFFF;jumpStyle=arc;jumpSize=8;endArrow=none;"
def rel(a, b, texte="", st="", pts=None, ma="", mb=""):
    i = f"c{next(ids)}"
    p_ = ('<Array as="points">' + "".join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in pts) + "</Array>") if pts else ""
    k.cells.append(f'<mxCell id="{i}" value="{escape(texte)}" style="{LIEN}{st}{POLICE}" edge="1" parent="1" source="{a}" target="{b}">'
                   f'<mxGeometry relative="1" as="geometry">{p_}</mxGeometry></mxCell>')
    for val, pos in ((ma, -0.85), (mb, 0.85)):
        if val:
            j = f"c{next(ids)}"
            k.cells.append(f'<mxCell id="{j}" value="{escape(val)}" style="edgeLabel;html=1;fontSize=11;fontColor={VERT_F};labelBackgroundColor=#FFFFFF;{POLICE}" vertex="1" connectable="0" parent="{i}">'
                           f'<mxGeometry x="{pos}" y="-10" relative="1" as="geometry"><mxPoint as="offset"/></mxGeometry></mxCell>')
GEN_ = "endArrow=block;endFill=0;endSize=14;"
COMPO = "startArrow=diamondThin;startFill=1;startSize=16;"
DEPEND = "dashed=1;endArrow=open;endSize=10;"

ses = classe(40, 60, 250, "Session", ["- jeton : texte (aléatoire)", "- expireLe : date"])
uti = classe(40, 230, 300, "Utilisateur", ["- id : entier", "- email : texte", "- motDePasse : texte (haché scrypt)", "- nom : texte"],
             ["+ seConnecter()", "+ changerMotDePasse()", "+ consulterCatalogue()", "+ appliquerACroix(a : Animation)"], "«abstraite»")
ger = classe(10, 560, 205, "Gérant", [], ["+ acheter()", "+ gererEquipe()", "+ choisirMontage()"])
emp = classe(232, 560, 190, "Employé", [], ["+ activerGarde()", "+ programmer()"])
adm = classe(440, 560, 220, "Administrateur", [], ["+ gererCatalogue()", "+ fixerPrix()", "+ suivrePharmacies()"])
pha = classe(520, 60, 330, "Pharmacie", ["- id : entier", "- nom, ville, téléphone : texte", "- montage : Montage", "- formule : Formule",
             "- abonnementExpire : date", "- garde : booléen"], ["+ souscrire(f : Formule, période)", "+ aLeDroit(a : Animation) : booléen"])
pai = classe(930, 60, 310, "Paiement", ["- objet : abonnement | animation", "- montant : entier (FCFA)", "- moyen : MoMo | Orange | carte",
             "- code : texte", "- statut : en attente | confirmé | annulé"], ["+ confirmer(code) : booléen"])
ach = classe(930, 330, 260, "Achat", ["- montant : entier", "- moyen : texte", "- date : date"])
ani = classe(930, 500, 320, "Animation", ["- id, slug, titre : texte", "- catégorie : texte", "- formule : Formule", "- prix : entier",
             "- trames : Trame[1..2048] (16×16)", "- duréeImage : 32 ou 256 ms"], ["+ nbImages() : entier", "+ durée() : secondes"])
cre = classe(1340, 560, 240, "Création", ["- auteur : Pharmacie"], ["+ modifierDansStudio()"])
gen = classe(470, 720, 300, "Génération", ["- montage : Montage", "- nbTrames : entier", "- statut : téléchargée | chargée", "- via : zip | proteus", "- date : date"],
             ["+ confirmerChargement()"])
crn = classe(930, 800, 260, "Créneau", ["- jours : 1..7", "- début, fin : heure"])
gbi = classe(1300, 760, 330, "GénérateurBIN", ["- câblage : groupe"], ["+ valider(trames, montage) : erreurs", "+ générer(trames, montage) : 4 × .BIN",
             "+ notice(titre, montage) : texte"], "«service»", "#0B1B2B")
fo = classe(10, 760, 205, "Formule", ["Gratuite", "Essentiel", "Premium", "Professionnel"], (), "«énumération»", GRIS)
mo = classe(232, 760, 190, "Montage", ["1 compteur, 27C64", "2 compteurs, 27C64", "2 compteurs, 27C512"], (), "«énumération»", GRIS)

rel(uti, ses, "", "", None, "1", "0..*")
for c in (ger, emp, adm):
    rel(c, uti, "", GEN_ + "exitX=0.5;exitY=0;entryX=0.5;entryY=1;")
rel(pha, uti, "emploie", COMPO + "exitX=0;exitY=0.85;entryX=1;entryY=0.2;", None, "1", "1..*")
rel(pha, pai, "effectue", "exitX=1;exitY=0.35;entryX=0;entryY=0.4;", None, "1", "0..*")
rel(pha, ach, "possède", "exitX=1;exitY=0.85;entryX=0;entryY=0.5;", None, "1", "0..*")
rel(ach, ani, "porte sur", "exitX=0.5;exitY=1;entryX=0.4;entryY=0;", None, "0..*", "1")
rel(pai, ani, "concerne", "exitX=1;exitY=0.5;entryX=1;entryY=0.15;", [(1280, 140), (1280, 530)], "0..*", "0..1")
rel(cre, ani, "", GEN_ + "exitX=0;exitY=0.5;entryX=1;entryY=0.6;")
rel(pha, cre, "crée", COMPO + "exitX=0.5;exitY=0;entryX=0.5;entryY=0;", [(685, 40), (1460, 40)], "1", "0..*")
rel(uti, ani, "favoris", "exitX=1;exitY=0.85;entryX=0;entryY=0.35;", [(880, 395), (880, 560)], "0..*", "0..*")
rel(pha, gen, "historique", COMPO + "exitX=0.3;exitY=1;entryX=0.5;entryY=0;", [(619, 700), (620, 700)], "1", "0..*")
rel(gen, ani, "fichiers de", "exitX=1;exitY=0.3;entryX=0;entryY=0.85;", [(880, 757), (880, 632)], "0..*", "1")
rel(crn, ani, "affiche", "exitX=0.5;exitY=0;entryX=0.5;entryY=1;", None, "0..*", "1")
rel(pha, crn, "planifie", COMPO + "exitX=0.85;exitY=1;entryX=0;entryY=0.6;", [(800, 854)], "1", "0..*")
rel(gen, gbi, "produite par", DEPEND + "exitX=0.5;exitY=1;entryX=0.5;entryY=1;", [(620, 960), (1465, 960)])

p.cells = [c for c in p.cells if c]
xml = '<mxfile host="Electron" type="device">' + p.xml(1) + q.xml(2) + r.xml(3) + u.xml(4) + k.xml(5) + "</mxfile>"
sortie = os.path.join(ICI, "architecture_o_pharm.drawio")
open(sortie, "w", encoding="utf-8").write(xml)
print("ecrit", sortie, len(xml), "octets")
