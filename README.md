# Bento Rafael Siqueira

[Profile](https://californi.github.io/) · [Publications](https://californi.github.io/publications.html) · [Projects](https://californi.github.io/projects.html) · [CV](https://californi.github.io/cv.html) · [Lattes](https://lattes.cnpq.br/3238780932820205)

The English site follows the academic records reviewed on 27 December 2026. It is maintained manually. GitHub Pages serves the static files in the root of the main branch.

## Editing the site

- Update publications in `data/publications.json`. Keep the original title, author order, year, type, pages or article number, and persistent identifier where available. Keep citation IDs stable because the CV, projects and topic map link to them. Use `featured` for the home page. Topic tags describe individual works and can overlap.
- Both interactive maps start at the same coordinates in `graph.py`. Each publication has one small node. For a new paper, add its ID and position to `PLACEMENT` under one of its topics. The five spokes express the author's research focus. The highlighted connections come from the publication's topic tags. Distance and size do not measure impact.
- Drag a topic or paper, or focus it and use the arrow keys to move it. Software Testing stays fixed. `assets/graph.js` animates the connected nodes and keeps the layout in memory for that page only. Reset layout restores the original positions without changing the filters or the selected paper. The nodes float automatically when the map comes into view. The range is smaller with reduced motion enabled. Motion pauses during a drag and when the map is out of view. Readers can pause and resume it on the current page.
- Update projects in `data/projects.json`. The English headings summarize the work. The original Portuguese title is under Project details. The period of a current project ends in `present`. Optional related reading points to publication IDs.
- Update the introduction, teaching, appointments and academic service in `templates/index.html` and `templates/cv.html`. Use the publication and project lists as the source for repeated content.
- Run `python3 build.py` and `python3 check.py` with Python 3.10 or newer. Both scripts use only the standard library. Commit the regenerated HTML, BibTeX and sitemap alongside the source changes.
- Preview with `python3 -m http.server 8000 --bind 127.0.0.1` at [localhost](http://127.0.0.1:8000/).

All references and project descriptions remain available without JavaScript. JavaScript adds the interactive topic map, timeline, paper preview and filters, as well as the home page selection, the short test oracle example and the CV print button. DM Sans is self-hosted under the [SIL Open Font License](assets/fonts/dmsans-OFL.txt).
