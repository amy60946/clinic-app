> **Yeni görünüm çizim brifi (7 Aralık 2026).** Tasarım tuvali: https://claude.ai/artifact/XePYpZc2Ra4QGaHuqEgG2g (Design türü). Aşağıda adı geçen `*.dc.html` dosyaları tuvaldeki çizimlerdir; depoda değil, tuvalde `project/<ad>` yolundadır (Artifact aracıyla `read` + `path`). Bu brif çizim içindir; ürün kodu için ölçü, renk ve karar kaynağıdır. Kararların özeti `CLAUDE.md` "Yeni görünüm" maddelerinde.

# Round 3 brief: "Moyo Mercek Yeni Görünüm" — the chosen direction

Read FIRST, in this order (every rule there still applies: file shape, `<x-dc>`, `<helmet>`, inline styles only, no self-closing tags,
exactly one `<h1>` per artboard, real `<button>` / `<a>`, no emoji, no fake status bar, no data URIs, no iframes, Write tool only,
NO publish / NO Artifact tool / NO render / NO screenshot / NO browser; fit pass by arithmetic):
- docs/tasarim/ artboard-rules.md
- docs/tasarim/ spec2.md  (round-2 tokens, grouping rule, demo people)
- The round-2 "A-" artboards named in your task (folder below) — they are your starting structure; copy their markup style exactly
  (icon style inline SVG 1.75 stroke, type sizes, spacing, people, wording).

