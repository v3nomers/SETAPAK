from __future__ import annotations

from pathlib import Path
from typing import Iterable, Sequence

from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(r"C:\Users\PLN\SETAPAK")
OUT = ROOT / "docs" / "SETAPAK_Golden_Blueprint_v1.0.docx"
QA_DIR = ROOT / "docs" / "_qa"
FLOW_IMAGE = QA_DIR / "setapak_core_flow.png"

# Resolved preset: standard_business_brief.
# Named override: SETAPAK brand accents.
NAVY = "123B5D"
BLUE = "35A7E0"
GOLD = "F4C542"
MINT = "42C99A"
CORAL = "FF7A6B"
INK = "24323D"
MUTED = "667784"
PALE_BLUE = "EAF6FC"
PALE_GOLD = "FFF8DE"
PALE_MINT = "EAF9F3"
PALE_CORAL = "FFF0ED"
LIGHT_GRAY = "F2F4F7"
MID_GRAY = "D9E0E5"
WHITE = "FFFFFF"

PAGE_WIDTH_DXA = 12240
PAGE_HEIGHT_DXA = 15840
CONTENT_WIDTH_DXA = 9360
TABLE_INDENT_DXA = 120
CELL_MARGINS = {"top": 100, "bottom": 100, "start": 120, "end": 120}


def set_run_font(
    run,
    *,
    name: str = "Calibri",
    size: float | None = None,
    color: str | None = None,
    bold: bool | None = None,
    italic: bool | None = None,
):
    run.font.name = name
    run._element.get_or_add_rPr().rFonts.set(qn("w:ascii"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:hAnsi"), name)
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), name)
    if size is not None:
        run.font.size = Pt(size)
    if color is not None:
        run.font.color.rgb = RGBColor.from_string(color)
    if bold is not None:
        run.bold = bold
    if italic is not None:
        run.italic = italic
    return run


def set_cell_shading(cell, fill: str):
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = tc_pr.find(qn("w:shd"))
    if shd is None:
        shd = OxmlElement("w:shd")
        tc_pr.append(shd)
    shd.set(qn("w:fill"), fill)
    shd.set(qn("w:val"), "clear")


def set_cell_margins(cell, **kwargs):
    tc = cell._tc
    tc_pr = tc.get_or_add_tcPr()
    tc_mar = tc_pr.first_child_found_in("w:tcMar")
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for margin in ("top", "start", "bottom", "end"):
        if margin in kwargs:
            node = tc_mar.find(qn(f"w:{margin}"))
            if node is None:
                node = OxmlElement(f"w:{margin}")
                tc_mar.append(node)
            node.set(qn("w:w"), str(kwargs[margin]))
            node.set(qn("w:type"), "dxa")


def set_cell_width_dxa(cell, width: int):
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(width))
    tc_w.set(qn("w:type"), "dxa")


def set_table_borders(table, color: str = MID_GRAY, size: int = 6):
    tbl_pr = table._tbl.tblPr
    borders = tbl_pr.find(qn("w:tblBorders"))
    if borders is None:
        borders = OxmlElement("w:tblBorders")
        tbl_pr.append(borders)
    for edge in ("top", "left", "bottom", "right", "insideH", "insideV"):
        tag = qn(f"w:{edge}")
        el = borders.find(tag)
        if el is None:
            el = OxmlElement(f"w:{edge}")
            borders.append(el)
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color)


def set_table_geometry(table, widths_dxa: Sequence[int], indent_dxa: int = TABLE_INDENT_DXA):
    if sum(widths_dxa) != CONTENT_WIDTH_DXA:
        raise ValueError(f"Table widths must total {CONTENT_WIDTH_DXA}: {widths_dxa}")

    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.LEFT
    tbl = table._tbl
    tbl_pr = tbl.tblPr

    tbl_w = tbl_pr.find(qn("w:tblW"))
    if tbl_w is None:
        tbl_w = OxmlElement("w:tblW")
        tbl_pr.append(tbl_w)
    tbl_w.set(qn("w:w"), str(CONTENT_WIDTH_DXA))
    tbl_w.set(qn("w:type"), "dxa")

    tbl_ind = tbl_pr.find(qn("w:tblInd"))
    if tbl_ind is None:
        tbl_ind = OxmlElement("w:tblInd")
        tbl_pr.append(tbl_ind)
    tbl_ind.set(qn("w:w"), str(indent_dxa))
    tbl_ind.set(qn("w:type"), "dxa")

    layout = tbl_pr.find(qn("w:tblLayout"))
    if layout is None:
        layout = OxmlElement("w:tblLayout")
        tbl_pr.append(layout)
    layout.set(qn("w:type"), "fixed")

    grid = tbl.tblGrid
    for child in list(grid):
        grid.remove(child)
    for width in widths_dxa:
        col = OxmlElement("w:gridCol")
        col.set(qn("w:w"), str(width))
        grid.append(col)

    for row in table.rows:
        for idx, cell in enumerate(row.cells):
            set_cell_width_dxa(cell, widths_dxa[idx])
            set_cell_margins(cell, **CELL_MARGINS)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER


def repeat_table_header(row):
    tr_pr = row._tr.get_or_add_trPr()
    tbl_header = OxmlElement("w:tblHeader")
    tbl_header.set(qn("w:val"), "true")
    tr_pr.append(tbl_header)


def prevent_row_split(row):
    tr_pr = row._tr.get_or_add_trPr()
    cant_split = OxmlElement("w:cantSplit")
    tr_pr.append(cant_split)


def set_paragraph_bottom_border(paragraph, color: str = BLUE, size: int = 14):
    p_pr = paragraph._p.get_or_add_pPr()
    p_bdr = p_pr.find(qn("w:pBdr"))
    if p_bdr is None:
        p_bdr = OxmlElement("w:pBdr")
        p_pr.append(p_bdr)
    bottom = p_bdr.find(qn("w:bottom"))
    if bottom is None:
        bottom = OxmlElement("w:bottom")
        p_bdr.append(bottom)
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), "4")
    bottom.set(qn("w:color"), color)


def set_paragraph_keep_with_next(paragraph):
    p_pr = paragraph._p.get_or_add_pPr()
    keep_next = p_pr.find(qn("w:keepNext"))
    if keep_next is None:
        keep_next = OxmlElement("w:keepNext")
        p_pr.append(keep_next)


def add_page_field(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    begin_run = paragraph.add_run()
    set_run_font(begin_run, size=9, color=MUTED)
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    begin_run._r.append(begin)

    instruction_run = paragraph.add_run()
    set_run_font(instruction_run, size=9, color=MUTED)
    instruction = OxmlElement("w:instrText")
    instruction.set(qn("xml:space"), "preserve")
    instruction.text = " PAGE "
    instruction_run._r.append(instruction)

    separate_run = paragraph.add_run()
    set_run_font(separate_run, size=9, color=MUTED)
    separate = OxmlElement("w:fldChar")
    separate.set(qn("w:fldCharType"), "separate")
    separate_run._r.append(separate)

    set_run_font(paragraph.add_run("1"), size=9, color=MUTED)

    end_run = paragraph.add_run()
    set_run_font(end_run, size=9, color=MUTED)
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    end_run._r.append(end)


def add_hyperlink(paragraph, text: str, url: str, color: str = BLUE):
    part = paragraph.part
    rel_id = part.relate_to(
        url,
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink",
        is_external=True,
    )
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("r:id"), rel_id)
    new_run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")
    r_fonts = OxmlElement("w:rFonts")
    r_fonts.set(qn("w:ascii"), "Calibri")
    r_fonts.set(qn("w:hAnsi"), "Calibri")
    r_pr.append(r_fonts)
    r_color = OxmlElement("w:color")
    r_color.set(qn("w:val"), color)
    r_pr.append(r_color)
    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "single")
    r_pr.append(underline)
    new_run.append(r_pr)
    text_el = OxmlElement("w:t")
    text_el.text = text
    new_run.append(text_el)
    hyperlink.append(new_run)
    paragraph._p.append(hyperlink)


