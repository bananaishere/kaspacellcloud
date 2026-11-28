async function asset(path) {
  const response = await fetch(path, { cache: 'no-store' });
  if (!response.ok) throw Error('DEMO_ASSET_UNAVAILABLE');
  return response.blob();
}

export async function buildDemoPrepared(language = 'pt') {
  const [image, pdf, notes, zip] = await Promise.all([
    asset('/demo/imagem.png'),
    asset('/demo/documento.pdf'),
    asset('/demo/notas.txt'),
    asset('/demo/pacote.zip'),
  ]);
  const data = new Blob([JSON.stringify({ app: 'Kaspa CellCloud Demo', network: 'testnet-10', files: 5, verified: true }, null, 2)], { type: 'application/json' });
  const extra = new Blob([
    language === 'pt'
      ? 'Pasta interna do ZIP de demonstração.\nTudo pronto para pré-visualizar.\n'
      : 'Inner demo ZIP folder.\nReady to preview.\n',
  ], { type: 'text/plain' });
  const items = [
    ['imagem.png', image],
    ['documento.pdf', pdf],
    ['notas.txt', notes],
    ['pacote.zip', zip],
    ['pacote/foto.png', image],
    ['pacote/contrato.pdf', pdf],
    ['pacote/notas.txt', notes],
    ['pacote/dados.json', data],
    ['pacote/pasta/extra.txt', extra],
  ];
  const catalog = items.map(([name, blob], index) => ({ name, length: blob.size, index }));
  const files = new Map(catalog.map((entry, index) => [index, items[index][1]]));
  return {
    record: { manifest: { files: catalog.map(entry => ({ name: entry.name, length: entry.length })) } },
    files,
    archive: null,
    zip: null,
    catalog,
    web: false,
    singleHtml: false,
    archiveError: '',
  };
}
