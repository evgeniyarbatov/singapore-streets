# Agent rules

## Kaggle

- Keep the Kaggle dataset `evgenyarbatov/singapore-street-names` in step with this repo. Any change that alters `singapore-streets.csv` (names, categories, geometry) is unfinished until it is uploaded.
- Run `make category-report dataset wiki-facts site`, commit and push, then `make upload MESSAGE="<what changed>"`. This needs no separate approval; `/pipeline` still asks first because it pulls new OSM data.
- Afterwards download the dataset and compare it with the local CSV. Kaggle can take a few minutes to serve a new version.
- When the way names or categories are made changes, update the description in `dataset/dataset-metadata.json`. `make upload` does not change the description on Kaggle; use `kaggle datasets metadata --update` for that.