def register_numbering(document: Document, kind: str) -> int:
    numbering = document.part.numbering_part.element
    abstract_ids = [
        int(el.get(qn("w:abstractNumId")))
        for el in numbering.findall(qn("w:abstractNum"))
        if el.get(qn("w:abstractNumId"))
    ]
    num_ids = [
        int(el.get(qn("w:numId")))
        for el in numbering.findall(qn("w:num"))
        if el.get(qn("w:numId"))
    ]
    abstract_id = max(abstract_ids, default=0) + 1
    num_id = max(num_ids, default=0) + 1

    abstract = OxmlElement("w:abstractNum")
    abstract.set(qn("w:abstractNumId"), str(abstract_id))
    nsid = OxmlElement("w:nsid")
    nsid.set(qn("w:val"), f"A5{abstract_id:06X}"[-8:])
    abstract.append(nsid)
    multi = OxmlElement("w:multiLevelType")
    multi.set(qn("w:val"), "singleLevel")
    abstract.append(multi)
    tmpl = OxmlElement("w:tmpl")
    tmpl.set(qn("w:val"), f"B7{abstract_id:06X}"[-8:])
    abstract.append(tmpl)

    lvl = OxmlElement("w:lvl")
    lvl.set(qn("w:ilvl"), "0")
    start = OxmlElement("w:start")
    start.set(qn("w:val"), "1")
    lvl.append(start)
    num_fmt = OxmlElement("w:numFmt")
    num_fmt.set(qn("w:val"), "bullet" if kind == "bullet" else "decimal")
    lvl.append(num_fmt)
    lvl_text = OxmlElement("w:lvlText")
    lvl_text.set(qn("w:val"), "•" if kind == "bullet" else "%1.")
    lvl.append(lvl_text)
    lvl_jc = OxmlElement("w:lvlJc")
    lvl_jc.set(qn("w:val"), "left")
    lvl.append(lvl_jc)
    suff = OxmlElement("w:suff")
    suff.set(qn("w:val"), "tab")
    lvl.append(suff)

    p_pr = OxmlElement("w:pPr")
    tabs = OxmlElement("w:tabs")
    tab = OxmlElement("w:tab")
    tab.set(qn("w:val"), "num")
    tab.set(qn("w:pos"), "720")
    tabs.append(tab)
    p_pr.append(tabs)
    ind = OxmlElement("w:ind")
    ind.set(qn("w:left"), "720")
    ind.set(qn("w:hanging"), "360")
    p_pr.append(ind)
    spacing = OxmlElement("w:spacing")
    spacing.set(qn("w:after"), "160")
    spacing.set(qn("w:line"), "280")
    spacing.set(qn("w:lineRule"), "auto")
    p_pr.append(spacing)
    lvl.append(p_pr)

    r_pr = OxmlElement("w:rPr")
    r_fonts = OxmlElement("w:rFonts")
    r_fonts.set(qn("w:ascii"), "Arial")
    r_fonts.set(qn("w:hAnsi"), "Arial")
    r_fonts.set(qn("w:hint"), "default")
    r_pr.append(r_fonts)
    color = OxmlElement("w:color")
    color.set(qn("w:val"), NAVY)
    r_pr.append(color)
    lvl.append(r_pr)
    abstract.append(lvl)
    numbering.append(abstract)

    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abs_ref = OxmlElement("w:abstractNumId")
    abs_ref.set(qn("w:val"), str(abstract_id))
    num.append(abs_ref)
    numbering.append(num)
    return num_id


def apply_numbering(paragraph, num_id: int):
    p_pr = paragraph._p.get_or_add_pPr()
    num_pr = p_pr.find(qn("w:numPr"))
    if num_pr is None:
        num_pr = OxmlElement("w:numPr")
        p_pr.append(num_pr)
    ilvl = OxmlElement("w:ilvl")
    ilvl.set(qn("w:val"), "0")
    num_id_el = OxmlElement("w:numId")
    num_id_el.set(qn("w:val"), str(num_id))
    num_pr.append(ilvl)
    num_pr.append(num_id_el)


def register_number_instance(document: Document, abstract_num_id: int) -> int:
    numbering = document.part.numbering_part.element
    num_ids = [
        int(el.get(qn("w:numId")))
        for el in numbering.findall(qn("w:num"))
        if el.get(qn("w:numId"))
    ]
    num_id = max(num_ids, default=0) + 1
    num = OxmlElement("w:num")
    num.set(qn("w:numId"), str(num_id))
    abs_ref = OxmlElement("w:abstractNumId")
    abs_ref.set(qn("w:val"), str(abstract_num_id))
    num.append(abs_ref)
    level_override = OxmlElement("w:lvlOverride")
    level_override.set(qn("w:ilvl"), "0")
    start_override = OxmlElement("w:startOverride")
    start_override.set(qn("w:val"), "1")
    level_override.append(start_override)
    num.append(level_override)
    numbering.append(num)
    return num_id


def add_bullet(document: Document, text: str, *, bold_lead: str | None = None):
    p = document.add_paragraph(style="List Bullet")
    p.paragraph_format.left_indent = Inches(0.5)
    p.paragraph_format.first_line_indent = Inches(-0.25)
    p.paragraph_format.space_after = Pt(8)
    p.paragraph_format.line_spacing = 1.167
    if bold_lead and text.startswith(bold_lead):
        set_run_font(p.add_run(bold_lead), bold=True, color=INK)
        set_run_font(p.add_run(text[len(bold_lead):]), color=INK)
    else:
        set_run_font(p.add_run(text), color=INK)
    return p


def add_numbered(document: Document, text: str, num_id: int):
    p = document.add_paragraph()
    apply_numbering(p, num_id)
    set_run_font(p.add_run(text), color=INK)
    return p


def add_numbered_list(document: Document, items: Iterable[str]):
    # Built-in abstractNumId 7 is Word's level-0 decimal list definition.
    # Creating a fresh num instance restarts each semantic sequence at 1.
    num_id = register_number_instance(document, 7)
    for item in items:
        add_numbered(document, item, num_id)


def add_body(document: Document, text: str, *, bold_lead: str | None = None):
    p = document.add_paragraph()
    if bold_lead and text.startswith(bold_lead):
        set_run_font(p.add_run(bold_lead), bold=True, color=INK)
        set_run_font(p.add_run(text[len(bold_lead):]), color=INK)
    else:
        set_run_font(p.add_run(text), color=INK)
    return p


def add_callout(document: Document, label: str, body: str, *, fill: str = PALE_BLUE, accent: str = BLUE):
    table = document.add_table(rows=1, cols=1)
    set_table_geometry(table, [CONTENT_WIDTH_DXA])
    set_table_borders(table, color=accent, size=8)
    cell = table.cell(0, 0)
    set_cell_shading(cell, fill)
    p = cell.paragraphs[0]
    p.paragraph_format.space_after = Pt(3)
    set_run_font(p.add_run(label.upper()), size=9, color=accent, bold=True)
    p2 = cell.add_paragraph()
    p2.paragraph_format.space_after = Pt(0)
    p2.paragraph_format.line_spacing = 1.1
    set_run_font(p2.add_run(body), size=10.5, color=INK, bold=True)
    after = document.add_paragraph()
    after.paragraph_format.space_after = Pt(2)
    return table


