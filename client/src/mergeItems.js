// Compare la nouvelle liste du serveur avec ce qui est affiché :
// - un dessin nouveau arrive en grand (sauf au premier chargement)
// - un dessin disparu s'efface doucement
export function mergeItems(previous, list, first) {
    const known = new Set(previous.map((i) => i.id));
    const incoming = new Set(list.map((d) => d.id));
    const kept = previous.filter((i) => !i.leaving && incoming.has(i.id));
    const added = list
        .filter((d) => !known.has(d.id))
        .map((d) => ({ id: d.id, url: d.url, isNew: !first, leaving: false }));
    const leaving = previous
        .filter((i) => !incoming.has(i.id))
        .map((i) => ({ ...i, leaving: true }));
    return [...kept, ...added, ...leaving];
}
