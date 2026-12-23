# Category accuracy

Every category comes from a rule, a reviewed name or an override. No published street depends on the local model.

- A random sample of 100 streets, drawn when the model still labelled 58% of the catalog, had **19 wrong categories, all set by the model** (95% interval about 13–28%).
- The model also labelled the same name differently from street to street: 267 names had more than one category, and Tuas had seven.
- On 2026-12-23 Claude reviewed all model-labelled names, one category per name, from general knowledge and the definitions in `data/taxonomy.yaml`. There was no source per street.
- 1,211 streets changed category in total. Some were errors; others were defensible labels made consistent.
- A new random sample of 200 streets showed no clear errors, but the same reviewer judged it, so treat that as a consistency check rather than a measured error rate.

## Conventions for names that fit two categories

- New towns and housing estates are Housing & Development, even when the name is Malay or Chinese (Toa Payoh, Tampines). Older place names stay with their language (Geylang, Changi).
- British officials, soldiers and places are Colonial & British. Local, Asian and non-British people are Commemorative & Persons.
- Plants and animals are Nature & Geography, unless the name starts with Jalan or Lorong.
- Names ending in a number, ordinal names and purely functional names (Service Road) are Numeric & Functional.
- Benoi, Kasai, Veerago and Wilmonar are Uncategorized because their origin is unclear.