Folder: project/ (tuvalde) 
Write ONLY new files named `R3-<Name>.dc.html` (names are given in your task). Do not edit or delete any existing file (no canvas.json,
no A-/B-/Bugun- files, no other agent's R3- files). Links between artboards: only to `R3-` files listed at the end of this brief; if
the target is not listed, use a `<button>` with no link.

## What the owner decided after round 2 (7 Dec 2026)
1. Surface: variant A (very light grey page + white cards + tight shadow). The owner asked whether the grey can be a little lighter.
   So in round 3 the PAGE literal is `#F7F7F8` (round 2 used `#F4F4F5`). Use `#F7F7F8` ONLY for page-level backgrounds (screen
   background, top bar background, the area behind cards, the web sidebar background). Never use `#F4F4F5` anywhere. Everything else
   in the round-2 token list is unchanged (inset `#EFEFF0`, card `background:#FFFFFF;border-radius:16px;box-shadow:0 1px 2px
   rgba(0,0,0,0.06)` (web radius 12px), hairline `1px solid #EBEBEC`, text `#171717` / `#5C5C5C`, black button `#171717`, floating
   shadow `0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)`, sheet shadow `0 18px 48px rgba(0,0,0,.16)`, data colours).
2. Navy is gone from the UI: every primary / selected / emphasised element is black `#171717` (or white on black). No `#0F1B3D`, no
   blue. Colour appears only as DATA (session status, labels): green `#2F7D4A` on `#E6F4EA`, amber `#9A6B00` on `#FFF3D6`, grey
   `#5C5C5C` on `#EFEFF0`, red `#B3263E` on `#FDE7EA`.
3. Phone drawer = the LISTED version: it has the nav items AND a short list of clients for quick access. Tapping the nav item
   "Danışanlar" still opens the full Danışanlar page; the names under it are only shortcuts, and the clinician can collapse that list.
   - The group is called **"Hızlı erişim"** (NOT "Danışanlar", to avoid two rows with the same name). Its header is a real
     `<button aria-expanded="true|false">` spanning the row: label left, chevron right (chevron UP `m6 15 6-6 6 6` when open, DOWN
     `m6 9 6 6 6-6` when collapsed). No "Tümünü gör" link (the "Danışanlar" item does that).
4. The account switcher ("Bireysel hesap ⌄") leaves the drawer and the web sidebar. It now lives in **Hesap**, in the profile card,
   right where the name is written. The drawer / sidebar profile row only SHOWS the active account as its second line
   ("Bireysel hesap · Pro"), it does not switch.
5. Web: the left side panel is OPEN by default, with one button that collapses / expands it (state would be remembered per device).
   Collapsed = a narrow icon rail, not fully hidden.
6. Calendar offers several view versions (separate tasks; details there).

## Shared wording / people (unchanged)
Uzman Elif Demir (Pro, Bireysel hesap). Danışanlar: Nazlı Yılmaz (Ebeveyn: Ayşe), Ege Kaya (Selin), Defne Arslan (Zeynep), Kerem Tunç
(Burak). Turkish UI, informal "sen", short. No invented statistics, features or claims.

## Phone frame
390×844 root, `$preview` width 390 height 844, page padding 16px. Home screens (Danışanlar, Takvim, Hesap) have a top bar with a
44×44 menu button at the left (opens the drawer), no bottom tab bar.

## Web frame
Fluid page, root `min-height: 900px; display: flex; flex-wrap: wrap`, `$preview` width 1440 height 900, exactly like A-WebDanisan.

### Web side panel spec (every web artboard of round 3 must use this, identically)
OPEN (240px), background = page (`#F7F7F8`), `padding: 16px`, column, `gap: 12px`:
- Row 1 (height 36px, space-between): wordmark "moyo Mercek" (20px; "moyo" 800, "Mercek" 300; letter-spacing -0.02em; padding-left
  8px) and the toggle `<button aria-label="Paneli daralt" aria-expanded="true">` 32×32, radius 8, transparent, icon = panel-left:
  `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"
  stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"></rect><path d="M9.5 4.5v15"></path></svg>`
  in `#5C5C5C`.
- NO "Bireysel hesap" switcher.
- Nav (gap 2px), rows 36px, radius 8, padding 0 10px, icon 18px + label + optional right-side count in 13px `#5C5C5C`:
  Danışanlar (12) · Takvim (Bugün yok) · Hesap. Selected row: `background:#FFFFFF; box-shadow:0 1px 2px rgba(0,0,0,0.06);
  font-weight:600`. Use the same three icons as A-WebDanisan.
- Group "Hızlı erişim": header `<button aria-expanded="true">` 24px high, padding 0 10px, 13px / 600 / `#5C5C5C`, label left and a
  14px chevron-up right; then 4 rows of 34px (24px white avatar circle with initials 10px/600 `#5C5C5C`, name, optional 7px black
  dot "Yeni kayıt var"): Nazlı Yılmaz, Ege Kaya (dot), Kerem Tunç, Defne Arslan.
- Spacer `flex: 1`.
- Profile row (52px, radius 8, padding 0 10px, link to Hesap): 32px white avatar "ED", two lines "Elif Demir" (14px/600) and
  "Bireysel hesap · Pro" (13px `#5C5C5C`), chevron-right 16px `#5C5C5C`.
COLLAPSED (64px rail), background = page, `padding: 16px 12px`, column, `align-items: center`, `gap: 12px`:
- Toggle `<button aria-label="Paneli genişlet" aria-expanded="false">` 40×40, radius 8, same panel-left icon.
- Three icon buttons 40×40, radius 8, each with `aria-label` and `title` (Danışanlar, Takvim, Hesap), icon 20px; selected one white
  with the card shadow.
- A 24px-wide hairline (`1px solid #EBEBEC`), then the four "Hızlı erişim" avatars as 32px white circles with initials (11px/600
  `#5C5C5C`), each an `<a>` with `aria-label` = full name and `title`; Ege Kaya's has a 7px black dot at its top-right corner.
- Spacer, then the 32px "ED" avatar link (`aria-label="Hesap: Elif Demir, Bireysel hesap, Pro"`).
The `<main>` next to it is `flex: 999 1 560px; min-width: 0; padding: 24px`, as in A-WebDanisan.

## Round-3 files (link targets you may use)
Phone: R3-Cekmece, R3-CekmeceKapali, R3-Hesap, R3-HesapSecici, R3-Danisanlar, R3-TakvimListe, R3-TakvimGun, R3-TakvimCoklu,
R3-TakvimAy, R3-TakvimMenu. Web: R3-WebDanisan, R3-WebDanisanDar, R3-WebTakvimHafta, R3-WebTakvimAy. (All with `.dc.html`.)

## Hand-back (short)
Files written; for each one line on what changed against the round-2 file and anything you were unsure about; any token deviation;
your fit arithmetic for the tightest column (sum of heights vs 844 / 900). No long prose.
