# Fantasy Wiki

Wiki for the fantasy world **Luxona**. Content lives in the repository: structure in JSON, articles in `.txt`, and images in PNG or WebP. It is edited in a local admin. The whole application is written in TypeScript.

Enabled sections:

- **World / Locations**: world, continents, regions, and zones
- **World / Beings**: being categories, races, and subraces
- **World / Knowledge**: schools and arts
- **Lore / Story**: sagas and stories
- **Lore / History**: ages and events
- **Lore / Characters**: factions and characters

## Running

Node.js 24 or newer is required.

```bash
npm install
npm run dev
```

- wiki: [http://127.0.0.1:8080](http://127.0.0.1:8080)
- beings admin: [http://127.0.0.1:8080/admin](http://127.0.0.1:8080/admin)
- locations admin: [http://127.0.0.1:8080/admin/locations](http://127.0.0.1:8080/admin/locations)
- knowledge admin: [http://127.0.0.1:8080/admin/knowledge](http://127.0.0.1:8080/admin/knowledge)
- story admin: [http://127.0.0.1:8080/admin/story](http://127.0.0.1:8080/admin/story)
- history admin: [http://127.0.0.1:8080/admin/history](http://127.0.0.1:8080/admin/history)
- characters admin: [http://127.0.0.1:8080/admin/characters](http://127.0.0.1:8080/admin/characters)

Set a different port with `PORT`, for example `PORT=3000 npm run dev`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server; client code changes show up immediately |
| `npm run build` | Builds the client into `dist/` |
| `npm run build:pages` | Builds the static Explore site into `pages/` |
| `npm start` | Starts the built version (run `npm run build` first) |
| `npm test` | Tests |
| `npm run typecheck` | Type checking |
| `npm run check` | Type checking, tests, and build together |

The server listens only on `127.0.0.1` and rejects changes sent by other websites.

The public Explore wiki is on GitHub Pages: [https://orajov.github.io/wiki/](https://orajov.github.io/wiki/). It is a read-only copy of the repository. After a push to `main`, GitHub Actions builds it with `npm run build:pages` and publishes it. Edit and the admin stay local.

## Project structure

```
src/
├── shared/                 # code shared by the server and the client
│   ├── sections.ts         # section and level definitions
│   ├── tree.ts             # tree lookup
│   ├── slug.ts             # key creation and validation
│   ├── entry-index.ts      # lookup of entries across sections
│   ├── search.ts           # search across names, keys, and articles
│   ├── wiki-text.ts        # article paragraphs and wiki links
│   └── types.ts
├── server/
│   ├── main.ts             # server startup
│   ├── app.ts              # API, images, pages, and security
│   ├── tree-store.ts       # reading and saving one section
│   ├── tree-file.ts        # converting a JSON file to a tree and back
│   ├── file-transaction.ts # file changes that can be rolled back
│   └── image.ts            # image validation and conversion
└── client/
    ├── wiki/               # public site
    ├── admin/              # admin
    ├── lib/                # API client, HTML templates, tree
    └── styles/
test/                       # server and shared-code tests
.github/workflows/pages.yml # publishes Explore after a push to main
data/world/                 # location.json, being.json, knowledge.json
data/lore/                  # story.json, history.json, characters.json
text/world/                 # World articles
text/lore/                  # Lore articles
img/world/                  # World images
img/lore/                   # Lore images
```

### How to add a section or a level

Differences between sections are described in `src/shared/sections.ts`. Storage, API, and admin are generic.

For a new section:

1. Add its `id` to `SectionId` and its definition to `SECTIONS`.
2. Create `data/{group}/{file}` with the content `[]`.
3. In `src/client/wiki/templates.ts`, add to `treeRows` what the infobox should show.

## Addresses

| URL | What is shown |
| --- | --- |
| `/` | Main menu: Explore / Edit. The public Pages site shows only Explore. |
| `/#explore` | Explore menu: Lore / World |
| `/#search` | Search across names, keys, and articles |
| `/#search/gamaj` | Search results for `gamaj` |
| `/#edit` | Edit menu: Lore / World |
| `/#explore/world` | World menu: Beings / Locations / Knowledge |
| `/#edit/world` | Links to the World admin |
| `/#explore/lore`, `/#lore` | Lore menu: Story / History / Characters |
| `/#edit/lore` | Links to the Lore admin |
| `/#location/gamaj` | Location with the key `gamaj` |
| `/#being` | Beings tree without an article |
| `/#being/high-elf` | Being with the key `high-elf` |
| `/#knowledge` | Knowledge tree |
| `/#story` | Story tree |
| `/#history` | History tree |
| `/#character` | Characters tree |
| `/admin#high-elf` | Editing a being |
| `/admin/locations#gamaj` | Editing a location |

Every wiki page has a search field in the top-right header. In the admin, **View on wiki** sits opposite the entry title.

Submenus show `...` above the buttons. That link goes one step back: Lore or World to Explore, Explore to the main menu.

An unknown location key opens the first world. An unknown key in another section shows, for example, `Unknown being.`

## Data

The location tree is in `data/world/location.json`, the beings tree in `data/world/being.json`. Knowledge, History, Story, and Characters have two levels:

```
world → continent[] → region[] → zone[]
category → race[] → subraces[]
school[] → art[]
age[] → event[]
saga[] → story[]
faction[] → character[]
```

Each node has a `name` (display name) and a `key` (identifier in URLs and paths). The key is formed from the name (`Goldkeeper's Keep` → `goldkeepers-keep`) and must be unique within the section.

Content folders mirror the tree, and the file is named after the key:

```
text/world/location/luxona/gamaj/heartlands/bullbawl/bullbawl.txt
text/world/knowledge/magic/fire/fire.txt
text/lore/story/the-northern-cycle/the-harbor-pact/the-harbor-pact.txt
text/lore/character/rangers/aragorn/aragorn.txt
img/world/being/civilized/elf/high-elf/high-elf.png
```

An article is plain text; HTML and Markdown are not rendered. A blank line starts a new paragraph. A link to another entry is written as `[[Gamaj]]` or `[[high-elf]]`. Without an article the page shows placeholder text; without an image the infobox shows the word `Image`. The infobox also shows rows that follow from the tree, such as Located, Type, or Age.

Search looks through entry names, keys, and article text across the whole wiki. The field is in the header of every wiki page.

## Admin

- **View on wiki:** next to the entry title, opens the current entry on the wiki.
- **New entry:** the **New …** button, or another level in the Level field. The key is created from the name.
- **Editing:** click an entry in the tree. The key always follows the name, so folders, texts, and images are renamed with it, and the URL and all wiki links change.
- **Moving:** choose a different parent. Content moves with the entry, including descendants.
- **Order:** **Move up** and **Move down** on an open entry. Tree order follows the order in JSON and is not shown on the wiki page.
- **Deleting:** only entries without descendants can be deleted.
- **Images:** PNG, JPEG, WebP, or GIF up to 8 MB. They are stored as WebP with the longer side at most 1600 px.

If saving fails, file changes are rolled back. JSON and texts can also be edited by hand.

## License

The planet icon is from [Tabler Icons](https://tabler.io/icons) (MIT).
