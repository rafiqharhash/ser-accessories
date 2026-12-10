"""Regenerate the sample product and home page illustrations.

Run from the project root: python3 scripts/generate-illustrations.py public
"""
import os
import sys

OUT = sys.argv[1]
os.makedirs(os.path.join(OUT, "products"), exist_ok=True)
os.makedirs(os.path.join(OUT, "images"), exist_ok=True)

LEATHER = {
    "tan": ("#a86e3c", "#8c5a30", "#c08552"),
    "cognac": ("#7b3f1e", "#643318", "#94522c"),
    "espresso": ("#3a261a", "#2c1d14", "#4d3424"),
    "black": ("#1c1a18", "#121110", "#2e2b28"),
    "burgundy": ("#5e1f24", "#4a181c", "#74292f"),
}
BG = "#efe7d8"
THREAD = "#d9c59a"
GOLD = "#b8955a"
GOLD_DARK = "#8c6d3a"


def svg(body, title):
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" role="img" aria-label="{title}">
<title>{title}</title>
<rect width="800" height="1000" fill="{BG}"/>
<ellipse cx="400" cy="842" rx="270" ry="26" fill="#2b1d14" opacity="0.10"/>
{body}
</svg>
"""


def stitch(d, w=3):
    return f'<path d="{d}" fill="none" stroke="{THREAD}" stroke-width="{w}" stroke-dasharray="12 9" stroke-linecap="round"/>'


def tote(c):
    base, dark, light = LEATHER[c]
    return f"""
<path d="M250 330 C250 200 330 170 360 170 C390 170 400 200 400 330" fill="none" stroke="{dark}" stroke-width="22" stroke-linecap="round"/>
<path d="M400 330 C400 200 410 170 440 170 C470 170 550 200 550 330" fill="none" stroke="{base}" stroke-width="22" stroke-linecap="round"/>
<path d="M190 330 H610 L650 830 H150 Z" fill="{base}"/>
<path d="M190 330 H260 L230 830 H150 Z" fill="{dark}" opacity="0.55"/>
<path d="M190 330 H610 V372 H186 Z" fill="{light}" opacity="0.35"/>
{stitch("M205 352 H595")}
{stitch("M182 400 L160 810")}
{stitch("M618 400 L640 810")}
<rect x="236" y="318" width="36" height="58" rx="6" fill="{dark}"/><rect x="528" y="318" width="36" height="58" rx="6" fill="{dark}"/>
<circle cx="254" cy="356" r="7" fill="{GOLD}"/><circle cx="546" cy="356" r="7" fill="{GOLD}"/>
"""


def satchel(c):
    base, dark, light = LEATHER[c]
    return f"""
<path d="M320 330 C320 250 480 250 480 330" fill="none" stroke="{dark}" stroke-width="26" stroke-linecap="round"/>
<rect x="170" y="320" width="460" height="510" rx="40" fill="{base}"/>
<rect x="170" y="320" width="460" height="510" rx="40" fill="{dark}" opacity="0.25"/>
<path d="M170 360 Q170 320 210 320 H590 Q630 320 630 360 V600 Q630 650 580 650 H220 Q170 650 170 600 Z" fill="{base}"/>
<path d="M170 360 Q170 320 210 320 H590 Q630 320 630 360 V392 H170 Z" fill="{light}" opacity="0.3"/>
{stitch("M196 360 V596 Q196 624 224 624 H576 Q604 624 604 596 V360")}
<rect x="380" y="560" width="40" height="190" rx="10" fill="{dark}"/>
<rect x="364" y="600" width="72" height="56" rx="8" fill="none" stroke="{GOLD}" stroke-width="10"/>
<line x1="400" y1="604" x2="400" y2="652" stroke="{GOLD}" stroke-width="8"/>
"""


def weekender(c):
    base, dark, light = LEATHER[c]
    return f"""
