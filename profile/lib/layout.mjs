// The README layout, shared by the README writer and the local preview page.
// Each row is a list of cards; width is the share of the README width.
export function layout(config, projects = config.projects) {
  const row = (ids, width, hrefs = []) => ({ items: ids.map((id, i) => ({ id, width, href: hrefs[i] })) });
  const p = projects;
  const l = config.links;
  return [
    row(['header'], 100),
    row(['about'], 100),
    row(['stack'], 100),
    row(['stats', 'languages'], 49),
    row(['streak'], 100),
    ...(p.length
      ? [
          row(['projects-heading'], 100),
          row(['project-1', 'project-2'].slice(0, p.length), 49, [p[0]?.url, p[1]?.url]),
          ...(p.length > 2 ? [row(['project-3', 'project-4'].slice(0, p.length - 2), 49, [p[2]?.url, p[3]?.url])] : []),
        ]
      : []),
    row(['link-1', 'link-2', 'link-3', 'link-4'], 23, l.map((x) => x.url)),
    row(['footer'], 100),
  ];
}
