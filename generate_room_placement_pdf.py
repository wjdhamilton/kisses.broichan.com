#!/usr/bin/env python3
"""Generate the room workbook from furniture-hidden crops of the level-plan SVG."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable

from reportlab.lib.colors import Color, HexColor, white
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / "output" / "pdf" / "room-furniture-placement-workbook-v61.pdf"

PAGE_W, PAGE_H = landscape(A4)
NAVY = HexColor("#182335")
BLUE = HexColor("#2563eb")
BLUE_GREY = HexColor("#6b7f98")
PALE_BLUE = HexColor("#e4eaf0")
PALE_GREY = HexColor("#f4f7fb")
GRID = HexColor("#d7dee8")
BRICK = HexColor("#c97a5f")
BRICK_LINE = HexColor("#efd2bf")
CARPET = HexColor("#d3ccc8")
OAK = HexColor("#e0bb82")
OAK_LINE = HexColor("#b88750")
SLATE = HexColor("#677480")
SLATE_LINE = HexColor("#aeb9c4")
WOOD = HexColor("#9a7659")
RED = HexColor("#a9484b")
GREEN = HexColor("#718477")
SOFT_GREY = HexColor("#89919a")
FLORAL = HexColor("#d7c5bb")
BLACK = HexColor("#303a40")
PINK = HexColor("#f5c7cf")


@dataclass(frozen=True)
class Feature:
    kind: str
    x: float
    y: float
    w: float
    h: float
    label: str = ""


@dataclass(frozen=True)
class Door:
    wall: str
    pos: float
    size: float = 0.18
    reverse: bool = False


@dataclass(frozen=True)
class Window:
    wall: str
    start: float
    length: float


@dataclass(frozen=True)
class Item:
    name: str
    kind: str
    facing: bool = True


@dataclass(frozen=True)
class Room:
    name: str
    width: float
    height: float
    floor: str
    shell: str = ""
    features: tuple[Feature, ...] = field(default_factory=tuple)
    doors: tuple[Door, ...] = field(default_factory=tuple)
    windows: tuple[Window, ...] = field(default_factory=tuple)
    items: tuple[Item, ...] = field(default_factory=tuple)
    note: str = ""


ROOMS = (
    Room(
        "Master Bedroom",
        370,
        315,
        "carpet",
        shell="master-bedroom.png",
        features=(
            Feature("cupboard", 15, 105, 40, 112, "storage unit"),
            Feature("cupboard", 106, 80, 206, 34, "cupboard divider"),
            Feature("cupboard", 120, 0, 125, 65, "cupboard"),
            Feature("bathroom", 245, 0, 125, 65, "bathroom"),
            Feature("label", 155, 45, 90, 24, "changing area"),
            Feature("internal-door-n", 0, 65, 62, 62, "master entrance"),
            Feature("internal-door-n", 245, 65, 62, 62, "bathroom door"),
        ),
        doors=(),
        windows=(Window("W", 0.48, 0.30),),
        items=(
            Item("Bed and headboard", "bed"),
            Item("West bedside table", "side-table"),
            Item("East bedside table", "side-table"),
            Item("Changing-area chest", "storage"),
        ),
        note="The corrected west window, projecting storage unit, cupboard divider, cupboard and bathroom remain fixed.",
    ),
    Room(
        "Elizabeth's Bedroom",
        250,
        240,
        "carpet",
        shell="elizabeths-bedroom.png",
        features=(
            Feature("bathroom", 0, 190, 70, 50, "en-suite"),
            Feature("cupboard", 70, 190, 180, 50, "built-in cupboards"),
            Feature("internal-door-s", 0, 190, 62, 62, "en-suite door"),
        ),
        doors=(Door("W", 0.40),),
        windows=(Window("E", 0.25, 0.28),),
        items=(
            Item("Bunk bed - ladder at east end", "bunk-east"),
            Item("Separate storage chest", "storage"),
            Item("Tall storage unit", "storage"),
        ),
        note="The bunk is one compound item; furniture beneath is hidden in plan view. Tall storage sits tight into a wall corner.",
    ),
    Room(
        "Julia's Bedroom",
        250,
        245,
        "carpet",
        shell="julias-bedroom.png",
        features=(
            Feature("bathroom", 0, 0, 70, 50, "en-suite"),
            Feature("cupboard", 70, 0, 180, 50, "built-in cupboards"),
            Feature("overlap-doors-sw", 0, 50, 62, 62, "overlapping doors"),
        ),
        doors=(),
        windows=(Window("E", 0.30, 0.28),),
        items=(
            Item("Bunk bed - ladder at west end", "bunk-west"),
            Item("Tall storage unit", "storage"),
        ),
        note="The bedroom and en-suite door swings overlap at the south-west corner.",
    ),
    Room(
        "Lucy's Bedroom",
        250,
        240,
        "carpet",
        shell="lucys-bedroom.png",
        features=(
            Feature("cupboard", 0, 190, 180, 50, "built-in cupboards"),
            Feature("bathroom", 180, 190, 70, 50, "en-suite"),
            Feature("internal-door-s-right", 186, 190, 58, 58, "en-suite door"),
        ),
        doors=(Door("W", 0.35),),
        windows=(Window("E", 0.18, 0.35),),
        items=(
            Item("Raised daybed", "daybed"),
            Item("Desk or table", "desk"),
            Item("Tall shelving unit", "storage"),
        ),
        note="Loose cushions, toys and other temporary clutter are not included.",
    ),
    Room(
        "Reading / Music Room",
        285,
        340,
        "oak",
        shell="reading-music-room.png",
        features=(
            Feature("stairs", 96, 158, 176, 96, "stairs"),
            Feature("bookcase", 8, 310, 72, 20, "built-in bookcase"),
            Feature("bookcase", 205, 310, 72, 20, "built-in bookcase"),
        ),
        doors=(Door("N", 0.18, 0.24),),
        windows=(Window("S", 0.20, 0.48),),
        items=(
            Item("Digital piano", "piano"),
            Item("Piano stool", "stool", facing=False),
            Item("Red reading chair", "recliner"),
        ),
        note="The two bookcase runs and staircase remain fixed. The marked black footstool has been removed; the piano stool remains. Sheet-music storage is omitted.",
    ),
    Room(
        "Living Room",
        327,
        340,
        "brick",
        shell="living-room.png",
        features=(Feature("stove", 144, 304, 38, 30, "stove"),),
        doors=(Door("W", 0.87, 0.20),),
        windows=(Window("N", 0.34, 0.36), Window("S", 0.10, 0.64)),
        items=(
            Item("Large rug", "rug", facing=False),
            Item("Grey sofa", "sofa"),
            Item("Red recliner", "recliner"),
            Item("Green loveseat", "loveseat"),
            Item("Black recliner", "black-recliner"),
            Item("Black ottoman", "ottoman", facing=False),
            Item("Floral armchair A", "armchair"),
            Item("Floral armchair B", "armchair"),
            Item("Nesting / side tables", "side-table", facing=False),
            Item("Media sideboard", "sideboard"),
            Item("Broichan's bed", "dog-bed"),
            Item("Corner storage unit", "storage"),
        ),
        note="This shell follows the annotated correction: two north windows, a south glazed door and two south windows. The stove remains fixed.",
    ),
    Room(
        "Dining Room",
        180,
        292,
        "brick",
        shell="dining-room.png",
        features=(Feature("display", 0, 170, 32, 110, "display cabinet"),),
        windows=(Window("S", 0.10, 0.80),),
        items=(
            Item("Dining table", "table", facing=False),
            Item("Chair 1", "chair"),
            Item("Chair 2", "chair"),
            Item("Chair 3", "chair"),
            Item("Chair 4", "chair"),
            Item("Chair 5", "chair"),
            Item("Chair 6", "chair"),
            Item("Chair 7", "chair"),
            Item("Chair 8", "chair"),
        ),
        note="The tall display cabinet remains in the west-divider alcove.",
    ),
    Room(
        "Kitchen",
        178,
        292,
        "brick",
        shell="kitchen.png",
        features=(
            Feature("island", 18, 174, 142, 78, "island"),
            Feature("counter", 0, 0, 178, 42, "sink and cabinet run"),
            Feature("tall-units", 148, 42, 30, 132, "tall units"),
        ),
        windows=(Window("S", 0.12, 0.76),),
        items=(
            Item("Counter stool 1", "stool"),
            Item("Counter stool 2", "stool"),
            Item("Counter stool 3", "stool"),
            Item("Counter stool 4", "stool"),
            Item("Counter stool 5", "stool"),
        ),
        note="Island, sink run, larder and tall units are fixed kitchen cabinetry.",
    ),
    Room(
        "Boot Lobby",
        320,
        144,
        "dark-brick",
        shell="boot-lobby.png",
        features=(Feature("hooks", 8, 62, 58, 38, "coat hooks"),),
        doors=(Door("E", 0.58, 0.34), Door("S", 0.20, 0.30), Door("S", 0.82, 0.30, True)),
        windows=(Window("N", 0.18, 0.54),),
        items=(
            Item("Bench", "bench"),
            Item("Shoe shelf", "shoe-shelf"),
        ),
        note="The coat hooks are fixed. Place the bench on the south wall and the shoe shelf on the opposite north wall.",
    ),
    Room(
        "Lobby Bathroom",
        155,
        196,
        "slate",
        shell="lobby-bathroom.png",
        features=(
            Feature("towel", 0, 56, 12, 78, "towel rail"),
            Feature("vanity", 80, 125, 58, 34, "vanity and sink"),
            Feature("toilet", 48, 35, 44, 58, "toilet"),
            Feature("shower", 96, 8, 52, 90, "cupboard in shower"),
        ),
        doors=(Door("N", 0.18, 0.34),),
        items=(),
        note="All shown objects are fixed: north-east cupboard, south-west toilet, south-east shower and sink, south-wall shelves, and wall-mounted towel rail.",
    ),
    Room(
        "Utility Room",
        153,
        196,
        "slate",
        shell="utility-room.png",
        features=(
            Feature("counter", 0, 46, 36, 112, "sink run"),
            Feature("racks", 48, 55, 92, 108, "2 permanent drying racks"),
            Feature("cupboard", 0, 0, 153, 42, "utility cupboard"),
        ),
        doors=(Door("N", 0.82, 0.34, True),),
        items=(),
        note="The sink run extends to the north wall. Both laundry racks are permanent fixtures and remain in the room.",
    ),
)


def draw_wrapped(c: canvas.Canvas, text: str, x: float, y: float, width: float,
                 font: str = "Helvetica", size: float = 8.5,
                 leading: float = 11) -> float:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = f"{current} {word}".strip()
        if current and stringWidth(candidate, font, size) > width:
            lines.append(current)
            current = word
        else:
            current = candidate
    if current:
        lines.append(current)
    c.setFont(font, size)
    for line in lines:
        c.drawString(x, y, line)
        y -= leading
    return y


def floor_fill(c: canvas.Canvas, x: float, y: float, w: float, h: float, kind: str) -> None:
    color = {
        "carpet": CARPET,
        "oak": OAK,
        "brick": BRICK,
        "dark-brick": HexColor("#57403b"),
        "slate": SLATE,
    }[kind]
    c.setFillColor(color)
    c.rect(x, y, w, h, fill=1, stroke=0)
    c.saveState()
    c.setLineWidth(0.45)
    if kind == "carpet":
        c.setFillColor(Color(0.35, 0.32, 0.30, alpha=0.20))
        step = max(13, min(w, h) / 14)
        yy = y + step / 2
        while yy < y + h:
            xx = x + step / 2
            while xx < x + w:
                c.circle(xx, yy, 0.7, fill=1, stroke=0)
                xx += step
            yy += step
    elif kind == "oak":
        c.setStrokeColor(OAK_LINE)
        step = max(16, w / 16)
        xx = x
        while xx <= x + w:
            c.line(xx, y, xx, y + h)
            xx += step
    elif kind in ("brick", "dark-brick"):
        c.setStrokeColor(BRICK_LINE if kind == "brick" else HexColor("#baa492"))
        step = max(16, min(w, h) / 12)
        yy = y
        row = 0
        while yy <= y + h:
            c.line(x, yy, x + w, yy)
            xx = x + (step / 2 if row % 2 else 0)
            while xx <= x + w:
                c.line(xx, yy, xx, min(yy + step / 2, y + h))
                xx += step
            yy += step / 2
            row += 1
    elif kind == "slate":
        c.setStrokeColor(SLATE_LINE)
        step = max(18, min(w, h) / 9)
        yy = y
        while yy <= y + h:
            c.line(x, yy, x + w, yy)
            yy += step
        xx = x
        while xx <= x + w:
            c.line(xx, y, xx, y + h)
            xx += step
    c.restoreState()


def draw_fixed_box(c: canvas.Canvas, x: float, y: float, w: float, h: float,
                   label: str, fill=PALE_BLUE, hatch: bool = False) -> None:
    c.setFillColor(fill)
    c.setStrokeColor(NAVY)
    c.setLineWidth(1.4)
    c.rect(x, y, w, h, fill=1, stroke=1)
    if hatch:
        c.saveState()
        c.setStrokeColor(BLUE_GREY)
        c.setLineWidth(0.6)
        step = 9
        d = -h
        while d < w:
            x1 = max(x, x + d)
            y1 = y + max(0, -d)
            x2 = min(x + w, x + h + d)
            y2 = y + min(h, w - d)
            if x2 > x1:
                c.line(x1, y1, x2, y2)
            d += step
        c.restoreState()
    if label and w > 28 and h > 15:
        size = 6.5 if len(label) > 18 else 7
        c.setFillColor(NAVY)
        c.setFont("Helvetica", size)
        if stringWidth(label, "Helvetica", size) <= w - 6:
            c.drawCentredString(x + w / 2, y + h / 2 - size / 3, label)


def draw_feature(c: canvas.Canvas, f: Feature, sx: float, sy: float,
                 ox: float, oy: float) -> None:
    x, y, w, h = ox + f.x * sx, oy + f.y * sy, f.w * sx, f.h * sy
    if f.kind in ("cupboard", "bookcase", "display"):
        draw_fixed_box(c, x, y, w, h, f.label, hatch=True)
    elif f.kind == "bathroom":
        draw_fixed_box(c, x, y, w, h, f.label, fill=white)
    elif f.kind in ("counter", "tall-units", "vanity"):
        draw_fixed_box(c, x, y, w, h, f.label, fill=HexColor("#ddd6ce"))
        if "sink" in f.label:
            c.setFillColor(white)
            c.setStrokeColor(NAVY)
            c.roundRect(x + w * 0.34, y + h * 0.24, w * 0.32, h * 0.46, 3, fill=1, stroke=1)
    elif f.kind == "island":
        draw_fixed_box(c, x, y, w, h, f.label, fill=HexColor("#ece8e2"))
    elif f.kind == "stairs":
        draw_fixed_box(c, x, y, w, h, f.label, fill=white)
        c.setStrokeColor(BLUE_GREY)
        for i in range(1, 8):
            xx = x + w * i / 8
            c.line(xx, y + 5, xx, y + h - 5)
    elif f.kind == "stove":
        c.setFillColor(BLACK)
        c.setStrokeColor(NAVY)
        c.circle(x + w / 2, y + h / 2, min(w, h) * 0.38, fill=1, stroke=1)
        c.setFont("Helvetica", 7)
        c.setFillColor(NAVY)
        c.drawCentredString(x + w / 2, y - 9, f.label)
    elif f.kind == "hooks":
        draw_fixed_box(c, x, y, w, h * 0.42, "", fill=WOOD)
        c.setFillColor(white)
        for i in range(3):
            c.circle(x + w * (i + 1) / 4, y + h * 0.72, 2.2, fill=1, stroke=0)
        c.setFillColor(NAVY)
        c.setFont("Helvetica", 6.5)
        c.drawCentredString(x + w / 2, y - 8, f.label)
    elif f.kind == "towel":
        c.setFillColor(BLACK)
        c.setStrokeColor(NAVY)
        c.rect(x, y, max(w, 7), h, fill=1, stroke=1)
        c.setStrokeColor(SLATE_LINE)
        for i in range(1, 5):
            c.line(x + 1, y + h * i / 5, x + max(w, 7) - 1, y + h * i / 5)
        c.setFillColor(NAVY)
        c.setFont("Helvetica", 6.5)
        c.saveState()
        c.translate(x + max(w, 7) + 9, y + h / 2)
        c.rotate(90)
        c.drawCentredString(0, -2, f.label)
        c.restoreState()
    elif f.kind == "toilet":
        c.setFillColor(white)
        c.setStrokeColor(NAVY)
        c.roundRect(x, y, w, h * 0.48, 8, fill=1, stroke=1)
        c.rect(x + w * 0.12, y + h * 0.48, w * 0.76, h * 0.34, fill=1, stroke=1)
        c.setFont("Helvetica", 6.5)
        c.setFillColor(NAVY)
        c.drawCentredString(x + w / 2, y - 8, f.label)
    elif f.kind == "shower":
        draw_fixed_box(c, x, y, w, h, f.label, fill=white)
        c.setStrokeColor(BLUE_GREY)
        c.line(x + 4, y + 4, x + w - 4, y + h - 4)
        c.line(x + w - 4, y + 4, x + 4, y + h - 4)
    elif f.kind == "racks":
        each = (w - 8) / 2
        for i in range(2):
            rx = x + i * (each + 8)
            c.setStrokeColor(white)
            c.setLineWidth(1.5)
            c.rect(rx, y, each, h, fill=0, stroke=1)
            c.line(rx + 3, y + 3, rx + each - 3, y + h - 3)
            c.line(rx + each - 3, y + 3, rx + 3, y + h - 3)
        c.setFillColor(NAVY)
        c.setFont("Helvetica", 6.2)
        c.drawCentredString(x + w / 2, y - 8, f.label)
    elif f.kind == "label":
        c.setFillColor(NAVY)
        c.setFont("Helvetica", 7)
        c.drawCentredString(x + w / 2, y + h / 2, f.label)
    elif f.kind in ("internal-door-n", "internal-door-s", "internal-door-s-right"):
        radius = min(w, h)
        hinge_x = x + radius if f.kind == "internal-door-s-right" else x
        c.setStrokeColor(white)
        c.setLineWidth(7)
        c.line(x, y, x + radius, y)
        c.setStrokeColor(BLUE)
        c.setFillColor(BLUE)
        c.setLineWidth(1.8)
        if f.kind == "internal-door-n":
            c.line(hinge_x, y, hinge_x, y + radius)
            c.arc(hinge_x - radius, y - radius, hinge_x + radius, y + radius, 0, 90)
        elif f.kind == "internal-door-s":
            c.line(hinge_x, y, hinge_x, y - radius)
            c.arc(hinge_x - radius, y - radius, hinge_x + radius, y + radius, 270, 90)
        else:
            c.line(hinge_x, y, hinge_x, y - radius)
            c.arc(hinge_x - radius, y - radius, hinge_x + radius, y + radius, 180, 90)
        c.circle(hinge_x, y, 2.5, fill=1, stroke=0)
    elif f.kind == "overlap-doors-sw":
        radius = min(w, h)
        c.setStrokeColor(white)
        c.setLineWidth(7)
        c.line(x, y, x + radius, y)
        c.line(x, y, x, y + radius)
        c.setStrokeColor(BLUE)
        c.setFillColor(BLUE)
        c.setLineWidth(1.8)
        c.line(x, y, x + radius, y)
        c.line(x, y, x, y + radius)
        c.arc(x - radius, y - radius, x + radius, y + radius, 0, 90)
        c.circle(x, y, 2.5, fill=1, stroke=0)


def draw_grid(c: canvas.Canvas, x: float, y: float, w: float, h: float) -> None:
    c.saveState()
    c.setStrokeColor(GRID)
    c.setLineWidth(0.45)
    c.setDash(2, 4)
    for i in range(1, 6):
        xx = x + w * i / 6
        c.line(xx, y, xx, y + h)
    for i in range(1, 5):
        yy = y + h * i / 5
        c.line(x, yy, x + w, yy)
    c.setDash()
    c.setFillColor(HexColor("#8794a5"))
    c.setFont("Helvetica-Bold", 7)
    for i, letter in enumerate("ABCDEF"):
        c.drawCentredString(x + w * (i + 0.5) / 6, y + h + 7, letter)
    for i in range(5):
        c.drawRightString(x - 6, y + h * (4.5 - i) / 5 - 2, str(i + 1))
    c.restoreState()


def draw_window(c: canvas.Canvas, window: Window, x: float, y: float,
                w: float, h: float) -> None:
    c.setStrokeColor(HexColor("#8bc4df"))
    c.setLineWidth(5)
    if window.wall in ("N", "S"):
        x1 = x + w * window.start
        x2 = x + w * (window.start + window.length)
        yy = y + h if window.wall == "N" else y
        c.line(x1, yy, x2, yy)
    else:
        y1 = y + h * window.start
        y2 = y + h * (window.start + window.length)
        xx = x if window.wall == "W" else x + w
        c.line(xx, y1, xx, y2)


def draw_door(c: canvas.Canvas, door: Door, x: float, y: float,
              w: float, h: float) -> None:
    wall = door.wall
    span = min(w, h) * door.size
    c.setStrokeColor(white)
    c.setLineWidth(7)
    c.setFillColor(BLUE)
    if wall == "W":
        cy = y + h * door.pos
        y0 = max(y + 3, min(cy - span / 2, y + h - span - 3))
        c.line(x, y0, x, y0 + span)
        hinge_y = y0 if not door.reverse else y0 + span
        c.setStrokeColor(BLUE)
        c.setLineWidth(1.8)
        c.line(x, hinge_y, x + span, hinge_y)
        c.arc(x - span, hinge_y - span, x + span, hinge_y + span,
              0 if not door.reverse else 270, 90)
        c.circle(x, hinge_y, 2.5, fill=1, stroke=0)
    elif wall == "E":
        cy = y + h * door.pos
        y0 = max(y + 3, min(cy - span / 2, y + h - span - 3))
        c.line(x + w, y0, x + w, y0 + span)
        hinge_y = y0 + span if not door.reverse else y0
        c.setStrokeColor(BLUE)
        c.setLineWidth(1.8)
        c.line(x + w, hinge_y, x + w - span, hinge_y)
        c.arc(x + w - span, hinge_y - span, x + w + span, hinge_y + span,
              90 if not door.reverse else 180, 90)
        c.circle(x + w, hinge_y, 2.5, fill=1, stroke=0)
    elif wall == "N":
        cx = x + w * door.pos
        x0 = max(x + 3, min(cx - span / 2, x + w - span - 3))
        c.line(x0, y + h, x0 + span, y + h)
        hinge_x = x0 if not door.reverse else x0 + span
        c.setStrokeColor(BLUE)
        c.setLineWidth(1.8)
        c.line(hinge_x, y + h, hinge_x, y + h - span)
        c.arc(hinge_x - span, y + h - span, hinge_x + span, y + h + span,
              270 if not door.reverse else 180, 90)
        c.circle(hinge_x, y + h, 2.5, fill=1, stroke=0)
    else:
        cx = x + w * door.pos
        x0 = max(x + 3, min(cx - span / 2, x + w - span - 3))
        c.line(x0, y, x0 + span, y)
        hinge_x = x0 + span if not door.reverse else x0
        c.setStrokeColor(BLUE)
        c.setLineWidth(1.8)
        c.line(hinge_x, y, hinge_x, y + span)
        c.arc(hinge_x - span, y - span, hinge_x + span, y + span,
              90 if not door.reverse else 0, 90)
        c.circle(hinge_x, y, 2.5, fill=1, stroke=0)


def draw_room_plan(c: canvas.Canvas, room: Room, panel_x: float, panel_y: float,
                   panel_w: float, panel_h: float) -> None:
    c.setFillColor(PALE_GREY)
    c.setStrokeColor(HexColor("#cbd5e1"))
    c.roundRect(panel_x, panel_y, panel_w, panel_h, 4, fill=1, stroke=1)
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 9)
    c.drawString(panel_x + 14, panel_y + panel_h - 20,
                 "Write item numbers inside the room and add a facing arrow.")
    c.setFont("Helvetica", 7.5)
    c.setFillColor(HexColor("#52647c"))
    c.drawString(panel_x + 14, panel_y + panel_h - 34,
                 "Faint grid references can be used for extra precision (for example: 3 in C2, facing east).")

    area_x = panel_x + 34
    area_y = panel_y + 47
    area_w = panel_w - 68
    area_h = panel_h - 105
    if not room.shell:
        raise ValueError(f"{room.name} has no shared level-plan shell")
    shell_path = ROOT / "level_images" / "room_shells" / room.shell
    shell_image = ImageReader(str(shell_path))
    image_w, image_h = shell_image.getSize()
    scale = min(area_w / image_w, area_h / image_h)
    rw, rh = image_w * scale, image_h * scale
    rx = area_x + (area_w - rw) / 2
    ry = area_y + (area_h - rh) / 2

    c.drawImage(shell_image, rx, ry, rw, rh, preserveAspectRatio=True, mask="auto")
    draw_grid(c, rx, ry, rw, rh)

    c.setFont("Helvetica-Bold", 8)
    c.setFillColor(NAVY)
    c.drawCentredString(rx + rw / 2, ry + rh + 18, "NORTH")
    c.saveState()
    c.translate(rx - 20, ry + rh / 2)
    c.rotate(90)
    c.drawCentredString(0, 0, "WEST")
    c.restoreState()
    c.saveState()
    c.translate(rx + rw + 22, ry + rh / 2)
    c.rotate(-90)
    c.drawCentredString(0, 0, "EAST")
    c.restoreState()
    c.drawCentredString(rx + rw / 2, ry - 20, "SOUTH")

    c.setFillColor(PALE_BLUE)
    c.setStrokeColor(BLUE_GREY)
    c.rect(panel_x + 14, panel_y + 14, 16, 10, fill=1, stroke=1)
    c.setFillColor(NAVY)
    c.setFont("Helvetica", 7)
    c.drawString(panel_x + 36, panel_y + 16, "fixed fixture")
    c.setStrokeColor(BLUE)
    c.setLineWidth(1.8)
    c.line(panel_x + 118, panel_y + 19, panel_x + 138, panel_y + 19)
    c.drawString(panel_x + 145, panel_y + 16, "door swing")
    c.setStrokeColor(HexColor("#8bc4df"))
    c.setLineWidth(4)
    c.line(panel_x + 230, panel_y + 19, panel_x + 250, panel_y + 19)
    c.setFillColor(NAVY)
    c.drawString(panel_x + 257, panel_y + 16, "window")
    c.setFillColor(HexColor("#52647c"))
    c.setFont("Helvetica-Oblique", 7)
    c.drawRightString(panel_x + panel_w - 14, panel_y + 16, "Schematic placement guide - not a measured survey")


def arrow(c: canvas.Canvas, x: float, y: float, length: float = 14) -> None:
    c.setStrokeColor(BLUE)
    c.setFillColor(BLUE)
    c.setLineWidth(1.2)
    c.line(x, y, x + length, y)
    p = c.beginPath()
    p.moveTo(x + length, y)
    p.lineTo(x + length - 4, y + 3)
    p.lineTo(x + length - 4, y - 3)
    p.close()
    c.drawPath(p, fill=1, stroke=0)


def draw_item_icon(c: canvas.Canvas, kind: str, x: float, y: float,
                   w: float = 36, h: float = 20) -> None:
    c.setStrokeColor(NAVY)
    c.setLineWidth(1)
    fill = {
        "sofa": SOFT_GREY,
        "recliner": RED,
        "black-recliner": BLACK,
        "loveseat": GREEN,
        "armchair": FLORAL,
        "ottoman": BLACK,
        "rug": HexColor("#675b70"),
        "music-storage": RED,
        "dog-bed": PINK,
    }.get(kind, WOOD)
    c.setFillColor(fill)
    if kind in ("chair", "stool", "ottoman", "side-table"):
        c.circle(x + w / 2, y + h / 2, min(w, h) * 0.35, fill=1, stroke=1)
    elif kind in ("recliner", "black-recliner", "armchair"):
        c.roundRect(x + 8, y, w - 16, h, 6, fill=1, stroke=1)
    elif kind in ("bed", "bunk-east", "bunk-west", "daybed"):
        c.setFillColor(PALE_BLUE)
        c.roundRect(x, y, w, h, 3, fill=1, stroke=1)
        c.line(x + 7, y + 2, x + 7, y + h - 2)
        if kind in ("bunk-east", "bunk-west"):
            ladder_x = x + w - 6 if kind == "bunk-east" else x + 6
            rung_left = ladder_x - 3
            rung_right = ladder_x + 3
            c.line(ladder_x, y + 2, ladder_x, y + h - 2)
            c.line(rung_left, y + h * 0.35, rung_right, y + h * 0.35)
            c.line(rung_left, y + h * 0.65, rung_right, y + h * 0.65)
    elif kind == "piano":
        c.setFillColor(BLACK)
        c.rect(x, y, w, h, fill=1, stroke=1)
        c.setStrokeColor(white)
        for i in range(1, 7):
            c.line(x + w * i / 7, y + 2, x + w * i / 7, y + h - 2)
    elif kind == "rug":
        c.rect(x, y, w, h, fill=1, stroke=1)
        c.setStrokeColor(FLORAL)
        c.line(x + 2, y + 2, x + w - 2, y + h - 2)
        c.line(x + w - 2, y + 2, x + 2, y + h - 2)
    elif kind in ("sofa", "loveseat"):
        c.roundRect(x, y + 2, w, h - 4, 5, fill=1, stroke=1)
        c.line(x + w / 3, y + 3, x + w / 3, y + h - 3)
        c.line(x + 2 * w / 3, y + 3, x + 2 * w / 3, y + h - 3)
    elif kind in ("table", "desk", "sideboard", "storage", "bench", "shoe-shelf", "music-storage"):
        c.roundRect(x, y + 2, w, h - 4, 2, fill=1, stroke=1)
        if kind in ("sideboard", "storage", "shoe-shelf", "music-storage"):
            c.line(x + w / 2, y + 3, x + w / 2, y + h - 3)
    elif kind == "dog-bed":
        c.roundRect(x, y + 2, w, h - 4, 6, fill=1, stroke=1)
    else:
        c.rect(x, y + 2, w, h - 4, fill=1, stroke=1)


def draw_furniture_bank(c: canvas.Canvas, room: Room, x: float, y: float,
                        w: float, h: float) -> None:
    c.setFillColor(white)
    c.setStrokeColor(HexColor("#cbd5e1"))
    c.roundRect(x, y, w, h, 4, fill=1, stroke=1)
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 13)
    c.drawString(x + 14, y + h - 24, "Numbered furniture bank")
    c.setFont("Helvetica", 7.5)
    c.setFillColor(HexColor("#52647c"))
    yy = draw_wrapped(
        c,
        "Write each number in the room, then draw an arrow for its facing direction. Cross out anything that should be omitted.",
        x + 14,
        y + h - 42,
        w - 28,
        size=7.5,
        leading=9.5,
    )
    arrow(c, x + 15, yy - 1, 14)
    c.setFillColor(HexColor("#52647c"))
    c.setFont("Helvetica", 7)
    c.drawString(x + 34, yy - 4, "arrow = front / facing side")
    yy -= 18

    item_count = len(room.items)
    row_h = 25 if item_count >= 11 else 27 if item_count >= 9 else 31
    if not room.items:
        c.setFillColor(PALE_BLUE)
        c.setStrokeColor(BLUE_GREY)
        c.roundRect(x + 14, yy - 52, w - 28, 46, 4, fill=1, stroke=1)
        c.setFillColor(NAVY)
        c.setFont("Helvetica-Bold", 9)
        c.drawCentredString(x + w / 2, yy - 26, "No movable furniture on this page")
        yy -= 66
    else:
        for number, item in enumerate(room.items, start=1):
            cy = yy - row_h / 2
            c.setFillColor(PALE_GREY if number % 2 else white)
            c.setStrokeColor(HexColor("#e0e6ee"))
            c.roundRect(x + 10, yy - row_h + 2, w - 20, row_h - 3, 3, fill=1, stroke=1)
            c.setFillColor(BLUE)
            c.circle(x + 24, cy, 9, fill=1, stroke=0)
            c.setFillColor(white)
            c.setFont("Helvetica-Bold", 8)
            c.drawCentredString(x + 24, cy - 2.7, str(number))
            draw_item_icon(c, item.kind, x + 40, cy - 9, 34, 18)
            c.setFillColor(NAVY)
            c.setFont("Helvetica", 7.5 if len(item.name) < 27 else 6.7)
            c.drawString(x + 82, cy - 2.5, item.name)
            if item.facing:
                arrow(c, x + w - 33, cy, 12)
            yy -= row_h

    notes_h = max(56, yy - y - 16)
    notes_y = y + 14
    c.setFillColor(PALE_GREY)
    c.setStrokeColor(HexColor("#cbd5e1"))
    c.roundRect(x + 12, notes_y, w - 24, notes_h, 3, fill=1, stroke=1)
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 8)
    c.drawString(x + 20, notes_y + notes_h - 14, "Notes / corrections")
    c.setStrokeColor(HexColor("#d7dee8"))
    line_y = notes_y + notes_h - 27
    while line_y > notes_y + 9:
        c.line(x + 20, line_y, x + w - 20, line_y)
        line_y -= 13


def draw_page(c: canvas.Canvas, room: Room, page_number: int, total: int) -> None:
    c.setFillColor(white)
    c.rect(0, 0, PAGE_W, PAGE_H, fill=1, stroke=0)
    c.setFillColor(NAVY)
    c.setFont("Helvetica-Bold", 17)
    c.drawString(34, PAGE_H - 35, room.name)
    c.setFont("Helvetica", 8)
    c.setFillColor(HexColor("#52647c"))
    c.drawString(34, PAGE_H - 49, "Furniture placement markup - architectural shell and permanent fixtures retained")
    c.drawRightString(PAGE_W - 34, PAGE_H - 35, f"Page {page_number} of {total}")
    c.drawRightString(PAGE_W - 34, PAGE_H - 49, "Level layout draft v61")

    draw_room_plan(c, room, 30, 52, 525, 480)
    draw_furniture_bank(c, room, 570, 52, PAGE_W - 600, 480)

    c.setFillColor(HexColor("#52647c"))
    c.setFont("Helvetica-Oblique", 7.5)
    draw_wrapped(c, room.note, 34, 39, PAGE_W - 68, font="Helvetica-Oblique", size=7.5, leading=9)
    c.showPage()


def build_pdf(output: Path = OUTPUT) -> Path:
    output.parent.mkdir(parents=True, exist_ok=True)
    c = canvas.Canvas(str(output), pagesize=landscape(A4), pageCompression=1)
    c.setTitle("Room Furniture Placement Workbook v61")
    c.setAuthor("OpenAI Codex")
    c.setSubject("Room-by-room furniture placement markup")
    for index, room in enumerate(ROOMS, start=1):
        draw_page(c, room, index, len(ROOMS))
    c.save()
    return output


if __name__ == "__main__":
    print(build_pdf())