<path d="M290 420 C290 300 360 280 400 280 C440 280 510 300 510 420" fill="none" stroke="{dark}" stroke-width="24" stroke-linecap="round"/>
<path d="M110 470 Q110 410 170 410 H630 Q690 410 690 470 V770 Q690 830 630 830 H170 Q110 830 110 770 Z" fill="{base}"/>
<path d="M110 470 Q110 410 170 410 H230 V830 H170 Q110 830 110 770 Z" fill="{dark}" opacity="0.45"/>
<path d="M570 410 H630 Q690 410 690 470 V770 Q690 830 630 830 H570 Z" fill="{dark}" opacity="0.45"/>
<line x1="170" y1="440" x2="630" y2="440" stroke="{GOLD}" stroke-width="8" stroke-dasharray="6 4"/>
<rect x="590" y="432" width="26" height="40" rx="5" fill="{GOLD}"/>
{stitch("M232 470 V800")}{stitch("M568 470 V800")}{stitch("M150 790 H650")}
"""


def crossbody(c):
    base, dark, light = LEATHER[c]
    return f"""
<path d="M240 470 L330 80" stroke="{dark}" stroke-width="20" stroke-linecap="round"/>
<path d="M560 470 L470 80" stroke="{dark}" stroke-width="20" stroke-linecap="round"/>
<rect x="210" y="450" width="380" height="380" rx="44" fill="{base}"/>
<path d="M210 494 Q210 450 254 450 H546 Q590 450 590 494 V610 Q590 660 540 660 H260 Q210 660 210 610 Z" fill="{light}" opacity="0.4"/>
{stitch("M234 494 V606 Q234 636 264 636 H536 Q566 636 566 606 V494")}
<circle cx="400" cy="640" r="16" fill="{GOLD}"/>
<rect x="222" y="440" width="34" height="28" rx="6" fill="{GOLD}"/><rect x="544" y="440" width="34" height="28" rx="6" fill="{GOLD}"/>
"""


def card_holder(c, initials="SA"):
    base, dark, light = LEATHER[c]
    return f"""
<g transform="rotate(-8 400 560)">
<rect x="170" y="400" width="460" height="310" rx="34" fill="{dark}"/>
<rect x="170" y="390" width="460" height="310" rx="34" fill="{base}"/>
<rect x="196" y="470" width="408" height="6" rx="3" fill="{dark}"/>
{stitch("M210 420 H590 Q600 420 600 430 V670 Q600 680 590 680 H210 Q200 680 200 670 V430 Q200 420 210 420 Z", 4)}
<text x="560" y="650" text-anchor="end" font-family="Georgia, serif" font-size="56" font-weight="600" letter-spacing="10" fill="{GOLD}">{initials}</text>
</g>
"""


def billfold(c):
    base, dark, light = LEATHER[c]
    return f"""
<g transform="rotate(6 400 560)">
<rect x="160" y="400" width="480" height="330" rx="22" fill="{dark}"/>
<rect x="160" y="392" width="480" height="322" rx="22" fill="{base}"/>
<rect x="160" y="392" width="40" height="322" rx="20" fill="{dark}" opacity="0.5"/>
{stitch("M222 418 H612 V688 H222")}
<rect x="250" y="450" width="330" height="10" rx="5" fill="{light}" opacity="0.5"/>
</g>
"""


def zip_wallet(c):
    base, dark, light = LEATHER[c]
    return f"""
<rect x="150" y="380" width="500" height="340" rx="56" fill="{base}"/>
<path d="M190 440 Q190 410 220 410 H580 Q610 410 610 440 V680 Q610 690 600 690" fill="none" stroke="{GOLD}" stroke-width="10" stroke-dasharray="6 5"/>
<rect x="584" y="690" width="40" height="70" rx="12" fill="{dark}"/><circle cx="604" cy="700" r="9" fill="{GOLD}"/>
{stitch("M176 430 V670")}
<rect x="150" y="380" width="500" height="60" rx="30" fill="{light}" opacity="0.25"/>
"""


def passport(c):
    base, dark, light = LEATHER[c]
    return f"""