def add_heading(document: Document, text: str, level: int = 1):
    p = document.add_paragraph(text, style=f"Heading {level}")
    set_paragraph_keep_with_next(p)
    return p


def add_table(
    document: Document,
    headers: Sequence[str],
    rows: Sequence[Sequence[str]],
    widths_dxa: Sequence[int],
    *,
    header_fill: str = NAVY,
    font_size: float = 9.2,
):
    table = document.add_table(rows=1, cols=len(headers))
    set_table_geometry(table, widths_dxa)
    set_table_borders(table)
    hdr = table.rows[0]
    repeat_table_header(hdr)
    prevent_row_split(hdr)
    for idx, text in enumerate(headers):
        cell = hdr.cells[idx]
        set_cell_shading(cell, header_fill)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_after = Pt(0)
        set_run_font(p.add_run(text), size=9, color=WHITE, bold=True)
    for row_index, row_data in enumerate(rows):
        row = table.add_row()
        prevent_row_split(row)
        if row_index % 2 == 1:
            for cell in row.cells:
                set_cell_shading(cell, "F8FAFB")
        for idx, text in enumerate(row_data):
            cell = row.cells[idx]
            p = cell.paragraphs[0]
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.05
            set_run_font(p.add_run(text), size=font_size, color=INK)
    document.add_paragraph().paragraph_format.space_after = Pt(1)
    return table


def set_alt_text(inline_shape, title: str, description: str):
    doc_pr = inline_shape._inline.docPr
    doc_pr.set("title", title)
    doc_pr.set("descr", description)


