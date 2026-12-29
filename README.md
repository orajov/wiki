# Fantasy Wiki

Wiki pro fantasy svět **Luxona**. Obsah leží přímo v repozitáři: struktura v JSON, články v `.txt` a obrázky v PNG nebo WebP. Upravuje se v lokální administraci. Celá aplikace je v TypeScriptu.

Zapojené jsou tři sekce:

- **Locations**: svět, kontinenty, regiony a zóny
- **Beings**: kategorie bytostí, rasy a podrasy
- **History**: věky (Age) a pod nimi události (Event), plus přehled Timeline

## Spuštění

Je potřeba Node.js 24 nebo novější.

```bash
npm install
npm run dev
```

- wiki: [http://127.0.0.1:8080](http://127.0.0.1:8080)
- administrace bytostí: [http://127.0.0.1:8080/admin](http://127.0.0.1:8080/admin)
- administrace lokací: [http://127.0.0.1:8080/admin/locations](http://127.0.0.1:8080/admin/locations)
- administrace historie: [http://127.0.0.1:8080/admin/history](http://127.0.0.1:8080/admin/history)

Jiný port nastavíš proměnnou `PORT`, například `PORT=3000 npm run dev`.

| Příkaz | Co dělá |
| --- | --- |
| `npm run dev` | Vývojový server, změny v kódu klienta se projeví hned |
| `npm run build` | Sestaví klienta do `dist/` |
| `npm start` | Spustí sestavenou verzi (nejdřív `npm run build`) |
| `npm test` | Testy |
| `npm run typecheck` | Kontrola typů |
| `npm run check` | Kontrola typů, testy i build najednou |

Server běží jen na `127.0.0.1` a odmítá změny, které posílají cizí weby.

## Struktura projektu

```
src/
├── shared/                 # kód společný pro server i klienta
│   ├── sections.ts         # popis sekcí a jejich úrovní
│   ├── tree.ts             # hledání ve stromu
│   ├── slug.ts             # tvorba a kontrola klíčů
│   └── types.ts
├── server/
│   ├── main.ts             # spuštění serveru
│   ├── app.ts              # API, obrázky, stránky a zabezpečení
│   ├── tree-store.ts       # čtení a ukládání jedné sekce
│   ├── tree-file.ts        # převod JSON souboru na strom a zpět
│   ├── file-transaction.ts # změny souborů, které jdou vrátit zpět
│   └── image.ts            # kontrola a převod nahraných obrázků
└── client/
    ├── wiki/               # veřejná část
    ├── admin/              # administrace
    ├── lib/                # API klient, HTML šablony, strom
    └── styles/
test/                       # testy serveru a sdíleného kódu
data/world/                 # location.json, being.json, history.json
text/world/                 # články
img/world/                  # obrázky
```

Soubory `fraction.json`, `knowledge.json` a `data/lore/*.json` jsou prázdné a aplikace je zatím nečte.

### Jak přidat sekci nebo úroveň

Rozdíly mezi sekcemi popisuje `src/shared/sections.ts`. Úložiště, API i administrace jsou obecné.

Pro novou sekci:

1. Přidej její `id` do `SectionId` a popis do `SECTIONS`.
2. Vytvoř `data/world/{id}.json` s obsahem `[]`.
3. V `src/client/wiki/templates.ts` doplň do `treeRows`, co má ukazovat infobox.

## Adresy

| URL | Co se zobrazí |
| --- | --- |
| `/` | Hlavní menu |
| `/#explore` | Menu Explore: Lore / Beings / Locations / History |
| `/#edit` | Odkazy do administrace |
| `/#lore` | Lore zatím není připravené |
| `/#history` | History: otevře první položku (Timeline) |
| `/#history/age-of-ancients` | Věk s klíčem `age-of-ancients` |
| `/#history/war-of-the-titans` | Událost s klíčem `war-of-the-titans` |
| `/#location/gamaj` | Lokace s klíčem `gamaj` |
| `/#being` | Strom bytostí bez článku |
| `/#being/high-elf` | Bytost s klíčem `high-elf` |
| `/admin#high-elf` | Úprava bytosti |
| `/admin/locations#gamaj` | Úprava lokace |
| `/admin/history#age-of-ancients` | Úprava věku |
| `/admin/history#war-of-the-titans` | Úprava události |

Neznámý klíč lokace otevře první svět. Neznámý klíč bytosti ukáže `Unknown being.`

## Data

Strom lokací je v `data/world/location.json`, strom bytostí v `data/world/being.json`, strom historie v `data/world/history.json`:

```
world → continent[] → region[] → zone[]
category → race[] → subraces[]
age → event[]
```

Názvy věků a událostí historie se mění v `history.json` (pole `name`); klíče a URL zůstanou, dokud je nepřejmenuješ v administraci. Pořadí v souboru je pořadí ve stromu; v adminu jde přesunout položku tlačítky **Move up** / **Move down**, událost i pod jiný věk výběrem rodiče.

Každý uzel má `name` (zobrazený název) a `key` (identifikátor v URL a v cestách). Klíč musí být v rámci sekce unikátní. Bytosti mohou mít navíc `info`, tedy řádky infoboxu:

```json
{
  "name": "Human",
  "key": "human",
  "info": [{ "label": "Homeland", "value": "Gamaj" }]
}
```

Složky s obsahem kopírují strom a soubor se jmenuje podle klíče:

```
text/world/location/luxona/gamaj/heartlands/bullbawl/bullbawl.txt
img/world/being/civilized/elf/high-elf/high-elf.png
```

Článek je prostý text, HTML ani Markdown se nevykreslí. Bez článku stránka ukáže zástupný text, bez obrázku slovo `Image`.

## Administrace

- **Nová položka:** tlačítko **New …**, případně jiná úroveň v poli Level. Klíč se vytvoří z názvu. U historie: **New age** a **New event**.
- **Úprava:** klikni na položku ve stromu. Změna názvu klíč nemění. Pokud ho změnit chceš, zaškrtni **Update the key to match the name**; přejmenují se i složky a změní se URL.
- **Přesun:** vyber jiného rodiče. Přesune se i obsah včetně potomků.
- **Pořadí:** **Move up** / **Move down** mění pořadí mezi sourozenci (např. věky nebo události v jednom věku).
- **Mazání:** jde jen u položek bez potomků.
- **Obrázky:** PNG, JPEG, WebP nebo GIF do 8 MB. Uloží se jako WebP s delší stranou nejvýš 1600 px.

Když ukládání selže, změny souborů se vrátí zpět. JSON a texty můžeš upravovat i ručně.

## Licence

Ikona planety je z [Tabler Icons](https://tabler.io/icons) (MIT).