<g transform="rotate(-5 400 560)">
<rect x="250" y="300" width="300" height="440" rx="20" fill="{dark}"/>
<rect x="244" y="292" width="300" height="440" rx="20" fill="{base}"/>
{stitch("M268 316 H520 V708 H268 Z")}
<circle cx="394" cy="470" r="58" fill="none" stroke="{GOLD}" stroke-width="5"/>
<path d="M336 470 H452 M394 412 C366 440 366 500 394 528 C422 500 422 440 394 412" fill="none" stroke="{GOLD}" stroke-width="4"/>
<rect x="334" y="580" width="120" height="8" rx="4" fill="{GOLD}"/>
</g>
"""


def key_fob(c):
    base, dark, light = LEATHER[c]
    return f"""
<circle cx="400" cy="300" r="70" fill="none" stroke="{GOLD}" stroke-width="16"/>
<path d="M340 360 Q400 330 460 360 L470 760 Q470 800 430 800 H370 Q330 800 330 760 Z" fill="{base}"/>
<path d="M340 360 Q400 330 460 360 L462 420 H338 Z" fill="{dark}"/>
{stitch("M356 440 L352 770 M444 440 L448 770")}
<text x="400" y="640" text-anchor="middle" font-family="Georgia, serif" font-size="44" font-weight="600" letter-spacing="6" fill="{GOLD}">SA</text>
"""


def belt(c):
    base, dark, light = LEATHER[c]
    holes = "".join(f'<circle cx="{560 - i*40}" cy="0" r="7" fill="{dark}"/>' for i in range(5))
    return f"""
<g transform="translate(400 560) rotate(-24)">
<rect x="-380" y="-36" width="760" height="72" rx="10" fill="{base}"/>
{stitch("M-370 -24 H370 M-370 24 H370", 3)}
<g transform="translate(-520 0)">{holes}</g>
<rect x="-300" y="-58" width="70" height="116" rx="14" fill="none" stroke="{GOLD}" stroke-width="14"/>
<line x1="-265" y1="-56" x2="-265" y2="56" stroke="{GOLD}" stroke-width="10"/>
</g>
"""


def glasses_case(c):
    base, dark, light = LEATHER[c]
    return f"""
<g transform="rotate(-12 400 560)">
<rect x="150" y="470" width="500" height="180" rx="90" fill="{dark}"/>
<rect x="150" y="458" width="500" height="180" rx="90" fill="{base}"/>
{stitch("M236 484 H564 Q624 484 624 548 Q624 612 564 612 H236 Q176 612 176 548 Q176 484 236 484 Z")}
<rect x="380" y="458" width="40" height="40" rx="8" fill="{GOLD}" opacity="0.9"/>
</g>
"""


def watch_strap(c):
    base, dark, light = LEATHER[c]
    return f"""
