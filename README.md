# Bento Rafael Siqueira

[Profile](https://californi.github.io/) · [Publications](https://californi.github.io/publications.html) · [Projects](https://californi.github.io/projects.html) · [Code and research artifacts](https://californi.github.io/repositories.html) · [CV](https://californi.github.io/cv.html) · [Lattes](https://lattes.cnpq.br/3238780932820205)

The English site follows the academic records reviewed on 29 December 2026. It is maintained manually. GitHub Pages serves the static files in the root of the main branch.

## Editing the site

- Update publications in `data/publications.json`. Keep the original title, author order, year, type, pages or article number, and persistent identifier where available. Keep citation IDs stable because the CV, projects and topic map link to them. Use `featured` for the home page. Topic tags describe individual works and can overlap.
- Both publication maps start at the same coordinates in `graph.py`. Each publication has one small node. For a new paper, add its ID and position to `PLACEMENT` under one of its topics. The five spokes express the author's research focus. The highlighted connections come from the publication's topic tags. Distance and size do not measure impact.
- Drag a topic or paper, or focus it and use the arrow keys to move it. Software Testing stays fixed. `assets/graph.js` animates the connected nodes and keeps the layout in memory for that page only. Reset layout restores the original positions without changing the filters or the selected paper. The nodes float automatically when the map comes into view. The range is smaller with reduced motion enabled. Motion pauses during a drag and when the map is out of view. Readers can pause and resume it on the current page.
- Update projects in `data/projects.json`. The English headings summarize the work. The original Portuguese title is under Project details. The period of a current project ends in `present`. Use `schedule` to distinguish approval from the planned work period in both Projects and the CV. Optional related reading points to publication IDs.
- Update the public artifact links in `data/repositories.json`. Each entry ties a publication ID to a reviewed commit and, where applicable, a project ID. Verify distribution scope before adding an entry.
- Update the introduction, teaching, appointments and academic service in `templates/index.html` and `templates/cv.html`. Use the publication and project lists as the source for repeated content.
- Run `python3 build.py` and `python3 check.py` with Python 3.10 or newer. Both scripts use only the standard library. Commit the regenerated HTML, BibTeX and sitemap alongside the source changes.
- Preview with `python3 -m http.server 8000 --bind 127.0.0.1` at [localhost](http://127.0.0.1:8000/).

All references and project descriptions remain available without JavaScript. JavaScript adds a collapsible mobile menu, an image viewer, the interactive topic map, timeline, paper preview and filters, the home page selection, and the CV print button.

## Research

Edit the three themes, project questions and related publication IDs in `agenda.py`. These questions describe proposed studies. The research graph groups 12 selected 2026 publications into three themes. Open circles correspond to the four current projects. Dashed links show potential applications. Node positions are editorial. Desktop and mobile share one graph and reader. See `assets/agenda.js` for the compact layout and `assets/graph.js` for shared motion and keyboard behavior. Run the build to regenerate the English SVG and the home page. The historical diagram is accessible under Background. The seven original illustrations are loaded on demand from `assets/agenda`. Their descriptions and filenames are defined in `agenda.py`. The center and individual publications retain their text-only views.

The introduction in `templates/index.html` describes the research focus and links to the four full project records. Microservice architecture informs the testing work. Nonprofit information systems, AI for coffee growers and competitive programming are application domains. Keep the links and their IDs stable for existing bookmarks.

## Visual assets

- The profile uses the author's supplied illustration. Keep the original PNG and a smaller AVIF encoding with the same dimensions in `assets/`. Update the dimensions, descriptions and social preview in `templates/index.html` if the illustration changes.
- The shared navigation and footer are in `build.py`. The site mark and circuit drawing are in `assets/mark.svg` and `assets/traces.svg`.
- [DM Sans](assets/fonts/dmsans-OFL.txt) and [Source Serif 4](assets/fonts/source-serif-4-OFL.txt) are self-hosted under the SIL Open Font License.
- The GitHub, ORCID and LinkedIn symbols in `templates/icons.svg` use [Font Awesome Free 6.7.2](https://fontawesome.com/) by Fonticons, Inc., under [CC BY 4.0](assets/fonts/fontawesome-LICENSE.txt).
