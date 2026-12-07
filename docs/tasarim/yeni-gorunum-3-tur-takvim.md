> **Yeni görünüm çizim brifi (7 Aralık 2026).** Tasarım tuvali: https://claude.ai/artifact/XePYpZc2Ra4QGaHuqEgG2g (Design türü). Aşağıda adı geçen `*.dc.html` dosyaları tuvaldeki çizimlerdir; depoda değil, tuvalde `project/<ad>` yolundadır (Artifact aracıyla `read` + `path`). Bu brif çizim içindir; ürün kodu için ölçü, renk ve karar kaynağıdır. Kararların özeti `CLAUDE.md` "Yeni görünüm" maddelerinde.

# Round 3 · Takvim (calendar) views — shared brief for the calendar artboards

Read first: `spec3.md` in this folder (and the files it lists). This file adds what is specific to the calendar.

## Why
The owner shared a screen recording of Apple Calendar (iPhone) and asked that our Takvim "can be presented in different versions"
like it. What the recording shows (described by a reviewer; we borrow the MECHANISM, not Apple's look):
- One view button in the top bar opens a small popover menu with the views, the current one has a check mark, and the button itself
  shows the current view. Apple's rows: Single Day · Multi Day · List; the Month grid is one level up.
- Month: a 7-column grid, events as small tinted chips under the day number, today's number in a filled circle.
- Multi Day: a week strip on top where the visible days are joined by one grey pill, then two day columns on a time grid with a
  "now" line across today's column; swiping sideways pages the days.
- List: days as section headers (today emphasised), each event a row with a coloured vertical bar, bold title, grey second line,
  start / end time stacked at the right.
- A floating "Today" pill at the bottom-left.
Ours: FOUR views in one menu — **Liste · Gün · Çoklu gün · Ay** — in the round-3 look (grey page `#F7F7F8`, white cards, black UI).
Today / selected = black `#171717` (Apple's red is NOT used). Colour only as session-status data.
The owner also said that in round 1 the CURRENT app's calendar was easier to follow than the redesign, so "Liste" keeps the current
structure (7-day strip, then one card per day, empty days included) — it is round-2 `A-Takvim.dc.html` minus the Gün | Hafta switch.

## Demo data (use exactly; today is Monday 7 December 2026, the time is 11:40; 24-hour clock, Turkish day / month names)
Recurring 50-minute "Bireysel" sessions all December: Pzt 10:00 Ege Kaya · Sal 11:00 Kerem Tunç · Çar 15:00 Nazlı Yılmaz ·
Cum 10:00 Defne Arslan. Extras this week: Pzt 7 14:00–14:50 Defne Arslan "Aile görüşmesi"; Çar 9 16:30–17:20 Ege Kaya
"Ebeveyn görüşmesi"; Cum 11 13:00–13:45 "Süpervizyon" (danışansız blok, not a session).
This week (7–13 Ara): Pzt 7 → 10:00 Ege (Yapıldı), 14:00 Defne (Planlandı) · Sal 8 → 11:00 Kerem · Çar 9 → 15:00 Nazlı
("Aile yeni saat öneriyor"), 16:30 Ege · Per 10 → none · Cum 11 → 10:00 Defne, 13:00 Süpervizyon · Cmt 12, Paz 13 → none.
= 6 sessions this week, 2 today. Earlier in the month: Sal 1 Kerem Yapıldı, Çar 2 Nazlı Yapıldı, Cum 4 Defne Yapılmadı.
December total = 20 sessions (Pzt 7,14,21,28 · Sal 1,8,15,22,29 · Çar 2,9,16,23,30 · Cum 4,11,18,25 · plus the two extras).
Month grid, Monday first: row 1 = 30 Kas, 1–6 Ara; row 2 = 7–13; row 3 = 14–20; row 4 = 21–27; row 5 = 28–31 Ara, 1–3 Oca.
Weekday headers, two letters: Pt · Sa · Ça · Pe · Cu · Ct · Pz.

## Status cue (data colours; same everywhere)
- Planlandı: bar / text `#171717`, chip fill `#EFEFF0`.
- Yapıldı: green `#2F7D4A` on `#E6F4EA`.
- Yapılmadı: red `#B3263E` on `#FDE7EA`.
- "Aile yeni saat öneriyor": amber `#9A6B00` on `#FFF3D6` (a small clock icon + the text where there is room; in tight places only
  the amber fill).
- Danışansız blok (Süpervizyon): grey `#5C5C5C` on `#EFEFF0`, left bar dashed.
Never colour alone: every session shows its time and name; status has a text label wherever the layout has room (Liste, Gün).

## PHONE chrome — copy these blocks VERBATIM (only change the marked values), so all phone calendar artboards match

Root: `<div style="position: relative; width: 390px; height: 844px; overflow: hidden; background: #F7F7F8; color: #171717; font-family: Inter, -apple-system, 'SF Pro Text', system-ui, sans-serif; font-size: 17px; line-height: 1.3">`
then `<main style="box-sizing: border-box; padding: 20px 16px 0; display: flex; flex-direction: column">`.

Top bar (VIEWNAME = Liste | Gün | Çoklu gün | Ay; VIEWICON = that view's icon from the list below):
```html
<div style="height: 44px; display: flex; align-items: center; gap: 8px; background: #F7F7F8">
<a href="R3-Cekmece.dc.html" aria-label="Menüyü aç" style="flex: 0 0 44px; height: 44px; border-radius: 22px; background: #FFFFFF; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)">
<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"></path></svg>
</a>
<span style="flex: 1"></span>
<a href="R3-TakvimMenu.dc.html" aria-label="Görünüm: VIEWNAME. Değiştir" style="height: 44px; padding: 0 14px 0 12px; border-radius: 22px; background: #FFFFFF; display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; box-shadow: 0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)">
VIEWICON
<span>VIEWNAME</span>
<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5C5C5C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"></path></svg>
</a>
</div>
```
View icons (all `width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`):
- Liste: `<path d="M9 7h11M9 12h11M9 17h11"></path><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01"></path>`
- Gün: `<rect x="5" y="4" width="14" height="16" rx="3"></rect><path d="M5 9h14"></path>`
- Çoklu gün: `<rect x="3.5" y="4" width="17" height="16" rx="3"></rect><path d="M3.5 9h17M12 9v11"></path>`
- Ay: `<rect x="3.5" y="4.5" width="17" height="15" rx="3"></rect><path d="M3.5 9.5h17M3.5 14.5h17M9.2 9.5v10M14.8 9.5v10"></path>`

Title row (TITLE / SUB / PREV / NEXT per view: Liste "7–13 Aralık" / "Bu hafta 6 seans" / "Önceki hafta" / "Sonraki hafta";
Gün "7 Aralık Pazartesi" / "Bugün · 2 seans" / "Önceki gün" / "Sonraki gün"; Çoklu gün "7–8 Aralık" / "2 gün · 3 seans" /
"Önceki günler" / "Sonraki günler"; Ay "Aralık 2026" / "Bu ay 20 seans" / "Önceki ay" / "Sonraki ay"):
```html
<div style="margin-top: 12px; display: flex; align-items: flex-end; gap: 8px">
<div style="flex: 1; min-width: 0; display: flex; flex-direction: column">
<h1 style="margin: 0; font-size: 28px; font-weight: 700; letter-spacing: -0.02em; line-height: 34px">TITLE</h1>
<span style="margin-top: 2px; font-size: 15px; line-height: 20px; color: #5C5C5C">SUB</span>
</div>
<button aria-label="PREV" style="flex: 0 0 40px; height: 40px; border: 0; border-radius: 20px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(0,0,0,0.06); display: flex; align-items: center; justify-content: center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 6-6 6 6 6"></path></svg></button>
<button aria-label="NEXT" style="flex: 0 0 40px; height: 40px; border: 0; border-radius: 20px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(0,0,0,0.06); display: flex; align-items: center; justify-content: center"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"></path></svg></button>
</div>
```

Week strip card (Liste, Gün, Çoklu gün; NOT in Ay). Take the 7-button grid from round-2 `A-Takvim.dc.html` (labels Pzt … Paz,
36px number circles, 4px dot under a day that has sessions) inside a card
`margin-top: 16px; box-sizing: border-box; padding: 12px; background:#FFFFFF;border-radius:16px;box-shadow:0 1px 2px rgba(0,0,0,0.06)`.
Dots per the demo data (Pzt, Sal, Çar, Cum have sessions). Today (7) = black circle, white number. A selected day that is not
today = `#EFEFF0` circle. In Çoklu gün the two visible days (7 and 8) sit on ONE joined `#EFEFF0` pill (height 36px behind the two
numbers, spanning both columns), today's black circle on top of it.

Floating controls (last children of the root, above everything):
```html
<button style="position: absolute; left: 16px; bottom: 24px; height: 48px; padding: 0 18px; border: 0; border-radius: 24px; background: #FFFFFF; font-size: 15px; font-weight: 600; box-shadow: 0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)">Bugün</button>
<button style="position: absolute; right: 16px; bottom: 24px; height: 52px; padding: 0 20px 0 16px; border: 0; border-radius: 26px; background: #171717; color: #FFFFFF; font-size: 15px; font-weight: 600; display: flex; align-items: center; gap: 6px; box-shadow: 0 8px 28px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)">
<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>Seans</button>
```
Content may run under these and be cut by the frame bottom (the screen scrolls); do not shrink type to avoid that.

## The views (phone)
- **Liste** (`R3-TakvimListe`): chrome + strip card + ONE CARD PER DAY for the 7 days, exactly the structure of round-2 A-Takvim's day
  cards (day header row inside the card: "Pzt 7 Ara" + "Bugün" label on today, right side "+ ekle" text button; session rows with
  the fixed 64px time column — start time bold, end time grey under it — a 3px status bar, name 16px/600, second line type +
  status label; empty day: one row "Seans yok" in `#5C5C5C`). 12px between cards.
- **Gün** (`R3-TakvimGun`): chrome + strip card + ONE time-grid card for Monday 7: left time column 48px with hour labels
  (13px `#5C5C5C`) 09:00 … 18:00, 56px per hour, hairline hour lines `#EBEBEC`; session blocks positioned by time (block left edge =
  3px status bar, fill = status chip fill, radius 8px; content: name 15px/600, line 2 "Bireysel · 10:00–10:50", and a status label);
  "now" line at 11:40 = 1px `#171717` line across the column with a black pill "11:40" (11px/600 white on `#171717`, radius 8)
  over the time column. An "all-day" band is not needed.
- **Çoklu gün** (`R3-TakvimCoklu`): chrome + strip card (joined pill on 7–8) + ONE time-grid card with TWO day columns: a header row
  inside the card ("Pzt 7 Ara" 14px/700 + small "Bugün" label; "Sal 8 Ara" 14px/600 `#5C5C5C`), a vertical hairline between the
  columns, same hours / row height as Gün, blocks with name 13px/600 and time 12px (type word only if it fits one line), now-line
  across today's column only. Under the card one helper line (13px `#5C5C5C`): "Yana kaydırınca sonraki günler gelir."
- **Ay** (`R3-TakvimAy`): chrome (no strip) + ONE month card: weekday header row (two letters, 12px/600 `#5C5C5C`), 5 week rows
  separated by hairlines, 7 equal columns; each cell: day number 14px (days outside December `#5C5C5C` … use opacity only if contrast
  stays ≥ 4.5:1, otherwise just the grey), today = 26px black circle with white number, then up to two chips (height 18px, radius 5,
  11px/600, client FIRST name only — "Ege", "Kerem", "Nazlı", "Defne" — in the status colours; the Süpervizyon block chip reads
  "Süperv."), row height ≈ 76px. Monday 7 is selected. Under the month card a second card "7 Aralık Pazartesi" listing that day's two
  sessions in the Liste row style (so tapping a day shows its sessions without leaving the month). One helper line is NOT needed.
- **Menü açık** (`R3-TakvimMenu`): the Liste artboard, unchanged underneath, plus the view menu open: a full-frame transparent
  `<a href="R3-TakvimListe.dc.html" aria-label="Menüyü kapat">` and a popover anchored under the view button (right: 16px, top: 72px,
  width 248px, white, radius 16px, shadow `0 18px 48px rgba(0,0,0,.16)`, padding 6px): four rows of 48px (padding 0 12px, radius 10,
  view icon 20px + label 16px + a 20px check mark `m5 12.5 4.5 4.5L19 7.5` at the right on the current one): "Liste" (current,
  `aria-current="true"`, row fill `#EFEFF0`) → R3-TakvimListe, "Gün" → R3-TakvimGun, "Çoklu gün" → R3-TakvimCoklu, "Ay" → R3-TakvimAy;
  then a hairline and one more row "Takvim ayarları" (`<button>`, sliders icon
  `<path d="M4 7h9M17 7h3M4 17h3M11 17h9"></path><circle cx="15" cy="7" r="2"></circle><circle cx="9" cy="17" r="2"></circle>`).

## WEB (1440×900, fluid; side panel per spec3.md, "Takvim" selected)
Start from round-2 `A-WebTakvim.dc.html` (week time grid card + 300px right column). Header row of `<main>`: `<h1>` period
(24px/700), then `‹` `Bugün` `›` (white 36px buttons with the card shadow), a spacer, a SEGMENTED view control
(track `#EFEFF0`, radius 10, padding 3px; four `<a>` segments 32px high, 14px; the current one white with the card shadow and
600 weight, `aria-current="true"`): **Gün · Hafta · Ay · Liste**, and the black "+ Seans" button (36px, radius 10).
- `R3-WebTakvimHafta`: h1 "7–13 Aralık 2026", Hafta selected; week grid card: header row with 7 day columns (today's header with the
  black circle), hours 09:00–18:00, 64px per hour, blocks per the demo data (name 13px/600 + time; status colours), now-line in
  today's column; right column cards as A-WebTakvim has them (Bugün · Bu hafta · Notu bekleyen), numbers consistent with the data.
- `R3-WebTakvimAy`: h1 "Aralık 2026", Ay selected; month grid card (5 rows, Monday first, row height ≈ 128px, chips 22px high showing
  "10:00 Ege Kaya", up to 3 per cell), today in a black circle; right column: a card "7 Aralık Pazartesi" with that day's sessions,
  then "Bu ay" (20 seans · 3 yapıldı · 1 yapılmadı — counts as of today 11:40: Kerem 1 Ara, Nazlı 2 Ara, Ege 7 Ara yapıldı; Defne
  4 Ara yapılmadı).
Segment links: Hafta → R3-WebTakvimHafta.dc.html, Ay → R3-WebTakvimAy.dc.html, Gün and Liste → `<button>`.

## Fit
Do the arithmetic for each artboard (sum of vertical sizes) and state it in the hand-back. Text in narrow blocks must fit: at Inter
13px/600 assume ≈ 7.2px per character, 11px/600 ≈ 6.2px, 12px ≈ 6.4px; shorten to first name + initial ("Ege K.") rather than
letting text overflow. No horizontal overflow of the 390px frame.