<rect x="330" y="170" width="140" height="310" rx="18" fill="{base}"/>
<rect x="330" y="540" width="140" height="330" rx="18" fill="{base}"/>
{stitch("M348 190 V460 M452 190 V460")}{stitch("M348 560 V850 M452 560 V850")}
<rect x="318" y="150" width="164" height="70" rx="12" fill="none" stroke="{GOLD}" stroke-width="12"/>
<line x1="400" y1="152" x2="400" y2="218" stroke="{GOLD}" stroke-width="8"/>
{''.join(f'<circle cx="400" cy="{620 + i*50}" r="9" fill="{dark}"/>' for i in range(4))}
<circle cx="400" cy="510" r="112" fill="{GOLD}"/>
<circle cx="400" cy="510" r="96" fill="#f6f1e7"/>
<path d="M400 510 V444 M400 510 L446 532" stroke="#2b1d14" stroke-width="7" stroke-linecap="round"/>
{''.join(f'<circle cx="{400 + 80*__import__("math").cos(a*__import__("math").pi/6):.1f}" cy="{510 + 80*__import__("math").sin(a*__import__("math").pi/6):.1f}" r="4" fill="#8c6d3a"/>' for a in range(12))}
"""


PRODUCTS = {
    "daily-tote": (tote, ["cognac", "tan"]),
    "atelier-satchel": (satchel, ["cognac", "espresso"]),
    "weekender-48": (weekender, ["cognac", "espresso"]),
    "market-crossbody": (crossbody, ["tan", "burgundy"]),
    "slim-card-holder": (card_holder, ["cognac", "black"]),
    "classic-billfold": (billfold, ["espresso", "cognac"]),
    "zip-around-wallet": (zip_wallet, ["burgundy", "tan"]),
    "passport-cover": (passport, ["tan", "espresso"]),
    "keepsake-key-fob": (key_fob, ["cognac", "black"]),
    "everyday-belt": (belt, ["espresso", "cognac"]),
    "glasses-case": (glasses_case, ["tan", "burgundy"]),
    "watch-strap": (watch_strap, ["tan", "espresso"]),
}

for slug, (draw, colors) in PRODUCTS.items():
    for i, color in enumerate(colors, start=1):
        title = f"{slug.replace('-', ' ')} in {color} leather"
        with open(os.path.join(OUT, "products", f"{slug}-{i}.svg"), "w") as fh:
            fh.write(svg(draw(color), title))

# Home: workshop scene with a tote, a card holder, thread and an awl.
hero = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" role="img" aria-label="Leather tote and tools on a workshop bench">
<rect width="800" height="1000" fill="{BG}"/>
<rect y="720" width="800" height="280" fill="#e3d7c2"/>
<g transform="translate(-40 -60)">{tote("cognac")}</g>
<g transform="translate(250 330) scale(0.55)">{card_holder("tan")}</g>
<g transform="translate(120 870) rotate(-14)">
<rect x="0" y="-10" width="180" height="20" rx="10" fill="#6b4a2f"/>
<path d="M180 -4 L300 0 L180 4 Z" fill="#9a9a96"/>
</g>
<g transform="translate(640 860)">
<rect x="-46" y="-60" width="92" height="22" rx="6" fill="#6b4a2f"/>
<rect x="-38" y="-38" width="76" height="76" fill="{THREAD}"/>
<rect x="-46" y="38" width="92" height="22" rx="6" fill="#6b4a2f"/>
<path d="M-38 -20 H38 M-38 0 H38 M-38 20 H38" stroke="#c8b07e" stroke-width="3"/>
</g>
</svg>
"""
with open(os.path.join(OUT, "images", "hero-workshop.svg"), "w") as fh:
    fh.write(hero)

craft = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" role="img" aria-label="Workshop bench with leather hides, an awl and waxed thread">
<rect width="1600" height="900" fill="{BG}"/>
<rect y="560" width="1600" height="340" fill="#e3d7c2"/>
<path d="M120 300 C220 180 520 160 640 240 C760 320 720 520 560 580 C400 640 160 600 110 480 C80 410 90 340 120 300 Z" fill="{LEATHER['cognac'][0]}"/>
<path d="M600 360 C700 260 980 240 1080 330 C1180 420 1120 600 960 640 C800 680 620 620 590 520 C570 460 570 400 600 360 Z" fill="{LEATHER['tan'][0]}"/>
<path d="M1040 300 C1140 220 1400 230 1470 320 C1540 410 1480 560 1340 590 C1200 620 1060 560 1030 470 C1010 410 1010 340 1040 300 Z" fill="{LEATHER['espresso'][0]}"/>
{stitch("M200 330 C300 260 520 250 600 300")}
<g transform="translate(300 760) rotate(-10)"><rect x="0" y="-14" width="260" height="28" rx="14" fill="#6b4a2f"/><path d="M260 -6 L440 0 L260 6 Z" fill="#9a9a96"/></g>
<g transform="translate(980 760)"><rect x="-70" y="-90" width="140" height="30" rx="8" fill="#6b4a2f"/><rect x="-58" y="-60" width="116" height="120" fill="{THREAD}"/><rect x="-70" y="60" width="140" height="30" rx="8" fill="#6b4a2f"/></g>
<g transform="translate(1300 780) rotate(20)"><rect x="-120" y="-20" width="240" height="40" rx="20" fill="#3a2a1e"/><rect x="100" y="-50" width="90" height="100" rx="16" fill="#6b4a2f"/></g>
<path d="M600 820 C700 790 760 850 860 820" fill="none" stroke="{THREAD}" stroke-width="4"/>
</svg>
"""
with open(os.path.join(OUT, "images", "craft-bench.svg"), "w") as fh:
    fh.write(craft)
print("done")
