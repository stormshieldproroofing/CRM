#!/usr/bin/env python3
"""Builds StormShield_Contract.pdf — the fillable Contract Confirmation template
(page 1: work order, specs, payment, authorization; page 2: terms & conditions).

The CRM fills the AcroForm fields by name (crm-contract.js), draws the homeowner's
initials / signatures on the "spot" fields, then flattens the form. Field names must
stay in sync with crm-contract.js (crm-contract.test.js checks them against
tools/contract-template/fields.json, which this script writes).

Run from the repo root:  python3 tools/contract-template/build_contract_pdf.py
"""
import json, os, re
from reportlab.lib.colors import Color, HexColor, white
from reportlab.lib.pagesizes import legal
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'StormShield_Contract.pdf')
LOGO = os.path.join(HERE, 'logo.png')
TERMS = json.load(open(os.path.join(HERE, 'terms.json')))

W, H = legal                      # 612 x 1008
M = 36                            # page margin
NAVY = HexColor('#0F1E3A')
INK = HexColor('#141A26')
GREY = HexColor('#757D8D')
LINE = HexColor('#8A94A8')
FILL = HexColor('#EEF3FC')        # field background
RULE = HexColor('#253A54')
VERSION = 'SSPR – Contract Confirmation · ver. 12/2026'

c = canvas.Canvas(OUT, pagesize=(W, H), invariant=1)
c.setTitle('StormShield Pro Roofing – Contract Confirmation')
c.setAuthor('StormShield Pro Roofing')
form = c.acroForm
FIELDS = {'text': [], 'check': []}   # every field name, written to fields.json


# ----------------------------------------------------------------- primitives
def text(x, y, s, size=9, bold=False, color=INK, align='left'):
    c.setFont('Helvetica-Bold' if bold else 'Helvetica', size)
    c.setFillColor(color)
    if align == 'right':
        c.drawRightString(x, y, s)
    elif align == 'center':
        c.drawCentredString(x, y, s)
    else:
        c.drawString(x, y, s)


def spaced(x, y, s, size, color, tracking=2.2):
    c.setFont('Helvetica-Bold', size)
    c.setFillColor(color)
    for ch in s:
        c.drawString(x, y, ch)
        x += stringWidth(ch, 'Helvetica-Bold', size) + tracking


def wrap(s, width, size, bold=False):
    font = 'Helvetica-Bold' if bold else 'Helvetica'
    words, lines, cur = s.split(' '), [], ''
    for w in words:
        nxt = (cur + ' ' + w).strip()
        if stringWidth(nxt, font, size) > width and cur:
            lines.append(cur)
            cur = w
        else:
            cur = nxt
    if cur:
        lines.append(cur)
    return lines


def para(x, y, s, width, size=7.6, leading=None, bold_lead='', color=INK):
    """Paragraph with an optional bold lead-in. Returns the y below the last line."""
    leading = leading or size * 1.3
    font_b, font_r = 'Helvetica-Bold', 'Helvetica'
    # tokens: (word, bold)
    toks = [(w, True) for w in bold_lead.split(' ') if w] + [(w, False) for w in s.split(' ') if w]
    lines, cur, cw = [], [], 0
    sp = stringWidth(' ', font_r, size)
    for w, b in toks:
        ww = stringWidth(w, font_b if b else font_r, size)
        if cur and cw + sp + ww > width:
            lines.append(cur)
            cur, cw = [(w, b)], ww
        else:
            cw += (sp if cur else 0) + ww
            cur.append((w, b))
    if cur:
        lines.append(cur)
    for ln in lines:
        xx = x
        for w, b in ln:
            f = font_b if b else font_r
            c.setFont(f, size)
            c.setFillColor(color)
            c.drawString(xx, y, w)
            xx += stringWidth(w, f, size) + sp
        y -= leading
    return y


