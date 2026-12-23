# singapore-streets

A catalogue of every named street in Singapore, from OpenStreetMap: a searchable map on GitHub Pages and a Kaggle dataset.

Pipeline: OSM extract → clip to Singapore → extract streets → clean and categorise → CSV dataset → static site. Stages and files: [docs/architecture.md](docs/architecture.md). Scripts: [docs/scripts.md](docs/scripts.md).

## Commands

```bash
make setup        # install dependencies
make test         # unit tests
make site         # rebuild site/dist
make site-serve   # preview at http://127.0.0.1:8000/
```

`make help` lists the pipeline stages.

## Kaggle

- Keep the Kaggle dataset `evgenyarbatov/singapore-street-names` in step with this repo. Any change that alters `singapore-streets.csv` (names, categories, geometry) is unfinished until it is uploaded.
- Run `make category-report dataset wiki-facts site`, commit and push, then `make upload MESSAGE="<what changed>"`. This needs no separate approval; `/pipeline` still asks first because it pulls new OSM data.
- Afterwards download the dataset and compare it with the local CSV. Kaggle can take a few minutes to serve a new version.
- When the way names or categories are made changes, update the description in `dataset/dataset-metadata.json`. `make upload` does not change the description on Kaggle; use `kaggle datasets metadata --update` for that.

## Design principles

- **Every named street can be found**, and what counts as one is written down in [docs/street-definition.md](docs/street-definition.md).
- **Reviewed names beat model guesses.** Manual decisions live in `data/`, not in code.
- **Say where a story comes from.** Wiki facts carry their source.

## Before you finish a change

- Search for functions, files, settings and dependencies the change left unused, and delete them. Don't comment code out.
- In the same commit, correct whatever the change made wrong in `README.md`, `docs/` and this file. Fix stale lines you come across.
- If the project's purpose or audience changed, rewrite the opening of `README.md` and this file, and propose a new GitHub description.
- Run the tests. The `upkeep` workflow also fails on broken doc links, documented `make` targets that don't exist, and unused Python code.
