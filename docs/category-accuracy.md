# Category accuracy

A random sample of 100 streets, reviewed on 2026-12-23: **19 had the wrong primary category** (95% interval about 13–28%).

| How the category was set | In sample | Wrong |
|---|---|---|
| Rule | 42 | 0 |
| Local model | 58 | 19 |

- The 19 corrections, plus Adis Road, are in `data/categories-override.csv`; the rest of the catalog still carries the model's error rate.
- Claude reviewed the names against the definitions in `data/taxonomy.yaml` from general knowledge, without a source per street, and counted only clear errors. Cross Street, Loyang Way 4, Nim Rise and Chuan Walk were debatable and left alone.
- Typical errors: British place names filed as housing (Braemar Drive), one plant name filed under Chinese clans (Olive Road), and an estate name filed as abstract (Compassvale Lane).
- To draw the same sample from the catalog as published before the corrections: `random.Random(19).sample(streets, 100)` over `streets.json.gz`.