def field(name, x, y, w, h=12.5, size=8.5, fill=True):
    """Text field. (x, y) is the bottom-left corner."""
    if fill:
        # drawn on the page itself so the box and its writing line always print
        c.setFillColor(FILL)
        c.rect(x, y, w, h, stroke=0, fill=1)
        c.setStrokeColor(LINE)
        c.setLineWidth(0.6)
        c.line(x, y, x + w, y)
    FIELDS['text'].append(name)
    form.textfield(name=name, x=x, y=y, width=w, height=h, borderWidth=0,
                   fillColor=None, textColor=INK, fontName='Helvetica',
                   fontSize=size, forceBorder=False, relative=False)


def labelled(label, name, x, y, w, lw=None, size=8.5, bold=False):
    """'Label ▭' on one row. Returns nothing; row height is 16."""
    lw = lw if lw is not None else stringWidth(label, 'Helvetica-Bold' if bold else 'Helvetica', size) + 4
    text(x, y + 2.5, label, size, bold=bold)
    field(name, x + lw, y, w - lw)


def check(name, x, y, label, size=7.8, boxs=7.6, lx=None):
    """Checkbox with a label to its right. (x, y) is the baseline of the row."""
    FIELDS['check'].append(name)
    form.checkbox(name=name, x=x, y=y - 1.2, size=boxs, buttonStyle='check', borderWidth=0.8,
                  borderColor=LINE, fillColor=white, textColor=INK, forceBorder=True, relative=False)
    text((lx if lx is not None else x + boxs + 3.5), y, label, size)


def spot(name, x, y, w, h):
    """Invisible field whose rectangle tells the CRM where ink / auto-text goes."""
    FIELDS['text'].append(name)
    form.textfield(name=name, x=x, y=y, width=w, height=h, borderWidth=0, fillColor=None,
                   textColor=INK, fontName='Helvetica', fontSize=9, forceBorder=False, relative=False)


def sigline(x, y, w, label, size=6.6):
    c.setStrokeColor(INK)
    c.setLineWidth(0.6)
    c.line(x, y, x + w, y)
    text(x, y - 8, label, size, color=GREY)


def section(y, title, right=None):
    text(M, y, title, 10, bold=True, color=NAVY)
    if right:
        text(W - M, y, right, 7, color=GREY, align='right')
    c.setStrokeColor(NAVY)
    c.setLineWidth(1)
    c.line(M, y - 4, W - M, y - 4)
    return y - 16


def header(title, subtitle, page_no):
    top = H - 22                  # top margin, matched to the footer's bottom margin
    c.drawImage(LOGO, M, top - 72, width=78, height=72, mask='auto')
    spaced(M + 92, top - 24, 'STORM DAMAGE EXPERTS', 7.6, GREY, 2.4)
    text(M + 92, top - 40, '12111 Forest Sage Ln, Pearland, TX 77584', 8.6)
    text(M + 92, top - 53, '832-910-7735   ·   stormshieldproroofing.com', 8.6)
    text(W - M, top - 28, title, 17, bold=True, color=NAVY, align='right')
    text(W - M, top - 48, subtitle, 7.2, bold=True, color=GREY, align='right')
    c.setStrokeColor(NAVY)
    c.setLineWidth(2.4)
    c.line(M, top - 82, W - M, top - 82)
    # footer
    text(M, 22, VERSION, 6.6, color=GREY)
    text(W - M, 22, page_no, 6.6, color=GREY, align='right')
    return top - 96


# ================================================================= PAGE 1
y = header('CONTRACT CONFIRMATION', 'PAGE 1 OF 2', 'Page 1 of 2')

# ---- customer & project information
y = section(y, 'CUSTOMER & PROJECT INFORMATION')
colw = (W - 2 * M - 18) / 2
lx, rx = M, M + colw + 18
for la, na, lb, nb in [('Customer', 'customer', 'Cell #', 'cell'),
                       ('Street address', 'street', 'Representative', 'rep'),
                       ('City / State / Zip', 'citystatezip', 'Contract date', 'contract_date'),
                       ('Email', 'email', 'Build date', 'build_date')]:
    labelled(la, na, lx, y - 4, colw, lw=76)
    labelled(lb, nb, rx, y - 4, colw, lw=76)
    y -= 16
y -= 5