def create_flow_image(path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    width, height = 1800, 650
    image = Image.new("RGB", (width, height), f"#{WHITE}")
    draw = ImageDraw.Draw(image)

    font_paths = [
        r"C:\Windows\Fonts\calibrib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
    ]
    regular_paths = [
        r"C:\Windows\Fonts\calibri.ttf",
        r"C:\Windows\Fonts\arial.ttf",
    ]
    bold_path = next((p for p in font_paths if Path(p).exists()), None)
    regular_path = next((p for p in regular_paths if Path(p).exists()), None)
    title_font = ImageFont.truetype(bold_path, 34) if bold_path else ImageFont.load_default()
    box_font = ImageFont.truetype(bold_path, 25) if bold_path else ImageFont.load_default()
    small_font = ImageFont.truetype(regular_path, 20) if regular_path else ImageFont.load_default()

    draw.text((60, 35), "ALUR INTI SETAPAK", font=title_font, fill=f"#{NAVY}")
    draw.text(
        (60, 85),
        "Satu sesi singkat di layar selalu dihubungkan dengan aktivitas nyata dan laporan yang mudah dipahami orang tua.",
        font=small_font,
        fill=f"#{MUTED}",
    )

    labels = [
        ("1", "Orang tua", "Daftar + izin"),
        ("2", "Profil anak", "Minat + usia"),
        ("3", "Asesmen", "Titik awal"),
        ("4", "Misi layar", "8-12 menit"),
        ("5", "Misi nyata", "5-10 menit"),
        ("6", "Hadiah", "Bintang + karya"),
        ("7", "Dashboard", "Bukti + langkah berikut"),
    ]
    fills = [PALE_BLUE, PALE_MINT, PALE_GOLD, PALE_BLUE, PALE_CORAL, PALE_GOLD, PALE_MINT]
    accents = [BLUE, MINT, GOLD, BLUE, CORAL, GOLD, MINT]
    margin_x = 55
    gap = 28
    box_w = 220
    box_h = 230
    y = 210
    for i, (num, title, subtitle) in enumerate(labels):
        x = margin_x + i * (box_w + gap)
        draw.rounded_rectangle(
            [x, y, x + box_w, y + box_h],
            radius=26,
            fill=f"#{fills[i]}",
            outline=f"#{accents[i]}",
            width=4,
        )
        draw.ellipse(
            [x + 82, y + 25, x + 138, y + 81],
            fill=f"#{accents[i]}",
        )
        number_bbox = draw.textbbox((0, 0), num, font=box_font)
        nx = x + 110 - (number_bbox[2] - number_bbox[0]) / 2
        ny = y + 53 - (number_bbox[3] - number_bbox[1]) / 2 - 2
        draw.text((nx, ny), num, font=box_font, fill=f"#{WHITE}")
        title_bbox = draw.textbbox((0, 0), title, font=box_font)
        draw.text(
            (x + box_w / 2 - (title_bbox[2] - title_bbox[0]) / 2, y + 108),
            title,
            font=box_font,
            fill=f"#{NAVY}",
        )
        sub_bbox = draw.textbbox((0, 0), subtitle, font=small_font)
        draw.text(
            (x + box_w / 2 - (sub_bbox[2] - sub_bbox[0]) / 2, y + 160),
            subtitle,
            font=small_font,
            fill=f"#{INK}",
        )
        if i < len(labels) - 1:
            ax1 = x + box_w + 4
            ax2 = x + box_w + gap - 5
            ay = y + box_h / 2
            draw.line([ax1, ay, ax2, ay], fill=f"#{MUTED}", width=5)
            draw.polygon(
                [(ax2, ay), (ax2 - 13, ay - 10), (ax2 - 13, ay + 10)],
                fill=f"#{MUTED}",
            )
    image.save(path, "PNG")


def configure_styles(document: Document):
    styles = document.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    normal._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    normal.font.size = Pt(11)
    normal.font.color.rgb = RGBColor.from_string(INK)
    normal.paragraph_format.space_before = Pt(0)
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.10

    heading_tokens = {
        1: (16, NAVY, 16, 8),
        2: (13, BLUE, 12, 6),
        3: (12, NAVY, 8, 4),
    }
    for level, (size, color, before, after) in heading_tokens.items():
        style = styles[f"Heading {level}"]
        style.font.name = "Calibri"
        style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
        style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor.from_string(color)
        style.paragraph_format.space_before = Pt(before)
        style.paragraph_format.space_after = Pt(after)
        style.paragraph_format.keep_with_next = True
        style.paragraph_format.keep_together = True

    bullet_style = styles["List Bullet"]
    bullet_style.font.name = "Calibri"
    bullet_style._element.rPr.rFonts.set(qn("w:ascii"), "Calibri")
    bullet_style._element.rPr.rFonts.set(qn("w:hAnsi"), "Calibri")
    bullet_style.font.size = Pt(11)
    bullet_style.font.color.rgb = RGBColor.from_string(INK)
    bullet_style.paragraph_format.left_indent = Inches(0.5)
    bullet_style.paragraph_format.first_line_indent = Inches(-0.25)
    bullet_style.paragraph_format.space_after = Pt(8)
    bullet_style.paragraph_format.line_spacing = 1.167


def configure_document(document: Document):
    document.settings.odd_and_even_pages_header_footer = False
    section = document.sections[0]
    section.different_first_page_header_footer = False
    section.page_width = Inches(8.5)
    section.page_height = Inches(11)
    section.top_margin = Inches(1)
    section.right_margin = Inches(1)
    section.bottom_margin = Inches(1)
    section.left_margin = Inches(1)
    section.header_distance = Inches(0.492)
    section.footer_distance = Inches(0.492)

    # Named page-furniture override: no running header. Word's even-page
    # rendering can vary across installations, so the blueprint keeps the
    # top margin clean and uses a quiet page number only.
    for header in (section.header, section.even_page_header, section.first_page_header):
        header_p = header.paragraphs[0]
        header_p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        header_p.paragraph_format.space_after = Pt(0)

    for footer in (section.footer, section.even_page_footer, section.first_page_footer):
        footer_p = footer.paragraphs[0]
        add_page_field(footer_p)

    props = document.core_properties
    props.title = "SETAPAK Golden Blueprint v1.0"
    props.subject = "Blueprint produk aplikasi belajar bertahap untuk anak usia 3-7 tahun"
    props.author = "SETAPAK Product Team"
    props.keywords = "SETAPAK, blueprint, PAUD, literasi, numerasi, PWA, orang tua"
    props.comments = "Baseline produk sebelum wireframe, prototipe, dan coding."


def add_cover(document: Document):
    p = document.add_paragraph()
    p.paragraph_format.space_before = Pt(24)
    p.paragraph_format.space_after = Pt(3)
    set_run_font(p.add_run("PRODUCT GOLDEN BLUEPRINT"), size=10, color=BLUE, bold=True)

    p = document.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    set_run_font(p.add_run("SETAPAK"), size=30, color=NAVY, bold=True)

    p = document.add_paragraph()
    p.paragraph_format.space_after = Pt(4)
    set_run_font(
        p.add_run("Aplikasi perjalanan belajar bertahap untuk anak usia 3-7 tahun"),
        size=15,
        color=INK,
        bold=True,
    )

    p = document.add_paragraph()
    p.paragraph_format.space_after = Pt(18)
    set_run_font(p.add_run("“Belajar Bertahap, Tumbuh Hebat”"), size=12.5, color=MINT, italic=True)
    set_paragraph_bottom_border(p, color=GOLD, size=18)

    metadata = [
        ("Versi", "1.0 - baseline produk"),
        ("Tanggal", "26 Juli 2026"),
        ("Fokus awal", "MVP anak usia 4-5 tahun, Bahasa Indonesia"),
        ("Status", "Siap menjadi acuan wireframe dan validasi produk"),
        ("Aset merek", "Nama, tagline, dan konsep logo sudah disetujui; file logo final akan ditanamkan pada tahap desain UI"),
    ]
    for label, value in metadata:
        p = document.add_paragraph()
        p.paragraph_format.space_after = Pt(3)
        set_run_font(p.add_run(f"{label}: "), size=10.5, color=NAVY, bold=True)
        set_run_font(p.add_run(value), size=10.5, color=INK)

    document.add_paragraph().paragraph_format.space_after = Pt(4)
    add_callout(
        document,
        "Keputusan inti",
        "Versi pertama SETAPAK tidak mencoba mengajarkan semua hal sekaligus. MVP membuktikan satu perjalanan: orang tua membuat profil, anak mendapat titik awal, menyelesaikan misi singkat, melakukan praktik nyata, lalu orang tua melihat bukti kemajuan dan rekomendasi langkah berikutnya.",
        fill=PALE_GOLD,
        accent=GOLD,
    )

    add_heading(document, "Cara menggunakan dokumen ini", 2)
    add_body(
        document,
        "Dokumen ini adalah sumber keputusan utama untuk product owner, desainer, pengembang, penyusun materi, dan penguji keluarga. Perubahan besar pada sasaran pengguna, struktur milestone, fitur wajib, atau data anak harus dicatat sebagai revisi blueprint.",
    )
    document.add_page_break()


def add_product_strategy(document: Document):
    add_heading(document, "1. Arah Produk dan North Star", 1)
    add_heading(document, "1.1 Pernyataan produk", 2)
    add_body(
        document,
        "SETAPAK membantu anak mengembangkan kemampuan fondasi secara bertahap melalui permainan singkat dan aktivitas nyata, sambil memberi orang tua gambaran yang jelas tentang apa yang sudah dicoba, bukti yang terlihat, dan langkah pendampingan berikutnya.",
    )

    add_heading(document, "1.2 North Star", 2)
    add_callout(
        document,
        "North Star",
        "Setiap minggu, anak menyelesaikan rangkaian layar + aktivitas nyata yang sesuai titik belajarnya, dan orang tua memahami satu kemajuan serta satu langkah lanjutan.",
        fill=PALE_BLUE,
        accent=BLUE,
    )

    add_heading(document, "1.3 Prinsip produk yang tidak boleh dilanggar", 2)
    principles = [
        ("Bermain lebih dahulu. ", "Misi terasa seperti petualangan, bukan lembar ujian digital."),
        ("Bertahap, bukan berdasarkan lomba umur. ", "Anak maju setelah menunjukkan kesiapan; rentang usia hanya menjadi petunjuk awal."),
        ("Layar harus kembali ke dunia nyata. ", "Setiap paket belajar memuat aktivitas berbicara, bergerak, menggambar, membaca buku, atau menghitung benda."),
        ("Orang tua menjadi pendamping. ", "Dashboard menjelaskan tindakan sederhana, bukan hanya skor."),
        ("Tidak mempermalukan anak. ", "Tidak ada label gagal, bodoh, tertinggal, atau peringkat publik."),
        ("Privasi sejak awal. ", "Data anak minimum, akun dikendalikan orang tua, tanpa iklan bertarget dan tanpa fitur sosial publik."),
        ("Sesi sengaja dibatasi. ", "Desain tidak mengejar waktu layar maksimum; jeda dan penghentian sesi merupakan bagian dari pengalaman."),
    ]
    for lead, rest in principles:
        add_bullet(document, lead + rest, bold_lead=lead)

    add_heading(document, "1.4 Hasil yang ingin dicapai", 2)
    add_table(
        document,
        ["Penerima manfaat", "Hasil utama", "Bukti yang terlihat"],
        [
            ["Anak", "Merasa mampu, penasaran, dan mau mencoba langkah berikutnya.", "Misi selesai, karya/rekaman aktivitas, penguasaan meningkat tanpa tekanan."],
            ["Orang tua", "Mengerti kemampuan anak dan tahu cara mendampingi.", "Ringkasan mingguan, contoh bukti, rekomendasi aktivitas rumah."],
            ["Tim produk", "Mengetahui aktivitas mana yang efektif dan mudah dipahami.", "Penyelesaian misi, pola bantuan, umpan balik orang tua, masalah penggunaan."],
        ],
        [1900, 3560, 3900],
    )

    add_heading(document, "1.5 Yang bukan tujuan SETAPAK", 2)
    non_goals = [
        "Bukan alat diagnosis perkembangan, psikologi, disleksia, ADHD, atau kondisi medis.",
        "Bukan pengganti orang tua, guru, bermain bebas, buku fisik, aktivitas motorik, atau interaksi sosial.",
        "Bukan program percepatan yang memaksa semua anak membaca lancar pada usia yang sama.",
        "Bukan permainan tanpa akhir, sistem peringkat antaranak, media sosial anak, atau tempat iklan.",
        "Bukan peluncuran penuh untuk usia 3-7 tahun pada versi pertama.",
    ]
    for item in non_goals:
        add_bullet(document, item)


def add_users_and_scope(document: Document):
    add_heading(document, "2. Pengguna Utama dan Masalah yang Diselesaikan", 1)
    add_table(
        document,
        ["Pengguna", "Tujuan", "Hambatan saat ini", "Kebutuhan SETAPAK"],
        [
            [
                "Anak usia 4-5 tahun (fokus MVP)",
                "Belajar melalui bermain dan merasa berhasil.",
                "Mudah bosan, belum membaca instruksi, kemampuan beragam.",
                "Instruksi audio/visual, satu tugas per layar, umpan balik hangat, sesi pendek.",
            ],
            [
                "Orang tua/wali",
                "Mengetahui perkembangan dan cara mendampingi.",
                "Bingung memilih aplikasi, sulit menilai kemajuan, waktu terbatas.",
                "Titik awal, bukti sederhana, laporan ringkas, aktivitas rumah yang praktis.",
            ],
            [
                "Tim konten/admin (internal)",
                "Menjaga aktivitas aman, bertahap, dan konsisten.",
                "Konten mudah melebar dan sulit diperbarui.",
                "Pustaka milestone, template aktivitas, status draf-review-terbit.",
            ],
        ],
        [1800, 2200, 2500, 2860],
        font_size=8.7,
    )

    add_heading(document, "3. Ruang Lingkup MVP", 1)
    add_callout(
        document,
        "Batas MVP",
        "Satu akun orang tua, maksimal dua profil anak, fokus materi usia awal 4-5 tahun, 12 misi inti, satu dashboard kemajuan, satu laporan mingguan, dan PWA yang dapat dipasang.",
        fill=PALE_MINT,
        accent=MINT,
    )

    add_heading(document, "3.1 Fitur wajib untuk anak", 2)
    child_features = [
        "Profil anak sederhana: nama panggilan, rentang usia, avatar, dan minat.",
        "Asesmen awal berbentuk permainan singkat untuk menentukan titik mulai.",
        "Peta perjalanan SETAPAK dengan jalur yang terbuka bertahap.",
        "Mesin aktivitas yang mendukung pilih gambar, seret-pasang, dengar-jawab, urutkan, dan tracing sederhana.",
        "Misi layar 8-12 menit dengan indikator kemajuan yang tenang.",
        "Misi nyata 5-10 menit yang dikerjakan bersama orang tua.",
        "Hadiah nonkomersial: bintang, lencana, koleksi karya, dan dekorasi peta.",
        "Tombol bantuan, ulangi instruksi, jeda, dan selesai tanpa hukuman.",
    ]
    for item in child_features:
        add_bullet(document, item)

    add_heading(document, "3.2 Fitur wajib untuk orang tua", 2)
    parent_features = [
        "Akun dan gerbang PIN untuk memisahkan area orang tua dari area anak.",
        "Persetujuan pemrosesan data dan pengaturan privasi.",
        "Profil anak serta hasil asesmen awal yang dijelaskan dengan bahasa sederhana.",
        "Dashboard: perjalanan, milestone dicoba/dikuasai/perlu bantuan, durasi, dan bukti aktivitas.",
        "Rekomendasi satu “Langkah Berikutnya” yang dapat dilakukan di rumah.",
        "Laporan mingguan yang dapat dibaca dalam kurang dari dua menit.",
        "Pengaturan batas sesi, suara, notifikasi, dan penghapusan data.",
    ]
    for item in parent_features:
        add_bullet(document, item)

    add_heading(document, "3.3 Fitur yang sengaja ditunda", 2)
    add_body(
        document,
        "Portal sekolah/guru, kelas langsung, AI tutor percakapan bebas, pengenalan suara otomatis, marketplace, komunitas publik, kompetisi antaranak, langganan berbayar, banyak bahasa, serta aplikasi native App Store/Play Store ditunda sampai MVP terbukti aman dan berguna.",
    )


def add_learning_framework(document: Document):
    add_heading(document, "4. Golden Learning Framework", 1)
    add_callout(
        document,
        "Batas edukatif",
        "Milestone SETAPAK adalah peta pengalaman belajar, bukan batas perkembangan berdasarkan umur dan bukan alat diagnosis. Jika orang tua memiliki kekhawatiran perkembangan, aplikasi mengarahkan mereka untuk berdiskusi dengan guru atau tenaga profesional.",
        fill=PALE_CORAL,
        accent=CORAL,
    )

    add_heading(document, "4.1 Status perkembangan yang digunakan", 2)
    add_table(
        document,
        ["Status", "Makna", "Aturan produk"],
        [
            ["Belum dicoba", "Anak belum mendapat kesempatan mencoba.", "Jangan ditafsirkan sebagai belum mampu."],
            ["Sedang dikenalkan", "Anak melihat contoh dan mencoba dengan banyak bantuan.", "Berikan demonstrasi, suara, dan pilihan sederhana."],
            ["Mulai berkembang", "Anak kadang berhasil dengan sedikit bantuan.", "Ulangi dalam konteks berbeda; jangan buru-buru naik."],
            ["Cukup mandiri", "Anak sering berhasil tanpa bantuan pada beberapa kesempatan.", "Buka variasi dan aplikasi di dunia nyata."],
            ["Konsisten", "Anak menunjukkan kemampuan pada waktu dan konteks berbeda.", "Tawarkan langkah berikut tanpa menghapus kesempatan mengulang."],
        ],
        [1700, 3300, 4360],
        font_size=8.9,
    )

    add_heading(document, "4.2 Jalur belajar 3-7 tahun", 2)
    add_table(
        document,
        ["Dunia", "Fokus pengalaman", "Contoh kemampuan", "Catatan akses"],
        [
            ["1. Siap Menjelajah", "Bahasa lisan, perhatian, motorik, membedakan.", "Mendengar cerita, mengikuti instruksi 1 langkah, mencocokkan bentuk.", "Terbuka untuk pemanasan dan asesmen."],
            ["2. Kenal Tanda", "Simbol, bunyi, bentuk, jumlah kecil.", "Mengenali nama sendiri, beberapa huruf, kuantitas 1-5.", "Fokus utama awal MVP."],
            ["3. Bunyi & Jumlah", "Kesadaran bunyi, urutan, angka.", "Bunyi awal, hitung 1-10, cocok angka dengan benda.", "Fokus utama awal MVP."],
            ["4. Rangkai & Tulis", "Suku kata, kata sederhana, bentuk huruf/angka.", "Menggabungkan bunyi, menulis nama, pola dan operasi konkret.", "Dibuka setelah bukti kesiapan."],
            ["5. Baca & Pecahkan", "Kalimat, cerita, masalah numerasi sederhana.", "Membaca kalimat pendek, menjelaskan, tambah-kurang dengan benda.", "Tahap lanjutan setelah MVP."],
        ],
        [1550, 2400, 3370, 2040],
        font_size=8.7,
    )

    add_heading(document, "4.3 Lima jalur kemampuan", 2)
    tracks = [
        ("Bahasa dan komunikasi. ", "Mendengar, berbicara, kosakata, bercerita, memahami instruksi, dan mengungkapkan ide."),
        ("Pra-literasi dan membaca. ", "Kesadaran cetak, rima/bunyi, huruf, hubungan bunyi-simbol, kata, lalu kalimat."),
        ("Pra-menulis dan motorik halus. ", "Garis, bentuk, koordinasi, arah goresan, huruf/angka, dan karya tangan."),
        ("Numerasi dan logika. ", "Jumlah, hitung, perbandingan, pola, bentuk, posisi, ukuran, dan pemecahan masalah."),
        ("Kebiasaan belajar. ", "Memilih, mencoba kembali, meminta bantuan, berhenti saat lelah, dan menyelesaikan aktivitas bersama."),
    ]
    for lead, rest in tracks:
        add_bullet(document, lead + rest, bold_lead=lead)

    add_heading(document, "4.4 Dua belas misi awal MVP", 2)
    mission_rows = [
        ["01", "Cari yang Sama", "Mencocokkan gambar/bentuk.", "Cari dua benda serupa di rumah."],
        ["02", "Ikuti Jejak", "Mengikuti instruksi 1-2 langkah.", "Ambil benda lalu letakkan sesuai arahan."],
        ["03", "Cerita Pendek", "Mendengar dan memilih kejadian.", "Ceritakan ulang dengan gambar."],
        ["04", "Bunyi Pertama", "Mengenali bunyi awal kata.", "Berburu benda dengan bunyi tertentu."],
        ["05", "Namaku", "Mengenali bentuk nama sendiri.", "Susun kartu huruf nama."],
        ["06", "Pasangan Huruf", "Mencocokkan bentuk huruf yang sama.", "Cari huruf pada kemasan/buku."],
        ["07", "Garis Petualang", "Tracing garis lurus, lengkung, zigzag.", "Menggambar jalur dengan krayon."],
        ["08", "Dunia Bentuk", "Mengenali lingkaran, segitiga, persegi.", "Buat gambar dari bentuk kertas."],
        ["09", "Hitung 1-5", "Korespondensi satu-satu.", "Hitung lima benda nyata."],
        ["10", "Angka & Benda", "Mencocokkan lambang angka dengan jumlah.", "Pasangkan kartu angka dan balok."],
        ["11", "Teruskan Pola", "Melanjutkan pola AB sederhana.", "Buat pola warna dari benda rumah."],
        ["12", "Pesta Setapak", "Menggabungkan bahasa, simbol, dan jumlah.", "Mini proyek bersama orang tua."],
    ]
    add_table(
        document,
        ["No.", "Misi", "Kemampuan layar", "Jembatan aktivitas nyata"],
        mission_rows,
        [650, 1900, 3200, 3610],
        font_size=8.5,
    )

    add_heading(document, "4.5 Aturan adaptasi sederhana", 2)
    adaptation_rules = [
        "Mulai dari asesmen singkat, tetapi orang tua dapat memilih “mulai dari dasar”.",
        "Dua keberhasilan pada variasi berbeda membuka misi berikutnya; satu keberhasilan tidak langsung dianggap konsisten.",
        "Jika anak dua kali membutuhkan banyak bantuan, sistem menawarkan contoh lebih sederhana atau jeda—bukan menurunkan skor.",
        "Misi lama tetap dapat diulang dari koleksi; tidak ada jalur terkunci permanen.",
        "Rekomendasi menggunakan kombinasi hasil, bantuan, waktu, pilihan anak, dan konfirmasi orang tua.",
    ]
    for item in adaptation_rules:
        add_bullet(document, item)


def add_flow_and_screens(document: Document):
    add_heading(document, "5. Alur Utama Penggunaan", 1)
    create_flow_image(FLOW_IMAGE)
    p = document.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    shape = p.add_run().add_picture(str(FLOW_IMAGE), width=Inches(6.45))
    set_alt_text(
        shape,
        "Alur inti SETAPAK",
        "Diagram tujuh langkah: orang tua, profil anak, asesmen, misi layar, misi nyata, hadiah, dan dashboard.",
    )
    p.paragraph_format.space_after = Pt(8)

    add_heading(document, "5.1 Alur orang tua pertama kali", 2)
    parent_flow = [
        "Membuka aplikasi dan memahami janji produk serta batas penggunaannya.",
        "Membuat akun, menyetujui privasi, lalu mengatur PIN area orang tua.",
        "Membuat profil anak dan memilih minat tanpa memasukkan data yang tidak perlu.",
        "Mendampingi asesmen awal 5-7 menit.",
        "Membaca titik awal dan satu rekomendasi sederhana.",
        "Menyerahkan perangkat ke anak pada area yang aman.",
    ]
    add_numbered_list(document, parent_flow)

    add_heading(document, "5.2 Alur satu sesi anak", 2)
    child_flow = [
        "Anak memilih satu misi dari Peta SETAPAK.",
        "Karakter suara menjelaskan tujuan dengan satu instruksi.",
        "Anak mencoba 3-5 aktivitas kecil dengan bantuan bertingkat.",
        "Sistem menutup sesi layar dan mengajak melakukan misi nyata.",
        "Anak memperoleh bintang/karya; tidak ada penalti bila berhenti.",
        "Orang tua menerima ringkasan singkat dan langkah lanjutan.",
    ]
    add_numbered_list(document, child_flow)

    add_heading(document, "6. Peta Layar MVP", 1)
    screen_rows = [
        ["S01", "Splash & pengantar", "Bersama", "Logo, tagline, masuk/daftar, ringkasan manfaat."],
        ["S02", "Daftar/masuk", "Orang tua", "Email/OTP, persetujuan, pemulihan akses."],
        ["S03", "PIN orang tua", "Orang tua", "Membuka dashboard dan pengaturan sensitif."],
        ["S04", "Profil anak", "Orang tua", "Nama panggilan, usia, avatar, minat, batas sesi."],
        ["S05", "Asesmen awal", "Bersama", "5-7 aktivitas, tombol bantuan/jeda, tanpa label gagal."],
        ["S06", "Beranda anak", "Anak", "Sapaan, lanjutkan misi, koleksi, indikator sesi."],
        ["S07", "Peta SETAPAK", "Anak", "Dunia, misi terbuka, misi ulang, jejak pencapaian."],
        ["S08", "Aktivitas", "Anak", "Satu tugas per layar, audio, bantuan, umpan balik."],
        ["S09", "Misi nyata", "Bersama", "Instruksi rumah, timer opsional, tandai selesai/karya."],
        ["S10", "Hadiah & refleksi", "Anak", "Bintang/lencana, pilih perasaan, selesai."],
        ["S11", "Dashboard", "Orang tua", "Kemajuan, bukti, durasi, langkah berikutnya."],
        ["S12", "Laporan mingguan", "Orang tua", "Ringkasan, hal yang disukai, dukungan rumah."],
        ["S13", "Pengaturan & privasi", "Orang tua", "Notifikasi, suara, data, bantuan, hapus akun/data."],
    ]
    add_table(
        document,
        ["ID", "Layar", "Pengguna", "Isi minimum / kriteria utama"],
        screen_rows,
        [650, 1950, 1400, 5360],
        font_size=8.5,
    )


def add_requirements_and_data(document: Document):
    add_heading(document, "7. Persyaratan Produk", 1)
    requirement_rows = [
        ["P0", "Keselamatan anak", "Area anak tidak memiliki tautan keluar, pembelian, iklan, atau percakapan publik.", "Wajib sebelum pilot"],
        ["P0", "Sesi", "Orang tua dapat menetapkan batas; sistem menawarkan selesai setelah misi singkat.", "Wajib sebelum pilot"],
        ["P0", "Aksesibilitas", "Instruksi audio, teks ringkas, target sentuh besar, kontras memadai, tanpa bergantung pada warna saja.", "Wajib sebelum pilot"],
        ["P0", "Progress", "Percobaan, bantuan, bukti, dan status milestone tersimpan secara konsisten.", "Wajib sebelum pilot"],
        ["P0", "Privasi", "Persetujuan, minimisasi data, ekspor/hapus data, penyimpanan aman.", "Wajib sebelum pilot"],
        ["P0", "Offline dasar", "Peta dan misi yang sudah diunduh tetap dapat dimainkan; sinkron saat kembali online.", "Wajib rilis MVP"],
        ["P1", "Laporan", "Ringkasan mingguan dan rekomendasi aktivitas nyata.", "Wajib rilis MVP"],
        ["P1", "Konten internal", "Tim dapat mengubah urutan, teks, audio, dan kriteria aktivitas tanpa merilis aplikasi baru.", "Setelah 12 misi stabil"],
        ["P2", "Native mobile", "PWA dibungkus dengan Capacitor untuk Android/iOS.", "Setelah validasi MVP"],
    ]
    add_table(
        document,
        ["Prior.", "Area", "Persyaratan", "Gerbang"],
        requirement_rows,
        [850, 1600, 4860, 2050],
        font_size=8.4,
    )

    document.add_page_break()
    add_heading(document, "8. Model Data Minimum", 1)
    entity_rows = [
        ["parent_accounts", "Akun pengendali orang tua.", "id, email/phone, auth_provider, created_at"],
        ["consents", "Catatan persetujuan dan versi kebijakan.", "parent_id, policy_version, status, timestamp"],
        ["child_profiles", "Profil minimum anak.", "id, parent_id, nickname, age_band, avatar, interests"],
        ["milestones", "Definisi kemampuan dan urutan.", "id, track, level, title, evidence_rule"],
        ["activities", "Konten misi dan hubungan milestone.", "id, type, payload, milestone_id, version, status"],
        ["attempts", "Percobaan aktivitas.", "child_id, activity_id, result, assistance, duration, timestamp"],
        ["milestone_progress", "Ringkasan status per anak.", "child_id, milestone_id, status, confidence, updated_at"],
        ["evidence", "Bukti opsional dari aktivitas nyata.", "child_id, milestone_id, kind, storage_path, parent_note"],
        ["rewards", "Koleksi hadiah nonkomersial.", "child_id, reward_type, source, earned_at"],
        ["weekly_summaries", "Ringkasan yang siap ditampilkan.", "child_id, period, highlights, next_step"],
    ]
    add_table(
        document,
        ["Entitas", "Fungsi", "Kolom minimum"],
        entity_rows,
        [2200, 3100, 4060],
        font_size=8.4,
    )

    add_heading(document, "8.1 Aturan privasi dan keamanan", 2)
    privacy_rules = [
        "Nama lengkap, sekolah, alamat, tanggal lahir lengkap, dan lokasi tidak diperlukan pada MVP.",
        "Nama panggilan dan rentang usia lebih aman daripada identitas lengkap.",
        "Foto/video bukti bersifat opsional dan hanya terlihat pada akun orang tua.",
        "Area orang tua diproteksi PIN; aksi hapus/ekspor data memerlukan autentikasi ulang.",
        "Tidak menggunakan data anak untuk iklan, profil pemasaran, atau pelatihan model pihak ketiga tanpa dasar hukum dan persetujuan yang sesuai.",
        "Log analitik memakai identifier pseudonim dan tidak menyimpan isi foto/audio anak.",
        "Retensi data, cadangan, akses staf, insiden, dan penghapusan harus ditulis sebelum pilot publik.",
    ]
    for item in privacy_rules:
        add_bullet(document, item)


def add_architecture_and_metrics(document: Document):
    add_heading(document, "9. Arsitektur Teknis yang Dikunci untuk MVP", 1)
    add_callout(
        document,
        "Keputusan arsitektur",
        "React + Vite + TypeScript sebagai PWA; Supabase untuk autentikasi, PostgreSQL, penyimpanan, dan fungsi backend; Cloudflare Pages untuk hosting; Capacitor baru ditambahkan setelah MVP web tervalidasi.",
        fill=PALE_BLUE,
        accent=BLUE,
    )

    architecture = [
        ("Frontend. ", "React + Vite cocok untuk pengalaman permainan berbasis komponen, ringan, dan dapat dikembangkan sebagai PWA."),
        ("Desain UI. ", "Komponen aksesibel dan design token SETAPAK; Tailwind CSS boleh digunakan untuk konsistensi dan kecepatan."),
        ("Backend. ", "Supabase Auth, PostgreSQL, Storage, Row Level Security, serta Edge Functions untuk logika sensitif."),
        ("Offline. ", "Service worker menyimpan shell aplikasi dan paket misi; antrean lokal menyinkronkan attempt saat online."),
        ("Hosting. ", "Cloudflare Pages untuk build awal; lingkungan preview terpisah dari produksi."),
        ("Mobile. ", "Capacitor membungkus basis kode yang sama setelah UX PWA dan kebijakan toko aplikasi siap."),
        ("Observability. ", "Pelaporan error tanpa konten pribadi anak; metrik produk berbasis peristiwa yang diminimalkan."),
    ]
    for lead, rest in architecture:
        add_bullet(document, lead + rest, bold_lead=lead)

    add_heading(document, "9.1 Batas teknis MVP", 2)
    add_body(
        document,
        "Aplikasi harus berjalan baik pada ponsel Android kelas menengah, layar kecil, jaringan tidak stabil, dan mode suara mati. Satu paket misi tidak boleh membutuhkan unduhan media besar. Video panjang, animasi berat, dan ketergantungan koneksi terus-menerus dihindari.",
    )

    add_heading(document, "10. Ukuran Keberhasilan dan Rencana Pilot", 1)
    add_body(
        document,
        "Target berikut adalah hipotesis internal untuk pilot, bukan janji dampak pendidikan. Target direvisi setelah observasi keluarga dan review ahli PAUD.",
    )
    metric_rows = [
        ["Aktivasi", "Orang tua menyelesaikan akun, profil, izin, dan asesmen.", ">= 80% peserta pilot"],
        ["Penggunaan awal", "Anak menyelesaikan tiga misi dalam tujuh hari.", ">= 70% peserta pilot"],
        ["Kejelasan", "Orang tua dapat menjelaskan kemampuan dan langkah berikut.", ">= 80% setelah membaca laporan"],
        ["Jembatan nyata", "Sedikitnya satu aktivitas rumah ditandai selesai per minggu.", ">= 60% keluarga"],
        ["Durasi sehat", "Mayoritas sesi berada pada rentang desain 8-15 menit.", ">= 85% sesi"],
        ["Kualitas", "Crash-free sessions dan tidak ada kehilangan progress.", ">= 99% / 0 insiden kehilangan"],
        ["Keselamatan", "Insiden privasi, pembelian, iklan, atau tautan keluar pada area anak.", "0 insiden kritis"],
    ]
    add_table(
        document,
        ["Dimensi", "Indikator", "Target pilot"],
        metric_rows,
        [1600, 5060, 2700],
        font_size=8.7,
    )

    add_heading(document, "10.1 Desain pilot", 2)
    pilot_steps = [
        "Review blueprint dan milestone oleh minimal satu pendidik PAUD serta satu orang tua.",
        "Uji prototipe klik dengan 5 orang tua sebelum coding penuh.",
        "Uji tugas terpantau dengan 5-10 anak bersama orang tua; amati kebingungan, bantuan, emosi, dan perpindahan layar.",
        "Pilot rumah selama 2 minggu pada 10-20 keluarga setelah keamanan dan privasi diperiksa.",
        "Wawancara penutup; revisi konten, UI, aturan adaptasi, dan laporan.",
        "Putuskan lanjut, revisi besar, atau hentikan fitur berdasarkan bukti—bukan hanya jumlah unduhan.",
    ]
    add_numbered_list(document, pilot_steps)


def add_roadmap_and_gates(document: Document):
    document.add_page_break()
    add_heading(document, "11. Roadmap Delapan Minggu", 1)
    roadmap_rows = [
        ["1", "Blueprint & konten", "Kunci scope, prinsip, 12 misi, istilah status.", "Blueprint disetujui."],
        ["2", "Wireframe & design system", "13 layar, navigasi, warna, tipografi, audio.", "Prototipe klik siap."],
        ["3", "Fondasi teknis", "Repo, CI, PWA shell, autentikasi, profil, privasi.", "Onboarding lengkap."],
        ["4", "Mesin aktivitas", "Komponen aktivitas, bantuan, event attempt, 4 misi.", "Alur anak end-to-end."],
        ["5", "Peta & progress", "Peta, milestone, hadiah, 8 misi tambahan.", "12 misi terhubung progress."],
        ["6", "Dashboard & offline", "Dashboard, laporan, misi nyata, cache/sinkron.", "MVP feature-complete."],
        ["7", "QA & pilot terpantau", "Aksesibilitas, perangkat, keamanan, 5-10 keluarga.", "Tidak ada blocker P0."],
        ["8", "Perbaikan & beta tertutup", "Perbaikan temuan dan pilot rumah 2 minggu.", "Keputusan beta berikut."],
    ]
    add_table(
        document,
        ["Minggu", "Fokus", "Keluaran", "Gerbang selesai"],
        roadmap_rows,
        [850, 1800, 4060, 2650],
        font_size=8.4,
    )

    add_heading(document, "12. Definition of Done", 1)
    dod_sections = [
        (
            "Blueprint selesai",
            [
                "Scope dan non-scope disetujui.",
                "12 misi memiliki milestone, bukti, dan aktivitas nyata.",
                "Alur orang tua/anak serta 13 layar tidak memiliki celah kritis.",
                "Aturan privasi dan keselamatan disetujui sebelum pengumpulan data.",
            ],
        ),
        (
            "Prototipe selesai",
            [
                "Seluruh alur inti dapat diklik tanpa penjelasan dari desainer.",
                "Teks/audio dipahami anak dengan bantuan minimal.",
                "Orang tua menemukan dashboard dan langkah berikut dalam <= 30 detik.",
                "Masalah besar dari 5 uji orang tua telah diperbaiki.",
            ],
        ),
        (
            "MVP siap pilot",
            [
                "P0/P1 selesai dan diuji pada perangkat sasaran.",
                "Tidak ada tautan keluar, pembelian, iklan, atau data sensitif di area anak.",
                "Progress tetap benar setelah offline, logout, dan sinkron ulang.",
                "Penghapusan data, PIN, consent, error logging, dan pemulihan akun teruji.",
                "Minimal satu pendidik PAUD meninjau konten dan bahasa laporan.",
            ],
        ),
    ]
    for heading, items in dod_sections:
        add_heading(document, heading, 2)
        for item in items:
            add_bullet(document, item)

    document.add_page_break()
    add_heading(document, "13. Sprint Pertama: Langkah yang Dikerjakan Sekarang", 1)
    sprint = [
        "Setujui blueprint v1.0 sebagai baseline.",
        "Masukkan file logo final (PNG transparan dan versi vektor bila tersedia).",
        "Buat design token: warna, tipografi, radius, ikon, ukuran sentuh, suara, dan gaya ilustrasi.",
        "Buat wireframe S01-S13, dimulai dari onboarding, beranda anak, aktivitas, dan dashboard.",
        "Tulis spesifikasi rinci empat misi pertama: tujuan, instruksi audio, keadaan bantuan, bukti, dan aturan selesai.",
        "Buat prototipe klik dan uji dengan lima orang tua.",
        "Setelah alur lolos, buat repository aplikasi dan skema database awal.",
    ]
    add_numbered_list(document, sprint)

    add_callout(
        document,
        "Keluaran berikutnya",
        "SETAPAK UI/UX Wireframe Pack v1: diagram navigasi, wireframe 13 layar, design token awal, dan spesifikasi empat misi pertama.",
        fill=PALE_GOLD,
        accent=GOLD,
    )

    add_heading(document, "13.1 Checklist persetujuan baseline", 2)
    add_table(
        document,
        ["Area", "Peninjau yang dibutuhkan", "Status awal"],
        [
            ["Scope MVP", "Product owner", "Siap ditinjau"],
            ["Golden Learning Framework", "Pendidik PAUD", "Wajib review"],
            ["Privasi dan keselamatan", "Product owner + penasihat hukum", "Wajib review"],
            ["Arsitektur teknis", "Tech lead", "Siap ditinjau"],
            ["Mulai wireframe", "Product owner", "Menunggu blueprint disetujui"],
        ],
        [2800, 3760, 2800],
        font_size=8.8,
    )


def add_sources(document: Document):
    document.add_page_break()
    add_heading(document, "Lampiran A. Dasar Acuan", 1)
    add_body(
        document,
        "Blueprint ini menerjemahkan acuan pendidikan menjadi keputusan produk. SETAPAK tetap memerlukan review pendidik PAUD, validasi keluarga, serta kajian hukum privasi sebelum peluncuran publik.",
    )

    sources = [
        (
            "Kementerian Pendidikan Dasar dan Menengah - Panduan Capaian Pembelajaran Fase Fondasi, Edisi Revisi 2025",
            "https://repositori.kemendikdasmen.go.id/33597/",
            "Acuan pembelajaran PAUD yang holistik, bermakna, berbasis bermain, dan tidak menyempitkan literasi-numerasi menjadi calistung semata.",
        ),
        (
            "Kemendikdasmen - Modul Transisi PAUD ke SD yang Menyenangkan",
            "https://ditsd.kemendikdasmen.go.id/transisipaudsd/modul",
            "Acuan membangun kemampuan fondasi secara bertahap dan menyusun asesmen serta laporan yang mudah dipahami orang tua.",
        ),
        (
            "World Health Organization - Guidelines on physical activity, sedentary behaviour and sleep for children under 5 years of age",
            "https://www.who.int/publications/i/item/9789241550536",
            "Acuan agar produk tidak mendorong sedentary screen time berlebihan dan tetap mengutamakan aktivitas fisik, tidur, serta bermain.",
        ),
        (
            "American Academy of Pediatrics - Guidance for parents managing young children's media use",
            "https://publications.aap.org/aapnews/news/12960/Policy-addresses-how-to-help-parents-manage-young",
            "Acuan memilih konten berkualitas, penggunaan bersama orang tua, dan menghubungkan pembelajaran layar dengan dunia nyata.",
        ),
    ]
    for idx, (title, url, note) in enumerate(sources, start=1):
        p = document.add_paragraph()
        p.paragraph_format.space_after = Pt(2)
        set_run_font(p.add_run(f"{idx}. "), size=10, color=NAVY, bold=True)
        add_hyperlink(p, title, url)
        p2 = document.add_paragraph()
        p2.paragraph_format.left_indent = Inches(0.25)
        p2.paragraph_format.space_after = Pt(8)
        set_run_font(p2.add_run(note), size=9.5, color=MUTED)

    add_heading(document, "Lampiran B. Keputusan yang Masih Terbuka", 1)
    open_decisions = [
        "File logo final dan format aset merek yang akan dipakai pada UI.",
        "Metode login awal: email OTP, nomor telepon, atau keduanya.",
        "Apakah MVP mengizinkan dua profil anak atau hanya satu.",
        "Apakah bukti foto diaktifkan pada pilot atau ditunda untuk mengurangi risiko privasi.",
        "Gaya karakter suara: orang dewasa hangat, karakter anak, atau narator netral.",
        "Nama lima dunia belajar dan karakter/tema visualnya.",
        "Model bisnis setelah validasi; MVP tidak menampilkan pembelian di area anak.",
    ]
    for item in open_decisions:
        add_bullet(document, item)

    p = document.add_paragraph()
    p.paragraph_format.space_before = Pt(16)
    p.paragraph_format.space_after = Pt(0)
    set_paragraph_bottom_border(p, color=GOLD, size=16)
    set_run_font(
        p.add_run("SETAPAK  •  Belajar Bertahap, Tumbuh Hebat"),
        size=10,
        color=NAVY,
        bold=True,
    )


def build_document():
    QA_DIR.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)

    document = Document()
    configure_styles(document)
    configure_document(document)

    add_cover(document)
    add_product_strategy(document)
    add_users_and_scope(document)
    add_learning_framework(document)
    add_flow_and_screens(document)
    add_requirements_and_data(document)
    add_architecture_and_metrics(document)
    add_roadmap_and_gates(document)
    add_sources(document)

    document.save(OUT)
    print(OUT)


if __name__ == "__main__":
    build_document()