# ---- material & specifications (boxed cards, one per manufacturer)
y = section(y, 'MATERIAL & SPECIFICATIONS')
RH = 11.0                       # row pitch inside a card
CG = 8                          # gap between cards
VG = 4                          # vertical gap between cards
CW = (W - 2 * M - 3 * CG) / 4
cx = [M + i * (CW + CG) for i in range(4)]
PAD = 7


def colhead(x, y, s, w=None, right=None):
    text(x, y, s, 7.6, bold=True, color=NAVY)
    if right:
        text(x + (w or CW), y, right, 6.4, color=GREY, align='right')
    c.setStrokeColor(LINE)
    c.setLineWidth(0.4)
    c.line(x, y - 3, x + (w or CW), y - 3)
    return y - 12.5


def card(x, top, w, h, title):
    """Bordered card with a tinted title band. `top` is the y of its top edge."""
    c.setFillColor(FILL)
    c.roundRect(x, top - h, w, h, 3, stroke=0, fill=1)
    c.setFillColor(white)
    c.rect(x, top - h, w, h - 15, stroke=0, fill=1)
    c.setStrokeColor(HexColor('#C9D1E0'))
    c.setLineWidth(0.5)
    c.roundRect(x, top - h, w, h, 3, stroke=1, fill=0)
    text(x + PAD, top - 10.6, title, 7.8, bold=True, color=NAVY)


def glabel(x, y, s, w):
    """Small group label with a hairline running to the card's edge."""
    text(x, y, s, 6.2, bold=True, color=GREY)


def uline(name, x, y, w):
    """Write-in line (a text field with a rule under it)."""
    field(name, x, y - 2.5, w, h=10, size=8, fill=False)
    c.setStrokeColor(LINE)
    c.setLineWidth(0.5)
    c.line(x, y - 2, x + w, y - 2)


def rows(x, y, items, size=7.8):
    """items: (name, label) · (name, 'Other', textname) write-in · [(name, label, dx), …] sharing one row."""
    for r in items:
        if isinstance(r, list):
            for name, label, dx in r:
                check(name, x + dx, y, label, size=size)
        elif len(r) == 3:
            check(r[0], x, y, r[1], size=size)
            lw = stringWidth(r[1], 'Helvetica', size) + 15
            uline(r[2], x + lw, y, CW - 2 * PAD - lw)
        else:
            check(r[0], x, y, r[1], size=size)
        y -= RH
    return y


def groups(x, y, gs, slots):
    """slots: rows reserved per group, so the groups line up across the brand cards."""
    for i, (head, items) in enumerate(gs):
        glabel(x, y, head, CW - 2 * PAD)
        rows(x, y - RH, items)
        y = y - RH - slots[i] * RH
    return y


def qty(name, x, y, label, unit, qname, qw=28):
    check(name, x, y, label)
    lw = stringWidth(label, 'Helvetica', 7.8) + 15
    uline(qname, x + lw, y, qw)
    if unit:
        text(x + lw + qw + 3, y, unit, 7.2, color=GREY)
    return y - RH


# Field names: boxes the old contract already had keep their old names (shingles_certainteed_2,
# start_strip_1, ridge_3, valley_1 …) so contracts filled out before this layout still fill it.
BRANDS = (
    ('CERTAINTEED', [
        ('SHINGLES', [('shingles_certainteed_2', 'Landmark'), ('shingles_certainteed_3', 'Landmark Pro'),
                      ('shingles_certainteed_4', 'Landmark Climate Flex'), ('shingles_certainteed_5', 'Presidential Shake'),
                      ('shingles_certainteed_6', 'Presidential Shake TL'),
                      [('shingles_certainteed_7', 'Carriage House', 0), ('shingles_certainteed_8', 'Belmont', 68)],
                      [('shingles_certainteed_9', 'Grand Manor', 0), ('shingles_certainteed_10', 'Solaris', 68)]]),
        ('STARTER', [('start_strip_1', 'SwiftStart'), ('ct_st_high_performance', 'High-Performance Starter'),
                     ('ct_st_presidential', 'Presidential Starter')]),
        ('UNDERLAYMENT', [[('underlayment_1', 'RoofRunner', 0), ('ct_ul_diamonddeck', 'DiamondDeck', 56)],
                          ('underlayment_2', 'Synthetic')]),
        ('ICE & WATER', [('ct_iw_winterguard', 'WinterGuard'), ('ct_iw_other', 'Other', 'ct_iw_other_txt')]),
        ('HIP & RIDGE', [[('ridge_1', 'Shadow Ridge', 0), ('ridge_2', 'Cedar Crest', 63)],
                         ('ct_hr_mountain_ridge', 'Mountain Ridge')])]),
    ('TAMKO', [
        ('SHINGLES', [('shingles_tamko_2', 'Heritage'), ('shingles_tamko_3', 'Titan XT'),
                      ('shingles_tamko_4', 'StormFighter FLEX'), ('shingles_tamko_5', 'HailGuard')]),
        ('STARTER', [('start_strip_2', 'TAMKO Shingle Starter')]),
        ('UNDERLAYMENT', [[('tk_ul_synthetic_guard', 'Synthetic Guard', 0), ('tk_ul_synthetic', 'Synthetic', 70)],
                          ('tk_ul_synthetic_guard_plus', 'Synthetic Guard Plus')]),
        ('ICE & WATER', [('tk_iw_moisture_guard', 'Moisture Guard'), ('tk_iw_other', 'Other', 'tk_iw_other_txt')]),
        ('HIP & RIDGE', [[('ridge_3', 'Heritage', 0), ('ridge_5', 'Proline', 58)], ('ridge_4', 'Heritage Designer')])]),
    ('OWENS CORNING', [
        ('SHINGLES', [('oc_sh_oakridge', 'Oakridge'), ('oc_sh_duration', 'Duration'),
                      ('oc_sh_duration_designer', 'Duration Designer'), ('oc_sh_duration_storm', 'Duration STORM'),
                      ('oc_sh_duration_flex', 'Duration FLEX')]),
        ('STARTER', [('oc_st_starter_strip_plus', 'Starter Strip Plus')]),
        ('UNDERLAYMENT', [[('oc_ul_proarmor', 'ProArmor', 0), ('oc_ul_deckdefense', 'DeckDefense', 56)],
                          [('oc_ul_rhinoroof_u20', 'RhinoRoof U20', 0), ('oc_ul_synthetic', 'Synthetic', 68)]]),
        ('ICE & WATER', [('oc_iw_weatherlock', 'WeatherLock'), ('oc_iw_other', 'Other', 'oc_iw_other_txt')]),
        ('HIP & RIDGE', [[('oc_hr_proedge', 'ProEdge', 0), ('oc_hr_rizeridge', 'RIZERidge', 58)],
                         [('oc_hr_decoridge', 'DecoRidge', 0), ('oc_hr_duraridge', 'DuraRidge', 58)],
                         ('oc_hr_impactridge', 'ImpactRidge')])]),
)
# Other brand: one write-in line per part of the roof system
OTHER_BRAND = (('SHINGLES', 'shingles_other'), ('STARTER', 'start_strip_other'), ('UNDERLAYMENT', 'underlayment_other'),
               ('ICE & WATER', 'icewater_other'), ('HIP & RIDGE', 'ridge_other'))
# Shingle colours, two to a row: Owens Corning first, then CertainTeed, then TAMKO
COLORS = [('Onyx Black', 'Estate Gray'), ('Driftwood', 'Brownwood'), ('Teak', 'Desert Tan'),
          ('Antique Silver', 'Peppercorn'), ('Williamsburg Gray', 'Midnight Plum'),
          ('Weathered Wood', 'Moire Black'), ('Georgetown Gray', 'Burnt Sienna'),
          ('Cobblestone Gray', 'Colonial Slate'), ('Heather Blend', 'Rustic Black'),
          ('Rustic Hickory', 'Oxford Grey'), ('Thunderstorm', 'Rustic Brown'),
          ('Natural Timber', 'Black Walnut')]


def slug(s):
    return re.sub(r'[^a-z0-9]+', '_', s.lower()).strip('_')


top = y + 6
SLOTS = [max(len(g[i][1]) for _, g in BRANDS) for i in range(5)]
GP, CP = 18.5, 9.4                 # other-brand group pitch, colour row pitch
gen_h = 15 + 8 + 4 * GP + 9.5 + 5
color_h = 15 + 9 + len(COLORS) * CP + CP + 3
brand_h = max(15 + 9 + (sum(SLOTS) + 4) * RH + 5, color_h + VG + gen_h)
for i, (name, gs) in enumerate(BRANDS):
    card(cx[i], top, CW, brand_h, name)
    groups(cx[i] + PAD, top - 24, gs, SLOTS)
x = cx[3] + PAD
card(cx[3], top, CW, gen_h, 'OTHER BRAND')
gy = top - 23
for head, name in OTHER_BRAND:
    glabel(x, gy, head, CW - 2 * PAD)
    uline(name, x, gy - 9.5, CW - 2 * PAD)
    gy -= GP
ctop = top - gen_h - VG
card(cx[3], ctop, CW, brand_h - gen_h - VG, 'SHINGLE COLOR')
yy = ctop - 24
for pair in COLORS:
    for k, col in enumerate(pair):
        check('color_' + slug(col), x + k * 68, yy, col, size=6.6)
    yy -= CP
check('color_other_cb', x, yy, 'Other', size=6.6)
uline('color_other', x + 30, yy, CW - 2 * PAD - 30)

# ---- roof details: four cards, then ventilation / flashing / gas vent
top2 = top - brand_h - VG
h2 = 15 + 9 + 3 * RH + 4
card(cx[0], top2, CW, h2, 'DRIP EDGE')
x0, ya = cx[0] + PAD, top2 - 24
for i, (nm_, lab) in enumerate((('drip_edge_existing', 'Existing'), ('drip_edge_2x2', '2"x2"'),
                                ('drip_edge_4x2', '4"x2"'))):
    check(nm_, x0 + (0, 41, 80)[i], ya, lab, size=7.4)
ya -= RH
text(x0, ya, 'Color', 7.8, color=GREY)
for i, col in enumerate([None, 'Black', 'White', 'Brown', 'Almond', 'Bronze', 'Gray', 'Tan']):
    if col:
        check('de_color_' + col.lower(), x0 + (0, 41, 80)[i % 3], ya - (i // 3) * RH, col, size=7.4)
card(cx[1], top2, CW, h2, 'VALLEY')
rows(cx[1] + PAD, top2 - 24, [('valley_1', 'Ice & Water Shield'), ('valley_2', '"W" Metal'), ('valley_3', 'Valley Metal'),
                              ('valley_4', 'Other', 'valley_other')])
card(cx[2], top2, CW, h2, 'DECKING')
rows(cx[2] + PAD, top2 - 24, [('decking_1', 'OSB'), ('decking_2', 'Plywood'), ('decking_3', 'Radiant Barrier'),
                              ('decking_4', 'Other', 'decking_other')])
card(cx[3], top2, CW, h2, 'PLUMBING STACKS')
yy = top2 - 24
for name, lab, qn in (('plumbing_1', '3-in-1', 'plumbing_3in1_qty'), ('plumbing_2', '1-1/2" lead', 'plumbing_1_5_lead_qty'),
                      ('plumbing_3', '2" lead', 'plumbing_2_lead_qty'), ('plumbing_4', '3" lead', 'plumbing_3_lead_qty')):
    yy = qty(name, cx[3] + PAD, yy, lab, 'qty', qn, qw=40)

top3 = top2 - h2 - VG
h3 = 15 + 9 + 2 * RH + 4
vw = 2 * CW + CG
card(M, top3, vw, h3, 'VENTILATION')
half = (vw - 2 * PAD) / 2
for i, col in enumerate(((('vent_left_1', 'Ridge vent', 'LF', 'vent_ridge_lf'), ('vent_right_1', 'Static', 'qty', 'vent_static_qty'),
                          ('vent_left_2', 'Power vents', 'qty', 'vent_power_qty')),
                         (('vent_right_2', 'Turbine', 'qty', 'vent_turbine_qty'),
                          ('vent_left_3', 'Solar vents', 'qty', 'vent_solar_qty')))):
    yy = top3 - 24
    for name, lab, unit, qn in col:
        yy = qty(name, M + PAD + i * half, yy, lab, unit, qn, qw=50)
card(cx[2], top3, CW, h3, 'FLASHING')
rows(cx[2] + PAD, top3 - 24, [('flash_step', 'Step flashing'), ('flash_counter', 'Counter flashing'),
                              [('flash_chimney', 'Chimney', 0), ('flash_skylight', 'Skylight', 58)]])
card(cx[3], top3, CW, h3, 'GAS VENT & PIPE JACK')
rows(cx[3] + PAD, top3 - 24, [('gas_vent_base', 'Gas vent base'),
                              [('gas_storm_collar', 'Storm collar', 0), ('gas_rain_cap', 'Rain cap', 62)],
                              ('gas_4way_pipe_jack', '4-way vent / pipe jack')])
y = top3 - h3 - 12

# ---- additional items
y = section(y, 'ADDITIONAL ITEMS')
ADDL = 4
for i in range(ADDL):
    for coln, n in ((0, i + 1), (1, i + 1 + ADDL)):
        xx = M + coln * (colw + 18)
        text(xx, y - 1, '%d.' % n, 8, color=GREY)
        field('addl_%d' % n, xx + 14, y - 4, colw - 14, h=10.2, size=8.2)
    y -= 11.9
y -= 4

# ---- warranty & payment schedule
WCOLS = (('MANUFACTURER', [('war_mfr_standard', 'Standard (10-Year)'), ('war_mfr_20', '20-Year Non-Prorated'),
                           ('war_mfr_50', '50-Year Non-Prorated')]),
         ('WORKMANSHIP', [('war_work_3', '3 Year'), ('war_work_5', '5 Year'), ('war_work_10', '10 Year'),
                          ('war_work_lifetime', 'Lifetime')]),
         ('WIND RATING', [('war_wind_110', '110 mph'), ('war_wind_130', '130 mph'), ('war_wind_160', '160 mph')]),
         ('IMPACT', [('war_impact_3', 'Class 3'), ('war_impact_4', 'Class 4')]),
         ('ALGAE', [('war_algae_10', '10 Year'), ('war_algae_15', '15 Year'), ('war_algae_25', '25 Year')]))
PAYROWS = (('Replacement Cost Value (RCV)', 'rcv'), ('Net claim amount due', 'net_claim'),
           ('Deductible amount due', 'deductible'), ('Depreciation amount due', 'depreciation'))
_lab = 'All reviews have been submitted'

y = section(y, 'WARRANTY & PAYMENT SCHEDULE')
wy = y
wws = [max(stringWidth(h_, 'Helvetica-Bold', 7.6),
           max(stringWidth(i_[1], 'Helvetica', 7.8) for i_ in its) + 11.1) for h_, its in WCOLS]
wws[0] = max(wws[0], 80)
wgap = min((306 - sum(wws)) / (len(WCOLS) - 1), 46)
x0 = 0
for (head, items), w0 in zip(WCOLS, wws):
    yy = colhead(M + x0, wy, head, w0)
    for name, it in items:
        check(name, M + x0, yy, it)
        yy -= RH
    x0 += w0 + wgap
px = M + 314
pw = W - M - px
py = colhead(px, wy, 'PAYMENT SCHEDULE', pw, right='Make checks payable to: StormShield Pro Roofing') - 3
for label, name in PAYROWS:        # the three amounts sit indented under the RCV total
    text(px + (0 if name == 'rcv' else 8), py + 2.5, label, 7.8, bold=(name == 'rcv'))
    text(px + 126, py + 2.5, '$', 8.5, bold=True)
    field(name, px + 134, py, pw - 134, h=12, size=8.8)
    py -= 13
text(px, py + 2.5, 'Review Rebate', 7.8, bold=True, color=NAVY)
check('review_submitted', px + pw - stringWidth(_lab, 'Helvetica', 7.8) - 11.1, py + 2.5, _lab, 7.8)
py -= 12
y = py + 2

# ---- insurance pricing + supplements
y = para(M, y, 'Due to the unique nature of repairs to insurance claims, this contract does not include an explicit '
         'price because the final scope has not been agreed upon with the insurer. Reaching an agreement on the full '
         'scope of repairs involves considerable time on StormShield Pro Roofing & Construction’s part; we will not '
         'proceed with this phase unless you agree to allow us to do the work once the scope is agreed upon. By signing '
         'this agreement, you authorize StormShield Pro Roofing & Construction to reach an agreement on the price and '
         'scope of repairs on your behalf. StormShield Pro Roofing & Construction agrees to bid the work using the '
         'primary insurance industry pricing database (Xactimate) based on the scope of work agreed upon with your '
         'insurer, including general contractor markup at customary insurance industry rates (10% overhead, 10% profit '
         'on Xactimate line items). Any substantial additions or deductions to the scope of the work will be handled by '
         'written construction change orders.', W - 2 * M, size=7.3, leading=8.7)
y -= 3
ibw, ibh = 62, 24
c.setFillColor(FILL)
c.rect(M, y - ibh + 2, ibw, ibh, stroke=0, fill=1)
c.setStrokeColor(INK)
c.setLineWidth(0.6)
c.line(M, y - ibh + 2, M + ibw, y - ibh + 2)
text(M + ibw / 2, y - ibh - 6, 'Customer initials', 6.4, color=GREY, align='center')
spot('initials_supplements', M, y - ibh + 2, ibw, ibh)
y2 = para(M + ibw + 10, y, 'Potential supplements include, but are not limited to: re-deck, building permit, '
          'additional ventilation, ridge cap, overhead and profit, and additional material. You understand that these '
          'supplemental items may be required by your local building official. By initialing here you agree to allow '
          'StormShield Pro Roofing & Construction to supplement your insurance carrier for the additional funds these '
          'items require, and that those supplemental funds are payable to StormShield Pro Roofing & Construction.',
          W - 2 * M - ibw - 10, size=7.3, leading=8.7,
          bold_lead='SOMETIMES SUPPLEMENTS ARE REQUIRED ON YOUR JOB IN ORDER TO COMPLETE THE WORK.')
y = min(y2, y - ibh - 10) - 8

# ---- authorized by (homeowner left, StormShield right)
y = section(y, 'AUTHORIZED BY')
hw = (W - 2 * M - 18) / 2
rx2 = M + hw + 18
y1 = para(M, y, 'By executing this two-page contract, the customer acknowledges comprehensive receipt, '
          'review, and unconditional acceptance of both the primary work order specifications, notes and financial '
          'allocations (page 1) and the Terms & Conditions (page 2).', hw, size=7.3, leading=8.7)
y2 = para(rx2, y, 'We hereby agree to furnish labor and materials complete in accordance with the above specifications '
          'and in conjunction with the original contract at the above stated price. Please make all checks payable to '
          'StormShield Pro Roofing. StormShield Pro Roofing & Construction will not be responsible for checks made '
          'payable to any other party.', hw, size=7.3, leading=8.7)
sy = min(y1, y2) - 23          # room for a signature above the line, clear of the text
sw = hw - 62
for x0, label, sname, dname in ((M, 'AUTHORIZED HOMEOWNER SIGNATURE', 'sig_homeowner', 'homeowner_date'),
                                (rx2, 'STORMSHIELD PRO ROOFING & CONSTRUCTION REPRESENTATIVE', 'sig_rep', 'rep_date')):
    sigline(x0, sy, sw, label, 6.0)
    spot(sname, x0, sy + 1, sw, 18)
    sigline(x0 + sw + 12, sy, hw - sw - 12, 'DATE', 6.0)
    field(dname, x0 + sw + 12, sy + 2, hw - sw - 12, h=12, size=9, fill=False)
print('page 1 bottom y =', round(sy - 10, 1))
assert sy - 10 >= 30, 'page 1 runs into the footer'
c.showPage()

# ================================================================= PAGE 2
form = c.acroForm
y = header('TERMS & CONDITIONS', 'MASTER CONTRACT TERMS  ·  LEGAL ADDENDUM RIDERS  ·  PAGE 2 OF 2', 'Page 2 of 2')
y = section(y, 'STORMSHIELD PRO ROOFING & CONSTRUCTION — MASTER CONTRACT TERMS & CONDITIONS')
cgap = 18
tcw = (W - 2 * M - cgap) / 2
size, lead = 7.7, 10.1
# balance the two columns by measuring
blocks = []
for i, (head, body) in enumerate(TERMS):
    lines = []
    toks = ('%d. %s:' % (i + 1, head), body)
    blocks.append(toks)


def measure(head, body):
    # same wrapping as para(); count lines
    toks = [(w, True) for w in head.split(' ')] + [(w, False) for w in body.split(' ')]
    n, cw, cur = 1, 0, False
    sp = stringWidth(' ', 'Helvetica', size)
    for w, b in toks:
        ww = stringWidth(w, 'Helvetica-Bold' if b else 'Helvetica', size)
        if cur and cw + sp + ww > tcw:
            n += 1
            cw = ww
        else:
            cw += (sp if cur else 0) + ww
            cur = True
    return n * lead + 6


heights = [measure(h, b) for h, b in blocks]
total = sum(heights)
split, acc = len(blocks), 0
for i, hh in enumerate(heights):
    acc += hh
    if acc >= total / 2:
        split = i + 1
        break
top = y
for col, rng in ((0, range(0, split)), (1, range(split, len(blocks)))):
    yy = top
    xx = M + col * (tcw + cgap)
    for i in rng:
        head, body = blocks[i]
        yy = para(xx, yy, body, tcw, size=size, leading=lead, bold_lead=head) - 6
    if col == 0:
        bottom0 = yy
    else:
        bottom1 = yy
y = min(bottom0, bottom1) - 6
NOTICE = ("Texas law requires a person insured under a property insurance policy to pay any deductible applicable to a "
          "claim made under the policy. It is a violation of Texas law for a seller of goods or services who reasonably "
          "expects to be paid wholly or partly from the proceeds of a property insurance claim to knowingly allow the "
          "insured person to fail to pay, or assist the insured person's failure to pay, the applicable insurance "
          "deductible.")
_pad, _lead = 10, 14.5
_line, _lines = '', []
for _w in NOTICE.split(' '):
    _t = (_line + ' ' + _w).strip()
    if stringWidth(_t, 'Helvetica-Bold', 12) > W - 2 * M - 2 * _pad:
        _lines.append(_line)
        _line = _w
    else:
        _line = _t
_lines.append(_line)
_bh = 20 + len(_lines) * _lead + 4
c.setFillColor(FILL)
c.roundRect(M, y - _bh, W - 2 * M, _bh, 4, stroke=0, fill=1)
text(M + _pad, y - 13, 'NOTICE REQUIRED BY TEXAS LAW', 7.6, bold=True, color=NAVY)
c.setFont('Helvetica-Bold', 12)
c.setFillColor(INK)
_ty = y - 29
for _l in _lines:
    c.drawString(M + _pad, _ty, _l)
    _ty -= _lead
y -= _bh + 10

# acknowledgement + initials at the foot of the terms
c.setStrokeColor(NAVY)
c.setLineWidth(0.8)
c.line(M, y, W - M, y)
y -= 20
c.setFillColor(FILL)
c.rect(M, y - 14, ibw, ibh, stroke=0, fill=1)
c.setStrokeColor(INK)
c.setLineWidth(0.6)
c.line(M, y - 14, M + ibw, y - 14)
text(M + ibw / 2, y - 22, 'Customer initials', 6.4, color=GREY, align='center')
spot('initials_terms', M, y - 14, ibw, ibh)
para(M + ibw + 12, y + 2, 'I have read and understand these Terms & Conditions, which are part of my StormShield Pro '
     'Roofing & Construction contract.', W - 2 * M - ibw - 12, size=8, leading=10.5, bold_lead='Acknowledgement.')
assert y - 22 >= 33, 'page 2 runs into the footer'
c.showPage()
c.save()
assert len(set(FIELDS['text'] + FIELDS['check'])) == len(FIELDS['text']) + len(FIELDS['check']), 'duplicate field name'
json.dump({k: sorted(v) for k, v in FIELDS.items()}, open(os.path.join(HERE, 'fields.json'), 'w'), indent=1)
print('wrote', os.path.normpath(OUT), '+ fields.json')
